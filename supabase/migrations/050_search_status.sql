-- Job search status (docs/m8-resumes-and-status.md, part 2): the person says where their search stands, and job
-- alerts follow it. Private like the rest of the profile (profiles_own_select in 001): employers never see it, and
-- applications don't copy it.
--   active  Actively looking: alerts as each search is set (daily or weekly)
--   open    Open to offers: alerts at most weekly
--   paused  Paused: no job alerts and no weekly digest
--   hired   Got a job: no job alerts and no weekly digest
-- Task reminders keep coming: they're the person's own follow-ups.

alter table public.profiles
  add column search_status text not null default 'active' check (search_status in ('active', 'open', 'paused', 'hired')),
  add column search_status_at timestamptz;

grant update (search_status) on public.profiles to authenticated;

create or replace function public.stamp_search_status() returns trigger
language plpgsql as $$
begin
  if new.search_status is distinct from old.search_status then new.search_status_at := now(); end if;
  return new;
end $$;
create trigger profiles_search_status before update on public.profiles
  for each row execute function public.stamp_search_status();

-- Saved searches whose time has come. Open to offers turns daily into weekly; paused and hired get none.
create or replace function public.due_alerts(p_limit int default 200, p_now timestamptz default now())
returns table (id uuid, user_id uuid, email text, name text, query text, filters jsonb, checked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.user_id, p.email, s.name, s.query, s.filters, s.checked_at
  from saved_searches s join profiles p on p.id = s.user_id
  where p.email is not null and p.search_status in ('active', 'open')
    and ((s.frequency = 'daily' and p.search_status = 'active' and s.checked_at < p_now - interval '23 hours')
      or (s.frequency in ('daily', 'weekly') and s.checked_at < p_now - interval '6 days 23 hours'))
  order by s.checked_at
  limit p_limit
$$;

-- The weekly digest is job news too: none while paused or after getting a job.
create or replace function public.due_digests(p_limit int default 1000, p_now timestamptz default now())
returns table (user_id uuid, email text)
language sql stable security definer set search_path = public as $$
  select n.user_id, p.email
  from notification_prefs n join profiles p on p.id = n.user_id
  where n.weekly_digest and p.email is not null and p.search_status in ('active', 'open')
    and (n.digest_sent_at is null or n.digest_sent_at < p_now - interval '6 days')
    and extract(isodow from p_now at time zone p.time_zone) = 1
    and extract(hour from p_now at time zone p.time_zone) >= 8
  limit p_limit
$$;

revoke execute on function public.due_alerts(int, timestamptz), public.due_digests(int, timestamptz) from public, anon, authenticated;
