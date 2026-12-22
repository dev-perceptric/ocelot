-- Common words in search, at 1 million jobs and more (docs/m15-full-job-sync.md, "Common words").
--
-- "experience" is in 94 of 100 jobs. The word index finds them all in 0.15 s, but search then took 2.3 s more: it
-- listed the ids of every match to drop repeats, read every row again, compared every title, and copied all of it
-- aside to show 20 jobs. Now:
--   * private.words looks up only what the word index misses: jobs with the text in their title (a title match comes
--     first, so it's needed anyway) or in their company's name. The matches are then read once, straight from the index.
--   * A page of title matches is built from those alone. Each company's title match comes before any other company's
--     job, so with 7,000 companies that have "experience" in a title, the first 350 pages never read the other matches.
--   * Pages past those read each match once to find every company's newest, without copying them aside.
--   * "Newest first" works out the order of ties only for the jobs on the page.
-- The order of every page is the same as before.

-- ---------- Which jobs match ----------
-- The words of a search: jobs with the text in their title, and `extra`, the matches the word index doesn't have (the
-- text is part of a longer word in the title, or in the company's name).
--
-- The indexes are read one at a time on purpose. Asked for in one go, Postgres unpacks the word list of every match to
-- check it again, because the title index can only say "maybe" (14 s on 1 million jobs).
create or replace function private.words(q text, out titled uuid[], out extra uuid[])
language plpgsql stable set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
declare
  pat text := '%' || like_escape(trim(q)) || '%';
  maybe uuid[];
  have uuid[];
begin
  titled := array(select s.id from private.search_rows s where s.title ilike pat);
  maybe := titled || array(select s.id from orgs o join private.search_rows s on s.org_id = o.id where o.name ilike pat and s.title not ilike pat);
  extra := '{}';
  if cardinality(maybe) > 0 then
    -- "offset 0" keeps the word lookup by itself, on the word index.
    have := array(select w.id from (select s.id, s.id = any(maybe) as hit from private.search_rows s
      where s.search @@ websearch_to_tsquery('simple', trim(q)) offset 0) w where w.hit);
    extra := array(select unnest(maybe) except all select unnest(have));
  end if;
end $$;
revoke execute on function private.words(text) from public;

-- The jobs that pass the filters, as a short row each: private.listed from all jobs, private.worded from the ones that
-- have the words. Both are written here from one text, so their filters can't drift apart. Kept plain (no owner rights
-- or settings, full names) so Postgres can fold them into the query that calls them.
do $do$
declare
  filters text := $f$
  where (workplaces is null or cardinality(workplaces) = 0 or s.workplace = any(workplaces))
    and (country is null or s.eligible_countries @> array[country])
    and (city is null or s.office_places @> array[city])
    and (%1$I.category is null or s.category = %1$I.category)
    and (%1$I.role is null or s.role = %1$I.role)
    and (seniorities is null or cardinality(seniorities) = 0 or s.seniority = any(seniorities))
    and (types is null or cardinality(types) = 0 or s.employment_type = any(types))
    and (not pay_only or s.salary_min is not null or s.salary_max is not null)
    and (%1$I.company is null or o.slug = %1$I.company)
    -- A state or province: offices there, plus remote jobs open to the whole country.
    and (%1$I.region is null or s.office_regions @> array[%1$I.region]
         or (s.workplace = 'remote' and cardinality(s.office_regions) = 0 and s.eligible_countries @> array[left(%1$I.region, 2)]))
    and (posted_days is null or s.published_at > now() - make_interval(days => posted_days))
    and (min_pay is null or (s.salary_period = 'year' and coalesce(s.salary_max, s.salary_min) >= min_pay))
    and (not coalesce(no_agency, false) or o.agency_id is null)
    and (%1$I.agency is null or exists (
      select 1 from public.agencies a where a.id = o.agency_id and a.slug = %1$I.agency and a.suspended_at is null))
    and (%1$I.industry is null or o.industry = %1$I.industry)
    and (countries is null or cardinality(countries) = 0 or s.eligible_countries && countries)
    and (categories is null or cardinality(categories) = 0 or s.category = any(categories))
    and (%1$I.since is null or s.published_at > %1$I.since)
$f$;
  params text := 'workplaces text[], country text, city text, category text, role text, seniorities text[], types text[],
    pay_only boolean, posted_days int, min_pay int, company text, region text, no_agency boolean, agency text,
    industry text, countries text[], categories text[], since timestamptz';
  result text := 'returns table (id uuid, org_id uuid, published_at timestamptz, featured boolean, rank real,
    workplace text, currency text, yearly numeric) language sql stable';
  cols text := 'r.id, r.org_id, r.published_at, r.featured_until, r.workplace, r.eligible_countries, r.office_places,
      r.office_regions, r.category, r.role, r.seniority, r.employment_type, r.salary_min, r.salary_max, r.salary_currency, r.salary_period';
  pay text := 's.workplace, s.salary_currency,
    case when s.salary_period = ''year'' then (coalesce(s.salary_min, s.salary_max) + coalesce(s.salary_max, s.salary_min)) / 2 end';
