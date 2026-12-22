-- The API, part 5 (docs/m16-jobs-api.md): what job posts say about the company behind them. Which tools it names, what
-- it's working on and what its hiring shows, each with dates and a job as proof, sold as companies at 3 credits each.
-- The list of words is src/lib/terms.ts; the hourly run hands them over one at a time.

-- ---------- What each company's posts say ----------
-- One row per company and tool, topic or signal. open_jobs goes to 0 when no live post says it any more, and the row
-- stays: when a company last named a tool is worth knowing too.
create table private.company_terms (
  kind text not null check (kind in ('tool', 'topic', 'signal')),
  term text not null check (term ~ '^[a-z0-9_]{1,60}$'),
  org_id uuid not null references public.orgs(id) on delete cascade,
  open_jobs int not null,
  areas text[] not null default '{}',
  first_seen timestamptz not null,
  last_seen timestamptz not null,
  job_id uuid,
  primary key (kind, term, org_id)
) with (fillfactor = 80);
create index company_terms_org on private.company_terms (org_id);
comment on column private.company_terms.first_seen is 'When Ocelot first saw a job that says it.';
comment on column private.company_terms.last_seen is 'The last time a live job said it. Checked about once a day.';
comment on column private.company_terms.job_id is 'The newest job that says it.';

-- When each word was last looked for, so the hourly run takes the oldest first.
create table private.term_runs (
  kind text not null,
  term text not null,
  words text[] not null,
  companies int not null,
  done_at timestamptz not null default now(),
  primary key (kind, term)
);
alter table private.company_terms enable row level security;
alter table private.term_runs enable row level security;
revoke all on private.company_terms, private.term_runs from public;

create function public.term_runs() returns table (kind text, term text, words text[], done_at timestamptz)
language sql stable security definer set search_path = public as $$ select kind, term, words, done_at from private.term_runs $$;

-- Looks for one tool, topic or signal in every live job and saves what it found per company. p_words: any of them
-- counts, unless the post also has one of p_not. Two signals have no words, because they come from the jobs themselves.
-- A company's own product doesn't count: every Datadog post says Datadog.
create function public.refresh_company_term(p_kind text, p_term text, p_words text[], p_not text[] default '{}') returns int
language plpgsql security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off set statement_timeout = '2min' as $$
declare v_q tsquery; v_not tsquery; v_where text; v_n int;
begin
  if p_kind = 'signal' and p_term = 'new_leader' then
    v_where := 's.seniority in (''director'', ''executive'')';
  elsif p_kind = 'signal' and p_term = 'growing_team' then
    v_where := 's.category <> ''other'' and (s.org_id, s.category) in (select g.org_id, g.category from private.search_rows g group by 1, 2 having count(*) >= 10)';
  else
    v_q := private.any_of(p_words);
    if v_q is null then raise exception 'There are no words to look for'; end if;
    v_not := private.any_of(p_not);
    v_where := 's.search @@ $1';
  end if;
  execute format($q$
    with found as (
      select s.org_id, s.id, s.category, s.published_at from private.search_rows s
      where %s and not exists (select 1 from public.jobs own where own.id = s.id and own.source <> 'ats' and own.status = 'published')),
    hits as (
      select f.org_id, count(*)::int as n, min(f.published_at) as first, (array_agg(f.id order by f.published_at desc, f.id))[1] as job,
        coalesce(array_agg(distinct f.category) filter (where f.category is not null), '{}') as areas
      from found f join public.orgs o on o.id = f.org_id
      where $2 is null or not to_tsvector('simple', o.name) @@ $2
      group by f.org_id),
    gone as (
      update private.company_terms t set open_jobs = 0
      where t.kind = $3 and t.term = $4 and t.open_jobs > 0 and not exists (select 1 from hits h where h.org_id = t.org_id)),
    saved as (
      insert into private.company_terms as t (kind, term, org_id, open_jobs, areas, first_seen, last_seen, job_id)
      select $3, $4, h.org_id, h.n, h.areas, h.first, now(), h.job from hits h
      on conflict (kind, term, org_id) do update set open_jobs = excluded.open_jobs, areas = excluded.areas,
        first_seen = least(t.first_seen, excluded.first_seen), last_seen = excluded.last_seen, job_id = excluded.job_id
      returning 1)
    select count(*) from saved $q$, v_where)
    into v_n using case when v_not is null then v_q else v_q && !!v_not end, v_q, p_kind, p_term;
  insert into private.term_runs (kind, term, words, companies) values (p_kind, p_term, p_words || p_not, v_n)
    on conflict (kind, term) do update set words = excluded.words, companies = excluded.companies, done_at = now();
  return v_n;
