-- Some employers post a job again and their board moves its date, so a job could say it was posted after Ocelot first
-- saw it. A job Ocelot already had was posted by the day it was first seen (066_job_dates.sql).
create or replace function public.save_posted_dates(p_ids uuid[], p_days date[]) returns void
language sql security definer set search_path = public as $$
  update jobs j set posted_at = least(d.day, (j.published_at at time zone 'utc')::date)
  from unnest(p_ids, p_days) as d(id, day) where j.id = d.id and j.posted_at is null
$$;
update public.jobs set posted_at = (published_at at time zone 'utc')::date
where source = 'ats' and posted_at > (published_at at time zone 'utc')::date;
