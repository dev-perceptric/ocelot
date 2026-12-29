-- A board that was interrupted waits its turn again (docs/m17-two-million-jobs.md, step 1).
--
-- When a system says "slow down" in the middle of a board, that board kept its place at the front of its lane. A big
-- board needs hundreds of requests, so it was started again and again and nothing behind it was read: on 28 December
-- 2026, 4,083 Workday boards had never been looked at. Now the time of the interruption counts as its last turn.
alter table public.job_sources add column delayed_at timestamptz;
alter table public.board_candidates add column delayed_at timestamptz;
comment on column public.job_sources.delayed_at is 'When reading this board was last cut short by "slow down". Empty after a full read.';
comment on column public.board_candidates.delayed_at is 'When looking at this board was last cut short by "slow down". Empty after a full look.';

-- As in 075_board_lanes.sql, with interrupted boards placed by when that happened. They're still due.
create or replace function public.due_sources(p_limit int default 10, p_now timestamptz default now(), p_skip text[] default '{}')
returns setof public.job_sources
language sql stable security definer set search_path = public as $$
  select s.* from job_sources s join (
    select id, row_number() over (partition by lane order by coalesce(delayed_at, last_synced_at) nulls first, id) turn
    from (select id, last_synced_at, delayed_at, board_lane(provider, board) lane from job_sources
          where active and (last_synced_at is null or last_synced_at < p_now - make_interval(hours => sync_hours))) d
    where lane <> all(p_skip)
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
    where lane <> all(p_skip)
  ) t on t.slug = c.slug
  order by (c.checked_at is null) desc, t.turn, c.found_by = 'crawl', c.slug
  limit p_limit
$$;
