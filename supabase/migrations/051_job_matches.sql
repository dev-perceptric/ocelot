-- Job matches (docs/m9-job-search.md, part 1): what a person wants, kept on their profile, and searched for them on
-- Home ("New jobs for you"), on Find jobs ("Use my profile") and in saved-search alerts.
--   Workplaces       profiles.open_to (already on the profile)
--   Countries        profiles.work_countries (already on the profile)
--   Job areas        profiles.match_areas
--   Levels           profiles.match_levels
--   Lowest pay       profiles.match_min_pay, yearly, like the Pay filter
-- Private like the rest of the profile: only the person reads it, and applications don't copy these.

alter table public.profiles
  add column match_areas text[] not null default '{}',
  add column match_levels text[] not null default '{}',
  add column match_min_pay int,
  add constraint profiles_match_areas check (match_areas <@ array['marketing', 'sales', 'customer_success', 'engineering', 'data', 'design', 'product', 'operations', 'finance', 'people', 'legal', 'healthcare', 'education', 'other']),
  add constraint profiles_match_levels check (match_levels <@ array['intern', 'entry', 'mid', 'senior', 'lead', 'director', 'executive']),
  add constraint profiles_match_min_pay check (match_min_pay is null or match_min_pay between 0 and 1000000);
grant update (match_areas, match_levels, match_min_pay) on public.profiles to authenticated;

-- Search takes several countries and several job areas at once (a person can work in more than one country and look
-- in more than one area), and "published since" for "New since your last visit". Same rules as before otherwise.
drop function if exists public.search_jobs(text, text[], text, text, text, text, text[], text[], boolean, int, int, text, text, text, int, int, boolean, text, text);
drop function if exists public.search_jobs_count(text, text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text);
drop function if exists public.search_matches(text, text[], text, text, text, text, text[], text[], boolean, int, int, text, text, boolean, text, text);

