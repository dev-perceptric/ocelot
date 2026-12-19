-- Search for 300,000 jobs on the same 2 GB database (deploy/README.md, "Server size").
--
-- At about 100,000 jobs the database API fell over (December 2026): search, the sitemap's job list, the hourly check
-- of shown copies and job board inserts all ran past their time limits. Each of them read every live job, the whole
-- wide row with its description, and sorted all of them, on every call. Now:
--   * private.search_rows keeps one short row for each job search shows (the shown copy of a live job), with only
--     the fields search filters and sorts on. A trigger keeps it in step with jobs. Reading it is about a twentieth of
--     reading jobs. The word index moves there too, so jobs no longer keep their own copy of it.
--   * search_jobs finds a page without sorting every match. For the usual order (promoted first, then companies taking
--     turns) it counts each company's matches, works out which companies' first, second... job land on the page, and
--     reads only those. "Newest first" reads the newest matches from an index. The order is the same as before, except
--     that "newest first" no longer puts companies in turns among jobs posted at the very same moment.
--   * sitemap_jobs takes the last job of the previous part (keyset paging), so each call reads 1,000 rows from an
--     index instead of every live job.
--   * The hourly refresh_shown checks only the groups that can be wrong: a promotion that ended since the last check,
--     or a group without exactly one shown copy. A new job that is the only copy is marked shown as it is added.
--   * Imported jobs may grow to 300,000 (was 100,000).

-- ---------- The short rows search reads ----------
create schema if not exists private;
revoke all on schema private from public;

create table private.search_rows (
  id uuid primary key references public.jobs(id) on delete cascade,
  org_id uuid not null,
  slug text not null,
  title text not null,
  search tsvector not null,
  published_at timestamptz not null,
  featured_until timestamptz,
  workplace text,
  eligible_countries text[] not null,
  office_places text[] not null,
  office_regions text[] not null,
  category text,
  role text,
  seniority text,
  employment_type text,
  salary_min numeric,
  salary_max numeric,
  salary_currency text,
  salary_period text
);
alter table private.search_rows enable row level security;
revoke all on private.search_rows from public;

