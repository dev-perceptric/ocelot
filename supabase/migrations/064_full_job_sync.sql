-- Reading job boards in full without doing the same work twice (docs/m15-full-job-sync.md).

-- feed_hash: the fingerprint of a board's feed at the last sync. The same one again means nothing changed.
-- refused: jobs on the board that aren't for Ocelot (a place it doesn't cover, or no job data on the page), so their
-- pages aren't opened again at every sync.
alter table public.job_sources add column feed_hash text;
alter table public.job_sources add column refused text[] not null default '{}';

-- p_skip: job board systems that asked Ocelot to slow down. Their boards would fill the whole list otherwise.
drop function public.due_sources(int, timestamptz);
create function public.due_sources(p_limit int default 10, p_now timestamptz default now(), p_skip text[] default '{}')
returns setof public.job_sources
language sql stable security definer set search_path = public as $$
  select * from job_sources
  where active and (last_synced_at is null or last_synced_at < p_now - make_interval(hours => sync_hours))
    and provider <> all(p_skip)
  order by last_synced_at nulls first
  limit p_limit
$$;
revoke execute on function public.due_sources(int, timestamptz, text[]) from public, anon, authenticated;
grant execute on function public.due_sources(int, timestamptz, text[]) to service_role;

drop function public.due_candidates(int, timestamptz);
create function public.due_candidates(p_limit int default 40, p_now timestamptz default now(), p_skip text[] default '{}')
returns setof public.board_candidates
language sql stable security definer set search_path = public as $$
  select * from board_candidates
  where not skip and source_id is null
    and (checked_at is null or checked_at < p_now - case when found_by = 'crawl' then interval '30 days' else interval '7 days' end)
    and (provider is null or provider <> all(p_skip))
  order by checked_at nulls first, found_by = 'crawl', (provider is null), slug
  limit p_limit
$$;
revoke execute on function public.due_candidates(int, timestamptz, text[]) from public, anon, authenticated;
grant execute on function public.due_candidates(int, timestamptz, text[]) to service_role;

-- Workable slows visitors down soon, and until now "slow down" was taken for "no board here", which put a board off for
-- a month. Look at the ones not found yet again.
update public.board_candidates set checked_at = null where provider = 'workable' and source_id is null and not skip;

-- Room for more jobs (was 300,000). Measured in 2 GB of memory with real job text: docs/m15-full-job-sync.md.
update public.app_settings set max_imported_jobs = 500000 where max_imported_jobs < 500000;
