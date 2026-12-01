-- Applicant review (docs/m10-hiring.md, part 3): yes or no screening questions with the answer the company needs,
-- team ratings, and a note sent with a rejection.

-- ---------- Yes or no questions ----------
-- wanted: the answer the company needs. An applicant who answers otherwise is flagged for the company, never
-- turned away by Ocelot.
alter table public.job_questions
  add column kind text not null default 'text',
  add column wanted text,
  add constraint job_questions_kind check (kind in ('text', 'yes_no')),
  add constraint job_questions_wanted check (wanted is null or (kind = 'yes_no' and wanted in ('yes', 'no')));

-- As before (014_apply.sql), plus: yes or no questions take only yes or no, and the snapshot keeps each question's
-- kind and wanted answer, so the company sees the flag as it was when the person applied.
create or replace function public.apply_to_job(p_job uuid, p_resume uuid, p_answers jsonb default '{}', p_note text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_job jobs%rowtype;
  v_p profiles%rowtype;
  v_note text := trim(coalesce(p_note, ''));
  v_answers jsonb := coalesce(p_answers, '{}');
  v_qs jsonb;
  v_city text;
  v_id uuid;
begin
  if v_uid is null then raise exception 'Log in to apply.'; end if;
  select * into v_job from jobs where id = p_job;
  if not found or v_job.status <> 'published' or v_job.apply_method <> 'ocelot'
     or (v_job.expires_at is not null and v_job.expires_at <= now()) or org_suspended(v_job.org_id) then
    raise exception 'This job isn''t taking applications.';
  end if;
  if is_org_member(v_job.org_id) then raise exception 'You can''t apply to your own company''s job.'; end if;
  if exists (select 1 from applications where job_id = p_job and candidate_id = v_uid) then
    raise exception 'You already applied to this job.';
  end if;
  if (select count(*) from applications where candidate_id = v_uid and submitted_at > now() - interval '1 day') >= 50 then
    raise exception 'You''ve sent 50 applications today. Try again tomorrow.';
  end if;
  if not exists (select 1 from documents where id = p_resume and user_id = v_uid and deleted_at is null) then
    raise exception 'Choose your résumé.';
  end if;
  select * into v_p from profiles where id = v_uid;
  if coalesce(trim(v_p.full_name), '') = '' then raise exception 'Add your name.'; end if;
  if length(v_note) > 3000 then raise exception 'Keep the note under 3,000 characters.'; end if;
  if jsonb_typeof(v_answers) <> 'object' then raise exception 'Answer the questions.'; end if;
  if exists (select 1 from job_questions q where q.job_id = p_job and q.required and trim(coalesce(v_answers ->> q.id::text, '')) = '') then
    raise exception 'Answer the required questions.';
  end if;
  if exists (select 1 from job_questions q where q.job_id = p_job and q.kind = 'yes_no'
             and trim(coalesce(v_answers ->> q.id::text, '')) not in ('', 'yes', 'no')) then
    raise exception 'Answer the yes or no questions with yes or no.';
  end if;
  if exists (select 1 from job_questions q where q.job_id = p_job and length(trim(coalesce(v_answers ->> q.id::text, ''))) > 2000) then
    raise exception 'Keep each answer under 2,000 characters.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('prompt', q.prompt, 'answer', trim(coalesce(v_answers ->> q.id::text, '')),
      'kind', q.kind, 'wanted', q.wanted) order by q.position), '[]')
    into v_qs from job_questions q where q.job_id = p_job;
  select name into v_city from places where slug = v_p.city;

  insert into applications (job_id, org_id, candidate_id, resume_id, snapshot, snapshot_version)
  values (p_job, v_job.org_id, v_uid, p_resume, jsonb_build_object(
    'name', trim(v_p.full_name), 'email', v_p.email, 'phone', v_p.phone, 'headline', v_p.headline,
    'city', v_city, 'country_code', v_p.country_code, 'years_experience', v_p.years_experience,
    'languages', to_jsonb(v_p.languages), 'links', v_p.links,
    'salary_hope', case when v_p.salary_hope_min is null then null else jsonb_build_object(
      'min', v_p.salary_hope_min, 'currency', v_p.salary_hope_currency, 'period', v_p.salary_hope_period) end,
    'answers', v_qs, 'note', nullif(v_note, ''), 'job_title', v_job.title), 2)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.apply_to_job(uuid, uuid, jsonb, text) from public, anon;
grant execute on function public.apply_to_job(uuid, uuid, jsonb, text) to authenticated;

-- ---------- Team ratings ----------
-- One to five stars per teammate per applicant. The company's team only: the candidate never sees ratings.
create table public.application_ratings (
  application_id uuid not null references public.applications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (application_id, user_id)
);
alter table public.application_ratings enable row level security;
create policy application_ratings_team on public.application_ratings for select using (
  exists (select 1 from public.applications a where a.id = application_id and public.is_org_member(a.org_id))
);
create policy application_ratings_own on public.application_ratings for all using (
  user_id = auth.uid() and exists (select 1 from public.applications a where a.id = application_id and public.is_org_member(a.org_id))
) with check (
  user_id = auth.uid() and exists (select 1 from public.applications a where a.id = application_id and public.is_org_member(a.org_id))
);

-- ---------- A note with a rejection ----------
-- The note goes in the candidate's email and on the stage change they see on their card.
alter table public.application_events add column message text,
  add constraint application_events_message check (message is null or length(message) between 1 and 3000);

create or replace function public.reject_with_note(p_app uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare v_app applications%rowtype; v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  select * into v_app from applications where id = p_app;
  if not found or not is_org_member(v_app.org_id) then raise exception 'That applicant wasn''t found.'; end if;
  if v_app.hiring_stage in ('rejected', 'withdrawn', 'hired') then raise exception 'This applicant can''t be moved to Not moving forward now.'; end if;
  if length(v_note) > 3000 then raise exception 'Keep the note under 3,000 characters.'; end if;
  update applications set hiring_stage = 'rejected' where id = p_app;
  update application_events set message = v_note
  where id = (select id from application_events where application_id = p_app and kind = 'stage' and to_stage = 'rejected' order by created_at desc limit 1);
end $$;
revoke execute on function public.reject_with_note(uuid, text) from public, anon;
grant execute on function public.reject_with_note(uuid, text) to authenticated;
