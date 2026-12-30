-- BoozeBattles initial schema
create extension if not exists postgis;

create type drink_category as enum
  ('beer','wine','cocktail','spirit','shot','seltzer','cider','non_alcoholic','other');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Anonymous',
  avatar_url text,
  share_location boolean not null default false,
  created_at timestamptz not null default now()
);

create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,12),
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table group_members (
  group_id uuid references groups(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table drinks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  image_path text,
  image_hash text,
  name text not null,
  category drink_category not null,
  volume_ml integer not null check (volume_ml between 1 and 5000),
  abv_pct numeric(4,1) not null default 0 check (abv_pct between 0 and 100),
  alcohol_grams numeric(7,2) generated always as (volume_ml * abv_pct / 100 * 0.789) stored,
  confidence numeric(3,2),
  ai_raw jsonb,
  location geography(point, 4326),
  taken_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  flagged boolean not null default false,
  unique (user_id, image_hash)
);
create index drinks_group_time on drinks (group_id, taken_at desc);
create index drinks_user on drinks (user_id, taken_at desc);
create index drinks_geo on drinks using gist (location);

-- Pairs of users who drank within 100 m and 60 min of each other (same group)
create table drink_companions (
  drink_id uuid references drinks(id) on delete cascade,
  companion_id uuid references profiles(id) on delete cascade,
  primary key (drink_id, companion_id)
);

-- Rate limiting for AI calls
create table ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ai_usage_user_time on ai_usage (user_id, created_at desc);

-- Leaderboard view: per user, per group
create view leaderboard as
select d.group_id, d.user_id, p.display_name, p.avatar_url,
       count(*) as drink_count,
       sum(d.volume_ml) as total_ml,
       round(sum(d.alcohol_grams), 1) as total_alcohol_g,
       rank() over (partition by d.group_id order by sum(d.alcohol_grams) desc) as rank
from drinks d join profiles p on p.id = d.user_id
where not d.flagged
group by d.group_id, d.user_id, p.display_name, p.avatar_url;

create view category_stats as
select group_id, user_id, category, count(*) as drink_count, sum(volume_ml) as total_ml
from drinks where not flagged group by group_id, user_id, category;

create view buddy_stats as
select d.user_id, c.companion_id, count(*) as times_together
from drink_companions c join drinks d on d.id = c.drink_id
group by d.user_id, c.companion_id;

-- Companion detection after each insert
create function detect_companions() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.location is null then return new; end if;
  insert into drink_companions (drink_id, companion_id)
  select distinct new.id, o.user_id
  from drinks o
  join profiles p on p.id = o.user_id and p.share_location
  where o.group_id = new.group_id and o.user_id <> new.user_id
    and o.location is not null
    and o.taken_at between new.taken_at - interval '60 minutes' and new.taken_at + interval '60 minutes'
    and st_dwithin(o.location, new.location, 100)
  on conflict do nothing;
  return new;
end $$;
create trigger drinks_companions after insert on drinks
  for each row execute function detect_companions();

-- Auto-create profile on signup
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Join a group by invite code (invite-only signup gate)
create function join_group(code text) returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  select id into gid from groups where invite_code = code;
  if gid is null then raise exception 'Invalid invite code'; end if;
  insert into group_members (group_id, user_id) values (gid, auth.uid()) on conflict do nothing;
  return gid;
end $$;

create function create_group(group_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  insert into groups (name, created_by) values (group_name, auth.uid()) returning id into gid;
  insert into group_members (group_id, user_id, role) values (gid, auth.uid(), 'owner');
  return gid;
end $$;

-- Row Level Security
create function is_member(gid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid());
$$;

alter table profiles enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;
alter table drinks enable row level security;
alter table drink_companions enable row level security;
alter table ai_usage enable row level security;

create policy "profiles readable by groupmates" on profiles for select
  using (id = auth.uid() or exists (
    select 1 from group_members a join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy "update own profile" on profiles for update using (id = auth.uid());

create policy "members read group" on groups for select using (is_member(id));
create policy "members read membership" on group_members for select using (is_member(group_id));

create policy "members read drinks" on drinks for select using (is_member(group_id));
create policy "insert own drinks" on drinks for insert
  with check (user_id = auth.uid() and is_member(group_id));
create policy "delete own drinks" on drinks for delete using (user_id = auth.uid());
create policy "flag drinks" on drinks for update using (is_member(group_id));
revoke update on drinks from authenticated;
grant update (flagged) on drinks to authenticated;

create policy "members read companions" on drink_companions for select
  using (exists (select 1 from drinks d where d.id = drink_id and is_member(d.group_id)));

-- ai_usage: no client policies; written by the server with the service role.

-- Views run with the caller's rights so RLS applies
alter view leaderboard set (security_invoker = true);
alter view category_stats set (security_invoker = true);
alter view buddy_stats set (security_invoker = true);

-- Storage: private bucket, files under <user_id>/...
insert into storage.buckets (id, name, public) values ('drinks', 'drinks', false)
  on conflict do nothing;
create policy "upload own images" on storage.objects for insert to authenticated
  with check (bucket_id = 'drinks' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "read images" on storage.objects for select to authenticated
  using (bucket_id = 'drinks');
