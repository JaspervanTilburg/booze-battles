-- Where a drink was had: a confirmed bar, and the city and country.
-- None of the new columns on drinks are granted, so clients can write them but not read them (see 0007).
begin;

-- Bars and restaurants from OpenStreetMap. Only the server reads and writes this table.
create table places (
  id uuid primary key default gen_random_uuid(),
  osm_type text not null check (osm_type in ('N','W','R')),
  osm_id bigint not null,
  name text not null,
  kind text not null, -- OpenStreetMap amenity: bar, pub, cafe, ...
  city text,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  location geography(point, 4326) not null,
  created_at timestamptz not null default now(),
  unique (osm_type, osm_id)
);
alter table places enable row level security; -- no policies on purpose
revoke all on places from anon, authenticated;
grant select, insert, update on places to service_role;

alter table drinks
  add column location_accuracy_m integer check (location_accuracy_m >= 0),
  add column city text check (length(city) <= 100),
  add column country_code text check (country_code ~ '^[A-Z]{2}$'),
  add column place_id uuid references places(id) on delete set null;
create index drinks_place on drinks (place_id) where place_id is not null;

create or replace function delete_my_location_history() returns integer
language plpgsql security definer set search_path = '' as $$
declare cleared integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.drink_companions c
  where c.companion_id = auth.uid()
     or c.drink_id in (select d.id from public.drinks d where d.user_id = auth.uid());
  update public.drinks
  set location = null, location_accuracy_m = null, city = null, country_code = null, place_id = null
  where user_id = auth.uid()
    and (location is not null or city is not null or country_code is not null or place_id is not null);
  get diagnostics cleared = row_count;
  return cleared;
end $$;

-- For scripts/backfill-cities.mjs: drinks whose city was never looked up, or whose lookup failed.
create function drinks_without_city() returns table (id uuid, lat double precision, lng double precision)
language sql stable security definer set search_path = '' as $$
  select d.id, public.st_y(d.location::public.geometry), public.st_x(d.location::public.geometry)
  from public.drinks d
  where d.location is not null and d.country_code is null
  order by d.taken_at desc;
$$;

-- Skips drinks whose location was deleted in the meantime.
create function set_drink_city(drink uuid, new_city text, new_country_code text) returns void
language sql security definer set search_path = '' as $$
  update public.drinks set city = new_city, country_code = new_country_code
  where id = drink and location is not null and country_code is null;
$$;
revoke execute on function drinks_without_city(), set_drink_city(uuid, text, text) from public, anon, authenticated;
grant execute on function drinks_without_city(), set_drink_city(uuid, text, text) to service_role;

commit;
