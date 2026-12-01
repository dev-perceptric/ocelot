-- Interview invites (docs/m10-hiring.md, part 4): the company offers up to three times, the candidate picks one, and
-- the interview lands on the candidate's own tracker card. The company sees the invite and the picked time; it never
-- reads the candidate's tracker, interviews or notes. All changes go through the functions below.

create table public.interview_invites (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  slots timestamptz[] not null check (cardinality(slots) between 1 and 3),
  minutes int not null default 45 check (minutes between 15 and 240),
  meeting_url text check (meeting_url is null or (meeting_url ~* '^https?://' and length(meeting_url) <= 2000)),
  message text not null default '' check (length(message) <= 2000),
  status text not null default 'open' check (status in ('open', 'chosen', 'cancelled')),
  chosen_slot timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((status = 'chosen') = (chosen_slot is not null))
);
create index interview_invites_app on public.interview_invites(application_id, created_at desc);
-- One open or picked invite per application at a time.
create unique index interview_invites_one_live on public.interview_invites(application_id) where status in ('open', 'chosen');

alter table public.interview_invites enable row level security;
create policy interview_invites_read on public.interview_invites for select using (
  public.is_org_member(org_id)
  or exists (select 1 from public.applications a where a.id = application_id and a.candidate_id = auth.uid())
);
revoke insert, update, delete on public.interview_invites from anon, authenticated;

-- The company sends times. A new invite replaces one still waiting; an applicant at New or Reviewing moves to
-- Interviewing (the candidate sees that update). Times must be in the future.
create or replace function public.send_interview_invite(p_app uuid, p_slots timestamptz[], p_minutes int default 45,
  p_url text default null, p_message text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare v_app applications%rowtype; v_id uuid; v_slots timestamptz[];
begin
  select * into v_app from applications where id = p_app;
  if not found or not is_org_member(v_app.org_id) then raise exception 'That applicant wasn''t found.'; end if;
  if v_app.hiring_stage in ('rejected', 'withdrawn', 'hired') then raise exception 'This applicant can''t be invited now.'; end if;
  select array_agg(distinct s order by s) into v_slots from unnest(p_slots) s where s is not null;
  if v_slots is null or cardinality(v_slots) = 0 then raise exception 'Choose at least one time.'; end if;
  if cardinality(v_slots) > 3 then raise exception 'Offer up to three times.'; end if;
  if exists (select 1 from unnest(v_slots) s where s <= now()) then raise exception 'Choose times in the future.'; end if;
  update interview_invites set status = 'cancelled' where application_id = p_app and status = 'open';
  if exists (select 1 from interview_invites where application_id = p_app and status = 'chosen') then
    raise exception 'A time was already picked. Cancel it first to offer new times.';
  end if;
  insert into interview_invites (application_id, org_id, slots, minutes, meeting_url, message, created_by)
  values (p_app, v_app.org_id, v_slots, coalesce(p_minutes, 45), nullif(trim(coalesce(p_url, '')), ''), trim(coalesce(p_message, '')), auth.uid())
  returning id into v_id;
  if v_app.hiring_stage in ('new', 'reviewing') then update applications set hiring_stage = 'interviewing' where id = p_app; end if;
  return v_id;
end $$;

-- The company takes an invite back, waiting or picked.
create or replace function public.cancel_interview_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update interview_invites set status = 'cancelled', chosen_slot = null
  where id = p_invite and status in ('open', 'chosen') and is_org_member(org_id);
  if not found then raise exception 'That invite wasn''t found.'; end if;
end $$;

-- The candidate picks one of the offered times. The interview goes on their tracker card for this application
-- (a new card if they deleted it), which moves the card to Interviewing. Returns the interview's id.
create or replace function public.choose_interview_slot(p_invite uuid, p_slot timestamptz) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_inv interview_invites%rowtype; v_app applications%rowtype; v_card uuid; v_company text; v_job text; v_id uuid;
begin
  select * into v_inv from interview_invites where id = p_invite;
  if not found then raise exception 'That invite wasn''t found.'; end if;
  select * into v_app from applications where id = v_inv.application_id;
  if v_app.candidate_id is distinct from auth.uid() then raise exception 'That invite wasn''t found.'; end if;
  if v_inv.status <> 'open' then raise exception 'This invite isn''t open any more.'; end if;
  if not (p_slot = any(v_inv.slots)) then raise exception 'Choose one of the times offered.'; end if;
  if p_slot <= now() then raise exception 'That time has passed. Ask for new times.'; end if;
  update interview_invites set status = 'chosen', chosen_slot = p_slot where id = p_invite;
  select name into v_company from orgs where id = v_app.org_id;
  select title into v_job from jobs where id = v_app.job_id;
  select id into v_card from tracker_items where application_id = v_app.id and user_id = auth.uid();
  if v_card is null then
    insert into tracker_items (user_id, job_id, application_id, title, company, stage, applied_at)
    values (auth.uid(), v_app.job_id, v_app.id, coalesce(v_job, 'Interview'), coalesce(v_company, ''), 'interviewing', v_app.submitted_at)
    returning id into v_card;
  end if;
  insert into interviews (user_id, item_id, starts_at, title, meeting_url, notes)
  values (auth.uid(), v_card, p_slot, left('Interview with ' || coalesce(v_company, 'the company'), 120), v_inv.meeting_url,
    left(concat_ws(E'\n\n', nullif(v_inv.message, ''), v_inv.minutes || ' minutes'), 5000))
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.send_interview_invite(uuid, timestamptz[], int, text, text), public.cancel_interview_invite(uuid),
  public.choose_interview_slot(uuid, timestamptz) from public, anon;
grant execute on function public.send_interview_invite(uuid, timestamptz[], int, text, text), public.cancel_interview_invite(uuid),
  public.choose_interview_slot(uuid, timestamptz) to authenticated;
