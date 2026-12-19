-- Résumé check (docs/m12-resume-check.md): "Optimize my résumé for this job" on a job page. The server reads the
-- résumé's words, sends them with the job to an AI model, and saves only the result here: a match score, the job's
-- missing or weak keywords, and suggested rewrites of lines already on the résumé. The résumé text itself is never
-- stored.
--
-- Everything here is the candidate's alone. Companies never see a check, even for a résumé they received.

-- Limits on cost and misuse, changed by an admin: checks per person per day, and AI spend per calendar month (US dollars).
alter table public.app_settings add column resume_check_daily_limit int not null default 10 check (resume_check_daily_limit >= 0);
alter table public.app_settings add column resume_check_monthly_usd numeric(10, 2) not null default 100 check (resume_check_monthly_usd >= 0);

-- One saved result per résumé, job and version of the job's text. The same résumé and the same job text return this
-- result without asking the model again. Only the server writes rows (after checking who is asking and the limits).
create table public.resume_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  job_version text not null,
  score int not null check (score between 0 and 100),
  result jsonb not null,
  model text not null,
  created_at timestamptz not null default now(),
  unique (document_id, job_id, job_version)
);
create index resume_checks_user on public.resume_checks(user_id, created_at desc);
create index resume_checks_job on public.resume_checks(job_id);

alter table public.resume_checks enable row level security;
create policy resume_checks_own_read on public.resume_checks for select using (user_id = auth.uid());
create policy resume_checks_own_delete on public.resume_checks for delete using (user_id = auth.uid());
revoke insert, update on public.resume_checks from anon, authenticated;

-- Every model call, for the daily and monthly limits. Kept apart from the results, so deleting a result doesn't give
-- back a check. No résumé or job text: only who, when, tokens and cost. When an account is deleted its rows lose the
-- person and keep the cost, so the month's spend stays right.
create table public.resume_check_usage (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz not null default now()
);
create index resume_check_usage_user on public.resume_check_usage(user_id, created_at desc);
create index resume_check_usage_month on public.resume_check_usage(created_at);

alter table public.resume_check_usage enable row level security;
create policy resume_check_usage_own_read on public.resume_check_usage for select using (user_id = auth.uid());
revoke insert, update, delete on public.resume_check_usage from anon, authenticated;

-- A deleted résumé takes its checks with it. A résumé sent to a company is only hidden (014), so this runs on that too.
create or replace function public.drop_resume_checks() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from resume_checks where document_id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.drop_resume_checks() from public, anon, authenticated;
create trigger documents_drop_resume_checks after update of deleted_at on public.documents
  for each row execute function public.drop_resume_checks();

-- What résumé checks cost since a moment, everyone together. For the monthly limit and the admin billing page;
-- the server calls it with the service role.
create or replace function public.resume_check_spend(p_since timestamptz) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(cost_usd), 0) from resume_check_usage where created_at >= p_since
$$;
revoke execute on function public.resume_check_spend(timestamptz) from public, anon, authenticated;
grant execute on function public.resume_check_spend(timestamptz) to service_role;
