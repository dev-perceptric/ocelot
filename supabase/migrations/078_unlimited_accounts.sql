-- Unlimited API accounts, for Ocelot's own products (Omniscient first), and finding companies by their website
-- (docs/m16-jobs-api.md, "Unlimited accounts"). Only Ocelot's owner turns it on, for one
-- account at a time; the account's own person can see it and can't change it.

alter table public.data_accounts add column unlimited boolean not null default false;
comment on column public.data_accounts.unlimited is 'No credits and no daily limit. For Ocelot''s own products.';
create unique index data_accounts_one_unlimited on public.data_accounts (unlimited) where unlimited;

-- ---------- Ocelot's owner ----------
-- One admin is the owner. This repo is public, so who that is isn't written here: it's set by hand in the database
-- (docs/m16-jobs-api.md). Until then nobody is, and nobody can turn unlimited on. The app's own server key can read who
-- the admins are and can't change it.
alter table public.platform_admins add column owner boolean not null default false;
create unique index platform_admins_one_owner on public.platform_admins (owner) where owner;
revoke insert, update, delete, truncate on public.platform_admins from public, anon, authenticated, service_role;

create function public.is_platform_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid() and owner)
$$;

create function public.set_data_unlimited(p_account uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_platform_owner() then raise exception 'Only Ocelot''s owner can change this.' using errcode = '42501'; end if;
  if p_on and exists (select 1 from data_accounts where unlimited and id <> p_account) then
    raise exception 'Another account is unlimited. Turn that one off first.' using errcode = 'P0001';
  end if;
  update data_accounts set unlimited = p_on where id = p_account and unlimited is distinct from p_on;
  if found then
    insert into audit_events (actor_id, action, target_table, target_id)
    values (auth.uid(), case when p_on then 'data.unlimited' else 'data.limited' end, 'data_accounts', p_account);
  end if;
end $$;
revoke execute on function public.is_platform_owner(), public.set_data_unlimited(uuid, boolean) from public, anon, service_role;
grant execute on function public.is_platform_owner(), public.set_data_unlimited(uuid, boolean) to authenticated;

-- The function above is the only way in, even for the app's own server key.
create function public.data_accounts_keep_unlimited() returns trigger language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated', 'service_role')
    and new.unlimited is distinct from (case when tg_op = 'UPDATE' then old.unlimited else false end) then
    raise exception 'Only Ocelot''s owner can change this.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger data_accounts_keep_unlimited before insert or update on public.data_accounts
  for each row execute function public.data_accounts_keep_unlimited();

-- ---------- Each call ----------
-- api_call as in 069_data_api.sql, with whether the account is unlimited. An unlimited account has no daily limit.
drop function public.api_call(text);
create function public.api_call(p_hash text)
returns table (account_id uuid, suspended boolean, paid boolean, allowed boolean, calls int, texts boolean, unlimited boolean)
language plpgsql security definer set search_path = public as $$
declare k record; v_paid boolean; v_unlimited boolean; v_calls int; v_day date := (now() at time zone 'utc')::date;
begin
  select * into k from api_key_account(p_hash);
  if not found then return; end if;
  v_unlimited := (select a.unlimited from data_accounts a where a.id = k.account_id);
  v_paid := v_unlimited or exists (select 1 from data_credits c where c.account_id = k.account_id and c.kind = 'bought' and c.expires_at > now());
  if not k.suspended then
    insert into data_usage as u (account_id, day, calls) values (k.account_id, v_day, 1)
      on conflict on constraint data_usage_pkey do update set calls = u.calls + 1 where v_paid or u.calls < 500
      returning u.calls into v_calls;
  end if;
  return query select k.account_id, k.suspended, v_paid, v_calls is not null, coalesce(v_calls, 500), (select s.data_texts from app_settings s), v_unlimited;
end $$;

-- ---------- Paying ----------
-- Both as in 071_company_data.sql, except that an unlimited account pays nothing. What it took is still written down, so
-- it can check its jobs' status and be told when one is removed. Companies that asked to be left out stay out for it too.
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
  v_need := case when v_account.unlimited then 0 else cardinality(v_new) end;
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
  return query select true, null::text, cardinality(v_new), v_need, v_left, v_jobs, v_need > 0 and private.data_low(p_account, v_left, false);
end $$;

create or replace function public.api_take_companies(p_account uuid, p_orgs uuid[])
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
  v_need := case when v_account.unlimited then 0 else 3 * cardinality(v_new) end;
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

-- ---------- Companies by website ----------
-- p_sites: bare addresses, like "acme.com" (readSites in src/lib/dataApi/request.ts). When companies share a website, the
-- one with the most open jobs. Nothing for a website Ocelot doesn't know, or a company with no open jobs.
create index orgs_site on public.orgs (public.website_domain(website)) where website is not null;
create function public.api_companies_by_site(p_sites text[]) returns table (site text, id uuid)
language sql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
  select distinct on (w.site) w.site, o.id
  from (select distinct unnest(p_sites) as site) w
  join orgs o on o.website is not null and website_domain(o.website) = w.site
  join lateral (select count(*) as jobs from private.search_rows s where s.org_id = o.id
    and not exists (select 1 from jobs own where own.id = s.id and own.source <> 'ats' and own.status = 'published')) n on n.jobs > 0
  where o.suspended_at is null and not private.board_name(o.name)
    and not exists (select 1 from data_hidden_orgs h where h.org_id = o.id)
  order by w.site, n.jobs desc, o.id
$$;

-- ---------- The day the employer posted the job shown as proof ----------
-- api_company_facts as in 071_company_data.sql, with posted_at on each job.
create or replace function public.api_company_facts(p_orgs uuid[])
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
        'job', case when j.id is not null then jsonb_build_object('id', j.id, 'title', j.title, 'url', j.source_url, 'posted_at', j.posted_at) end) order by t.open_jobs desc, t.last_seen desc, t.term)
      from private.company_terms t left join jobs j on j.id = t.job_id and j.source = 'ats' and j.org_id = t.org_id where t.org_id = o.id), '[]')
  from orgs o where o.id = any (p_orgs)
$$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('api_call', 'api_take', 'api_take_companies', 'api_companies_by_site', 'api_company_facts') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
