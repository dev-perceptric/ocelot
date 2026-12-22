-- The jobs API, part 2 (docs/m16-jobs-api.md): accounts for people who buy job data, their keys and their credits.
-- Separate from employer companies and listing credits (017_credits.sql). The browser can read its own account and
-- nothing else; every credit is written here or by the server.

-- Off until the API opens. Ocelot's admins can make an account before that, to try it.
alter table public.app_settings add column data_open boolean not null default false;

create table public.data_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 120),
  suspended_at timestamptz,
  suspended_reason text,
  created_at timestamptz not null default now()
);

-- A key is shown once, when it's made. After that only its fingerprint (SHA-256) is here.
create table public.data_keys (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.data_accounts(id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 60),
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  hint text not null check (length(hint) = 4),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index data_keys_account on public.data_keys(account_id);

-- Credits come in lots, each with its own end date: 250 free ones a month, bought packs, and ones Ocelot gives.
create table public.data_credits (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.data_accounts(id) on delete cascade,
  kind text not null check (kind in ('free', 'bought', 'gift')),
  month date,
  amount int not null check (amount > 0),
  used int not null default 0,
  expires_at timestamptz not null,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (used between 0 and amount),
  check ((kind = 'free') = (month is not null)),
  unique (account_id, month)
);

-- Every job an account has had, and when it last cost a credit.
create table public.data_taken (
  account_id uuid not null references public.data_accounts(id) on delete cascade,
  job_id uuid not null,
  taken_at timestamptz not null default now(),
  primary key (account_id, job_id)
);

create table public.data_usage (
  account_id uuid not null references public.data_accounts(id) on delete cascade,
  day date not null,
  jobs int not null default 0,
  credits int not null default 0,
  primary key (account_id, day)
);

-- Companies that asked for their jobs to be left out of the API. Their jobs stay on the website.
create table public.data_hidden_orgs (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  note text not null check (length(note) between 1 and 500),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.data_accounts enable row level security;
alter table public.data_keys enable row level security;
alter table public.data_credits enable row level security;
alter table public.data_taken enable row level security;
alter table public.data_usage enable row level security;
alter table public.data_hidden_orgs enable row level security;
revoke all on public.data_accounts, public.data_keys, public.data_credits, public.data_taken, public.data_usage, public.data_hidden_orgs
  from anon, authenticated;
grant all on public.data_accounts, public.data_keys, public.data_credits, public.data_taken, public.data_usage, public.data_hidden_orgs
  to service_role;

create or replace function public.owns_data_account(p_account uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from data_accounts where id = p_account and owner_id = auth.uid())
$$;
revoke execute on function public.owns_data_account(uuid) from public;
grant execute on function public.owns_data_account(uuid) to anon, authenticated, service_role;

-- Reading: the owner's own rows, and never a key's fingerprint.
grant select, update (name) on public.data_accounts to authenticated;
grant select (id, account_id, name, hint, created_at, last_used_at, revoked_at) on public.data_keys to authenticated;
grant select on public.data_credits, public.data_usage to authenticated;
grant select on public.data_accounts to anon;
create policy data_accounts_read on public.data_accounts for select using (owner_id = auth.uid());
create policy data_accounts_rename on public.data_accounts for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy data_keys_read on public.data_keys for select using (public.owns_data_account(account_id));
create policy data_credits_read on public.data_credits for select using (public.owns_data_account(account_id));
create policy data_usage_read on public.data_usage for select using (public.owns_data_account(account_id));

-- ---------- For the account's owner ----------

create or replace function public.create_data_account(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  if not is_admin() and not (select data_open from app_settings) then raise exception 'The jobs API isn''t open yet'; end if;
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirm your email first';
  end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Add a name for your account'; end if;
  insert into data_accounts (owner_id, name) values (auth.uid(), btrim(left(btrim(p_name), 120)))
    on conflict (owner_id) do nothing returning id into v_id;
  if v_id is null then raise exception 'You already have an account'; end if;
  return v_id;
end $$;

-- Makes a key and returns it, the only time anyone sees it. 244 random bits, so it can't be guessed.
create or replace function public.create_data_key(p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_account data_accounts%rowtype; v_key text;
begin
  select * into v_account from data_accounts where owner_id = auth.uid() for update;
  if not found then raise exception 'Create your account first'; end if;
  if v_account.suspended_at is not null then raise exception 'This account is suspended. Contact Ocelot.'; end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Add a name for this key'; end if;
  if (select count(*) from data_keys where account_id = v_account.id and revoked_at is null) >= 5 then
    raise exception 'You can have 5 keys at a time. Switch one off first.';
  end if;
  v_key := 'ocelot_live_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into data_keys (account_id, name, hash, hint)
    values (v_account.id, btrim(left(btrim(p_name), 60)), encode(sha256(convert_to(v_key, 'UTF8')), 'hex'), right(v_key, 4));
  return v_key;
end $$;

-- For good: a key that may have leaked never comes back.
create or replace function public.revoke_data_key(p_key uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update data_keys set revoked_at = now() where id = p_key and revoked_at is null and owns_data_account(account_id);
  if not found then raise exception 'That key wasn''t found'; end if;
end $$;

-- ---------- Credits ----------

-- This month's 250 free credits, added the first time they're looked for. Months are in UTC.
create or replace function private.data_free_month(p_account uuid) returns void
language sql security definer set search_path = public as $$
  insert into data_credits (account_id, kind, month, amount, expires_at)
  select p_account, 'free', m, 250, (m + interval '1 month') at time zone 'utc'
  from (select date_trunc('month', now() at time zone 'utc')::date as m) t
  on conflict (account_id, month) do nothing
$$;
revoke execute on function private.data_free_month(uuid) from public;

create or replace function public.api_balance(p_account uuid)
returns table (left_now int, free_left int, next_end timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform private.data_free_month(p_account);
  return query select coalesce(sum(c.amount - c.used), 0)::int, coalesce(sum(c.amount - c.used) filter (where c.kind = 'free'), 0)::int,
      min(c.expires_at) filter (where c.used < c.amount)
    from data_credits c where c.account_id = p_account and c.expires_at > now();
end $$;

-- The signed-in owner's own balance.
create or replace function public.data_balance()
returns table (left_now int, free_left int, next_end timestamptz)
language plpgsql security definer set search_path = public as $$
declare v_account uuid := (select id from data_accounts where owner_id = auth.uid());
begin
  if v_account is null then raise exception 'Create your account first'; end if;
  return query select * from api_balance(v_account);
end $$;

-- ---------- Server only ----------

-- The account behind a key, by the key's fingerprint. Nothing for a key that's unknown or switched off.
create or replace function public.api_key_account(p_hash text)
returns table (account_id uuid, key_id uuid, suspended boolean)
language plpgsql security definer set search_path = public as $$
begin
  update data_keys k set last_used_at = now()
    where k.hash = p_hash and k.revoked_at is null and (k.last_used_at is null or k.last_used_at < now() - interval '1 minute');
  return query select a.id, k.id, a.suspended_at is not null
    from data_keys k join data_accounts a on a.id = k.account_id where k.hash = p_hash and k.revoked_at is null;
end $$;

-- Pays for a page of jobs, all or nothing. A job this account paid for in the last 90 days is free. `jobs` are the ones
-- to send; anything Ocelot doesn't sell is left out of it. One call at a time per account, so credits can't be spent twice.
create or replace function public.api_take(p_account uuid, p_jobs uuid[])
returns table (ok boolean, reason text, fresh int, charged int, left_now int, jobs uuid[])
language plpgsql security definer set search_path = public as $$
declare v_account data_accounts%rowtype; v_jobs uuid[]; v_new uuid[]; v_need int; v_left int; v_part int; v_lot record;
begin
  if cardinality(p_jobs) > 1000 then raise exception 'At most 1,000 jobs in one go'; end if;
  select * into v_account from data_accounts where id = p_account for update;
  if not found then raise exception 'Account not found'; end if;
  if v_account.suspended_at is not null then return query select false, 'suspended', 0, 0, 0, '{}'::uuid[]; return; end if;

  -- Only jobs read from employers' boards: posts made on Ocelot, and companies that asked to be left out, aren't sold.
  select coalesce(array_agg(j.id), '{}') into v_jobs from public.jobs j join orgs o on o.id = j.org_id
    where j.id = any (p_jobs) and j.source = 'ats' and j.published_at is not null
      and j.status in ('published', 'closed', 'expired') and o.suspended_at is null
      and not exists (select 1 from data_hidden_orgs h where h.org_id = j.org_id);
  select coalesce(array_agg(id), '{}') into v_new from unnest(v_jobs) as t(id)
    where not exists (select 1 from data_taken d where d.account_id = p_account and d.job_id = t.id and d.taken_at > now() - interval '90 days');
  v_need := cardinality(v_new);
  select b.left_now into v_left from api_balance(p_account) b;
  if v_need > v_left then return query select false, 'not_enough_credits', v_need, 0, v_left, '{}'::uuid[]; return; end if;

  v_left := v_left - v_need;
  v_part := v_need;
  for v_lot in select c.id, c.amount - c.used as rest from data_credits c
    where c.account_id = p_account and c.expires_at > now() and c.used < c.amount order by c.expires_at, c.created_at
  loop
    exit when v_part = 0;
    update data_credits set used = used + least(v_part, v_lot.rest) where id = v_lot.id;
    v_part := v_part - least(v_part, v_lot.rest);
  end loop;
  insert into data_taken (account_id, job_id) select p_account, unnest(v_new)
    on conflict (account_id, job_id) do update set taken_at = now();
  if cardinality(v_jobs) > 0 then
    insert into data_usage as u (account_id, day, jobs, credits) values (p_account, (now() at time zone 'utc')::date, cardinality(v_jobs), v_need)
      on conflict (account_id, day) do update set jobs = u.jobs + excluded.jobs, credits = u.credits + excluded.credits;
  end if;
  return query select true, null::text, v_need, v_need, v_left, v_jobs;
end $$;

-- Credits from Ocelot, for example for people trying the API.
create or replace function public.grant_data_credits(p_account uuid, p_amount int, p_months int, p_admin uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_amount not between 1 and 200000 then raise exception 'Give between 1 and 200,000 credits'; end if;
  if p_months not between 1 and 12 then raise exception 'Credits can last 1 to 12 months'; end if;
  insert into data_credits (account_id, kind, amount, expires_at, granted_by)
    values (p_account, 'gift', p_amount, now() + make_interval(months => p_months), p_admin);
end $$;

revoke execute on function public.create_data_account(text), public.create_data_key(text), public.revoke_data_key(uuid), public.data_balance(),
  public.api_balance(uuid), public.api_key_account(text), public.api_take(uuid, uuid[]), public.grant_data_credits(uuid, int, int, uuid)
  from public, anon, authenticated;
grant execute on function public.create_data_account(text), public.create_data_key(text), public.revoke_data_key(uuid), public.data_balance() to authenticated;
grant execute on function public.api_balance(uuid), public.api_key_account(text), public.api_take(uuid, uuid[]), public.grant_data_credits(uuid, int, int, uuid) to service_role;
