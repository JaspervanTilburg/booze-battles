-- Groupmates' uploads of the last day, for the map. Same sharing and membership rules as group_out_now.
-- A confirmed bar gets its own position. Anything else is moved to the center of a fixed grid cell of about
-- 1.1 km, here in the database, so the exact position never leaves it. The grid is fixed on purpose: random
-- noise could be averaged away over several uploads from the same address.
create function group_map(gid uuid)
returns table (drink_id uuid, user_id uuid, display_name text, drink_name text, image_path text, minutes_ago integer,
               place_id uuid, place_name text, city text, lat double precision, lng double precision)
language sql stable security definer set search_path = '' as $$
  select d.id, d.user_id, p.display_name, d.name, d.image_path,
         floor(extract(epoch from now() - d.taken_at) / 60)::integer,
         pl.id, pl.name, d.city,
         case when pl.id is null then cell.lat else public.st_y(pl.location::public.geometry) end,
         case when pl.id is null then (floor(raw.lng / cell.width) + 0.5) * cell.width
              else public.st_x(pl.location::public.geometry) end
  from public.drinks d
  join public.group_members m on m.group_id = d.group_id and m.user_id = d.user_id
  join public.profiles p on p.id = d.user_id and p.share_location
  left join public.places pl on pl.id = d.place_id
  cross join lateral (
    select public.st_y(d.location::public.geometry) as lat, public.st_x(d.location::public.geometry) as lng
  ) raw
  cross join lateral (
    -- A degree of longitude shrinks towards the poles, so the cells get wider to stay about as wide as high.
    select c.lat, 0.01 / greatest(cos(radians(c.lat)), 0.01) as width
    from (select (floor(raw.lat / 0.01) + 0.5) * 0.01 as lat) c
  ) cell
  where d.group_id = gid and public.is_member(gid) and d.user_id <> auth.uid() and not d.flagged
    and d.taken_at between now() - interval '24 hours' and now()
    -- Without a bar, a position that is off by more than the circle would be misleading.
    and (pl.id is not null or (d.location is not null and coalesce(d.location_accuracy_m, 0) <= 1000))
  order by d.taken_at desc
  limit 200;
$$;
revoke execute on function group_map(uuid) from public, anon, authenticated;
grant execute on function group_map(uuid) to authenticated;