end $$;

create function private.any_of(p_words text[]) returns tsquery
language sql immutable as $$
  select nullif(string_agg('(' || q::text || ')', ' | '), '')::tsquery
  from (select phraseto_tsquery('simple', w) as q from unnest(p_words) w) t where numnode(q) > 0
$$;
revoke execute on function private.any_of(text[]) from public;

-- Terms that are no longer on the list.
create function public.drop_company_terms(p_keep text[]) returns void
language sql security definer set search_path = public as $$
  delete from private.company_terms t using private.term_runs r
    where r.kind = t.kind and r.term = t.term and not (r.kind || ' ' || r.term) = any (p_keep);
  delete from private.term_runs r where not (r.kind || ' ' || r.term) = any (p_keep);
$$;

-- ---------- Finding companies ----------
-- The job filters describe one open job, and a company fits when it has at least one like it. The company filters come
-- on top. Newest matching job first, and a page starts after the last company of the one before (p_at, p_id). Jobs
-- whose company name couldn't be read are filed under their job board's own name, so those names are left out.
-- Search and count are written from one text, so they can't disagree.
create function private.board_name(p_name text) returns boolean language sql immutable as $$
  select lower(btrim(p_name)) = any ('{greenhouse,lever,ashby,workday,smartrecruiters,workable,bamboohr,rippling,teamtailor,personio,recruitee,breezy,pinpoint,jobvite,jazzhr,icims}')
$$;
revoke execute on function private.board_name(text) from public;

