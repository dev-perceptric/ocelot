-- Job stats for employers (docs/m10-hiring.md, part 1): how many times each job was opened, and its applicants.
-- Views are counted per job per day with no record of who viewed: visitors and signed-in people alike, never a
-- person. Saves stay out of employer stats, because tracker cards belong to candidates alone.

create table public.job_daily_views (
  job_id uuid not null references public.jobs(id) on delete cascade,
  day date not null default current_date,
  views int not null default 0 check (views >= 0),
  primary key (job_id, day)
);
alter table public.job_daily_views enable row level security;
-- Members of the job's company read their own jobs' counts. Nobody writes them except the server.
create policy job_daily_views_members on public.job_daily_views for select
  using (exists (select 1 from public.jobs j where j.id = job_id and public.is_org_member(j.org_id)));
revoke insert, update, delete on public.job_daily_views from anon, authenticated;

-- Adds one view to today's count. The server calls it (as the service role) when a job page or panel opens.
create or replace function public.count_job_view(p_job uuid) returns void
language sql security definer set search_path = public as $$
  insert into job_daily_views (job_id, day, views) values (p_job, current_date, 1)
  on conflict (job_id, day) do update set views = job_daily_views.views + 1
$$;
revoke execute on function public.count_job_view(uuid) from public, anon, authenticated;

-- One row per job of a company: views in all, views in the last 7 days, applications, and those still New.
-- Only the company's members (and its agency's staff) get anything back.
create or replace function public.job_stats(p_org uuid)
returns table (job_id uuid, views bigint, views_week bigint, applies bigint, new_applies bigint)
language sql stable security definer set search_path = public as $$
  select j.id,
    coalesce((select sum(v.views) from job_daily_views v where v.job_id = j.id), 0),
    coalesce((select sum(v.views) from job_daily_views v where v.job_id = j.id and v.day > current_date - 7), 0),
    (select count(*) from applications a where a.job_id = j.id),
    (select count(*) from applications a where a.job_id = j.id and a.hiring_stage = 'new')
  from jobs j
  where j.org_id = p_org and public.is_org_member(p_org)
$$;
revoke execute on function public.job_stats(uuid) from public, anon;
grant execute on function public.job_stats(uuid) to authenticated;