-- Puts one job's short row in step with the job: there when search shows the job, gone otherwise. Reads the job as it
-- is now, since another trigger may have changed it (its shown copy) after the change that called this.
create or replace function private.sync_search_row(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype;
begin
  select * into j from public.jobs where id = p_id;
  if found and j.status = 'published' and j.shown and j.published_at is not null then
    insert into private.search_rows as s (id, org_id, slug, title, search, published_at, featured_until, workplace,
      eligible_countries, office_places, office_regions, category, role, seniority, employment_type, salary_min,
      salary_max, salary_currency, salary_period)
    values (j.id, j.org_id, j.slug, j.title,
      setweight(to_tsvector('simple', coalesce(j.title, '')), 'A') || setweight(to_tsvector('simple', coalesce(j.category, '')), 'B')
        || setweight(to_tsvector('simple', coalesce(j.description, '')), 'C'),
      j.published_at, j.featured_until, j.workplace, j.eligible_countries, j.office_places, j.office_regions, j.category,
      j.role, j.seniority, j.employment_type, j.salary_min, j.salary_max, j.salary_currency, j.salary_period)
    on conflict (id) do update set org_id = excluded.org_id, slug = excluded.slug, title = excluded.title,
      search = excluded.search, published_at = excluded.published_at, featured_until = excluded.featured_until,
      workplace = excluded.workplace, eligible_countries = excluded.eligible_countries,
      office_places = excluded.office_places, office_regions = excluded.office_regions, category = excluded.category,
      role = excluded.role, seniority = excluded.seniority, employment_type = excluded.employment_type,
      salary_min = excluded.salary_min, salary_max = excluded.salary_max, salary_currency = excluded.salary_currency,
      salary_period = excluded.salary_period;
  else
    delete from private.search_rows where id = p_id;
  end if;
end $$;
revoke execute on function private.sync_search_row(uuid) from public;

create or replace function public.jobs_search_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform private.sync_search_row(new.id);
  return null;
end $$;
revoke execute on function public.jobs_search_row() from public, anon, authenticated;

-- Named to run after jobs_refresh_shown_*, which can change the shown copy first.
create trigger jobs_search_row_insert after insert on public.jobs for each row execute function public.jobs_search_row();
create trigger jobs_search_row_update after update on public.jobs for each row
  when ((old.status, old.shown, old.published_at, old.featured_until, old.org_id, old.slug, old.title, old.category,
    old.description, old.workplace, old.eligible_countries, old.office_places, old.office_regions, old.role,
    old.seniority, old.employment_type, old.salary_min, old.salary_max, old.salary_currency, old.salary_period)
    is distinct from (new.status, new.shown, new.published_at, new.featured_until, new.org_id, new.slug, new.title,
    new.category, new.description, new.workplace, new.eligible_countries, new.office_places, new.office_regions,
    new.role, new.seniority, new.employment_type, new.salary_min, new.salary_max, new.salary_currency, new.salary_period))
  execute function public.jobs_search_row();

-- jobs.search (the words of each job, kept on every copy) moves to the short rows: search was its only reader.
drop index if exists public.jobs_search;
alter table public.jobs drop column search;
-- Read by nothing now: titles are searched in the short rows, and the shown copies are found through them.
drop index if exists public.jobs_title_trgm;
drop index if exists public.jobs_shown_live;
drop index if exists public.jobs_live_dupe;

insert into private.search_rows (id, org_id, slug, title, search, published_at, featured_until, workplace,
  eligible_countries, office_places, office_regions, category, role, seniority, employment_type, salary_min,
  salary_max, salary_currency, salary_period)
select id, org_id, slug, title,
  setweight(to_tsvector('simple', coalesce(title, '')), 'A') || setweight(to_tsvector('simple', coalesce(category, '')), 'B')
    || setweight(to_tsvector('simple', coalesce(description, '')), 'C'),
  published_at, featured_until, workplace, eligible_countries, office_places, office_regions, category, role,
  seniority, employment_type, salary_min, salary_max, salary_currency, salary_period
from public.jobs where status = 'published' and shown and published_at is not null;

create index search_rows_org on private.search_rows (org_id, published_at desc);
create index search_rows_new on private.search_rows (published_at desc, slug desc);
create index search_rows_words on private.search_rows using gin (search);
create index search_rows_promoted on private.search_rows (featured_until) where featured_until is not null;
do $$
declare s text := (select extnamespace::regnamespace::text from pg_extension where extname = 'pg_trgm');
begin
  execute format('create index search_rows_title on private.search_rows using gin (title %I.gin_trgm_ops)', s);
end $$;
-- No word statistics: with them, Postgres reads a common word ("engineer") by unpacking every row's words instead of
-- using the word index, which is several times slower here.
alter table private.search_rows alter column search set statistics 0;
analyze private.search_rows;

-- ---------- Shown copies ----------
-- The hourly pass remembers when it last ran, to find promotions that ended since.
alter table public.app_settings add column shown_checked_at timestamptz;

-- A new live job with no other live copy is the shown copy: set as it is added, so the row isn't written twice.
-- Runs after jobs_x_dupe_key, which sets the group. As the owner: it has to see other companies' copies.
create or replace function public.jobs_first_shown() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'published' and new.dupe_key is not null then
    new.shown := not exists (select 1 from jobs where dupe_key = new.dupe_key and status = 'published');
  end if;
  return new;
end $$;
revoke execute on function public.jobs_first_shown() from public, anon, authenticated;
create trigger jobs_y_first_shown before insert on public.jobs for each row execute function public.jobs_first_shown();

create or replace function public.jobs_refresh_shown() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Shown as it was added (jobs_first_shown): the only copy, nothing to compare.
  if tg_op = 'INSERT' and new.shown then return null; end if;
  declare keys text[] := array_remove(array[new.dupe_key, case when tg_op = 'UPDATE' then old.dupe_key end], null);
  begin
    if cardinality(keys) > 0 then perform refresh_shown(keys); end if;
  end;
  return null;
end $$;

-- Finds a closed job still marked shown (jobs_keep_shown clears it, so this stays empty) without reading every job.
create index if not exists jobs_shown_closed on public.jobs (id) where shown and status <> 'published';
-- The hourly pass reads these instead of every job: promotions, and each group with its shown flags.
create index if not exists jobs_promoted on public.jobs (featured_until) where status = 'published' and featured_until is not null;
create index if not exists jobs_dupe_key_shown on public.jobs (dupe_key) include (shown) where status = 'published';
drop index if exists public.jobs_dupe_key;

-- Same order as before: promoted, then posted on Ocelot, then newest, then the one with the most text. With groups,
-- only those. Without, the hourly pass: the groups where a promotion ended since the last pass, and any group that
-- doesn't have exactly one shown copy (two copies added at the same moment), a thousand groups at a time.
create or replace function public.refresh_shown(p_keys text[] default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  keys text[];
  since timestamptz;
begin
  if p_keys is not null then
    with ranked as (
      select id, row_number() over (partition by dupe_key
          order by (featured_until is not null and featured_until > now()) desc, (source <> 'ats') desc,
            published_at desc nulls last, length(description) desc, id) = 1 as want
      from jobs
      where status = 'published' and dupe_key = any(p_keys)
    )
    update jobs j set shown = r.want from ranked r where r.id = j.id and j.shown is distinct from r.want;
    return;
  end if;
  select shown_checked_at into since from app_settings where id;
  update app_settings set shown_checked_at = now() where id;
  update jobs set shown = false where shown and status <> 'published';
  keys := array(
    select dupe_key from jobs
    where status = 'published' and dupe_key is not null and featured_until is not null and featured_until <= now()
      and (since is null or featured_until > since - interval '1 hour')
    union
    select dupe_key from jobs
    where status = 'published' and dupe_key is not null
    group by dupe_key
    having count(*) filter (where shown) <> 1);
  for i in 0 .. (coalesce(cardinality(keys), 0) - 1) / 1000 loop
    perform refresh_shown(keys[i * 1000 + 1 : i * 1000 + 1000]);
  end loop;
end $$;
revoke execute on function public.refresh_shown(text[]) from public, anon, authenticated;
grant execute on function public.refresh_shown(text[]) to service_role;

-- ---------- Search ----------
-- The jobs a search matches, as a short row each. Kept plain (no owner rights or settings, full names) so Postgres can
-- fold it into the query that calls it. Only the search functions below call it.
create or replace function private.matches(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns table (id uuid, org_id uuid, published_at timestamptz, featured boolean, rank real)
language sql stable as $$
  -- Matching the words, each way through its own index: the job's text, its title, its company's name.
  with hits as (
    select s.id from private.search_rows s where nullif(trim(coalesce(q, '')), '') is not null and s.search @@ websearch_to_tsquery('simple', nullif(trim(coalesce(q, '')), ''))
    union
    select s.id from private.search_rows s where nullif(trim(coalesce(q, '')), '') is not null and s.title ilike '%' || public.like_escape(nullif(trim(coalesce(q, '')), '')) || '%'
    union
    select s.id from public.orgs o join private.search_rows s on s.org_id = o.id
      where nullif(trim(coalesce(q, '')), '') is not null and o.name ilike '%' || public.like_escape(nullif(trim(coalesce(q, '')), '')) || '%'
  )
  select s.id, s.org_id, s.published_at, (s.featured_until is not null and s.featured_until > now()),
    -- A job whose title has the words comes first among a company's jobs and within each turn.
    (case when nullif(trim(coalesce(q, '')), '') is null then 0 else (s.title ilike '%' || public.like_escape(nullif(trim(coalesce(q, '')), '')) || '%')::int end)::real
  from private.search_rows s
  join public.orgs o on o.id = s.org_id and o.suspended_at is null
  where (nullif(trim(coalesce(q, '')), '') is null or s.id in (select id from hits))
    and (workplaces is null or cardinality(workplaces) = 0 or s.workplace = any(workplaces))
    and (country is null or s.eligible_countries @> array[country])
    and (city is null or s.office_places @> array[city])
    and (matches.category is null or s.category = matches.category)
    and (matches.role is null or s.role = matches.role)
    and (seniorities is null or cardinality(seniorities) = 0 or s.seniority = any(seniorities))
    and (types is null or cardinality(types) = 0 or s.employment_type = any(types))
    and (not pay_only or s.salary_min is not null or s.salary_max is not null)
    and (matches.company is null or o.slug = matches.company)
    -- A state or province: offices there, plus remote jobs open to the whole country.
    and (matches.region is null or s.office_regions @> array[matches.region]
         or (s.workplace = 'remote' and cardinality(s.office_regions) = 0 and s.eligible_countries @> array[left(matches.region, 2)]))
    and (posted_days is null or s.published_at > now() - make_interval(days => posted_days))
    and (min_pay is null or (s.salary_period = 'year' and coalesce(s.salary_max, s.salary_min) >= min_pay))
    and (not coalesce(no_agency, false) or o.agency_id is null)
    and (matches.agency is null or exists (
      select 1 from public.agencies a where a.id = o.agency_id and a.slug = matches.agency and a.suspended_at is null))
    and (matches.industry is null or o.industry = matches.industry)
    and (countries is null or cardinality(countries) = 0 or s.eligible_countries && countries)
    and (categories is null or cardinality(categories) = 0 or s.category = any(categories))
    and (matches.since is null or s.published_at > matches.since)
$$;
revoke execute on function private.matches(text, text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text, text[], text[], timestamptz) from public;

-- Kept for anything that still calls it: the same rows, through the short rows.
create or replace function public.search_matches(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns table (id uuid, org_id uuid, published_at timestamptz, featured boolean, rank real)
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
begin
  return query select * from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only,
    posted_days, min_pay, company, region, no_agency, agency, industry, countries, categories, since);
end $$;

-- One page of a search (all of it when p_limit is null), in order: promoted first, then companies taking turns (each
-- company's best job, then each one's second...), best match, a daily mix between companies, newest. Or, with
-- sort 'new': promoted first, then newest. Only the page's jobs are read in full.
--
-- The usual order without sorting every match: say company A has 3 matches and B has 1. Turn 1 holds A's and B's
-- first jobs, turn 2 only A's second, turn 3 A's third. So from each company's count alone we know where each turn
-- starts, which turns the page reaches and which companies are in them (in turn, title matches first, then the daily
-- mix). Then only those companies' jobs are read to find their first, second... job. Promoted jobs come first and
-- leave a gap in their company's turn, which is taken out.
--
-- The search functions plan each call with its own values (force_custom_plan). Planned for any values, the "is null
-- or" filters can't use the right indexes and the row estimates go far off. Just-in-time compiling is off: on these
-- plans it took over a second, longer than the search itself.
create or replace function public.search_jobs(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  sort text default 'best', company text default null, region text default null,
  p_limit int default null, p_offset int default 0, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns setof public.jobs
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
declare
  v_off bigint := greatest(coalesce(p_offset, 0), 0);
  v_lim bigint := greatest(coalesce(p_limit, 0), 0);
  ids uuid[];
  fids uuid[];
  more uuid[];
begin
  if p_limit is null then
    -- Everything (saved-search alerts): sort all matches.
    ids := array(
      with r as (
        select m.*, row_number() over (partition by m.org_id order by m.rank desc, m.published_at desc nulls last, m.id) as turn
        from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
      )
      select r.id from r
      order by r.featured desc,
        case when search_jobs.sort = 'new' then r.published_at end desc nulls last,
        -- Newest first doesn't take turns between companies, the same as the paged path below.
        case when search_jobs.sort = 'new' then 0 else r.turn end, r.rank desc, md5(r.org_id::text || current_date::text), r.published_at desc nulls last, r.id
      offset v_off);
  elsif search_jobs.sort = 'new' then
    -- Promoted first (few), then the newest matches, read from the index by date.
    fids := array(
      select m.id
      from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
      where m.featured
      order by m.published_at desc, m.rank desc, md5(m.org_id::text || current_date::text), m.id);
    ids := fids[v_off + 1 : v_off + v_lim];
    if cardinality(ids) < v_lim then
      ids := ids || array(
        select m.id
        from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
        where not m.featured
        order by m.published_at desc, m.rank desc, md5(m.org_id::text || current_date::text), m.id
        limit v_lim - cardinality(ids) offset greatest(v_off - cardinality(fids), 0));
    end if;
  else
    -- Usual order, no words, many matches: the page is in turn 1 (each company's newest job), as long as the
    -- offset is smaller than the number of companies. Walk the companies in today's mix and take each one's newest
    -- match, skipping promoted ones (they come first). Under 5,000 matches, counting them all (below) is cheap anyway.
    if nullif(trim(coalesce(q, '')), '') is null and (select count(*) from (select 1
        from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m limit 5000) x) = 5000 then
      fids := array(
        select f.id from (
          select m.id, m.org_id, m.published_at,
            (select count(*) from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m2
              where m2.org_id = m.org_id and (m2.published_at > m.published_at or (m2.published_at = m.published_at and m2.id < m.id))) + 1 as turn
          from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
          where m.featured
        ) f
        order by f.turn, md5(f.org_id::text || current_date::text), f.published_at desc, f.id);
      ids := fids[v_off + 1 : v_off + v_lim];
      if cardinality(ids) < v_lim then
        more := array(
          select j.id
          from (select o.id, md5(o.id::text || current_date::text) as mix from orgs o where o.suspended_at is null order by 2) og
          cross join lateral (
            select m.id, m.featured
            from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
            where m.org_id = og.id
            order by m.published_at desc, m.id
            limit 1) j
          where not j.featured
          order by og.mix
          limit v_lim - cardinality(ids) offset greatest(v_off - cardinality(fids), 0));
        -- Fewer than asked: the page goes past turn 1, so count instead (below).
        ids := case when cardinality(more) = v_lim - cardinality(ids) then ids || more end;
      end if;
    end if;
  end if;
  if ids is null then
    ids := array(
      with m as materialized (
        select * from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only,
          posted_days, min_pay, company, region, no_agency, agency, industry, countries, categories, since)
      ),
      -- Each company: its matches, how many have the words in the title, and its place in today's mix.
      k as (
        select m.org_id, count(*) as c, count(*) filter (where m.rank > 0) as c1, md5(m.org_id::text || current_date::text) as mix
        from m group by m.org_id
      ),
      -- Promoted jobs, with their turn in their company, in order.
      fr as (
        select f.id, f.org_id, f.turn, f.rank,
          row_number() over (order by f.turn, f.rank desc, k.mix, f.published_at desc nulls last, f.id) - 1 as pos
        from (
          select m.*, row_number() over (partition by m.org_id order by m.rank desc, m.published_at desc nulls last, m.id) as turn
          from m where m.org_id in (select org_id from m where featured)
        ) f
        join k on k.org_id = f.org_id
        where f.featured
      ),
      nf as (select count(*) as n from fr),
      -- Turns come in runs of the same size: with counts 1, 1 and 3, turn 1 holds 3 jobs and turns 2 and 3 hold 1.
      -- s0 is how many jobs come before the run.
      runs as (
        select v, pv, n, coalesce(sum((v - pv) * n) over (order by v rows between unbounded preceding and 1 preceding), 0) as s0
        from (
          select h.v, coalesce(lag(h.v) over (order by h.v), 0) as pv, sum(h.cnt) over (order by h.v desc) as n
          from (select k.c as v, count(*) as cnt from k group by k.c) h
        ) x
      ),
      -- The part of the turns (a to b) that can hold the page, counting promoted jobs where their turn has them.
      win as (
        select greatest(v_off - nf.n, 0) as a,
          greatest(v_off - nf.n, 0) + v_lim - greatest(least(nf.n - v_off, v_lim), 0) as b,
          nf.n
        from nf
      ),
      lv as materialized (
        select t, runs.s0 + (t - 1 - runs.pv) * runs.n as start
        from runs, win,
          generate_series(greatest(runs.pv + 1, runs.pv + floor((win.a - runs.s0)::numeric / runs.n)::bigint + 1),
            least(runs.v, runs.pv + ceil((win.b + win.n - runs.s0)::numeric / runs.n)::bigint)) t
      ),
      slots as (
        select k.org_id, lv.t, lv.start + row_number() over (partition by lv.t order by (lv.t <= k.c1) desc, k.mix) - 1 as qpos
        from lv join k on k.c >= lv.t
      ),
      -- Where each promoted job's turn would have put it.
      fq as (
        select fr.org_id, fr.turn,
          (select runs.s0 + (fr.turn - 1 - runs.pv) * runs.n from runs where fr.turn > runs.pv and fr.turn <= runs.v)
          + (select count(*) from k where k.c >= fr.turn
               and ((fr.turn <= k.c1) and not (fr.turn <= kf.c1) or ((fr.turn <= k.c1) = (fr.turn <= kf.c1) and k.mix < kf.mix))) as qpos
        from fr join k kf on kf.org_id = fr.org_id
      ),
      want as (
        select p.org_id, p.t, p.rpos from (
          select s.org_id, s.t, s.qpos - (select count(*) from fq where fq.qpos < s.qpos) as rpos
          from slots s, win
          where s.qpos >= win.a and s.qpos < win.b + win.n
            and not exists (select 1 from fq where fq.org_id = s.org_id and fq.turn = s.t)
        ) p, win
        where p.rpos >= win.a and p.rpos < win.b
      ),
      -- The jobs in those turns: only the page's companies are read.
      x as (
        select m.id, m.org_id, row_number() over (partition by m.org_id order by m.rank desc, m.published_at desc nulls last, m.id) as t
        from m where m.org_id in (select org_id from want)
      ),
      page as (
        select fr.id, fr.pos as ord from fr where fr.pos >= v_off and fr.pos < v_off + v_lim
        union all
        select x.id, nf.n + w.rpos from want w join x on x.org_id = w.org_id and x.t = w.t, nf
      )
      select id from page order by ord);
  end if;
  return query select j.* from unnest(ids) with ordinality u(id, n) join jobs j on j.id = u.id order by u.n;
end $$;

-- How many jobs a search finds, without sorting or reading them.
create or replace function public.search_jobs_count(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns bigint
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
begin
  return (select count(*) from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only,
    posted_days, min_pay, company, region, no_agency, agency, industry, countries, categories, since));
end $$;

-- What a role and place page says about its jobs (037_seo_more.sql), from the short rows.
create or replace function public.search_summary(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null
) returns jsonb
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
begin
  return (
  with m as (
    select s.org_id, s.workplace, s.salary_currency,
      case when s.salary_period = 'year' then (coalesce(s.salary_min, s.salary_max) + coalesce(s.salary_max, s.salary_min)) / 2 end as mid
    from private.matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
      min_pay, company, region) x
    join private.search_rows s on s.id = x.id
  ),
  cur as (
    select salary_currency from m where mid is not null and salary_currency is not null
    group by salary_currency order by count(*) desc limit 1
  ),
  top as (
    select o.name, o.slug, count(*) as jobs from m join orgs o on o.id = m.org_id
    group by o.id order by count(*) desc, lower(o.name) limit 5
  )
  select jsonb_build_object(
    'jobs', (select count(*) from m),
    'remote', (select count(*) from m where workplace = 'remote'),
    'companies', (select count(distinct org_id) from m),
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'slug', slug, 'jobs', jobs)) from top), '[]'::jsonb),
    'pay_currency', (select salary_currency from cur),
    'pay_low', (select percentile_cont(0.25) within group (order by mid) from m where mid is not null and salary_currency = (select salary_currency from cur)),
    'pay_high', (select percentile_cont(0.75) within group (order by mid) from m where mid is not null and salary_currency = (select salary_currency from cur)),
    'pay_listed', (select count(*) from m where mid is not null and salary_currency = (select salary_currency from cur))
  ));