do $do$
declare
  args text := 'p_tools text[] default null, p_all_tools text[] default null, p_without_tools text[] default null, p_topics text[] default null,
    p_signals text[] default null, p_named_after timestamptz default null, p_min_open_jobs int default null, p_max_open_jobs int default null,
    p_words text default null, p_countries text[] default null, p_city text default null, p_region text default null, p_workplaces text[] default null,
    p_areas text[] default null, p_role text default null, p_industry text default null, p_levels text[] default null, p_types text[] default null,
    p_has_pay boolean default false, p_min_pay int default null, p_no_agencies boolean default false, p_seen_after timestamptz default null,
    p_seen_before timestamptz default null, p_posted_after date default null';
  filters text := 'p_workplaces, null, p_city, null, p_role, p_levels, p_types, coalesce(p_has_pay, false), null, p_min_pay, null,
      p_region, p_no_agencies, null, p_industry, p_countries, p_areas, p_seen_after';
  sold text := $f$
      (p_seen_before is null or m.published_at < p_seen_before)
      and (p_posted_after is null or exists (select 1 from public.jobs p where p.id = m.id and p.status = 'published' and p.posted_at >= p_posted_after))
      and not exists (select 1 from public.jobs own where own.id = m.id and own.source <> 'ats' and own.status = 'published')$f$;
  found text := $f$
    select j.org_id, j.n, j.at from (
      select m.org_id, count(*)::int as n, max(m.published_at) as at from %s m where %s group by m.org_id) j
    join public.orgs o on o.id = j.org_id
    where not private.board_name(o.name)
      and not exists (select 1 from public.data_hidden_orgs h where h.org_id = j.org_id)
      and (p_tools is null or exists (select 1 from private.company_terms t where t.org_id = j.org_id and t.kind = 'tool' and t.term = any (p_tools) and t.open_jobs > 0))
      and (p_all_tools is null or (select count(*) from private.company_terms t where t.org_id = j.org_id and t.kind = 'tool' and t.term = any (p_all_tools) and t.open_jobs > 0) = cardinality(p_all_tools))
      -- "Without" also counts a tool the company named in the past.
      and (p_without_tools is null or not exists (select 1 from private.company_terms t where t.org_id = j.org_id and t.kind = 'tool' and t.term = any (p_without_tools)))
      and (p_topics is null or exists (select 1 from private.company_terms t where t.org_id = j.org_id and t.kind = 'topic' and t.term = any (p_topics) and t.open_jobs > 0))
      and (p_signals is null or exists (select 1 from private.company_terms t where t.org_id = j.org_id and t.kind = 'signal' and t.term = any (p_signals) and t.open_jobs > 0))
      and (p_named_after is null or exists (select 1 from private.company_terms t where t.org_id = j.org_id and t.open_jobs > 0 and t.first_seen > p_named_after
        and (t.kind = 'tool' and (t.term = any (p_tools) or t.term = any (p_all_tools)) or t.kind = 'topic' and t.term = any (p_topics) or t.kind = 'signal' and t.term = any (p_signals))))
      and ((p_min_open_jobs is null and p_max_open_jobs is null) or (select count(*) from private.search_rows s where s.org_id = j.org_id)
        between coalesce(p_min_open_jobs, 1) and coalesce(p_max_open_jobs, 2147483647))$f$;
  start text := $f$
  v_q text := nullif(btrim(coalesce(p_words, '')), '');
  wd record;
begin
  if v_q is not null then select * into wd from private.words(v_q); end if;$f$;
  rules text := 'stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off';
  page text := $f$select f.org_id, f.at, f.n from (%s) f
    where p_at is null or (f.at <= p_at and (f.at < p_at or f.org_id < p_id))
    order by f.at desc, f.org_id desc limit least(greatest(coalesce(p_limit, 25), 1), 101)$f$;
  listed text := format(found, 'private.listed(' || filters || ')', sold);
  worded text := format(found, 'private.worded(v_q, wd.titled, wd.extra, ' || filters || ')', sold);
