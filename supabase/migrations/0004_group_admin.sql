-- Group admins, email-only invitations and member profiles.
-- Only accounts with profiles.can_create_groups may create groups; an invitation is the only way to join one.
begin;

-- Profiles ------------------------------------------------------------------
alter table profiles
  add column date_of_birth date,
  add column drinking_level text check (drinking_level in ('rookie','social','seasoned','legend')),
  add column onboarded_at timestamptz,
  add column can_create_groups boolean not null default false;

-- Whoever already created a group keeps that right. No client can write this column.
update profiles set can_create_groups = true where id in (select created_by from groups);

-- Column grants: date_of_birth and can_create_groups are only readable through the functions below.
revoke select, insert, update, delete on profiles from anon, authenticated;
grant select (id, display_name, avatar_url, share_location, drinking_level, created_at) on profiles to authenticated;
grant update (avatar_url, share_location) on profiles to authenticated;

-- Roles ---------------------------------------------------------------------
alter table group_members drop constraint group_members_role_check;
update group_members set role = 'admin' where role = 'owner';
alter table group_members add constraint group_members_role_check check (role in ('admin','member'));
create index group_members_user on group_members (user_id);

-- The creator can never be demoted or removed, so every group always has an admin.
alter table groups alter column created_by set not null;

-- Invite codes are gone -----------------------------------------------------
drop function join_group(text);
alter table groups drop column invite_code;

-- Invitations ---------------------------------------------------------------
create table group_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  email text not null check (email = lower(email)),
  token_hash text not null unique, -- sha256 of the emailed token; the token itself is never stored
  invited_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz
);
create unique index group_invitations_pending on group_invitations (group_id, email) where accepted_at is null;
create index group_invitations_invited_by on group_invitations (invited_by);

