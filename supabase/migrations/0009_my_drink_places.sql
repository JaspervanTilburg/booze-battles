-- Where the caller's own drinks were had. Location columns are not readable directly (see 0007).
create function my_drink_places()
returns table (drink_id uuid, place_id uuid, place_name text, city text, country_code text)
language sql stable security definer set search_path = '' as $$
  select d.id, p.id, p.name, d.city, d.country_code
  from public.drinks d
  left join public.places p on p.id = d.place_id
  where d.user_id = auth.uid() and (d.city is not null or d.country_code is not null or d.place_id is not null);
$$;
revoke execute on function my_drink_places() from public, anon, authenticated;
grant execute on function my_drink_places() to authenticated;