begin
  execute format('create or replace function private.listed(%s) %s as $f$
  select s.id, s.org_id, s.published_at, (s.featured_until is not null and s.featured_until > now()), 0::real, %s
  from private.search_rows s
  join public.orgs o on o.id = s.org_id and o.suspended_at is null%s$f$', params, result, pay, format(filters, 'listed'));
  -- rank 1: the title has the words, so the job comes first among its company's jobs and within each turn.
  execute format('create or replace function private.worded(q text, titled uuid[], extra uuid[], %s) %s as $f$
  select s.id, s.org_id, s.published_at, (s.featured_until is not null and s.featured_until > now()), s.in_title::int::real, %s
  from (
    select * from (
      select %s, r.id = any(titled) as in_title
      from private.search_rows r where r.search @@ websearch_to_tsquery(''simple'', trim(q)) offset 0) w
    union all
    select * from (
      select %s, r.id = any(titled) as in_title
      from unnest(extra) e(id) join private.search_rows r on r.id = e.id offset 0) x
  ) s
  join public.orgs o on o.id = s.org_id and o.suspended_at is null%s$f$', params, result, pay, cols, cols, format(filters, 'worded'));
  -- Only the ones with the words in the title, without looking at any other text.
  execute format('create or replace function private.titled(q text, %s) %s as $f$
  select s.id, s.org_id, s.published_at, (s.featured_until is not null and s.featured_until > now()), 1::real, %s
  from (
    select %s from private.search_rows r
    where r.title ilike ''%%'' || public.like_escape(trim(q)) || ''%%'' offset 0) s
  join public.orgs o on o.id = s.org_id and o.suspended_at is null%s$f$', params, result, pay, cols, format(filters, 'titled'));
  -- Every match of a few companies: checks their jobs one by one, so keep the list short.
  execute format('create or replace function private.companies_matches(q text, orgs uuid[], %s) %s as $f$
  select s.id, s.org_id, s.published_at, (s.featured_until is not null and s.featured_until > now()), s.in_title::int::real, %s
  from (
    select %s, r.title ilike ''%%'' || public.like_escape(trim(q)) || ''%%'' as in_title
    from private.search_rows r
    where r.org_id = any(orgs) and (r.title ilike ''%%'' || public.like_escape(trim(q)) || ''%%''
      or r.search @@ websearch_to_tsquery(''simple'', trim(q))
      or exists (select 1 from public.orgs n where n.id = r.org_id and n.name ilike ''%%'' || public.like_escape(trim(q)) || ''%%'')) offset 0) s
  join public.orgs o on o.id = s.org_id and o.suspended_at is null%s$f$', params, result, pay, cols, format(filters, 'companies_matches'));
end $do$;
revoke execute on function private.listed(text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text, text[], text[], timestamptz) from public;
revoke execute on function private.worded(text, uuid[], uuid[], text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text, text[], text[], timestamptz) from public;
revoke execute on function private.titled(text, text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text, text[], text[], timestamptz) from public;
revoke execute on function private.companies_matches(text, uuid[], text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text, text[], text[], timestamptz) from public;

-- With words or without.
create or replace function private.found(q text, titled uuid[], extra uuid[],
  workplaces text[], country text, city text,
  category text, role text, seniorities text[], types text[],
  pay_only boolean, posted_days int, min_pay int,
  company text, region text, no_agency boolean, agency text,
  industry text, countries text[], categories text[], since timestamptz
) returns table (id uuid, org_id uuid, published_at timestamptz, featured boolean, rank real,
  workplace text, currency text, yearly numeric)
language sql stable as $$
  select * from private.listed(workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
    min_pay, company, region, no_agency, agency, industry, countries, categories, since) where q is null
  union all
  select * from private.worded(q, titled, extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
    min_pay, company, region, no_agency, agency, industry, countries, categories, since) where q is not null
$$;
revoke execute on function private.found(text, uuid[], uuid[], text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text, text[], text[], timestamptz) from public;

-- Kept for anything that still calls it.
create or replace function public.search_matches(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns table (id uuid, org_id uuid, published_at timestamptz, featured boolean, rank real)
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
declare
  v_q text := nullif(trim(coalesce(q, '')), '');
  wd record;
begin
  select null::uuid[] as titled, null::uuid[] as extra into wd;
  if v_q is not null then select * into wd from private.words(v_q); end if;
  return query select f.id, f.org_id, f.published_at, f.featured, f.rank from private.found(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
    min_pay, company, region, no_agency, agency, industry, countries, categories, since) f;
end $$;

create or replace function public.search_jobs_count(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns bigint
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
declare
  v_q text := nullif(trim(coalesce(q, '')), '');
  wd record;
begin
  select null::uuid[] as titled, null::uuid[] as extra into wd;
  if v_q is not null then select * into wd from private.words(v_q); end if;
  if v_q is null then
    return (select count(*) from private.listed(workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
      min_pay, company, region, no_agency, agency, industry, countries, categories, since));
  end if;
  return (select count(*) from private.worded(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
    min_pay, company, region, no_agency, agency, industry, countries, categories, since));
end $$;

create or replace function public.search_summary(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null
) returns jsonb
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
declare
  v_q text := nullif(trim(coalesce(q, '')), '');
  wd record;
begin
  select null::uuid[] as titled, null::uuid[] as extra into wd;
  if v_q is not null then select * into wd from private.words(v_q); end if;
  return (
  with m as (
    select x.org_id, x.workplace, x.currency as salary_currency, x.yearly as mid
    from private.found(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
      min_pay, company, region, false, null, null, null, null, null) x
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

-- One page of a search (all of it when p_limit is null), in order: promoted first, then companies taking turns (each
-- company's best job, then each one's second...), best match, a daily mix between companies, newest. Or, with
-- sort 'new': promoted first, then newest. Only the page's jobs are read in full. How a page is found by counting each
-- company's matches, and why the settings: 057_search_300k.sql.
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
  v_q text := nullif(trim(coalesce(q, '')), '');
  wd record;
  ids uuid[];
  fids uuid[];
  more uuid[];
  orgs uuid[];
  gone uuid[];
  v_skip bigint;
  v_need bigint;
begin
  select null::uuid[] as titled, null::uuid[] as extra into wd;
  if v_q is not null and (p_limit is null or search_jobs.sort = 'new' or company is not null) then select * into wd from private.words(v_q); end if;
  if p_limit is null then
    -- Everything (saved-search alerts): sort all matches.
    ids := array(
      with r as (
        select m.*, row_number() over (partition by m.org_id order by m.rank desc, m.published_at desc nulls last, m.id) as turn
        from private.found(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
      )
      select r.id from r
      order by r.featured desc,
        case when search_jobs.sort = 'new' then r.published_at end desc nulls last,
        -- Newest first doesn't take turns between companies, the same as the paged path below.
        case when search_jobs.sort = 'new' then 0 else r.turn end, r.rank desc, md5(r.org_id::text || current_date::text), r.published_at desc nulls last, r.id
      offset v_off);
  elsif search_jobs.sort = 'new' then
    -- Promoted first (few), then the newest matches. Jobs posted at the same moment ("with ties") are all kept until
    -- the order between them is worked out.
    fids := array(
      select m.id
      from private.found(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
        min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
      where m.featured
      order by m.published_at desc, m.rank desc, md5(m.org_id::text || current_date::text), m.id);
    ids := fids[v_off + 1 : v_off + v_lim];
    if cardinality(ids) < v_lim and v_q is null then
      ids := ids || array(
        select n.id from (
          select m.* from private.listed(workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
          where not m.featured
          order by m.published_at desc
          fetch first (greatest(v_off - cardinality(fids), 0) + v_lim - cardinality(ids)) rows with ties) n
        order by n.published_at desc, n.rank desc, md5(n.org_id::text || current_date::text), n.id
        limit v_lim - cardinality(ids) offset greatest(v_off - cardinality(fids), 0));
    elsif cardinality(ids) < v_lim then
      ids := ids || array(
        select n.id from (
          select m.* from private.worded(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
          where not m.featured
          order by m.published_at desc
          fetch first (greatest(v_off - cardinality(fids), 0) + v_lim - cardinality(ids)) rows with ties) n
        order by n.published_at desc, n.rank desc, md5(n.org_id::text || current_date::text), n.id
        limit v_lim - cardinality(ids) offset greatest(v_off - cardinality(fids), 0));
    end if;
  elsif v_q is not null and company is null then
    -- Usual order, with words: as long as the page is in turn 1 (each company's best match), no need to rank every
    -- match. First come the companies with the words in a title, in today's mix, and those are quick to find. Then
    -- the other companies with a match, each with its newest.
    -- Promoted jobs come first. A company whose best match is promoted has no other job in turn 1.
    orgs := array(select distinct s.org_id from private.search_rows s where s.featured_until > now());
    if cardinality(orgs) > 0 then
      select coalesce(array_agg(f.id order by f.turn, f.rank desc, md5(f.org_id::text || current_date::text), f.published_at desc, f.id), '{}'),
        coalesce(array_agg(f.org_id) filter (where f.turn = 1), '{}')
      into fids, gone
      from (
        select m.*, row_number() over (partition by m.org_id order by m.rank desc, m.published_at desc, m.id) as turn
        from private.companies_matches(v_q, orgs, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
      ) f
      where f.featured;
    else
      fids := '{}'; gone := '{}';
    end if;
    ids := fids[v_off + 1 : v_off + v_lim];
    v_skip := greatest(v_off - cardinality(fids), 0);
    v_need := v_lim - cardinality(ids);
    if v_need > 0 then
      select coalesce(array_agg(b.id order by md5(b.org_id::text || current_date::text)), '{}'), coalesce(array_agg(b.org_id), '{}')
      into more, orgs
      from (
        select distinct on (m.org_id) m.org_id, m.id
        from private.titled(v_q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
        where m.org_id <> all(gone)
        order by m.org_id, m.published_at desc, m.id
      ) b;
      ids := ids || more[v_skip + 1 : v_skip + v_need];
      if cardinality(ids) < v_lim then
        select * into wd from private.words(v_q);
        v_skip := greatest(v_skip - cardinality(more), 0);
        v_need := v_lim - cardinality(ids);
        gone := gone || orgs;
        orgs := array(
          select b.org_id from (
            select m.org_id
            from private.worded(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
            group by m.org_id
          ) b
          where b.org_id <> all(gone)
          order by md5(b.org_id::text || current_date::text)
          limit v_need offset v_skip);
        -- Fewer than asked: the page goes past turn 1, so count instead (below).
        if cardinality(orgs) < v_need then
          ids := null;
        else
          ids := ids || array(
            select b.id from (
              select distinct on (m.org_id) m.org_id, m.id
              from private.companies_matches(v_q, orgs, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
              order by m.org_id, m.published_at desc, m.id
            ) b
            order by md5(b.org_id::text || current_date::text));
        end if;
      end if;
    end if;
  elsif v_q is null then
    -- Usual order, no words, many matches: the page is in turn 1 (each company's newest job), as long as the
    -- offset is smaller than the number of companies. Walk the companies in today's mix and take each one's newest
    -- match, skipping promoted ones (they come first). Under 5,000 matches, counting them all (below) is cheap anyway.
    if (select count(*) from (select 1
        from private.listed(workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m limit 5000) x) = 5000 then
      fids := array(
        select f.id from (
          select m.id, m.org_id, m.published_at,
            (select count(*) from private.listed(workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
            min_pay, company, region, no_agency, agency, industry, countries, categories, since) m2
              where m2.org_id = m.org_id and (m2.published_at > m.published_at or (m2.published_at = m.published_at and m2.id < m.id))) + 1 as turn
          from private.listed(workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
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
            from private.listed(workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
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
        select f.id, f.org_id, f.published_at, f.featured, f.rank from private.found(v_q, wd.titled, wd.extra, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
          min_pay, company, region, no_agency, agency, industry, countries, categories, since) f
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

drop function private.matches(text, text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text, text[], text[], timestamptz);

-- ---------- Suggestions ----------
-- Two letters are too few for the title index to look inside words, so every title was read (2.8 s at 2 million jobs).
-- They now match the start of a word, which the index can find: "ma" suggests Manager and Marketing. Three letters or
-- more match anywhere, as before.
create or replace function public.search_suggestions(p_q text)
returns table (kind text, label text, slug text, jobs bigint)
language plpgsql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
declare
  v_q text := like_escape(trim(coalesce(p_q, '')));
  short boolean := length(trim(coalesce(p_q, ''))) = 2;
  pat text := case when short then v_q || '%' else '%' || v_q || '%' end;
  pat2 text := case when short then '% ' || v_q || '%' else pat end;
begin
  if length(trim(coalesce(p_q, ''))) < 2 then return; end if;
  return query
  (
    select 'title'::text, s.title, null::text, count(*)
    from private.search_rows s
    join orgs o on o.id = s.org_id and o.suspended_at is null
    where s.title ilike pat or s.title ilike pat2
    group by s.title
    order by 4 desc, s.title
    limit 6
  )
  union all
  (
    select 'company'::text, o.name, o.slug, count(*)
    from orgs o
    join private.search_rows s on s.org_id = o.id
    where o.suspended_at is null and (o.name ilike pat or o.name ilike pat2)
    group by o.id
    order by 4 desc, lower(o.name)
    limit 4
  );
end $$;

-- ---------- The hourly run ----------
-- At 1 million jobs the page counts take about 5 s on a quiet database, and calls through the API stop at 8. The API
-- uses a function's own limit when it has one.
alter function public.refresh_seo_counts() set statement_timeout = '2min';
alter function public.refresh_shown(text[]) set statement_timeout = '2min';

-- Room for 1 million jobs (was 500,000). Measured up to 2 million in the same 2 GB: docs/m15-full-job-sync.md.
update public.app_settings set max_imported_jobs = 1000000 where max_imported_jobs < 1000000;

notify pgrst, 'reload schema';
