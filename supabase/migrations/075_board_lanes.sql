-- Job boards take turns by system (docs/m17-two-million-jobs.md, step 1).
--
-- Both lists were read in one order: never-read boards first, then by name. Names of boards found in the web crawl
-- start with their system's two letters, so Workday ("wd-") and Workable ("wk-") waited behind every other system, and
-- on 23 December 2026 10,530 boards had never been looked at. Now each system's boards form a lane, and the lists take
-- the first of every lane, then the second, and so on.

-- The queue a board's requests wait in: src/lib/ats/lanes.ts (laneOf) names the same ones. Workday's data centers and
-- Oracle's regions are paced apart. A name with no known board yet is in the lane "names".
create function public.board_lane(p_provider text, p_board text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case p_provider
    when 'workday' then 'workday:' || lower(split_part(p_board, '.', 2))
    when 'oracle' then 'oracle:' || lower(coalesce(substring(p_board from '\.fa\.([A-Za-z0-9-]+)\.'), ''))
    else coalesce(p_provider, 'names') end
$$;
revoke execute on function public.board_lane(text, text) from public, anon, authenticated;
grant execute on function public.board_lane(text, text) to service_role;

-- p_skip: lanes to leave out (a system that asked Ocelot to slow down, or one with boards still waiting).
create or replace function public.due_sources(p_limit int default 10, p_now timestamptz default now(), p_skip text[] default '{}')
returns setof public.job_sources
language sql stable security definer set search_path = public as $$
  select s.* from job_sources s join (
    select id, row_number() over (partition by lane order by last_synced_at nulls first, id) turn
    from (select id, last_synced_at, board_lane(provider, board) lane from job_sources
          where active and (last_synced_at is null or last_synced_at < p_now - make_interval(hours => sync_hours))) d
    where lane <> all(p_skip)
  ) t on t.id = s.id
  order by t.turn, s.last_synced_at nulls first
  limit p_limit
$$;

-- Names and boards to look at: never looked at first, names from the list before boards from the crawl, then a week
-- after the last look for names and a month after for the crawl.
create or replace function public.due_candidates(p_limit int default 40, p_now timestamptz default now(), p_skip text[] default '{}')
returns setof public.board_candidates
language sql stable security definer set search_path = public as $$
  select c.* from board_candidates c join (
    select slug, row_number() over (partition by lane, checked_at is null order by checked_at nulls first, found_by = 'crawl', slug) turn
    from (select slug, checked_at, found_by, board_lane(provider, board) lane from board_candidates
          where not skip and source_id is null
            and (checked_at is null or checked_at < p_now - case when found_by = 'crawl' then interval '30 days' else interval '7 days' end)) d
    where lane <> all(p_skip)
  ) t on t.slug = c.slug
  order by (c.checked_at is null) desc, t.turn, c.found_by = 'crawl', c.slug
  limit p_limit
$$;