create or replace function public.search_matches(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns table (id uuid, org_id uuid, published_at timestamptz, featured boolean, rank real)
language sql stable security definer set search_path = public as $$
  with t as (select nullif(trim(coalesce(q, '')), '') as q),
  -- Jobs matching the words, found three ways, each through its own index: the job's text (jobs_search), its title
  -- (jobs_title_trgm) and its company's name (orgs_name_trgm). One "or" across all three made Postgres read every job.
  hits as (
    select j.id from jobs j, t where t.q is not null and j.status = 'published' and j.search @@ websearch_to_tsquery('simple', t.q)
    union
    select j.id from jobs j, t where t.q is not null and j.status = 'published' and j.title ilike '%' || like_escape(t.q) || '%'
    union
    select j.id from orgs o join jobs j on j.org_id = o.id and j.status = 'published', t
      where t.q is not null and o.name ilike '%' || like_escape(t.q) || '%'
  )
  select j.id, j.org_id, j.published_at, (j.featured_until is not null and j.featured_until > now()),
    -- A job whose title has the words comes first; the rest follow in the usual order (newest first, companies taking
    -- turns). Scoring every match against its whole description (ts_rank on j.search) made common words like
    -- "engineer" run past the 3-second limit. Matching still uses the whole text.
    (case when t.q is null then 0 else (j.title ilike '%' || like_escape(t.q) || '%')::int end)::real
  from jobs j
  join orgs o on o.id = j.org_id and o.suspended_at is null
  cross join t
  where j.status = 'published' and j.published_at is not null and j.shown
    and (t.q is null or j.id in (select id from hits))
      and (workplaces is null or cardinality(workplaces) = 0 or j.workplace = any(workplaces))
      and (country is null or j.eligible_countries @> array[country])
      and (city is null or j.office_places @> array[city])
      and (search_matches.category is null or j.category = search_matches.category)
      and (search_matches.role is null or j.role = search_matches.role)
      and (seniorities is null or cardinality(seniorities) = 0 or j.seniority = any(seniorities))
      and (types is null or cardinality(types) = 0 or j.employment_type = any(types))
      and (not pay_only or j.salary_min is not null or j.salary_max is not null)
      and (search_matches.company is null or o.slug = search_matches.company)
      and (search_matches.region is null or j.office_regions @> array[search_matches.region]
           or (j.workplace = 'remote' and cardinality(j.office_regions) = 0 and j.eligible_countries @> array[left(search_matches.region, 2)]))
      and (posted_days is null or j.published_at > now() - make_interval(days => posted_days))
      and (min_pay is null or (j.salary_period = 'year' and coalesce(j.salary_max, j.salary_min) >= min_pay))
      and (not coalesce(no_agency, false) or o.agency_id is null)
      and (search_matches.agency is null or exists (
        select 1 from agencies a where a.id = o.agency_id and a.slug = search_matches.agency and a.suspended_at is null))
      and (search_matches.industry is null or o.industry = search_matches.industry)
      and (countries is null or cardinality(countries) = 0 or j.eligible_countries && countries)
      and (categories is null or cardinality(categories) = 0 or j.category = any(categories))
      and (search_matches.since is null or j.published_at > search_matches.since)
$$;

create or replace function public.search_jobs(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  sort text default 'best', company text default null, region text default null,
  p_limit int default null, p_offset int default 0, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns setof public.jobs
language sql stable security definer set search_path = public as $$
  with r as (
    select m.*, row_number() over (partition by m.org_id order by m.rank desc, m.published_at desc nulls last) as turn
    from search_matches(q, workplaces, country, city, category, role, seniorities, types, pay_only, posted_days,
      min_pay, company, region, no_agency, agency, industry, countries, categories, since) m
  ),
  page as (
    select r.id, row_number() over (order by r.featured desc,
        case when search_jobs.sort = 'new' then extract(epoch from r.published_at) end desc nulls last,
        r.turn, r.rank desc, md5(r.org_id::text || current_date::text), r.published_at desc nulls last, r.id) as n
    from r
    order by n
    limit p_limit offset greatest(coalesce(p_offset, 0), 0)
  )
  select j.* from page join jobs j on j.id = page.id order by page.n
$$;

create or replace function public.search_jobs_count(
  q text default null, workplaces text[] default null, country text default null, city text default null,
  category text default null, role text default null, seniorities text[] default null, types text[] default null,
  pay_only boolean default false, posted_days int default null, min_pay int default null,
  company text default null, region text default null, no_agency boolean default false, agency text default null,
  industry text default null, countries text[] default null, categories text[] default null, since timestamptz default null
) returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from search_matches(q, workplaces, country, city, category, role, seniorities, types, pay_only,
    posted_days, min_pay, company, region, no_agency, agency, industry, countries, categories, since)
$$;

-- Saved searches made with "Use my profile" follow the profile as it is when the alert goes out. "off" names the
-- parts of the profile the person took out (area, where, country, level, pay); a filter they set themselves wins.
create or replace function public.alert_jobs(p_search uuid) returns setof public.jobs
language plpgsql stable security definer set search_path = public as $$
declare
  s saved_searches%rowtype; f jsonb; p profiles%rowtype;
  mine boolean; off text[];
  v_where text[]; v_levels text[]; v_min int; v_countries text[]; v_categories text[];
begin
  select * into s from saved_searches where id = p_search;
  if not found then return; end if;
  f := s.filters;
  mine := coalesce((f->>'mine')::boolean, false);
  off := array(select jsonb_array_elements_text(coalesce(f->'off', '[]')));
  select * into p from profiles where id = s.user_id;
  v_where := array(select jsonb_array_elements_text(coalesce(f->'where', '[]')));
  v_levels := array(select jsonb_array_elements_text(coalesce(f->'level', '[]')));
  v_min := case when f->>'min_pay' ~ '^\d{1,7}$' then (f->>'min_pay')::int end;
  if mine then
    if cardinality(v_where) = 0 and not 'where' = any(off) then v_where := p.open_to; end if;
    if cardinality(v_levels) = 0 and not 'level' = any(off) then v_levels := p.match_levels; end if;
    if v_min is null and not 'pay' = any(off) then v_min := p.match_min_pay; end if;
    if f->>'country' is null and f->>'city' is null and f->>'region' is null and not 'country' = any(off) then v_countries := p.work_countries; end if;
    if f->>'category' is null and f->>'role' is null and not 'area' = any(off) then v_categories := p.match_areas; end if;
  end if;
  return query
    select j.* from search_jobs(
      q => nullif(s.query, ''),
      workplaces => v_where,
      country => f->>'country', city => f->>'city', category => f->>'category', role => f->>'role',
      seniorities => v_levels,
      types => array(select jsonb_array_elements_text(coalesce(f->'type', '[]'))),
      pay_only => coalesce((f->>'pay')::boolean, false),
      company => f->>'company',
      region => f->>'region',
      min_pay => v_min,
      no_agency => coalesce((f->>'no_agency')::boolean, false),
      industry => f->>'industry',
      countries => v_countries,
      categories => v_categories
    ) j
    where j.published_at > s.checked_at and not org_suspended(j.org_id)
    limit 10;
end $$;
revoke execute on function public.alert_jobs(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