end $$;

-- ---------- Lists that count live jobs, from the short rows ----------
create or replace function public.hiring_companies(p_limit int default 500)
returns table (name text, slug text, logo_url text, jobs bigint)
language sql stable security definer set search_path = public as $$
  select o.name, o.slug, o.logo_url, count(*) as jobs
  from orgs o
  join private.search_rows s on s.org_id = o.id
  where o.suspended_at is null
  group by o.id
  order by jobs desc, lower(o.name)
  limit greatest(1, least(coalesce(p_limit, 5000), 5000))
$$;

create or replace function public.hiring_agencies()
returns table (name text, slug text, jobs bigint)
language sql stable security definer set search_path = public as $$
  select a.name, a.slug, count(*) as jobs
  from agencies a
  join orgs o on o.agency_id = a.id and o.suspended_at is null
  join private.search_rows s on s.org_id = o.id
  where a.suspended_at is null
  group by a.id
  order by jobs desc, lower(a.name)
$$;

create or replace function public.search_suggestions(p_q text)
returns table (kind text, label text, slug text, jobs bigint)
language sql stable security definer set search_path = public as $$
  (
    select 'title'::text, s.title, null::text, count(*)
    from private.search_rows s
    join orgs o on o.id = s.org_id and o.suspended_at is null
    where length(trim(coalesce(p_q, ''))) >= 2 and s.title ilike '%' || like_escape(trim(p_q)) || '%'
    group by s.title
    order by 4 desc, s.title
    limit 6
  )
  union all
  (
    select 'company'::text, o.name, o.slug, count(*)
    from orgs o
    join private.search_rows s on s.org_id = o.id
    where length(trim(coalesce(p_q, ''))) >= 2 and o.suspended_at is null
      and o.name ilike '%' || like_escape(trim(p_q)) || '%'
    group by o.id
    order by 4 desc, lower(o.name)
    limit 4
  )
