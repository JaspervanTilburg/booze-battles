-- List every group member on the leaderboard, including those without drinks.
create or replace view leaderboard with (security_invoker = true) as
select m.group_id, m.user_id, p.display_name, p.avatar_url,
       count(d.id) as drink_count,
       coalesce(sum(d.volume_ml), 0) as total_ml,
       round(coalesce(sum(d.alcohol_grams), 0), 1) as total_alcohol_g,
       rank() over (partition by m.group_id order by coalesce(sum(d.alcohol_grams), 0) desc) as rank
from group_members m
join profiles p on p.id = m.user_id
left join drinks d on d.group_id = m.group_id and d.user_id = m.user_id and not d.flagged
group by m.group_id, m.user_id, p.display_name, p.avatar_url;