-- One row per invitation email, so revoking or resending does not reset the daily cap.
create table invitation_sends (
  id bigint generated always as identity primary key,
  group_id uuid not null references groups(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index invitation_sends_group_time on invitation_sends (group_id, created_at desc);

-- No policies on purpose: both tables are only reachable through the functions below.
alter table group_invitations enable row level security;
alter table invitation_sends enable row level security;
revoke all on group_invitations, invitation_sends from anon, authenticated;

-- Internal helpers ----------------------------------------------------------
create function assert_group_admin(gid uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_members
                 where group_id = gid and user_id = auth.uid() and role = 'admin') then
    raise exception 'Only group admins can do this';
  end if;
end $$;

create function write_profile(uid uuid, new_name text, dob date, new_level text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if new_name is null or length(trim(new_name)) not between 1 and 40 then
    raise exception 'Display name must be 1 to 40 characters';
  end if;
  if dob is null or dob < date '1900-01-01' or dob > current_date - interval '18 years' then
    raise exception 'You must be 18 or older';
  end if;
  if new_level is null then raise exception 'Pick a drinking level'; end if;
  update public.profiles
  set display_name = trim(new_name), date_of_birth = dob, drinking_level = new_level,
      onboarded_at = coalesce(onboarded_at, now())
  where id = uid;
end $$;

-- Own profile ---------------------------------------------------------------
create function my_profile()
returns table (display_name text, date_of_birth date, drinking_level text, onboarded boolean, can_create_groups boolean)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.date_of_birth, p.drinking_level, p.onboarded_at is not null, p.can_create_groups
  from public.profiles p where p.id = auth.uid();
$$;

create function save_my_profile(new_name text, dob date, new_level text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  perform public.write_profile(auth.uid(), new_name, dob, new_level);
end $$;

-- Groups --------------------------------------------------------------------
create or replace function create_group(group_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and can_create_groups) then
    raise exception 'You are not allowed to create groups';
  end if;
  if group_name is null or length(trim(group_name)) not between 1 and 60 then
    raise exception 'Group name must be 1 to 60 characters';
  end if;
  insert into public.groups (name, created_by) values (trim(group_name), auth.uid()) returning id into gid;
  insert into public.group_members (group_id, user_id, role) values (gid, auth.uid(), 'admin');
  return gid;
end $$;

-- Member management (admins only) -------------------------------------------
create function list_group_members(gid uuid)
returns table (user_id uuid, display_name text, email text, age integer, drinking_level text,
               role text, is_creator boolean, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_group_admin(gid);
  return query
    select m.user_id, p.display_name, u.email::text,
           extract(year from age(current_date, p.date_of_birth))::integer,
           p.drinking_level, m.role, g.created_by = m.user_id, m.joined_at
    from public.group_members m
    join public.groups g on g.id = m.group_id
    join public.profiles p on p.id = m.user_id
    join auth.users u on u.id = m.user_id
    where m.group_id = gid
    order by m.joined_at;
end $$;

create function update_group_member(gid uuid, member uuid, new_name text, new_level text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_group_admin(gid);
  if not exists (select 1 from public.group_members where group_id = gid and user_id = member) then
    raise exception 'That person is not in this group';
  end if;
  if new_name is null or length(trim(new_name)) not between 1 and 40 then
    raise exception 'Display name must be 1 to 40 characters';
  end if;
  update public.profiles set display_name = trim(new_name), drinking_level = new_level where id = member;
end $$;

create function set_group_member_role(gid uuid, member uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_group_admin(gid);
  if exists (select 1 from public.groups where id = gid and created_by = member) then
    raise exception 'The group creator is always an admin';
  end if;
  update public.group_members set role = new_role where group_id = gid and user_id = member;
  if not found then raise exception 'That person is not in this group'; end if;
end $$;

-- Removes the membership only. The account and its drinks stay.
create function remove_group_member(gid uuid, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_group_admin(gid);
  if exists (select 1 from public.groups where id = gid and created_by = member) then
    raise exception 'The group creator cannot be removed';
  end if;
  delete from public.group_members where group_id = gid and user_id = member;
  if not found then raise exception 'That person is not in this group'; end if;
end $$;

-- Invitations (admins only) -------------------------------------------------
create function list_group_invitations(gid uuid)
returns table (id uuid, email text, expires_at timestamptz, expired boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_group_admin(gid);
  return query
    select i.id, i.email, i.expires_at, i.expires_at <= now()
    from public.group_invitations i
    where i.group_id = gid and i.accepted_at is null
    order by i.created_at;
end $$;

-- Creates an invitation, or replaces the link of a pending one. Returns the group name for the email.
create function create_group_invitation(gid uuid, invite_email text, invite_token_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  group_label text;
  clean_email text := lower(trim(invite_email));
begin
  perform public.assert_group_admin(gid);
  -- The row lock makes concurrent invites queue up, so the cap holds.
  select name into group_label from public.groups where id = gid for update;
  if exists (select 1 from public.group_members m join auth.users u on u.id = m.user_id
             where m.group_id = gid and lower(u.email) = clean_email) then
    raise exception 'That person is already in this group';
  end if;
  if (select count(*) from public.invitation_sends
      where group_id = gid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'This group has sent 20 invitations in the last day. Try again tomorrow';
  end if;
  insert into public.invitation_sends (group_id) values (gid);
  insert into public.group_invitations (group_id, email, token_hash, invited_by, expires_at)
  values (gid, clean_email, invite_token_hash, auth.uid(), now() + interval '7 days')
  on conflict (group_id, email) where accepted_at is null
  do update set token_hash = excluded.token_hash, invited_by = excluded.invited_by, expires_at = excluded.expires_at;
  return group_label;
end $$;

create function revoke_group_invitation(gid uuid, invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_group_admin(gid);
  delete from public.group_invitations where id = invitation and group_id = gid and accepted_at is null;
end $$;

-- Accepting (server only, called with the service role) ----------------------
create function get_invitation(invite_token_hash text)
returns table (email text, group_name text, status text, has_account boolean)
language sql stable security definer set search_path = '' as $$
  select i.email, g.name,
         case when i.accepted_at is not null then 'accepted'
              when i.expires_at <= now() then 'expired' else 'valid' end,
         exists (select 1 from auth.users u where lower(u.email) = i.email)
  from public.group_invitations i join public.groups g on g.id = i.group_id
  where i.token_hash = invite_token_hash;
$$;

create function accept_invitation(invite_token_hash text, uid uuid, new_name text, dob date, new_level text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.group_invitations;
begin
  select * into inv from public.group_invitations where token_hash = invite_token_hash for update;
  if not found or inv.accepted_at is not null or inv.expires_at <= now() then
    raise exception 'This invitation is no longer valid';
  end if;
  if not exists (select 1 from auth.users where id = uid and lower(email) = inv.email) then
    raise exception 'This invitation is for a different email address';
  end if;
  perform public.write_profile(uid, new_name, dob, new_level);
  insert into public.group_members (group_id, user_id) values (inv.group_id, uid) on conflict do nothing;
  update public.group_invitations set accepted_at = now() where id = inv.id;
  return inv.group_id;
end $$;

-- Functions are executable by everyone by default; open only what each role needs.
revoke execute on function
  assert_group_admin(uuid), write_profile(uuid, text, date, text),
  my_profile(), save_my_profile(text, date, text), create_group(text),
  list_group_members(uuid), update_group_member(uuid, uuid, text, text),
  set_group_member_role(uuid, uuid, text), remove_group_member(uuid, uuid),
  list_group_invitations(uuid), create_group_invitation(uuid, text, text), revoke_group_invitation(uuid, uuid),
  get_invitation(text), accept_invitation(text, uuid, text, date, text)
from public, anon, authenticated;
grant execute on function
  my_profile(), save_my_profile(text, date, text), create_group(text),
  list_group_members(uuid), update_group_member(uuid, uuid, text, text),
  set_group_member_role(uuid, uuid, text), remove_group_member(uuid, uuid),
  list_group_invitations(uuid), create_group_invitation(uuid, text, text), revoke_group_invitation(uuid, uuid)
to authenticated;
grant execute on function get_invitation(text), accept_invitation(text, uuid, text, date, text) to service_role;

-- Removed members leave the leaderboard -------------------------------------
create or replace view leaderboard with (security_invoker = true) as
select d.group_id, d.user_id, p.display_name, p.avatar_url,
       count(*) as drink_count,
       sum(d.volume_ml) as total_ml,
       round(sum(d.alcohol_grams), 1) as total_alcohol_g,
       rank() over (partition by d.group_id order by sum(d.alcohol_grams) desc) as rank
from drinks d
join group_members m on m.group_id = d.group_id and m.user_id = d.user_id
join profiles p on p.id = d.user_id
where not d.flagged
group by d.group_id, d.user_id, p.display_name, p.avatar_url;

-- Photos: only your own, or those of drinks you can see -----------------------
-- (was: every signed-in user could read every photo). The owner check stops someone from
-- logging a drink that points at another person's photo to gain access to it.
create index drinks_image_path on drinks (image_path);
drop policy "read images" on storage.objects;
create policy "read own and groupmates images" on storage.objects for select to authenticated
  using (bucket_id = 'drinks' and (
    (storage.foldername(objects.name))[1] = (select auth.uid())::text
    or exists (select 1 from public.drinks d
               where d.image_path = objects.name
                 and d.user_id::text = (storage.foldername(objects.name))[1])));

commit;
