-- "permission denied for table ..." means the API roles lack table privileges
-- (RLS is a separate layer on top). Grant what the app needs; RLS still restricts rows.
grant usage on schema public to authenticated, service_role;

grant select on profiles, groups, group_members, drink_companions to authenticated;
grant update (display_name, avatar_url, share_location) on profiles to authenticated;
grant select, insert, delete on drinks to authenticated;
grant update (flagged) on drinks to authenticated;
grant select on leaderboard, category_stats, buddy_stats to authenticated;

grant execute on function create_group(text), join_group(text) to authenticated;

-- Server-side (service role) access for rate limiting
grant all on ai_usage to service_role;
grant usage, select on all sequences in schema public to service_role;
