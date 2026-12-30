-- What friends may see of each other: a bar or city, never coordinates, and only with sharing on.
begin;

-- Each groupmate's latest drink in this group, if it is at most a day old. Someone who did not save
-- a location with that drink is left out, rather than shown where they were before.
create function group_out_now(gid uuid)
returns table (user_id uuid, display_name text, place_name text, city text, country_code text, minutes_ago integer)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.display_name, pl.name, d.city, d.country_code,
         floor(extract(epoch from now() - d.taken_at) / 60)::integer
  from public.group_members m
  join public.profiles p on p.id = m.user_id and p.share_location
  cross join lateral (
    select x.taken_at, x.city, x.country_code, x.place_id
    from public.drinks x
    where x.group_id = gid and x.user_id = m.user_id and not x.flagged
      and x.taken_at between now() - interval '24 hours' and now()
    order by x.taken_at desc
    limit 1
  ) d
  left join public.places pl on pl.id = d.place_id
  where m.group_id = gid and m.user_id <> auth.uid() and public.is_member(gid)
    and coalesce(pl.name, d.city, d.country_code) is not null
  order by d.taken_at desc;
$$;

-- Who the caller was drinking with, per drink of the caller. Together means: same group, logged within
-- an hour, and at the same bar or within 100 m. Two different confirmed bars are never together, and
-- a rough GPS position does not count. Both people must share their location.
create function my_drinking_buddies()
returns table (drink_id uuid, buddy_id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select distinct d.id, p.id, p.display_name
  from public.drinks d
  join public.profiles me on me.id = d.user_id and me.share_location
  join public.group_members mine on mine.group_id = d.group_id and mine.user_id = d.user_id
  join public.drinks o on o.group_id = d.group_id and o.user_id <> d.user_id and not o.flagged
    and o.taken_at between d.taken_at - interval '60 minutes' and d.taken_at + interval '60 minutes'
  join public.group_members theirs on theirs.group_id = o.group_id and theirs.user_id = o.user_id
  join public.profiles p on p.id = o.user_id and p.share_location
  where d.user_id = auth.uid() and not d.flagged
    and case
      when d.place_id is not null and o.place_id is not null then d.place_id = o.place_id
      else coalesce(d.location_accuracy_m, 0) <= 200 and coalesce(o.location_accuracy_m, 0) <= 200
        and public.st_dwithin(d.location, o.location, 100)
    end;
$$;

revoke execute on function group_out_now(uuid), my_drinking_buddies() from public, anon, authenticated;
grant execute on function group_out_now(uuid), my_drinking_buddies() to authenticated;

commit;
