-- Hiding, viewed jobs and "New since your last visit" (docs/m9-job-search.md, part 2). All of it is the person's own:
-- nobody else, employers included, can read or change it.

-- Jobs and companies someone doesn't want to see again. Find jobs leaves them out; the Hidden tab brings them back.
create table public.hidden_jobs (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
create table public.hidden_companies (
  user_id uuid not null references auth.users(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, org_id)
);
-- Jobs someone opened, so the list can dim them. Only the last 180 days are kept.
create table public.viewed_jobs (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, job_id)
);

alter table public.hidden_jobs enable row level security;
alter table public.hidden_companies enable row level security;
alter table public.viewed_jobs enable row level security;
create policy hidden_jobs_own on public.hidden_jobs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy hidden_companies_own on public.hidden_companies for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy viewed_jobs_own on public.viewed_jobs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create trigger hidden_jobs_limit before insert on public.hidden_jobs for each row execute function public.limit_rows('5000');
create trigger hidden_companies_limit before insert on public.hidden_companies for each row execute function public.limit_rows('500');

create or replace function public.prune_viewed_jobs() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from viewed_jobs where user_id = new.user_id and viewed_at < now() - interval '180 days';
  return new;
end $$;
create trigger viewed_jobs_prune after insert on public.viewed_jobs for each row execute function public.prune_viewed_jobs();

-- "New since your last visit": a visit starts when Find jobs opens more than 30 minutes after the last time. The time
-- before that visit stays put for the whole visit, so a refresh doesn't wipe out what's new. A first visit counts the
-- last day as new.
alter table public.profiles
  add column jobs_seen_at timestamptz,
  add column jobs_seen_before timestamptz;

create or replace function public.mark_jobs_seen() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare v_before timestamptz;
begin
  if auth.uid() is null then return null; end if;
  update profiles set
    jobs_seen_before = case when jobs_seen_at is null or jobs_seen_at < now() - interval '30 minutes'
      then coalesce(jobs_seen_at, now() - interval '1 day') else jobs_seen_before end,
    jobs_seen_at = case when jobs_seen_at is null or jobs_seen_at < now() - interval '30 minutes' then now() else jobs_seen_at end
  where id = auth.uid()
  returning jobs_seen_before into v_before;
  return v_before;
end $$;
revoke execute on function public.mark_jobs_seen() from public, anon;
grant execute on function public.mark_jobs_seen() to authenticated;
