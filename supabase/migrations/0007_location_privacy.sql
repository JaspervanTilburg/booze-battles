-- Location sharing is on by default, and exact coordinates are no longer readable through the API.
begin;

-- The app never offered this setting, so an existing "false" was never anyone's choice.
alter table profiles alter column share_location set default true;
update profiles set share_location = true where not share_location;

-- Groupmates may read each other's drinks, but not where they were. A column grant only works
-- without a table-wide grant. New columns on drinks stay unreadable until they are granted here.
revoke select on drinks from anon, authenticated;
grant select (id, user_id, group_id, image_path, image_hash, name, category, volume_ml, abv_pct,
              alcohol_grams, confidence, ai_raw, taken_at, created_at, flagged) on drinks to authenticated;

-- Companion detection ignored the uploader's own setting and only credited whoever logged second.
-- The app does not use it. Buddies will be calculated on request, so stop recording and exposing pairs.
drop trigger drinks_companions on drinks;
drop function detect_companions();
revoke select on drink_companions, buddy_stats from anon, authenticated;

-- Removes where you drank, not the drinks themselves. Returns the number of drinks changed.
create function delete_my_location_history() returns integer
language plpgsql security definer set search_path = '' as $$
declare cleared integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from public.drink_companions c
  where c.companion_id = auth.uid()
     or c.drink_id in (select d.id from public.drinks d where d.user_id = auth.uid());
  update public.drinks set location = null where user_id = auth.uid() and location is not null;
  get diagnostics cleared = row_count;
  return cleared;
end $$;
revoke execute on function delete_my_location_history() from public, anon, authenticated;
grant execute on function delete_my_location_history() to authenticated;

commit;
