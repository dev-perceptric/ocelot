-- The jobs API, part 3 (docs/m16-jobs-api.md): what the calls at api.joinocelot.com ask the database, and invitations for
-- the people who try it first. Everything here is for the server alone, except asking "may I make an account?".

alter table public.app_settings add column data_texts boolean not null default true;
comment on column public.app_settings.data_texts is 'Whether the jobs API sends job descriptions. Off leaves the text out for everyone.';
alter table public.data_usage add column calls int not null default 0;

-- ---------- Invited testers ----------
-- People who can make an account before the API opens, by the email they log in with.
create table public.data_invites (
  email text primary key check (email = lower(btrim(email)) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.data_invites enable row level security;
revoke all on public.data_invites from anon, authenticated;
grant all on public.data_invites to service_role;

create or replace function public.can_create_data_account() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (is_admin() or (select data_open from app_settings) or exists (
    select 1 from auth.users u join data_invites i on i.email = lower(u.email) where u.id = auth.uid() and u.email_confirmed_at is not null))
$$;
revoke execute on function public.can_create_data_account() from public, anon;
grant execute on function public.can_create_data_account() to authenticated;

create or replace function public.create_data_account(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  if not can_create_data_account() then raise exception 'The jobs API isn''t open yet'; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirm your email first';
  end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Add a name for your account'; end if;
  insert into data_accounts (owner_id, name) values (auth.uid(), btrim(left(btrim(p_name), 120)))
    on conflict (owner_id) do nothing returning id into v_id;
  if v_id is null then raise exception 'You already have an account'; end if;
  return v_id;
end $$;

-- ---------- Each call ----------
-- Who is calling, and one more call on their day. 500 a day until an account has bought credits. Nothing for an unknown key.
create or replace function public.api_call(p_hash text)
returns table (account_id uuid, suspended boolean, paid boolean, allowed boolean, calls int, texts boolean)
language plpgsql security definer set search_path = public as $$
declare k record; v_paid boolean; v_calls int; v_day date := (now() at time zone 'utc')::date;
begin
  select * into k from api_key_account(p_hash);
  if not found then return; end if;
  v_paid := exists (select 1 from data_credits c where c.account_id = k.account_id and c.kind = 'bought' and c.expires_at > now());
  if not k.suspended then
    insert into data_usage as u (account_id, day, calls) values (k.account_id, v_day, 1)
      on conflict on constraint data_usage_pkey do update set calls = u.calls + 1 where v_paid or u.calls < 500
      returning u.calls into v_calls;
  end if;
  return query select k.account_id, k.suspended, v_paid, v_calls is not null, coalesce(v_calls, 500), (select s.data_texts from app_settings s);
end $$;

-- ---------- Search ----------
-- The website's own search (065_common_words.sql) in one steady order: newest first, with no promoted jobs and no
-- companies taking turns. A page starts right after the last job of the one before (p_at, p_id), so jobs that come in
-- meanwhile never cause a repeat. Companies' own posts and companies that asked to be left out are never found.
-- Both functions are written from one text, so the count can't drift from the search.
create index jobs_posted_live on public.jobs (posted_at) include (id) where status = 'published';
create index jobs_own_live on public.jobs (id) where source <> 'ats' and status = 'published';

do $do$
declare
  args text := 'p_words text default null, p_company uuid default null, p_countries text[] default null, p_city text default null,
    p_region text default null, p_workplaces text[] default null, p_areas text[] default null, p_role text default null,
    p_industry text default null, p_levels text[] default null, p_types text[] default null, p_has_pay boolean default false,
    p_min_pay int default null, p_no_agencies boolean default false, p_seen_after timestamptz default null,
    p_seen_before timestamptz default null, p_posted_after date default null';
  filters text := 'p_workplaces, null, p_city, null, p_role, p_levels, p_types, coalesce(p_has_pay, false), null, p_min_pay, v_company,
      p_region, p_no_agencies, null, p_industry, p_countries, p_areas, p_seen_after';
  sold text := $f$
      (p_seen_before is null or m.published_at < p_seen_before)
      and (p_posted_after is null or exists (select 1 from public.jobs p where p.id = m.id and p.status = 'published' and p.posted_at >= p_posted_after))
      and not exists (select 1 from public.jobs own where own.id = m.id and own.source <> 'ats' and own.status = 'published')
      and not exists (select 1 from public.data_hidden_orgs h where h.org_id = m.org_id)$f$;
  start text := $f$
  v_q text := nullif(btrim(coalesce(p_words, '')), '');
  v_company text;
  wd record;
begin
  if p_company is not null then
    select o.slug into v_company from orgs o where o.id = p_company;
    if not found then return%s; end if;
  end if;
  if v_q is not null then select * into wd from private.words(v_q); end if;$f$;
  rules text := 'stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off';
  page text := $f$
    where (p_at is null or (m.published_at <= p_at and (m.published_at < p_at or m.id < p_id))) and %s
    order by m.published_at desc, m.id desc limit least(greatest(coalesce(p_limit, 25), 1), 101)$f$;
begin
  execute format('create function public.api_search(%s, p_limit int default 25, p_at timestamptz default null, p_id uuid default null)
returns table (id uuid, first_seen timestamptz) language plpgsql %s as $f$
declare %s
  if v_q is null then
    return query select m.id, m.published_at from private.listed(%s) m %s;
  else
    return query select m.id, m.published_at from private.worded(v_q, wd.titled, wd.extra, %s) m %s;
  end if;
end $f$', args, rules, format(start, ''), filters, format(page, sold), filters, format(page, sold));
  execute format('create function public.api_count(%s) returns bigint language plpgsql %s as $f$
declare %s
  if v_q is null then
    return (select count(*) from private.listed(%s) m where %s);
  end if;
  return (select count(*) from private.worded(v_q, wd.titled, wd.extra, %s) m where %s);
end $f$', args, rules, format(start, ' 0'), filters, sold, filters, sold);
end $do$;

-- ---------- Jobs an account already has ----------
-- 'removed': the company asked to be left out, was suspended, or the job is gone. Customers should take it down.
create or replace function public.api_status(p_account uuid, p_jobs uuid[])
returns table (id uuid, status text, closed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.job_id, case when x.ok is not true then 'removed' when j.status = 'published' then 'open' else 'closed' end, case when x.ok then j.closed_at end
  from data_taken d
  left join jobs j on j.id = d.job_id
  left join lateral (select o.suspended_at is null and j.status in ('published', 'closed', 'expired')
      and not exists (select 1 from data_hidden_orgs h where h.org_id = o.id) as ok from orgs o where o.id = j.org_id) x on true
  where d.account_id = p_account and d.job_id = any (p_jobs)
$$;

-- ---------- Companies by name ----------
create or replace function public.api_companies(p_name text)
returns table (id uuid, name text, website text, industry text, open_jobs bigint)
language sql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
  select o.id, o.name, o.website, o.industry, n.jobs
  from orgs o
  join lateral (select count(*) as jobs from private.search_rows s where s.org_id = o.id
    and not exists (select 1 from jobs own where own.id = s.id and own.source <> 'ats' and own.status = 'published')) n on n.jobs > 0
  where o.suspended_at is null and o.name ilike '%' || like_escape(btrim(p_name)) || '%'
    and not exists (select 1 from data_hidden_orgs h where h.org_id = o.id)
  order by lower(o.name) = lower(btrim(p_name)) desc, o.name ilike like_escape(btrim(p_name)) || '%' desc, n.jobs desc, o.name
  limit 20
$$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('api_call', 'api_search', 'api_count', 'api_status', 'api_companies') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
