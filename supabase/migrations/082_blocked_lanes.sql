-- Systems that turn Ocelot away with a security check (docs/job-boards.md, "Workday's security check").
--
-- On 29 December 2026, Workday's wd1, wd3 and wd5 were found to answer with Cloudflare's "Security Check" page, which
-- only a browser gets past. It comes with code 429, so it was read as "slow down" and tried again all day. A lane
-- (board_lane, 075_board_lanes.sql) that answers this way is now saved here and left alone for a week. Then its next
-- boards show whether it has opened up. Kept in the database, so a deploy doesn't start the tries over.
create table public.blocked_lanes (
  lane text primary key,
  blocked_at timestamptz not null default now()
);
alter table public.blocked_lanes enable row level security;
revoke all on public.blocked_lanes from public, anon, authenticated;
grant all on public.blocked_lanes to service_role;
comment on table public.blocked_lanes is 'Job board systems that answered with a security check, and when. Left alone for 7 days.';

create function public.lanes_blocked(p_now timestamptz default now()) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(lane), '{}') from blocked_lanes where blocked_at > p_now - interval '7 days'
$$;
revoke execute on function public.lanes_blocked(timestamptz) from public, anon, authenticated;
grant execute on function public.lanes_blocked(timestamptz) to service_role;

-- For Admin: each blocked lane, with the listed boards that wait behind it.
create function public.blocked_boards(p_now timestamptz default now())
returns table (lane text, blocked_at timestamptz, waiting bigint)
language sql stable security definer set search_path = public as $$
  select b.lane, b.blocked_at,
    (select count(*) from board_candidates c where not c.skip and c.source_id is null and board_lane(c.provider, c.board) = b.lane)
  from blocked_lanes b where b.lane = any (lanes_blocked(p_now)) order by b.lane
$$;
revoke execute on function public.blocked_boards(timestamptz) from public, anon, authenticated;
grant execute on function public.blocked_boards(timestamptz) to service_role;

-- As in 081_delayed_boards.sql, without the blocked lanes.
create or replace function public.due_sources(p_limit int default 10, p_now timestamptz default now(), p_skip text[] default '{}')
returns setof public.job_sources
language sql stable security definer set search_path = public as $$
  select s.* from job_sources s join (
    select id, row_number() over (partition by lane order by coalesce(delayed_at, last_synced_at) nulls first, id) turn
    from (select id, last_synced_at, delayed_at, board_lane(provider, board) lane from job_sources
          where active and (last_synced_at is null or last_synced_at < p_now - make_interval(hours => sync_hours))) d
    where lane <> all(p_skip) and lane <> all((select lanes_blocked(p_now))::text[])
  ) t on t.id = s.id
  order by t.turn, coalesce(s.delayed_at, s.last_synced_at) nulls first
  limit p_limit
$$;

create or replace function public.due_candidates(p_limit int default 40, p_now timestamptz default now(), p_skip text[] default '{}')
returns setof public.board_candidates
language sql stable security definer set search_path = public as $$
  select c.* from board_candidates c join (
    select slug, row_number() over (partition by lane, checked_at is null order by coalesce(delayed_at, checked_at) nulls first, found_by = 'crawl', slug) turn
    from (select slug, checked_at, delayed_at, found_by, board_lane(provider, board) lane from board_candidates
          where not skip and source_id is null
            and (checked_at is null or checked_at < p_now - case when found_by = 'crawl' then interval '30 days' else interval '7 days' end)) d
    where lane <> all(p_skip) and lane <> all((select lanes_blocked(p_now))::text[])
  ) t on t.slug = c.slug
  order by (c.checked_at is null) desc, t.turn, c.found_by = 'crawl', c.slug
  limit p_limit
$$;
