-- The new home page (docs/m13-data-homepage.md): people who want the hiring data leave their email here, and the page
-- shows how many companies are hiring right now.

create table public.early_access (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  company text check (length(company) <= 120),
  uses text[] not null default '{}' check (uses <@ array['app', 'api', 'datasets', 'webhooks', 'crm', 'assistant']),
  note text check (length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One row per person; sending the form again updates it.
create unique index early_access_email on public.early_access(email);

-- Nobody reads or writes this from the browser: the server saves the form, and Ocelot's admins read it in
-- /admin/early-access. No policy means no access.
alter table public.early_access enable row level security;
revoke all on public.early_access from anon, authenticated;
grant all on public.early_access to service_role;

-- Companies with at least one live job, from the same rows job search uses. hiring_companies stops at 5,000 of them.
create or replace function public.hiring_company_count()
returns bigint language sql stable security definer set search_path = public as $$
  select count(*) from orgs o
  where o.suspended_at is null and exists (select 1 from private.search_rows s where s.org_id = o.id)
$$;
revoke all on function public.hiring_company_count() from public;
grant execute on function public.hiring_company_count() to anon, authenticated, service_role;