begin
  execute format('create function public.api_company_search(%s, p_limit int default 25, p_at timestamptz default null, p_id uuid default null)
returns table (id uuid, newest timestamptz, matching_jobs int) language plpgsql %s as $f$
declare %s
  if v_q is null then return query %s;
  else return query %s;
  end if;
end $f$', args, rules, start, format(page, listed), format(page, worded));
  execute format('create function public.api_company_count(%s) returns bigint language plpgsql %s as $f$
declare %s
  if v_q is null then return (select count(*) from (%s) f); end if;
  return (select count(*) from (%s) f);
end $f$', args, rules, start, listed, worded);
end $do$;

-- Everything Ocelot can say about a few companies, in one answer.
create function public.api_company_facts(p_orgs uuid[])
returns table (id uuid, name text, slug text, website text, industry text, open_jobs int, areas jsonb, levels jsonb, countries jsonb, terms jsonb)
language sql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
  with live as materialized (
    select s.org_id, s.category, s.seniority, s.eligible_countries from private.search_rows s
    where s.org_id = any (p_orgs) and not exists (select 1 from jobs own where own.id = s.id and own.source <> 'ats' and own.status = 'published')),
  split as (
    select l.org_id, 'area' as what, l.category as v from live l where l.category is not null
    union all select l.org_id, 'level', l.seniority from live l where l.seniority is not null
    union all select l.org_id, 'country', c from live l, unnest(l.eligible_countries) c),
  counted as (select org_id, what, v, count(*) as n from split group by 1, 2, 3),
  lists as (
    select org_id, what, jsonb_agg(jsonb_build_object('id', v, 'open_jobs', n) order by n desc, v) as list from counted group by 1, 2)
  select o.id, o.name, o.slug, o.website, o.industry, (select count(*)::int from live l where l.org_id = o.id),
    coalesce((select list from lists x where x.org_id = o.id and x.what = 'area'), '[]'),
    coalesce((select list from lists x where x.org_id = o.id and x.what = 'level'), '[]'),
    coalesce((select list from lists x where x.org_id = o.id and x.what = 'country'), '[]'),
    coalesce((select jsonb_agg(jsonb_build_object('kind', t.kind, 'term', t.term, 'open_jobs', t.open_jobs, 'areas', t.areas, 'first_seen', t.first_seen, 'last_seen', t.last_seen,
        'job', case when j.id is not null then jsonb_build_object('id', j.id, 'title', j.title, 'url', j.source_url) end) order by t.open_jobs desc, t.last_seen desc, t.term)
      from private.company_terms t left join jobs j on j.id = t.job_id and j.source = 'ats' and j.org_id = t.org_id where t.org_id = o.id), '[]')
  from orgs o where o.id = any (p_orgs)
$$;

-- ---------- Paying for companies ----------
create table public.data_taken_companies (
  account_id uuid not null references public.data_accounts(id) on delete cascade,
  org_id uuid not null,
  taken_at timestamptz not null default now(),
  primary key (account_id, org_id)
);
alter table public.data_taken_companies enable row level security;
revoke all on public.data_taken_companies from anon, authenticated;
grant all on public.data_taken_companies to service_role;
alter table public.data_usage add column companies int not null default 0;

-- Uses credits, the ones that end first before the others. Only for the two functions below, which hold the account's
-- lock and have checked the balance.
create function private.data_spend(p_account uuid, p_need int) returns void
language plpgsql security definer set search_path = public as $$
declare v_part int := p_need; v_lot record;
begin
  for v_lot in select c.id, c.amount - c.used as rest from data_credits c
    where c.account_id = p_account and c.expires_at > now() and c.used < c.amount order by c.expires_at, c.created_at
  loop
    exit when v_part = 0;
    update data_credits set used = used + least(v_part, v_lot.rest) where id = v_lot.id;
    v_part := v_part - least(v_part, v_lot.rest);
  end loop;
  if v_part > 0 then raise exception 'Not enough credits'; end if;
end $$;
revoke execute on function private.data_spend(uuid, int) from public;

-- api_take as in 070_data_orders.sql, with the spending moved to the function above.
create or replace function public.api_take(p_account uuid, p_jobs uuid[])
returns table (ok boolean, reason text, fresh int, charged int, left_now int, jobs uuid[], low boolean)
language plpgsql security definer set search_path = public as $$
declare v_account data_accounts%rowtype; v_jobs uuid[]; v_new uuid[]; v_need int; v_left int;
begin
  if cardinality(p_jobs) > 1000 then raise exception 'At most 1,000 jobs in one go'; end if;
  select * into v_account from data_accounts where id = p_account for update;
  if not found then raise exception 'Account not found'; end if;
  if v_account.suspended_at is not null then return query select false, 'suspended', 0, 0, 0, '{}'::uuid[], false; return; end if;

  -- Only jobs read from employers' boards: posts made on Ocelot, and companies that asked to be left out, aren't sold.
  select coalesce(array_agg(j.id), '{}') into v_jobs from public.jobs j join orgs o on o.id = j.org_id
    where j.id = any (p_jobs) and j.source = 'ats' and j.published_at is not null
      and j.status in ('published', 'closed', 'expired') and o.suspended_at is null
      and not exists (select 1 from data_hidden_orgs h where h.org_id = j.org_id);
  select coalesce(array_agg(id), '{}') into v_new from unnest(v_jobs) as t(id)
    where not exists (select 1 from data_taken d where d.account_id = p_account and d.job_id = t.id and d.taken_at > now() - interval '90 days');
  v_need := cardinality(v_new);
  select b.left_now into v_left from api_balance(p_account) b;
  if v_need > v_left then
    return query select false, 'not_enough_credits', v_need, 0, v_left, '{}'::uuid[], private.data_low(p_account, v_left, true);
    return;
  end if;
  v_left := v_left - v_need;
  perform private.data_spend(p_account, v_need);
  insert into data_taken (account_id, job_id) select p_account, unnest(v_new)
    on conflict (account_id, job_id) do update set taken_at = now();
  if cardinality(v_jobs) > 0 then
    insert into data_usage as u (account_id, day, jobs, credits) values (p_account, (now() at time zone 'utc')::date, cardinality(v_jobs), v_need)
      on conflict (account_id, day) do update set jobs = u.jobs + excluded.jobs, credits = u.credits + excluded.credits;
  end if;
  return query select true, null::text, v_need, v_need, v_left, v_jobs, v_need > 0 and private.data_low(p_account, v_left, false);
end $$;

-- The same for companies, at 3 credits each (COMPANY_CREDITS in src/lib/dataPacks.ts). A company this account paid for in
-- the last 90 days is free, however often it's looked at. `fresh` counts companies and `charged` counts credits.
create function public.api_take_companies(p_account uuid, p_orgs uuid[])
returns table (ok boolean, reason text, fresh int, charged int, left_now int, companies uuid[], low boolean)
language plpgsql security definer set search_path = public as $$
declare v_account data_accounts%rowtype; v_orgs uuid[]; v_new uuid[]; v_need int; v_left int;
begin
  if cardinality(p_orgs) > 1000 then raise exception 'At most 1,000 companies in one go'; end if;
  select * into v_account from data_accounts where id = p_account for update;
  if not found then raise exception 'Account not found'; end if;
  if v_account.suspended_at is not null then return query select false, 'suspended', 0, 0, 0, '{}'::uuid[], false; return; end if;

  -- Only companies with a live job from their own board, or one that was live before.
  select coalesce(array_agg(o.id), '{}') into v_orgs from orgs o
    where o.id = any (p_orgs) and o.suspended_at is null and not private.board_name(o.name)
      and not exists (select 1 from data_hidden_orgs h where h.org_id = o.id)
      and exists (select 1 from public.jobs j where j.org_id = o.id and j.source = 'ats' and j.published_at is not null and j.status in ('published', 'closed', 'expired'));
  select coalesce(array_agg(id), '{}') into v_new from unnest(v_orgs) as t(id)
    where not exists (select 1 from data_taken_companies d where d.account_id = p_account and d.org_id = t.id and d.taken_at > now() - interval '90 days');
  v_need := 3 * cardinality(v_new);
  select b.left_now into v_left from api_balance(p_account) b;
  if v_need > v_left then
    return query select false, 'not_enough_credits', cardinality(v_new), 0, v_left, '{}'::uuid[], private.data_low(p_account, v_left, true);
    return;
  end if;
  v_left := v_left - v_need;
  perform private.data_spend(p_account, v_need);
  insert into data_taken_companies (account_id, org_id) select p_account, unnest(v_new)
    on conflict (account_id, org_id) do update set taken_at = now();
  if cardinality(v_orgs) > 0 then
    insert into data_usage as u (account_id, day, companies, credits) values (p_account, (now() at time zone 'utc')::date, cardinality(v_orgs), v_need)
      on conflict (account_id, day) do update set companies = u.companies + excluded.companies, credits = u.credits + excluded.credits;
  end if;
  return query select true, null::text, cardinality(v_new), v_need, v_left, v_orgs, v_need > 0 and private.data_low(p_account, v_left, false);
end $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('term_runs', 'refresh_company_term', 'drop_company_terms', 'api_company_search', 'api_company_count', 'api_company_facts', 'api_take', 'api_take_companies') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
