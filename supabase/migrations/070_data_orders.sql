-- The jobs API, part 4 (docs/m16-jobs-api.md): buying credits by card, and a notice when they run low.
-- Orders are apart from listing orders (017_credits.sql), so nothing changes there. The browser can read its own orders;
-- only the server starts one, and only Stripe's signed message (src/app/api/stripe/webhook) turns it into credits.

-- Off until the owner turns sales on in Admin. Ocelot's admins can buy before that, to try it with a real card.
alter table public.app_settings add column data_sales boolean not null default false;
comment on column public.app_settings.data_sales is 'Whether customers can buy credits for the jobs API.';

-- Orders are financial records: they stay when an account is deleted, with its name kept on them.
create table public.data_orders (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references public.data_accounts(id) on delete set null,
  account_name text not null,
  created_by uuid references auth.users(id) on delete set null,
  credits int not null check (credits > 0),
  amount_cents int not null check (amount_cents > 0),
  currency text not null default 'USD',
  -- refunding: the credits are taken back, and Stripe still has to return the money.
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunding', 'refunded')),
  stripe_session_id text unique,
  stripe_payment_intent text unique,
  receipt_url text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  refunded_at timestamptz
);
create index data_orders_account on public.data_orders(account_id, created_at desc);
alter table public.data_orders enable row level security;
revoke all on public.data_orders from anon, authenticated;
grant all on public.data_orders to service_role;
grant select (id, account_id, credits, amount_cents, currency, status, receipt_url, created_at, paid_at, refunded_at) on public.data_orders to authenticated;
create policy data_orders_read on public.data_orders for select using (public.owns_data_account(account_id));

-- The order a pack came from. One order gives credits once.
alter table public.data_credits add column order_id uuid unique references public.data_orders(id);
alter table public.data_credits add constraint data_credits_order check (order_id is null or kind = 'bought');

-- When the owner was last told that credits are low, and whether they want to be.
alter table public.data_accounts add column low_mailed_at timestamptz;
alter table public.notification_prefs add column api_credits boolean not null default true;

-- ---------- Buying (server only) ----------

-- An order waiting for its payment. The price comes from the server (src/lib/dataPacks.ts), never from the browser.
create function public.start_data_order(p_owner uuid, p_credits int, p_cents int) returns uuid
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
  return v_id;
end $$;

-- After the webhook checked Stripe's signature. Each event and each order counts once, and the amount has to match.
create function public.record_data_payment(p_event text, p_type text, p_order uuid, p_session text, p_amount int,
  p_currency text, p_payment_intent text) returns text
language plpgsql security definer set search_path = public as $$
declare v_order data_orders%rowtype; v_intent text := nullif(p_payment_intent, '');
begin
  select * into v_order from data_orders where id = p_order for update;
  if not found or v_order.stripe_session_id is distinct from p_session then return 'no order'; end if;
  insert into stripe_events (id, type) values (p_event, p_type) on conflict (id) do nothing;
  if not found then return 'repeat'; end if;
  if v_order.status <> 'pending' then return 'already ' || v_order.status; end if;
  if v_order.amount_cents <> p_amount or lower(v_order.currency) <> lower(p_currency) then
    update data_orders set status = 'failed', stripe_payment_intent = v_intent where id = p_order;
    return 'amount mismatch';
  end if;
  update data_orders set status = 'paid', paid_at = now(), stripe_payment_intent = v_intent where id = p_order;
  -- The account was deleted while its owner was paying. Admin shows the order, so it can be refunded.
  if v_order.account_id is null then return 'no account'; end if;
  insert into data_credits (account_id, kind, amount, expires_at, order_id)
    values (v_order.account_id, 'bought', v_order.credits, now() + interval '12 months', p_order);
  return 'credits added';
end $$;

-- A refund in two steps. First the credits go, under the same lock api_take uses, so they can't be spent while Stripe
-- returns the money. If Stripe doesn't answer, the order stays on 'refunding' and the same button tries again.
create function public.begin_data_refund(p_order uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_order data_orders%rowtype;
begin
  perform 1 from data_accounts where id = (select account_id from data_orders where id = p_order) for update;
  select * into v_order from data_orders where id = p_order for update;
  if not found or v_order.stripe_payment_intent is null or v_order.status not in ('paid', 'failed', 'refunding') then
    raise exception 'Only paid orders can be refunded';
  end if;
  if exists (select 1 from data_credits where order_id = p_order and used > 0) then
    raise exception 'Some of these credits were used, so this order can''t be refunded here';
  end if;
  delete from data_credits where order_id = p_order;
  update data_orders set status = 'refunding' where id = p_order;
  return v_order.stripe_payment_intent;
end $$;

create function public.finish_data_refund(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update data_orders set status = 'refunded', refunded_at = now() where id = p_order and status = 'refunding';
  if not found then raise exception 'This refund hasn''t started'; end if;
end $$;

-- ---------- Running low ----------

-- True when it's time to tell the owner: under a fifth left of the credits they're using now, or a page that needs more
-- than there is. Said once, and again only after new credits came in (the free ones arrive each month).
create function private.data_low(p_account uuid, p_left int, p_refused boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update data_accounts a set low_mailed_at = now()
    from (select coalesce(sum(c.amount) filter (where c.used < c.amount), 0) as total, max(c.created_at) as newest from data_credits c where c.account_id = p_account and c.expires_at > now()) t
    where a.id = p_account and (p_refused or p_left = 0 or p_left * 5::bigint < t.total) and (a.low_mailed_at is null or a.low_mailed_at < t.newest);
  return found;
end $$;
revoke execute on function private.data_low(uuid, int, boolean) from public;

-- api_take as in 068_data_accounts.sql, which also says when to tell the owner that credits are low.
drop function public.api_take(uuid, uuid[]);
create function public.api_take(p_account uuid, p_jobs uuid[])
returns table (ok boolean, reason text, fresh int, charged int, left_now int, jobs uuid[], low boolean)
language plpgsql security definer set search_path = public as $$
declare v_account data_accounts%rowtype; v_jobs uuid[]; v_new uuid[]; v_need int; v_left int; v_part int; v_lot record;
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
  return query select true, null::text, v_need, v_need, v_left, v_jobs, v_need > 0 and private.data_low(p_account, v_left, false);
end $$;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('start_data_order', 'record_data_payment', 'begin_data_refund', 'finish_data_refund', 'api_take') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

notify pgrst, 'reload schema';
