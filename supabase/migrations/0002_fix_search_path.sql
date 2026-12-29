-- For databases that already ran 0001 before it was fixed.
-- Supabase Auth runs the signup trigger with search_path=auth, so unqualified
-- `profiles` failed with "Database error saving new user".
alter function handle_new_user() set search_path = public;
alter function detect_companions() set search_path = public;
alter function join_group(text) set search_path = public;
alter function create_group(text) set search_path = public;
alter function is_member(uuid) set search_path = public;
alter table groups alter column invite_code
  set default substr(replace(gen_random_uuid()::text,'-',''),1,12);
