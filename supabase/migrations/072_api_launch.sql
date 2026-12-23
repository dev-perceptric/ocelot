-- What the API needs before anyone pays for it (docs/m16-jobs-api.md): a record of who agreed to its terms, refunds for
-- the unused part of a pack, and a way to take one job or one person's name out so it stays out.

-- ---------- Agreeing to the terms ----------
-- The date of the terms at /terms/api. New terms need a new date here and in src/lib/apiTerms.ts (tests/apiTerms.test.ts
-- checks that they're the same), so nobody can agree to a version that isn't the one on the website.
create function public.data_terms_version() returns text language sql immutable as $$ select '2026-12-23'::text $$;
grant execute on function public.data_terms_version() to anon, authenticated, service_role;

-- One row each time someone ticks the box. Never changed, and kept after the account is deleted, like the orders.
create table public.data_agreements (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references public.data_accounts(id) on delete set null,
  account_name text not null,
  user_id uuid references auth.users(id) on delete set null,
  version text not null,
  -- account: when they made it. purchase: before paying. later: on the account page, for accounts older than the terms.
  place text not null check (place in ('account', 'purchase', 'later')),
  order_id uuid unique references public.data_orders(id),
  agreed_at timestamptz not null default now()
);
create index data_agreements_account on public.data_agreements(account_id, agreed_at desc);
alter table public.data_agreements enable row level security;
revoke all on public.data_agreements from anon, authenticated, service_role;
grant select on public.data_agreements to service_role;
grant select (id, account_id, version, place, agreed_at) on public.data_agreements to authenticated;
create policy data_agreements_read on public.data_agreements for select using (public.owns_data_account(account_id));

create function private.data_agree(p_account uuid, p_user uuid, p_terms text, p_place text, p_order uuid default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(p_terms, '') = '' then raise exception 'Tick the box to agree to the API terms'; end if;
  if p_terms <> data_terms_version() then raise exception 'The API terms have changed. Reload the page to see the new ones.'; end if;
  insert into data_agreements (account_id, account_name, user_id, version, place, order_id)
    select a.id, a.name, p_user, p_terms, p_place, p_order from data_accounts a where a.id = p_account;
end $$;
revoke execute on function private.data_agree(uuid, uuid, text, text, uuid) from public;

-- As in 069_data_api.sql, plus the terms. They have a default so that a page opened before this change gets a clear answer.
drop function public.create_data_account(text);
create function public.create_data_account(p_name text, p_terms text default null) returns uuid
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
  perform private.data_agree(v_id, auth.uid(), p_terms, 'account');
  return v_id;
end $$;
revoke execute on function public.create_data_account(text, text) from public, anon;
grant execute on function public.create_data_account(text, text) to authenticated;

-- For accounts made before there were terms.
create function public.agree_data_terms(p_terms text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from data_accounts where owner_id = auth.uid() for update;
  if not found then raise exception 'Create your account first'; end if;
  if exists (select 1 from data_agreements where account_id = v_id and version = p_terms) then return; end if;
  perform private.data_agree(v_id, auth.uid(), p_terms, 'later');
end $$;
revoke execute on function public.agree_data_terms(text) from public, anon;
grant execute on function public.agree_data_terms(text) to authenticated;

-- A new key needs an account that agreed. Keys made before the terms keep working.
create function private.data_key_terms() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from data_agreements where account_id = new.account_id) then
    raise exception 'Agree to the API terms on this page first';
  end if;
  return new;
end $$;
revoke execute on function private.data_key_terms() from public;
create trigger data_keys_terms before insert on public.data_keys for each row execute function private.data_key_terms();

-- As in 070_data_orders.sql, plus the terms, saved with the order.
drop function public.start_data_order(uuid, int, int);
create function public.start_data_order(p_owner uuid, p_credits int, p_cents int, p_terms text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_account data_accounts%rowtype; v_id uuid;
begin
  select * into v_account from data_accounts where owner_id = p_owner;
  if not found then raise exception 'Create your account first'; end if;
  if v_account.suspended_at is not null then raise exception 'This account is suspended. Contact Ocelot.'; end if;
  if not (select data_sales from app_settings) and not exists (select 1 from platform_admins where user_id = p_owner) then
    raise exception 'Credits aren''t on sale yet';
  end if;
  if (select count(*) from data_orders where account_id = v_account.id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'That''s a lot of tries. Wait an hour, then try again.';
  end if;
  insert into data_orders (account_id, account_name, created_by, credits, amount_cents)
    values (v_account.id, v_account.name, p_owner, p_credits, p_cents) returning id into v_id;
  perform private.data_agree(v_account.id, p_owner, p_terms, 'purchase', v_id);
  return v_id;
end $$;

-- ---------- Refunds for part of a pack ----------
alter table public.data_orders add column refund_credits int, add column refund_cents int;
comment on column public.data_orders.refund_cents is 'Only for a pack someone had started using: what went back for its unused credits (refund_credits).';
alter table public.data_orders add constraint data_orders_refund check (
  (refund_credits is null) = (refund_cents is null) and (refund_credits is null or (refund_credits between 1 and credits - 1 and refund_cents between 1 and amount_cents)));
alter table public.data_orders drop constraint data_orders_status_check;
alter table public.data_orders add constraint data_orders_status_check
  check (status in ('pending', 'paid', 'failed', 'refunding', 'refunded', 'partly_refunded'));
grant select (refund_credits, refund_cents) on public.data_orders to authenticated;

-- As in 070_data_orders.sql: the credits go first, under the lock api_take uses. A pack nobody used goes back whole
-- (cents is empty, so Stripe returns everything it took). For one in use, the used credits stay on the account and the
-- rest go back at the price paid for each (unusedValue in src/lib/dataPacks.ts). Asked again, it gives the same answer.
drop function public.begin_data_refund(uuid);
create function public.begin_data_refund(p_order uuid) returns table (payment text, cents int, credits int)
language plpgsql security definer set search_path = public as $$
declare v_order data_orders%rowtype; v_pack data_credits%rowtype; v_rest int; v_cents int;
begin
  perform 1 from data_accounts where id = (select account_id from data_orders where id = p_order) for update;
  select * into v_order from data_orders where id = p_order for update;
  if not found or v_order.stripe_payment_intent is null or v_order.status not in ('paid', 'failed', 'refunding') then
    raise exception 'Only paid orders can be refunded';
  end if;
  if v_order.status <> 'refunding' then
    select * into v_pack from data_credits where order_id = p_order for update;
    if v_pack.used > 0 then
      v_rest := v_pack.amount - v_pack.used;
      if v_rest = 0 then raise exception 'All of these credits were used, so there''s nothing to refund'; end if;
      if v_pack.expires_at <= now() then raise exception 'These credits have ended, so there''s nothing to refund'; end if;
      v_cents := round(v_order.amount_cents * v_rest::numeric / v_order.credits);
      if v_cents = 0 then raise exception 'The credits left are worth less than a cent'; end if;
      update data_credits set amount = used where id = v_pack.id;
      update data_orders set refund_credits = v_rest, refund_cents = v_cents where id = p_order returning * into v_order;
    else
      delete from data_credits where order_id = p_order;
    end if;
    update data_orders set status = 'refunding' where id = p_order;
  end if;
  return query select v_order.stripe_payment_intent, v_order.refund_cents, coalesce(v_order.refund_credits, v_order.credits);
end $$;

create or replace function public.finish_data_refund(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update data_orders set status = case when refund_cents is null then 'refunded' else 'partly_refunded' end, refunded_at = now()
    where id = p_order and status = 'refunding';
  if not found then raise exception 'This refund hasn''t started'; end if;
end $$;

-- ---------- Taking one job out ----------
-- Off the website and out of the API. 'suspended' hides it everywhere, customers see it as 'removed', and
-- closed_by_company keeps a board that's read again from opening it. Posts companies write on Ocelot are theirs to close.
create table public.removed_jobs (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  note text not null check (btrim(note) <> ''),
  was_closed_by_company boolean not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.removed_jobs enable row level security;
revoke all on public.removed_jobs from anon, authenticated;
grant all on public.removed_jobs to service_role;

-- Live copies of the same post go too, or the next one would show in its place.
create function public.remove_job(p_job uuid, p_note text, p_admin uuid) returns int
language plpgsql security definer set search_path = public as $$
declare v_job jobs%rowtype; v_ids uuid[];
begin
  if btrim(coalesce(p_note, '')) = '' then raise exception 'Say who asked, and how'; end if;
  select * into v_job from jobs where id = p_job for update;
  if not found or v_job.source = 'employer' or v_job.status not in ('published', 'closed', 'expired') then
    raise exception 'Only a job read from a job board can be taken out here';
  end if;
  v_ids := array(select id from jobs where id = p_job
    or (v_job.dupe_key is not null and dupe_key = v_job.dupe_key and status = 'published' and source <> 'employer'));
  insert into removed_jobs (job_id, note, was_closed_by_company, created_by)
    select id, btrim(p_note), closed_by_company, p_admin from jobs where id = any (v_ids);
  update jobs set status = 'suspended', closed_by_company = true where id = any (v_ids);
  -- The API would show it as proof until the words are looked for again.
  update private.company_terms set job_id = null where job_id = any (v_ids);
  return cardinality(v_ids);
end $$;

-- Closed at first. The next time its board is read, it opens again if it's still there.
create function public.put_back_job(p_job uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_was boolean;
begin
  delete from removed_jobs where job_id = p_job returning was_closed_by_company into v_was;
  if not found then raise exception 'That job isn''t on the list'; end if;
  update jobs set status = 'closed', closed_by_company = v_was where id = p_job and status = 'suspended';
  update job_sources set feed_hash = null where id = (select source_id from jobs where id = p_job);
end $$;

-- ---------- Taking a name out ----------
-- Words to leave out of one company's posts: a name, or an email address or phone number on the website. They're taken
-- out as a job is saved, so the website, search and the API never have them, also after the board is read again.
create table public.hidden_names (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null check (length(name) between 2 and 120 and name ~ '\w'),
  note text not null check (btrim(note) <> ''),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index hidden_names_once on public.hidden_names (org_id, lower(name));
alter table public.hidden_names enable row level security;
revoke all on public.hidden_names from anon, authenticated;
grant all on public.hidden_names to service_role;

-- Whole words, in capitals or not, with any spaces between them and either kind of apostrophe.
create function private.name_pattern(p_name text) returns text language sql immutable as $$
  select '(?<!\w)' || regexp_replace(regexp_replace(regexp_replace(btrim(p_name), '([^\w\s''’])', '\\\1', 'g'), '[''’]', '[''’]', 'g'), '\s+', '[\\s\\u00a0]+', 'g') || '(?!\w)'
$$;
create function private.without_names(p_org uuid, p_text text) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_name text; v_text text := p_text;
begin
  for v_name in select h.name from hidden_names h where h.org_id = p_org order by length(h.name) desc loop
    v_text := regexp_replace(v_text, private.name_pattern(v_name),
      case when v_name like '%@%' then '[email removed]' when v_name ~ '[[:alpha:]]' then '[name removed]' else '[phone removed]' end, 'gi');
  end loop;
  return v_text;
end $$;
revoke execute on function private.name_pattern(text), private.without_names(uuid, text) from public;

create function private.jobs_hide_names() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.title := private.without_names(new.org_id, new.title);
  new.description := private.without_names(new.org_id, new.description);
  return new;
end $$;
revoke execute on function private.jobs_hide_names() from public;
-- Named to run first: the job's group and its search words are made from the text.
create trigger jobs_a_hide_names before insert or update of title, description on public.jobs
  for each row when (new.source <> 'employer') execute function private.jobs_hide_names();

-- Takes it out of what's saved now, and gives back the jobs that changed. in_address: jobs whose web address
-- still has it (p_slug: the name the way addresses write it).
create function public.hide_name(p_org uuid, p_name text, p_slug text, p_note text, p_admin uuid) returns table (jobs uuid[], in_address int)
language plpgsql security definer set search_path = public as $$
declare v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'); v_jobs uuid[];
begin
  if length(v_name) not between 2 and 120 or v_name !~ '\w' then raise exception 'Write the name as the post has it'; end if;
  if btrim(coalesce(p_note, '')) = '' then raise exception 'Say who asked, and how'; end if;
  insert into hidden_names (org_id, name, note, created_by) values (p_org, v_name, btrim(p_note), p_admin) on conflict (org_id, lower(name)) do nothing;
  if not found then raise exception 'That name is already taken out for this company'; end if;
  with changed as (
    update public.jobs j set title = j.title, description = j.description
    where j.org_id = p_org and j.source <> 'employer' and (j.title ~* private.name_pattern(v_name) or j.description ~* private.name_pattern(v_name))
    returning j.id)
  select coalesce(array_agg(id), '{}') into v_jobs from changed;
  return query select v_jobs, (select count(*)::int from public.jobs j where j.org_id = p_org and j.source <> 'employer' and p_slug ~ '^[a-z0-9-]{2,}$'
    and '-' || j.slug || '-' like '%-' || p_slug || '-%');
end $$;

-- The text comes back the next time the board is read.
create function public.show_name(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  delete from hidden_names where id = p_id returning org_id into v_org;
  if not found then raise exception 'That name isn''t on the list'; end if;
  update jobs set source_hash = null where org_id = v_org and source = 'ats' and (title ~ '\[(name|email|phone) removed\]' or description ~ '\[(name|email|phone) removed\]');
  update job_sources set feed_hash = null where org_id = v_org;
end $$;

-- Companies whose live posts say it, for the admin's search. Common first names are in thousands of posts, so 50 at most.
create function public.find_name(p_text text) returns table (org_id uuid, company text, jobs int, title text, slug text)
language sql stable security definer set search_path = public set plan_cache_mode = force_custom_plan set jit = off as $$
  select o.id, o.name, count(*)::int, (array_agg(s.title order by s.published_at desc))[1], (array_agg(s.slug order by s.published_at desc))[1]
  from private.search_rows s join orgs o on o.id = s.org_id
  where s.search @@ phraseto_tsquery('simple', p_text) and exists (select 1 from jobs j where j.id = s.id and j.source <> 'employer')
  group by o.id, o.name order by count(*) desc, o.name limit 50
$$;

-- The API accounts that have a copy of these jobs, so they can be asked to replace it. Getting them again is free.
create function public.data_copies(p_jobs uuid[]) returns table (account_name text, owner_id uuid, email text, jobs uuid[])
language sql security definer set search_path = public as $$
  with again as (
    update data_taken d set taken_at = now() where d.job_id = any (p_jobs) returning d.account_id, d.job_id)
  select a.name, a.owner_id, p.email, array_agg(g.job_id order by g.job_id)
  from again g join data_accounts a on a.id = g.account_id join profiles p on p.id = a.owner_id
  group by a.id, a.name, a.owner_id, p.email
$$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('start_data_order', 'begin_data_refund', 'remove_job', 'put_back_job', 'hide_name', 'show_name', 'find_name', 'data_copies') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