$$;

create or replace function public.company_area_counts()
returns table (slug text, name text, area text, jobs int)
language sql stable security definer set search_path = public as $$
  select o.slug, o.name, a, count(*)::int
  from private.search_rows s
  join orgs o on o.id = s.org_id and o.suspended_at is null
  cross join lateral unnest(array['c:' || coalesce(s.category, 'other')]
    || case when s.role is not null then array['r:' || s.role] else '{}'::text[] end) a
  group by o.slug, o.name, a
  having count(*) >= 3
$$;

-- Same counts, from the short rows. Each job's areas, places and extras are listed beside it and counted in one pass
-- (joining three lists of every job took a third longer).
create or replace function public.refresh_seo_counts() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  -- "where true": the API's safe-update guard refuses a delete with no where clause.
  delete from seo_page_counts where true;
  insert into seo_page_counts (area, place, extra, jobs)
  with live as (
    select s.category, s.role, s.workplace, s.eligible_countries, s.office_regions, s.office_places, s.seniority,
      s.employment_type, case when s.salary_period = 'year' then coalesce(s.salary_max, s.salary_min) end as yearly
    from private.search_rows s join orgs o on o.id = s.org_id
    where o.suspended_at is null
  )
  select a, p, e, count(*)::int
  from live l
  cross join lateral unnest(array['all', 'c:' || coalesce(l.category, 'other')]
    || case when l.role is not null then array['r:' || l.role] else '{}'::text[] end) a
  cross join lateral unnest(array['all']
    || array(select 'country:' || c from unnest(l.eligible_countries) c)
    || array(select 'region:' || r from unnest(l.office_regions) r)
    || array(select 'city:' || c from unnest(l.office_places) c)
    || case when l.workplace = 'remote' then array['remote'] else '{}'::text[] end
    || case when l.workplace = 'remote' and cardinality(l.office_regions) = 0 then array(select 'remote-in:' || c from unnest(l.eligible_countries) c) else '{}'::text[] end) p
  cross join lateral unnest(array['']
    || case when l.seniority in ('entry', 'senior', 'lead', 'director') then array['level:' || l.seniority] else '{}'::text[] end
    || case when l.employment_type in ('part_time', 'contract', 'internship') then array['type:' || l.employment_type] else '{}'::text[] end
    || case when l.workplace in ('hybrid', 'on_site') then array['wp:' || l.workplace] else '{}'::text[] end
    || case when l.yearly >= 100000 then array['pay:100000'] else '{}'::text[] end
    || case when l.yearly >= 150000 then array['pay:150000'] else '{}'::text[] end) e
  group by a, p, e;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.refresh_seo_counts() from public, anon, authenticated;

-- ---------- Sitemap ----------
-- Live jobs for the sitemap, newest first, a part at a time: pass the last job of the previous part (its date and
-- address) to get the next. Each call reads only its part from an index.
drop function if exists public.sitemap_jobs();
create or replace function public.sitemap_jobs(p_after_at timestamptz default null, p_after_slug text default null, p_limit int default 1000)
returns table (slug text, published_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare n int := greatest(1, least(coalesce(p_limit, 1000), 1000));
begin
  if p_after_at is null then
    return query select s.slug, s.published_at from private.search_rows s
      join orgs o on o.id = s.org_id and o.suspended_at is null
      order by s.published_at desc, s.slug desc limit n;
  else
    return query select s.slug, s.published_at from private.search_rows s
      join orgs o on o.id = s.org_id and o.suspended_at is null
      where (s.published_at, s.slug) < (p_after_at, coalesce(p_after_slug, ''))
      order by s.published_at desc, s.slug desc limit n;
  end if;
end $$;

update public.app_settings set max_imported_jobs = 300000;

notify pgrst, 'reload schema';
