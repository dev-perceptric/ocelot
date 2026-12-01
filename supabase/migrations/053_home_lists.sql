-- Saved searches and followed companies on Home (docs/m9-job-search.md, part 3). The person's own: nobody else,
-- employers included, can read or change them. A company never learns who follows it.

create table public.company_follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, org_id)
);
alter table public.company_follows enable row level security;
create policy company_follows_own on public.company_follows for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create trigger company_follows_limit before insert on public.company_follows for each row execute function public.limit_rows('500');

-- When the person last opened each saved search, so Home can say how many jobs are new since then.
alter table public.saved_searches add column viewed_at timestamptz not null default now();
