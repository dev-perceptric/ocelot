-- Access boundary tests. Each block acts as one person and fails loudly if they see or change what they shouldn't.
-- People: Ana (employer at Acme), Ben (employer at Beta), Cam (candidate), Dee (another candidate).
\set ON_ERROR_STOP on
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@acme.test'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@beta.test'),
  ('00000000-0000-0000-0000-00000000000c', 'cam@mail.test'),
  ('00000000-0000-0000-0000-00000000000d', 'dee@mail.test');

create or replace function pg_temp.act(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), false);
  if p is null then set role anon; else set role authenticated; end if;
end $$;

create or replace function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if;
  raise notice 'ok: %', what;
end $$;

create or replace function pg_temp.fails(stmt text, what text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'ok: %', what;
    return;
  end;
  raise exception 'FAILED (should have been blocked): %', what;
end $$;

-- Profiles were made by the signup trigger.
select pg_temp.expect((select count(*) from profiles) = 4, 'every new account gets a profile');

-- Ana makes Acme and a draft job. Ben makes Beta.
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select create_org('Acme', 'acme');
insert into jobs (org_id, slug, title, created_by, workplace, eligible_countries)
  select id, 'acme-marketing-manager', 'Marketing Manager', auth.uid(), 'remote', '{VN}' from orgs where slug = 'acme';
select pg_temp.expect((select count(*) from jobs) = 1, 'Ana sees her draft');
select pg_temp.fails($$update jobs set status = 'published'$$, 'a member cannot publish a job themselves');
select pg_temp.fails($$update jobs set expires_at = now() + interval '90 days'$$, 'a member cannot change the end date');
select pg_temp.fails($$update jobs set status = 'pending_review'$$, 'an incomplete job cannot go to review');
update jobs set role = 'growth', seniority = 'mid', employment_type = 'full_time', description = repeat('Lead campaigns across Vietnam. ', 10);
update jobs set status = 'pending_review';
select pg_temp.fails(
  $$insert into jobs (org_id, slug, title, created_by, status) select id, 'x', 'X', auth.uid(), 'published' from orgs where slug = 'acme'$$,
  'a new job cannot start as published');
select pg_temp.fails($$update orgs set business_verified_at = now()$$, 'a member cannot mark their company verified');

reset role;
select id as acme from orgs where slug = 'acme' \gset
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
select create_org('Beta', 'beta');
select pg_temp.expect((select count(*) from jobs) = 0, 'Ben cannot see Acme''s job under review');
select pg_temp.expect((select count(*) from orgs) = 1, 'Ben sees only his own company');
select pg_temp.fails(
  format($$insert into org_members (org_id, user_id, role) values (%L, '00000000-0000-0000-0000-00000000000b', 'member')$$, :'acme'),
  'Ben cannot add himself to Acme');

-- Visitors see nothing until review passes.
select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs) = 0, 'visitors cannot see a job under review');

-- Ocelot publishes it (server, service role).
reset role;
set role service_role;
update jobs set status = 'published', published_at = now(), expires_at = now() + interval '30 days';
reset role;

select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs) = 1, 'visitors see a published job');
select pg_temp.expect((select count(*) from orgs) = 1, 'visitors see the company of a published job');
select pg_temp.expect((select count(*) from org_members) = 0, 'visitors cannot see company members');

-- Cam saves the job, then applies. The saved card becomes Applied.
reset role;
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-00000000000c', 'Cam CV', '00000000-0000-0000-0000-00000000000c/cv.pdf', 'application/pdf', 1000) returning id as cam_cv \gset
update profiles set full_name = 'Cam Tran' where id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.act('00000000-0000-0000-0000-00000000000c');
insert into tracker_items (user_id, job_id, title, company, notes)
  select auth.uid(), id, title, 'Acme', 'Ask about the team size' from jobs;
insert into tracker_items (user_id, title, company, url, notes)
  values (auth.uid(), 'Sales Lead', 'Elsewhere Co', 'https://example.com/job/1', 'Found on LinkedIn');
select pg_temp.fails($$insert into applications (job_id, org_id, candidate_id, snapshot) select id, org_id, auth.uid(), '{"name":"Someone else"}' from jobs$$,
  'applications go through apply_to_job only, so nobody can write their own snapshot');
select apply_to_job((select id from jobs), :'cam_cv', '{}', 'Hello Acme');
select pg_temp.expect((select snapshot->>'name' = 'Cam Tran' and snapshot->>'note' = 'Hello Acme' and resume_id = :'cam_cv' from applications), 'the snapshot is built from the profile');
select pg_temp.expect((select stage from tracker_items where job_id is not null) = 'applied', 'applying moves the saved card to Applied');
select pg_temp.expect((select count(*) from tracker_items) = 2, 'applying links the saved card instead of adding another');
update applications set hiring_stage = 'hired';
select pg_temp.expect((select hiring_stage from applications) = 'new', 'a candidate cannot change the hiring stage');
select pg_temp.fails($$update applications set snapshot = '{}'$$, 'a candidate cannot edit what was sent');

-- Dee cannot see Cam's anything, and cannot apply as Cam.
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select count(*) from tracker_items) = 0, 'Dee cannot see Cam''s tracker');
select pg_temp.expect((select count(*) from applications) = 0, 'Dee cannot see Cam''s application');
select pg_temp.expect((select count(*) from profiles) = 1, 'Dee sees only her own profile');
select pg_temp.fails(
  $$insert into applications (job_id, org_id, candidate_id) select id, org_id, '00000000-0000-0000-0000-00000000000c' from jobs$$,
  'Dee cannot apply in Cam''s name');

-- Ana sees the application and moves it. Cam's tracker stage stays where Cam put it.
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect((select count(*) from applications) = 1, 'Ana sees the application sent to Acme');
select pg_temp.expect((select count(*) from tracker_items) = 0, 'Ana cannot see Cam''s tracker');
select pg_temp.expect((select count(*) from tracker_events) = 0, 'Ana cannot see Cam''s tracker history');
select pg_temp.expect((select count(*) from profiles) = 1, 'Ana cannot read Cam''s live profile');
update applications set hiring_stage = 'reviewing';
insert into application_notes (application_id, author_id, body) select id, auth.uid(), 'Strong writing sample' from applications;

select pg_temp.act('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect((select count(*) from applications) = 0, 'Ben cannot see Acme''s applications');
select pg_temp.expect((select count(*) from application_notes) = 0, 'Ben cannot see Acme''s notes');
select pg_temp.expect((select count(*) from application_events) = 0, 'Ben cannot see Acme''s hiring history');

select pg_temp.act('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select stage from tracker_items where job_id is not null) = 'applied', 'the employer''s stage never moves the candidate''s card');
select pg_temp.expect((select count(*) from application_notes) = 0, 'Cam cannot see the hiring notes');
select pg_temp.expect(not exists (select 1 from application_events where to_stage = 'reviewing'), 'Cam does not see the internal Reviewing step');

select pg_temp.act('00000000-0000-0000-0000-00000000000a');
update applications set hiring_stage = 'interviewing';
select pg_temp.act('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect(exists (select 1 from application_events where to_stage = 'interviewing'), 'Cam sees the interview invite');
select withdraw_application(id) from applications;
select pg_temp.expect((select hiring_stage from applications) = 'withdrawn', 'Cam can withdraw');

-- Server-only functions are closed to people.
select pg_temp.fails($$select expire_jobs()$$, 'people cannot run the expiry job');
select pg_temp.fails($$select * from claim_queue(1)$$, 'people cannot take queue tasks');
select pg_temp.expect((select count(*) from jobs_queue) = 0, 'people cannot read the queue');

-- Expiry closes a job past its end date, and it leaves the public list.
reset role;
update jobs set expires_at = now() - interval '1 minute';
select pg_temp.expect(expire_jobs() = 1, 'expiry closes one job');
select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs where status = 'published') = 0, 'an expired job leaves the live list');
select pg_temp.expect((select status from jobs) = 'expired', 'an expired job keeps its page, marked closed');
reset role;

-- ---------- Milestone 1, part G: lists, profiles, deleted candidates ----------

select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.fails(
  format($$insert into jobs (org_id, slug, title, created_by, office_places) values (%L, 'g1', 'G1', auth.uid(), '{atlantis}')$$, :'acme'),
  'a job cannot use a city that is not on the list');
select pg_temp.fails(
  format($$insert into jobs (org_id, slug, title, created_by, eligible_countries) values (%L, 'g2', 'G2', auth.uid(), '{XX}')$$, :'acme'),
  'a job cannot use a country that is not on the list');
select pg_temp.fails(
  format($$insert into jobs (org_id, slug, title, created_by, salary_currency) values (%L, 'g3', 'G3', auth.uid(), 'CHF')$$, :'acme'),
  'a job cannot use a currency that is not on the list');
insert into jobs (org_id, slug, title, created_by, role, category, office_places, eligible_countries)
  values (:'acme', 'acme-seo-lead', 'SEO Lead', auth.uid(), 'seo', 'sales', '{ho-chi-minh-city}', '{VN,SG}');
select pg_temp.expect((select category from jobs where slug = 'acme-seo-lead') = 'marketing', 'a role sets its own category');

-- Changing a company's address keeps the old one; nobody else can take it.
update orgs set slug = 'acme-vn' where id = :'acme';
select pg_temp.expect(exists (select 1 from org_slug_history where slug = 'acme'), 'the old company address is kept');
select pg_temp.fails($$update orgs set office_places = '{atlantis}'$$, 'a company cannot use a city that is not on the list');
select pg_temp.fails($$update orgs set trusted = true$$, 'a member cannot mark their company trusted');
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
select pg_temp.fails($$update orgs set slug = 'acme'$$, 'another company cannot take an old address');

-- Profiles: people edit what they share, never their email.
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
update profiles set city = 'hanoi', work_countries = '{VN,SG}', open_to = '{remote}', languages = '{en,vi}' where id = auth.uid();
select pg_temp.expect((select country_code from profiles where id = auth.uid()) = 'VN', 'a city fills in its country');
select pg_temp.fails($$update profiles set email = 'x@y.z' where id = auth.uid()$$, 'a person cannot change the email on their profile');
select pg_temp.fails($$update profiles set work_countries = '{XX}' where id = auth.uid()$$, 'a profile cannot use a country that is not on the list');
select pg_temp.fails($$update profiles set open_to = '{anywhere}' where id = auth.uid()$$, 'open to only takes on-site, hybrid or remote');
insert into notification_prefs (user_id, weekly_digest) values (auth.uid(), true);

select pg_temp.act('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from notification_prefs) = 0, 'Cam cannot see Dee''s email choices');
select pg_temp.fails($$update applications set candidate_id = null$$, 'a candidate cannot detach their own application');

-- Cam deletes the account. Acme keeps the application without Cam's details; Cam's tracker is gone.
reset role;
insert into email_log (to_email, kind) values ('cam@mail.test', 'invite');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000c';
select pg_temp.expect((select count(*) from tracker_items) = 0, 'a deleted candidate''s tracker is gone');
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect((select count(*) from applications) = 1, 'the company keeps the application');
select pg_temp.expect((select candidate_id is null and snapshot = '{"deleted": true}' and candidate_deleted_at is not null from applications),
  'the kept application has no candidate details');
select pg_temp.expect((select count(*) from documents) = 0, 'the résumé sent with it is gone too');
select pg_temp.expect((select count(*) from email_log) = 0, 'people cannot read the email log');
reset role;

-- ---------- Milestone 1, part B ----------
update auth.users set email = 'dee@new.test' where id = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect((select email from profiles where id = '00000000-0000-0000-0000-00000000000d') = 'dee@new.test',
  'a confirmed email change reaches the profile');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
update profiles set intent = 'candidate', full_name = 'Dee Nguyen' where id = auth.uid();
select pg_temp.expect((select intent from profiles where id = auth.uid()) = 'candidate', 'a person can set why they are here');
select pg_temp.fails($$update profiles set intent = 'recruiter' where id = auth.uid()$$, 'intent is only candidate or employer');
insert into notification_prefs (user_id, weekly_digest) values (auth.uid(), false)
  on conflict (user_id) do update set weekly_digest = excluded.weekly_digest;
select pg_temp.expect((select weekly_digest from notification_prefs where user_id = auth.uid()) = false, 'a person can change their email choices');
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
update profiles set full_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000d';
reset role;
select pg_temp.expect((select full_name from profiles where id = '00000000-0000-0000-0000-00000000000d') = 'Dee Nguyen', 'nobody else can edit a profile');
-- ---------- Milestone 1, part D: the queue ----------
reset role;
insert into jobs_queue (kind, payload) values ('email', '{"to":"a@b.c"}'), ('email', '{"to":"bad"}'), ('email', '{"to":"x@y.z"}');
select pg_temp.expect((select count(*) from claim_queue(10)) = 3, 'the worker takes due tasks');
select pg_temp.expect((select count(*) from claim_queue(10)) = 0, 'a taken task is not taken twice');
select finish_queue(id) from jobs_queue where payload->>'to' = 'a@b.c';
select finish_queue(id, 'resend 500') from jobs_queue where payload->>'to' = 'x@y.z';
select finish_queue(id, 'resend 422 invalid address', true) from jobs_queue where payload->>'to' = 'bad';
select pg_temp.expect((select done_at is not null and error is null from jobs_queue where payload->>'to' = 'a@b.c'), 'a sent task is done');
select pg_temp.expect((select done_at is null and run_at > now() from jobs_queue where payload->>'to' = 'x@y.z'), 'a failed task waits, then tries again');
select pg_temp.expect((select done_at is not null and error like 'resend 422%' from jobs_queue where payload->>'to' = 'bad'), 'a task that can never work stops');
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.fails($$select finish_queue(1)$$, 'people cannot finish queue tasks');
reset role;
-- ---------- Milestone 1, part C: teams and invites ----------
reset role;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'fay@acme.test'),
  ('00000000-0000-0000-0000-0000000000f2', 'gus@mail.test');

-- Email verified follows the website and members' email domains; free email never counts.
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
update orgs set website = 'https://www.acme.test/about' where id = :'acme';
select pg_temp.expect((select email_verified_domain from orgs where id = :'acme') = 'acme.test', 'a member on the company domain makes it Email verified');
update orgs set website = 'gmail.com' where id = :'acme';
select pg_temp.expect((select email_verified_domain is null from orgs where id = :'acme'), 'a free email domain never counts');
update orgs set website = 'acme.test' where id = :'acme';
select pg_temp.fails(format($$update orgs set email_verified_domain = 'evil.test' where id = %L$$, :'acme'), 'nobody sets Email verified by hand');

-- Ana invites Fay as an admin.
select create_invite(:'acme', 'Fay@Acme.test', 'admin') as fay_token \gset
select pg_temp.expect((select status = 'open' and company = 'Acme' and email = 'fay@acme.test' from invite_preview(:'fay_token')), 'the invite link shows the company');
select pg_temp.fails(format($$select create_invite(%L, 'x@y.z', 'owner')$$, :'acme'), 'nobody is invited as an owner');

select pg_temp.act('00000000-0000-0000-0000-00000000000b');
select pg_temp.fails(format($$select create_invite(%L, 'x@y.z')$$, :'acme'), 'another company cannot invite to Acme');
select pg_temp.expect((select count(*) from org_invites) = 0, 'another company cannot see Acme''s invites');
select pg_temp.fails($$insert into org_invites (org_id, email, token_hash) select id, 'x@y.z', 'h' from orgs$$, 'invites are only made through create_invite');

select pg_temp.act('00000000-0000-0000-0000-0000000000f2');
select pg_temp.fails(format($$select accept_invite(%L)$$, :'fay_token'), 'an invite cannot be accepted by someone else');
select pg_temp.act('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(accept_invite(:'fay_token') = :'acme', 'Fay accepts her invite');
select pg_temp.expect((select role from org_members where org_id = :'acme' and user_id = auth.uid()) = 'admin', 'Fay joins with the invited role');
select pg_temp.fails(format($$select accept_invite(%L)$$, :'fay_token'), 'an invite link works once');

-- Admins can't touch owners or make themselves owner.
update org_members set role = 'member' where org_id = :'acme' and user_id = '00000000-0000-0000-0000-00000000000a';
delete from org_members where org_id = :'acme' and user_id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect((select role from org_members where org_id = :'acme' and user_id = '00000000-0000-0000-0000-00000000000a') = 'owner', 'an admin cannot demote or remove an owner');
select pg_temp.fails(format($$update org_members set role = 'owner' where org_id = %L and user_id = auth.uid()$$, :'acme'), 'an admin cannot make themself an owner');

-- Fay invites Gus as a member; Gus can't invite anyone.
select create_invite(:'acme', 'gus@mail.test') as gus_token \gset

select create_invite(:'acme', 'gus@mail.test') as gus_token \gset
select pg_temp.expect((select count(*) from org_invites where email = 'gus@mail.test' and revoked_at is null) = 1, 'a new invite to the same email replaces the old one');
select pg_temp.act('00000000-0000-0000-0000-0000000000f2');
select accept_invite(:'gus_token');
select pg_temp.fails(format($$select create_invite(%L, 'z@z.z')$$, :'acme'), 'a member cannot invite people');
select pg_temp.expect((select count(*) from org_invites) = 0, 'a member cannot see invites');
delete from org_members where org_id = :'acme' and user_id = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.expect((select count(*) from org_members where org_id = :'acme') = 3, 'a member cannot remove anyone');

update org_members set role = 'admin' where org_id = :'acme' and user_id = auth.uid();
select pg_temp.expect((select role from org_members where org_id = :'acme' and user_id = auth.uid()) = 'member', 'a member cannot promote themself');

-- The last owner stays until someone else is owner.
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.fails(format($$delete from org_members where org_id = %L and user_id = auth.uid()$$, :'acme'), 'the last owner cannot leave');
select pg_temp.fails(format($$update org_members set role = 'admin' where org_id = %L and user_id = auth.uid()$$, :'acme'), 'the last owner cannot step down');
update org_members set role = 'owner' where org_id = :'acme' and user_id = '00000000-0000-0000-0000-0000000000f1';
update org_members set role = 'admin' where org_id = :'acme' and user_id = auth.uid();
select pg_temp.expect((select role from org_members where org_id = :'acme' and user_id = auth.uid()) = 'admin', 'an owner steps down once someone else is owner');

select pg_temp.expect((select count(*) from team_members(:'acme')) = 3, 'members see their teammates');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select count(*) from team_members(:'acme')) = 0, 'outsiders cannot list a team');

-- A member can leave on their own.
select pg_temp.act('00000000-0000-0000-0000-0000000000f2');
delete from org_members where org_id = :'acme' and user_id = auth.uid();
select pg_temp.expect((select count(*) from org_members where org_id = :'acme') = 0, 'Gus left and sees no members');

-- Expired and cancelled links stop working; there's a cap on open invites.
select pg_temp.act('00000000-0000-0000-0000-0000000000f1');
select create_invite(:'acme', 'dee@new.test') as dee_token \gset
reset role;
update org_invites set expires_at = now() - interval '1 minute' where email = 'dee@new.test';
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.fails(format($$select accept_invite(%L)$$, :'dee_token'), 'an expired invite stops working');
select pg_temp.act('00000000-0000-0000-0000-0000000000f1');
do $$ begin for i in 1..20 loop perform create_invite((select id from orgs where slug = 'acme-vn'), 'p' || i || '@cap.test'); end loop; end $$;
select pg_temp.fails(format($$select create_invite(%L, 'p21@cap.test')$$, :'acme'), 'a company has at most 20 open invites');
select revoke_invite(id) from org_invites where email = 'p1@cap.test';
select pg_temp.expect((select revoked_at is not null from org_invites where email = 'p1@cap.test'), 'an admin can cancel an invite');

-- Deleting a whole company is allowed even though it has owners.
reset role;
delete from orgs where slug = 'beta';
select pg_temp.expect(not exists (select 1 from org_members m where not exists (select 1 from orgs o where o.id = m.org_id)), 'deleting a company removes its members');
-- ---------- Milestone 1, part E: suspending a company ----------
reset role;
insert into jobs (org_id, slug, title, status, published_at) values (:'acme', 'acme-live', 'Live role', 'published', now());
select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs where slug = 'acme-live') = 1, 'a live job is public');
reset role;
update orgs set suspended_at = now(), suspended_reason = 'Fee scam reports' where id = :'acme';
select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs where org_id = :'acme') = 0, 'a suspended company''s jobs leave public pages');
select pg_temp.expect((select count(*) from orgs where id = :'acme') = 0, 'a suspended company leaves public pages');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
reset role;
select id as live_job from jobs where slug = 'acme-live' \gset
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.fails(format($$select apply_to_job(%L, gen_random_uuid())$$, :'live_job'), 'nobody can apply to a suspended company');
select pg_temp.act('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect((select count(*) from jobs where org_id = :'acme') > 0, 'members of a suspended company still see their own jobs');
select pg_temp.fails($$update orgs set suspended_at = null$$, 'a member cannot lift a suspension');
select pg_temp.fails($$select admin_counts()$$, 'people cannot read admin numbers');
reset role;
select pg_temp.expect((select (admin_counts()->>'companies')::int) >= 1, 'admin numbers work for the server');
-- ---------- Milestone 2, part 1: posting and review ----------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a2', 'hanh@gamma.test');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select create_org('Gamma', 'gamma') as gamma \gset
insert into jobs (org_id, slug, title, created_by, role, seniority, employment_type, workplace, eligible_countries, description)
  values (:'gamma', 'gamma-sdr', 'SDR', auth.uid(), 'sdr', 'entry', 'full_time', 'hybrid', '{VN}', repeat('Book meetings with B2B buyers. ', 10));
select pg_temp.fails($$update jobs set status = 'pending_review' where slug = 'gamma-sdr'$$, 'a hybrid job needs its office city before review');
update jobs set office_places = '{hanoi}', salary_min = 800 where slug = 'gamma-sdr';
select pg_temp.fails($$update jobs set status = 'pending_review' where slug = 'gamma-sdr'$$, 'pay needs a currency and period before review');
update jobs set salary_currency = 'USD', salary_period = 'month' where slug = 'gamma-sdr';
update jobs set status = 'pending_review' where slug = 'gamma-sdr';
select pg_temp.expect((select status from jobs where slug = 'gamma-sdr') = 'pending_review', 'a complete job goes to review');
select pg_temp.fails($$select publish_job(id) from jobs where slug = 'gamma-sdr'$$, 'people cannot publish through the review function');
select pg_temp.fails($$update jobs set slug = 'cheaper-slug' where slug = 'gamma-sdr'$$, 'a member cannot change a job''s address');
select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs where slug = 'gamma-sdr') = 0, 'a job under review is not public');

-- Ocelot sends it back with a note; Hanh fixes it and sends it again; Ocelot publishes it.
reset role;
select pg_temp.fails($$select send_back_job(id, '') from jobs where slug = 'gamma-sdr'$$, 'sending back needs a note');
select send_back_job(id, 'Add the commission range.') from jobs where slug = 'gamma-sdr';
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select status = 'rejected' and review_note = 'Add the commission range.' from jobs where slug = 'gamma-sdr'), 'the company sees the reviewer''s note');
update jobs set description = description || ' Commission: 10-20% of first-year deals.', status = 'pending_review' where slug = 'gamma-sdr';
select pg_temp.expect((select status = 'pending_review' and review_note is null from jobs where slug = 'gamma-sdr'), 'a fixed job goes back to review and the note clears');
reset role;
select publish_job(id) from jobs where slug = 'gamma-sdr';
select pg_temp.expect((select status = 'published' and expires_at between now() + interval '29 days' and now() + interval '31 days' from jobs where slug = 'gamma-sdr'), 'publishing makes a job live for 30 days');
select pg_temp.fails($$select publish_job(id) from jobs where slug = 'gamma-sdr'$$, 'a job is published once');

-- Changing what candidates see on a live job sends it back to review.
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
update jobs set title = 'Senior SDR' where slug = 'gamma-sdr';
select pg_temp.expect((select status from jobs where slug = 'gamma-sdr') = 'pending_review', 'editing a live job sends it back to review');
delete from jobs where slug = 'gamma-sdr';
select pg_temp.expect((select count(*) from jobs where slug = 'gamma-sdr') = 1, 'a job that was published cannot be deleted');
reset role;
select publish_job(id) from jobs where slug = 'gamma-sdr';

-- Trusted companies publish without waiting, and can edit live jobs.
update orgs set trusted = true where id = :'gamma';
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
update jobs set title = 'Lead SDR' where slug = 'gamma-sdr';
select pg_temp.expect((select status from jobs where slug = 'gamma-sdr') = 'published', 'a trusted company edits a live job without review');
insert into jobs (org_id, slug, title, created_by, role, seniority, employment_type, workplace, eligible_countries, description)
  values (:'gamma', 'gamma-ae', 'Account Executive', auth.uid(), 'account_executive', 'mid', 'full_time', 'remote', '{VN,SG}', repeat('Close new business across the region. ', 8));
update jobs set status = 'pending_review' where slug = 'gamma-ae';
select pg_temp.expect((select status = 'published' and published_at is not null from jobs where slug = 'gamma-ae'), 'a trusted company publishes without waiting');

-- Closing keeps the page public; drafts stay private; drafts can be deleted.
update jobs set status = 'closed' where slug = 'gamma-ae';
insert into jobs (org_id, slug, title, created_by) values (:'gamma', 'gamma-draft', 'Draft role', auth.uid());
select pg_temp.act(null);
select pg_temp.expect((select status from jobs where slug = 'gamma-ae') = 'closed', 'a closed job keeps its public page');
select pg_temp.expect((select count(*) from orgs where id = :'gamma') = 1, 'its company stays public');
select pg_temp.expect((select count(*) from jobs where slug = 'gamma-draft') = 0, 'drafts are private');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
delete from jobs where slug = 'gamma-draft';
select pg_temp.expect((select count(*) from jobs where slug = 'gamma-draft') = 0, 'a draft can be deleted');

-- Screening questions: up to 5, only by the company.
do $$ begin for i in 1..5 loop insert into job_questions (job_id, position, prompt) select id, i, 'Question number ' || i from jobs where slug = 'gamma-sdr'; end loop; end $$;
select pg_temp.fails($$insert into job_questions (job_id, prompt) select id, 'One too many' from jobs where slug = 'gamma-sdr'$$, 'a job has at most 5 questions');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select count(*) from job_questions jq join jobs j on j.id = jq.job_id where j.slug = 'gamma-sdr') = 5, 'anyone can read a live job''s questions');
select pg_temp.fails($$insert into job_questions (job_id, prompt) select id, 'Sneaky question' from jobs where slug = 'gamma-sdr'$$, 'outsiders cannot add questions');

-- A suspended company can't send jobs for review.
reset role;
update orgs set trusted = false, suspended_at = now() where id = :'gamma';
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
insert into jobs (org_id, slug, title, created_by, role, seniority, employment_type, workplace, eligible_countries, description)
  values (:'gamma', 'gamma-cs', 'CSM', auth.uid(), 'cs_manager', 'mid', 'full_time', 'remote', '{VN}', repeat('Keep customers happy and growing. ', 8));
select pg_temp.fails($$update jobs set status = 'pending_review' where slug = 'gamma-cs'$$, 'a suspended company cannot send jobs for review');
reset role;
-- ---------- Milestone 2, part 2: search ----------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a3', 'tam@delta.test');
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
select create_org('Delta Analytics', 'delta') as delta \gset
reset role;
insert into jobs (org_id, slug, title, role, category, seniority, employment_type, workplace, office_places, eligible_countries, salary_min, salary_currency, salary_period, description, status, published_at, featured_until) values
  (:'delta', 'd-seo', 'SEO Specialist', 'seo', 'marketing', 'mid', 'full_time', 'remote', '{}', '{VN,SG}', 1200, 'USD', 'month', 'Technical SEO and content for SaaS.', 'published', now() - interval '3 days', null),
  (:'delta', 'd-ae', 'Account Executive', 'account_executive', 'sales', 'senior', 'full_time', 'hybrid', '{hanoi}', '{VN}', null, null, null, 'Close deals with enterprise buyers.', 'published', now() - interval '1 day', null),
  (:'delta', 'd-csm', 'Customer Success Manager', 'cs_manager', 'customer_success', 'mid', 'contract', 'on_site', '{singapore-city}', '{SG}', null, null, null, 'Onboard and grow accounts.', 'published', now() - interval '5 days', now() + interval '3 days'),
  (:'delta', 'd-draft', 'Secret SEO Draft', 'seo', 'marketing', 'mid', 'full_time', 'remote', '{}', '{VN}', null, null, null, 'Not live.', 'draft', null, null);
select pg_temp.act(null);
select pg_temp.expect((select array_agg(slug order by ord) from (select slug, row_number() over () as ord from search_jobs() where org_id = :'delta') s) = '{d-csm,d-ae,d-seo}', 'promoted first, then newest; drafts never show');
select pg_temp.expect((select array_agg(slug) from search_jobs(q => 'seo') where org_id = :'delta') = '{d-seo}', 'keywords match titles and descriptions');
select pg_temp.expect((select count(*) from search_jobs(q => 'delta analytics') where org_id = :'delta') = 3, 'keywords match the company name');
select pg_temp.expect((select count(*) from search_jobs(q => '100%_') where org_id = :'delta') = 0, 'search text is not treated as a pattern');
select pg_temp.expect((select array_agg(slug) from search_jobs(workplaces => '{remote,hybrid}', country => 'VN') where org_id = :'delta') @> '{d-seo,d-ae}'
  and (select count(*) from search_jobs(workplaces => '{remote,hybrid}', country => 'VN') where org_id = :'delta') = 2, 'workplace and country filters');
select pg_temp.expect((select array_agg(slug) from search_jobs(city => 'hanoi') where org_id = :'delta') = '{d-ae}', 'city filter');
select pg_temp.expect((select array_agg(slug) from search_jobs(category => 'customer_success', types => '{contract}') where org_id = :'delta') = '{d-csm}', 'category and type filters');
select pg_temp.expect((select array_agg(slug) from search_jobs(pay_only => true) where org_id = :'delta') = '{d-seo}', 'pay shown filter');
reset role;
update orgs set suspended_at = now() where id = :'delta';
select pg_temp.act(null);
select pg_temp.expect((select count(*) from search_jobs() where org_id = :'delta') = 0, 'a suspended company''s jobs leave search');
reset role;
-- ---------- Milestone 2, part 3: reports ----------
reset role;
update orgs set suspended_at = null where id = :'gamma';
select id as gamma_draft from jobs where slug = 'gamma-cs' \gset
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
insert into reports (reporter_id, job_id, org_id, reason, details) select auth.uid(), id, org_id, 'fee_required', 'Asked me to pay for training.' from jobs where slug = 'gamma-sdr';
select pg_temp.fails($$insert into reports (reporter_id, job_id, org_id, reason) select auth.uid(), id, org_id, 'scam' from jobs where slug = 'gamma-sdr'$$, 'one open report per person per job');
select pg_temp.fails($$insert into reports (reporter_id, job_id, reason) select '00000000-0000-0000-0000-00000000000a', id, 'scam' from jobs where slug = 'gamma-sdr'$$, 'nobody reports in someone else''s name');
select pg_temp.fails($$insert into reports (reporter_id, job_id, reason, status) select auth.uid(), id, 'scam', 'dismissed' from jobs where slug = 'gamma-ae'$$, 'a report starts open');
select pg_temp.fails($$insert into reports (reporter_id, job_id, reason, admin_note) select auth.uid(), id, 'scam', 'pre-handled' from jobs where slug = 'gamma-ae'$$, 'reporters cannot write admin notes');
select pg_temp.fails(format($$insert into reports (reporter_id, job_id, reason) values (auth.uid(), %L, 'scam')$$, :'gamma_draft'), 'a draft job cannot be reported (it isn''t public)');
select pg_temp.expect((select count(*) from reports) = 1, 'a reporter sees their own report');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from reports) = 0, 'the reported company cannot see who reported it');
reset role;
-- ---------- Milestone 3, part 1: the tracker ----------
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select save_job(id) as saved_card from jobs where slug = 'gamma-sdr' \gset
select pg_temp.expect(save_job((select id from jobs where slug = 'gamma-sdr')) = :'saved_card', 'saving a job twice finds the same card');
select pg_temp.expect((select stage = 'saved' and title = 'Lead SDR' and company = 'Gamma' and location = 'Hybrid, Hanoi' from tracker_items where id = :'saved_card'), 'a saved card copies the listing');
select pg_temp.expect((select count(*) from tracker_events where item_id = :'saved_card' and kind = 'created') = 1, 'making a card is logged');
select pg_temp.fails(format($$select save_job(%L)$$, :'gamma_draft'), 'a job you cannot see cannot be saved');
select mark_applied(id) from jobs where slug = 'gamma-sdr';
select pg_temp.expect((select stage = 'applied' and applied_at is not null from tracker_items where id = :'saved_card'), 'Did you apply? Yes moves the card to Applied');
update tracker_items set stage = 'interviewing' where id = :'saved_card';
select mark_applied(id) from jobs where slug = 'gamma-sdr';
select pg_temp.expect((select stage from tracker_items where id = :'saved_card') = 'interviewing', 'a later Yes never moves a card backwards');
insert into tracker_items (user_id, title, company, url, notes) values (auth.uid(), 'Brand Lead', 'Elsewhere', 'https://elsewhere.test/jobs/1', 'Found on LinkedIn');
select pg_temp.fails($$insert into tracker_items (user_id, title, company, url) values (auth.uid(), 'Bad link', 'X', 'javascript:alert(1)')$$, 'a card link must be a web address');
select pg_temp.fails($$insert into tracker_items (user_id, title, company, contacts) values (auth.uid(), 'Bad contacts', 'X', '{"a":1}')$$, 'contacts are a list');
select pg_temp.fails($$insert into tracker_items (user_id, title, company) values ('00000000-0000-0000-0000-0000000000a2', 'Planted', 'X')$$, 'nobody adds cards to someone else''s tracker');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from tracker_items) = 0, 'the employer cannot see a candidate''s saved or applied cards');
select pg_temp.expect((select count(*) from tracker_events) = 0, 'or their history');
update tracker_items set notes = 'hacked';
reset role;
select pg_temp.expect((select notes from tracker_items where title = 'Brand Lead') = 'Found on LinkedIn', 'nobody else can edit a card');
-- ---------- Milestone 3, part 2: tasks and interviews ----------
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select id as brand_card from tracker_items where title = 'Brand Lead' \gset
insert into tasks (user_id, item_id, title, due_at) values (auth.uid(), :'brand_card', 'Follow up with Minh', now() + interval '2 days');
insert into tasks (user_id, title) values (auth.uid(), 'Update my CV');
select pg_temp.fails($$insert into tasks (user_id, title) values (auth.uid(), '   ')$$, 'a task needs a title');
insert into interviews (user_id, item_id, starts_at, title, meeting_url) values (auth.uid(), :'brand_card', now() + interval '3 days', 'Hiring manager', 'https://meet.test/abc');
select pg_temp.expect((select stage from tracker_items where id = :'brand_card') = 'interviewing', 'adding an interview moves a Saved card to Interviewing');
select pg_temp.expect((select count(*) from tracker_events where item_id = :'brand_card' and kind = 'interview') = 1, 'the interview is in the card''s history');
update tracker_items set stage = 'offer' where id = :'brand_card';
insert into interviews (user_id, item_id, starts_at) values (auth.uid(), :'brand_card', now() + interval '5 days');
select pg_temp.expect((select stage from tracker_items where id = :'brand_card') = 'offer', 'a later interview never moves a card backwards');
select pg_temp.fails(format($$insert into interviews (user_id, item_id, starts_at, meeting_url) values (auth.uid(), %L, now(), 'javascript:x')$$, :'brand_card'), 'a meeting link must be a web address');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from tasks) = 0 and (select count(*) from interviews) = 0, 'nobody else can see tasks or interviews');
select pg_temp.fails(format($$insert into tasks (user_id, item_id, title) values (auth.uid(), %L, 'Sneaky')$$, :'brand_card'), 'nobody can add a task to someone else''s card');
select pg_temp.fails(format($$insert into interviews (user_id, item_id, starts_at) values (auth.uid(), %L, now())$$, :'brand_card'), 'nobody can add an interview to someone else''s card');
reset role;
-- ---------- Milestone 3, part 3: résumés ----------
-- The server adds résumé rows after checking the file; people can't add their own.
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.fails($$insert into documents (user_id, name, storage_path, mime_type, size_bytes) values (auth.uid(), 'CV', auth.uid() || '/a.pdf', 'application/pdf', 100)$$, 'people cannot add a résumé without the server''s check');
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000e', 'eve@mail.test');
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-00000000000d', 'Dee CV 2026', '00000000-0000-0000-0000-00000000000d/a.pdf', 'application/pdf', 1000) returning id as dee_cv \gset
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-00000000000e', 'Eve CV', '00000000-0000-0000-0000-00000000000e/b.pdf', 'application/pdf', 1000) returning id as eve_cv \gset
select pg_temp.fails($$insert into documents (user_id, name, storage_path, mime_type, size_bytes) values ('00000000-0000-0000-0000-00000000000d', 'Not mine', '00000000-0000-0000-0000-00000000000e/c.pdf', 'application/pdf', 1000)$$, 'a résumé row must point inside its owner''s folder');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
update documents set name = 'Dee CV marketing' where id = :'dee_cv';
select pg_temp.expect((select name from documents where id = :'dee_cv') = 'Dee CV marketing', 'people can rename their résumés');
select pg_temp.fails(format($$update documents set storage_path = '00000000-0000-0000-0000-00000000000e/b.pdf' where id = %L$$, :'dee_cv'), 'and nothing else about them');
select pg_temp.expect((select count(*) from documents) = 1, 'people see only their own résumés');
update tracker_items set resume_id = :'dee_cv' where id = :'brand_card';
select pg_temp.expect((select resume_id from tracker_items where id = :'brand_card') = :'dee_cv', 'a card can show which résumé was used');
select pg_temp.fails(format($$update tracker_items set resume_id = %L where id = %L$$, :'eve_cv', :'brand_card'), 'a card cannot point at someone else''s résumé');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from documents) = 0, 'employers cannot see résumés that weren''t sent to them');
delete from documents;
select pg_temp.act('00000000-0000-0000-0000-00000000000e');
delete from documents where id = :'dee_cv';
select pg_temp.expect((select count(*) from documents) = 1, 'and another candidate sees only their own');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
delete from documents where id = :'dee_cv';
select pg_temp.expect((select resume_id is null from tracker_items where id = :'brand_card'), 'deleting a résumé clears it from cards');
reset role;
select pg_temp.expect((select count(*) from documents where user_id = '00000000-0000-0000-0000-00000000000e') = 1, 'nobody else can delete a résumé');
-- ---------- Milestone 4, part 1: applying ----------
reset role;
update orgs set suspended_at = null, trusted = true where id = :'gamma';
update job_questions set required = true where position = 1 and job_id = (select id from jobs where slug = 'gamma-sdr');
update profiles set full_name = 'Dee Pham', phone = '+84 90 123 4567' where id = '00000000-0000-0000-0000-00000000000d';
update profiles set full_name = 'Eve Le' where id = '00000000-0000-0000-0000-00000000000e';
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-00000000000d', 'Dee CV', '00000000-0000-0000-0000-00000000000d/m4.pdf', 'application/pdf', 1000) returning id as dee_m4 \gset
select id as sdr from jobs where slug = 'gamma-sdr' \gset
select id as ae from jobs where slug = 'gamma-ae' \gset
select jsonb_object_agg(id, 'Answer ' || position) as answers from job_questions where job_id = :'sdr' \gset
update profiles set full_name = 'Hanh Vo' where id = '00000000-0000-0000-0000-0000000000a2';
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-0000000000a2', 'Hanh CV', '00000000-0000-0000-0000-0000000000a2/cv.pdf', 'application/pdf', 1000) returning id as hanh_cv \gset
update jobs set expires_at = now() - interval '1 minute' where id = :'sdr';
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.fails(format($$select apply_to_job(%L, %L, %L)$$, :'sdr', :'dee_m4', :'answers'), 'a job past its end date takes no applications, even before the expiry job runs');
reset role;
update jobs set expires_at = now() + interval '20 days' where id = :'sdr';
select pg_temp.act(null);
select pg_temp.fails(format($$select apply_to_job(%L, %L)$$, :'sdr', :'dee_m4'), 'visitors cannot apply');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.fails(format($$select apply_to_job(%L, %L, '{}')$$, :'sdr', :'dee_m4'), 'required questions need an answer');
select pg_temp.fails(format($$select apply_to_job(%L, %L, %L)$$, :'sdr', :'eve_cv', :'answers'), 'nobody can send someone else''s résumé');
select pg_temp.fails(format($$select apply_to_job(%L, %L, %L)$$, :'ae', :'dee_m4', :'answers'), 'a closed job takes no applications');
select pg_temp.fails(format($$select apply_to_job(%L, %L, %L, %L)$$, :'sdr', :'dee_m4', :'answers', repeat('x', 3001)), 'the note has a length limit');
select apply_to_job(:'sdr', :'dee_m4', :'answers', 'I led SDR teams before.') as dee_app \gset
select pg_temp.expect((select snapshot->>'name' = 'Dee Pham' and snapshot->>'phone' = '+84 90 123 4567' and snapshot->>'job_title' = 'Lead SDR'
  and jsonb_array_length(snapshot->'answers') = 5 and snapshot->'answers'->0->>'prompt' = 'Question number 1' and snapshot->'answers'->0->>'answer' = 'Answer 1'
  from applications where id = :'dee_app'), 'the snapshot holds the profile, the questions with answers and the job title');
select pg_temp.fails(format($$select apply_to_job(%L, %L, %L)$$, :'sdr', :'dee_m4', :'answers'), 'one application per job');
select pg_temp.expect((select application_id = :'dee_app' and stage = 'interviewing' and resume_id = :'dee_m4' from tracker_items where id = :'saved_card'),
  'applying links the saved card, keeps its stage and records the résumé');
update profiles set full_name = 'Dee Changed' where id = auth.uid();
select pg_temp.expect((select snapshot->>'name' from applications where id = :'dee_app') = 'Dee Pham', 'later profile edits never change what was sent');
update applications set hiring_stage = 'hired' where id = :'dee_app';
select pg_temp.expect((select hiring_stage from applications where id = :'dee_app') = 'new', 'the candidate cannot move the hiring stage');

-- The company: sees it, moves it, cannot withdraw it, and cannot apply to its own jobs.
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from applications where id = :'dee_app') = 1, 'the company sees the application');
select pg_temp.expect((select count(*) from documents where id = :'dee_m4') = 1, 'and the résumé details sent with it');
select pg_temp.fails(format($$select apply_to_job(%L, %L, %L)$$, :'sdr', :'hanh_cv', :'answers'), 'a company member cannot apply to their own company''s job');
select pg_temp.fails(format($$update applications set hiring_stage = 'withdrawn' where id = %L$$, :'dee_app'), 'only the candidate can withdraw');
update applications set hiring_stage = 'interviewing' where id = :'dee_app';
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect((select count(*) from applications) = 0 and (select count(*) from documents) = 0, 'other companies see nothing');

-- Deleting a sent résumé hides it and keeps it for the company.
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
delete from documents where id = :'dee_m4';
select pg_temp.expect((select deleted_at is not null from documents where id = :'dee_m4'), 'a sent résumé is hidden, not removed');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from documents where id = :'dee_m4') = 1, 'the company keeps the résumé it got');

-- Withdrawing is final and moves the candidate's own card.
select pg_temp.act('00000000-0000-0000-0000-00000000000e');
select pg_temp.fails(format($$select withdraw_application(%L)$$, :'dee_app'), 'nobody can withdraw someone else''s application');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select withdraw_application(:'dee_app');
select pg_temp.expect((select hiring_stage from applications where id = :'dee_app') = 'withdrawn', 'the candidate can withdraw');
select pg_temp.expect((select stage from tracker_items where id = :'saved_card') = 'withdrawn', 'withdrawing moves their card to Withdrawn');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails(format($$update applications set hiring_stage = 'offer' where id = %L$$, :'dee_app'), 'a withdrawn application cannot be moved');

-- A deleted account takes its sent résumés with it.
reset role;
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-00000000000e', 'Eve CV 2', '00000000-0000-0000-0000-00000000000e/m4.pdf', 'application/pdf', 1000) returning id as eve_m4 \gset
select pg_temp.act('00000000-0000-0000-0000-00000000000e');
select apply_to_job(:'sdr', :'eve_m4', :'answers') as eve_app \gset
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000e';
select pg_temp.expect((select count(*) from documents where user_id = '00000000-0000-0000-0000-00000000000e') = 0, 'deleting an account removes its sent résumés');
select pg_temp.expect((select candidate_id is null and resume_id is null and snapshot = '{"deleted": true}' from applications where id = :'eve_app'), 'and leaves the company a record without details');
-- ---------- Milestone 4, part 2: the applicant pipeline ----------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a4', 'lan@gamma.test');
insert into org_members (org_id, user_id, role) values (:'gamma', '00000000-0000-0000-0000-0000000000a4', 'member');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
insert into application_notes (application_id, author_id, body) values (:'dee_app', auth.uid(), 'Strong outbound numbers') returning id as hanh_note \gset
select pg_temp.fails(format($$insert into application_notes (application_id, author_id, body) values (%L, auth.uid(), '  ')$$, :'dee_app'), 'a note needs words');
select pg_temp.fails(format($$insert into application_notes (application_id, author_id, body) values (%L, '00000000-0000-0000-0000-0000000000a4', 'In Lan''s name')$$, :'dee_app'), 'nobody writes notes in a teammate''s name');
select pg_temp.fails(format($$update application_notes set body = 'Changed' where id = %L$$, :'hanh_note'), 'notes cannot be edited');
select pg_temp.act('00000000-0000-0000-0000-0000000000a4');
select pg_temp.expect((select count(*) from application_notes where id = :'hanh_note') = 1, 'teammates read each other''s notes');
delete from application_notes where id = :'hanh_note';
select pg_temp.expect((select count(*) from application_notes where id = :'hanh_note') = 1, 'but cannot delete them');
update applications set hiring_stage = 'reviewing' where id = :'eve_app';
select pg_temp.expect((select hiring_stage from applications where id = :'eve_app') = 'reviewing', 'any teammate can move an applicant');
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select count(*) from application_notes) = 0, 'the candidate never sees hiring notes');
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect((select count(*) from application_notes) = 0, 'other companies never see them');
select pg_temp.fails(format($$insert into application_notes (application_id, author_id, body) values (%L, auth.uid(), 'Sneaky')$$, :'dee_app'), 'other companies cannot add notes');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
delete from application_notes where id = :'hanh_note';
select pg_temp.expect((select count(*) from application_notes where id = :'hanh_note') = 0, 'the author can delete their note');
-- Part 3: each person turns new applicant emails on or off for themselves only.
insert into notification_prefs (user_id, new_applicants) values (auth.uid(), false)
  on conflict (user_id) do update set new_applicants = false;
select pg_temp.expect((select new_applicants from notification_prefs where user_id = auth.uid()) = false, 'a member can turn off new applicant emails');
select pg_temp.act('00000000-0000-0000-0000-0000000000a4');
update notification_prefs set new_applicants = true;
reset role;
select pg_temp.expect((select new_applicants from notification_prefs where user_id = '00000000-0000-0000-0000-0000000000a2') = false, 'nobody changes a teammate''s email choices');
-- ---------- Milestone 5, part 1: listing credits and payment ----------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a5', 'kai@zeta.test');
select set_payments(true);
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
select create_org('Zeta', 'zeta') as zeta \gset
create or replace function pg_temp.zeta_job(p_slug text) returns uuid language sql as $$
  insert into jobs (org_id, slug, title, created_by, role, seniority, employment_type, workplace, eligible_countries, description)
  select id, p_slug, 'Growth Marketer', auth.uid(), 'growth', 'mid', 'full_time', 'remote', '{VN}', repeat('Grow signups across Southeast Asia. ', 8)
  from orgs where slug = 'zeta' returning id $$;
select pg_temp.zeta_job('zeta-1') as z1 \gset
select pg_temp.expect((select payments_on from app_settings), 'everyone can see whether payments are on');
select pg_temp.fails(format($$update jobs set status = 'pending_review' where id = %L$$, :'z1'), 'with payments on, a job needs a credit to go to review');
select pg_temp.expect((select job_ready(:'z1')) is null, 'a complete job is ready');
select pg_temp.fails(format($$select attach_credit(%L)$$, :'z1'), 'no credit, nothing to attach');
select pg_temp.fails(format($$insert into entitlements (org_id, package) values (%L, 'founding')$$, :'zeta'), 'companies cannot give themselves credits');
select pg_temp.fails(format($$insert into orders (org_id, package) values (%L, 'standard')$$, :'zeta'), 'or write orders');
select pg_temp.fails(format($$select grant_credits(%L, 5, auth.uid())$$, :'zeta'), 'or call the founding credit function');
select pg_temp.fails(format($$select record_payment('evt_x', 'checkout.session.completed', gen_random_uuid(), 'cs_x', 4900, 'usd', 'pi_x')$$), 'or mark anything paid');
select pg_temp.fails($$select set_payments(false)$$, 'or turn payments off');
select pg_temp.fails($$update app_settings set payments_on = false$$, 'or change the setting directly');

reset role;
select grant_credits(:'zeta', 1, null);
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails(format($$select attach_credit(%L)$$, :'z1'), 'another company cannot touch Zeta''s jobs or credits');
select pg_temp.expect((select count(*) from entitlements where org_id = :'zeta') = 0, 'or see them');
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
select pg_temp.expect((select count(*) from entitlements where job_id is null) = 1, 'the company sees its credit');
select pg_temp.expect(attach_credit(:'z1') = 'founding', 'a founding credit goes on the job');
select pg_temp.expect(attach_credit(:'z1') = 'founding', 'asking again keeps the same credit');
update jobs set status = 'pending_review' where id = :'z1';
select pg_temp.expect((select status from jobs where id = :'z1') = 'pending_review', 'with a credit, the job goes to review');
reset role;
select publish_job(:'z1');
select pg_temp.expect((select status = 'published' and featured_until is null from jobs where id = :'z1'), 'review passed and credit attached: the job is live');

-- A Featured payment through the webhook: the job goes to review by itself and is promoted for 7 days once live.
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
select pg_temp.zeta_job('zeta-2') as z2 \gset
reset role;
insert into orders (org_id, job_id, package, amount_cents, currency, stripe_session_id) values (:'zeta', :'z2', 'featured', 9900, 'USD', 'cs_2') returning id as o2 \gset
select pg_temp.expect(record_payment('evt_2', 'checkout.session.completed', :'o2', 'cs_2', 9900, 'usd', 'pi_2') = 'sent', 'a payment for a job sends it to review');
select pg_temp.expect(record_payment('evt_2', 'checkout.session.completed', :'o2', 'cs_2', 9900, 'usd', 'pi_2') = 'repeat', 'the same Stripe event is handled once');
select pg_temp.expect(record_payment('evt_2b', 'checkout.session.async_payment_succeeded', :'o2', 'cs_2', 9900, 'usd', 'pi_2') = 'already paid', 'a second event for a paid order adds nothing');
select pg_temp.expect((select count(*) from entitlements where order_id = :'o2') = 1, 'one credit per order');
select pg_temp.expect((select status from jobs where id = :'z2') = 'pending_review' and (select package from entitlements where job_id = :'z2') = 'featured', 'the job has its Featured credit');
select publish_job(:'z2');
select pg_temp.expect((select featured_until between now() + interval '6 days 23 hours' and now() + interval '7 days 1 minute' from jobs where id = :'z2'), 'Featured is promoted for 7 days from going live');

-- Payments that don't match are refused.
insert into orders (org_id, package, amount_cents, currency, stripe_session_id) values (:'zeta', 'standard', 4900, 'USD', 'cs_3') returning id as o3 \gset
select pg_temp.expect(record_payment('evt_3', 'checkout.session.completed', :'o3', 'cs_wrong', 4900, 'usd', 'pi_3') = 'no order', 'a payment from another checkout is ignored');
select pg_temp.expect(record_payment('evt_3b', 'checkout.session.completed', :'o3', 'cs_3', 100, 'usd', 'pi_3') = 'amount mismatch', 'a payment for the wrong amount is refused');
select pg_temp.expect((select status from orders where id = :'o3') = 'failed' and not exists (select 1 from entitlements where order_id = :'o3'), 'and adds no credit');

-- Refunds: only for listings that never went live. The job goes back to draft.
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
select pg_temp.zeta_job('zeta-4') as z4 \gset
reset role;
insert into orders (org_id, job_id, package, amount_cents, currency, stripe_session_id) values (:'zeta', :'z4', 'standard', 4900, 'USD', 'cs_4') returning id as o4 \gset
select record_payment('evt_4', 'checkout.session.completed', :'o4', 'cs_4', 4900, 'usd', 'pi_4');
select pg_temp.expect(can_refund(:'o4') and not can_refund(:'o2'), 'refunds are open only while the listing never went live');
select refund_order(:'o4');
select pg_temp.expect((select status from orders where id = :'o4') = 'refunded' and (select status from jobs where id = :'z4') = 'draft'
  and not exists (select 1 from entitlements where order_id = :'o4'), 'a refund removes the credit and moves the job back to draft');
select pg_temp.fails(format($$select refund_order(%L)$$, :'o2'), 'a listing that went live cannot be refunded');

-- A deleted draft gives its credit back.
select grant_credits(:'zeta', 1, null);
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
select attach_credit(:'z4');
delete from jobs where id = :'z4';
select pg_temp.expect((select count(*) from entitlements where job_id is null) = 1, 'deleting a draft returns its credit');

-- Live jobs aren't charged again; trusted companies still need a credit to publish a new job.
update jobs set title = 'Senior Growth Marketer' where id = :'z1';
select pg_temp.expect((select status from jobs where id = :'z1') = 'pending_review', 'editing a live job goes back to review without a new credit');
reset role;
update orgs set trusted = true where id = :'zeta';
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
select pg_temp.zeta_job('zeta-5') as z5 \gset
select pg_temp.zeta_job('zeta-6') as z6 \gset
select attach_credit(:'z5');
update jobs set status = 'pending_review' where id = :'z5';
select pg_temp.expect((select status from jobs where id = :'z5') = 'published', 'a trusted company publishes at once with a credit');
select pg_temp.fails(format($$update jobs set status = 'pending_review' where id = %L$$, :'z6'), 'and cannot publish without one');

-- With payments off, jobs need no credit.
reset role;
select set_payments(false);
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
update jobs set status = 'pending_review' where id = :'z6';
select pg_temp.expect((select status from jobs where id = :'z6') = 'published', 'with payments off, jobs go live without a credit');
reset role;
insert into orgs (name, slug) values ('Gone Co', 'gone-co') returning id as gone \gset
insert into orders (org_id, package, amount_cents, status) values (:'gone', 'standard', 4900, 'paid') returning id as gone_order \gset
delete from orgs where id = :'gone';
select pg_temp.expect((select org_id is null and org_name = 'Gone Co' from orders where id = :'gone_order'), 'orders stay as records when a company is deleted');
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
reset role;
select set_payments(true);
update orgs set trusted = false where id = :'zeta';
select pg_temp.act('00000000-0000-0000-0000-0000000000a5');
update jobs set title = 'Growth Lead' where id = :'z6';
select pg_temp.expect((select status from jobs where id = :'z6') = 'pending_review', 'a job that went live before payments were on is never charged for edits');
reset role;
select set_payments(false);
-- ---------- Milestone 5, part 3: alerts, digest and reminders ----------
select pg_temp.act('00000000-0000-0000-0000-00000000000d');
insert into saved_searches (user_id, name, filters, frequency) values (auth.uid(), 'Jobs in Vietnam', '{"country":"VN"}', 'weekly') returning id as dee_search \gset
select pg_temp.fails($$insert into saved_searches (user_id, name, filters) values (auth.uid(), '  ', '{}')$$, 'a saved search needs a name');
select pg_temp.fails($$insert into saved_searches (user_id, name, filters) values (auth.uid(), 'Bad', '[1]')$$, 'filters are an object');
select pg_temp.fails($$insert into saved_searches (user_id, name, filters) values ('00000000-0000-0000-0000-0000000000a2', 'Planted', '{}')$$, 'nobody saves searches for someone else');
select pg_temp.fails(format($$select * from alert_jobs(%L)$$, :'dee_search'), 'people cannot run alert queries');
select pg_temp.fails($$select * from due_alerts()$$, 'or list who gets alerts');
select pg_temp.fails($$select * from due_reminders()$$, 'or list task reminders');
select pg_temp.fails($$select * from due_digests()$$, 'or list digest readers');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from saved_searches) = 0, 'saved searches are private');

reset role;
update saved_searches set checked_at = now() - interval '8 days' where id = :'dee_search';
select pg_temp.expect(exists (select 1 from due_alerts() where id = :'dee_search'), 'a weekly search checked 8 days ago is due');
update saved_searches set checked_at = now() - interval '2 days' where id = :'dee_search';
select pg_temp.expect(not exists (select 1 from due_alerts() where id = :'dee_search'), 'a weekly search checked 2 days ago waits');
update saved_searches set checked_at = now() - interval '8 days' where id = :'dee_search';
select pg_temp.expect((select count(*) from alert_jobs(:'dee_search')) >= 1, 'it finds jobs published since it was checked');
select pg_temp.expect(not exists (select 1 from alert_jobs(:'dee_search') j where not ('VN' = any(j.eligible_countries)) or j.status <> 'published'),
  'only live jobs that match its filters');
update orgs set suspended_at = now() where id = :'zeta';
select pg_temp.expect(not exists (select 1 from alert_jobs(:'dee_search') j where j.org_id = :'zeta'), 'alerts leave out suspended companies');
update orgs set suspended_at = null where id = :'zeta';
update saved_searches set checked_at = now() + interval '1 minute' where id = :'dee_search';
select pg_temp.expect((select count(*) from alert_jobs(:'dee_search')) = 0, 'nothing new since the last check, nothing to send');
update saved_searches set frequency = 'daily', checked_at = now() - interval '1 hour' where id = :'dee_search';
select pg_temp.expect(not exists (select 1 from due_alerts() where id = :'dee_search'), 'a daily search checked an hour ago waits');
update saved_searches set frequency = 'off', checked_at = now() - interval '30 days' where id = :'dee_search';
select pg_temp.expect(not exists (select 1 from due_alerts() where id = :'dee_search'), 'a search set to off never sends');

-- Reminders: the morning a task is due, in the person's own time zone. 7 January 2030 is a Monday.
update profiles set time_zone = 'Asia/Ho_Chi_Minh' where id = '00000000-0000-0000-0000-00000000000d';
insert into tasks (user_id, title, due_at) values ('00000000-0000-0000-0000-00000000000d', 'Call Minh', '2030-01-07 10:00+07') returning id as call_task \gset
select pg_temp.expect(not exists (select 1 from due_reminders(500, '2030-01-07 07:30+07') where user_id = '00000000-0000-0000-0000-00000000000d'), 'no reminder before 8:00');
select pg_temp.expect((select tasks->0->>'title' from due_reminders(500, '2030-01-07 08:05+07') where user_id = '00000000-0000-0000-0000-00000000000d') = 'Call Minh', 'a reminder from 8:00 on the day');
select pg_temp.expect(not exists (select 1 from due_reminders(500, '2030-01-06 09:00+07') where user_id = '00000000-0000-0000-0000-00000000000d'), 'not the day before');
update tasks set reminded_at = now() where id = :'call_task';
select pg_temp.expect(not exists (select 1 from due_reminders(500, '2030-01-07 09:00+07') where user_id = '00000000-0000-0000-0000-00000000000d'), 'each task is reminded once');

-- The digest: Mondays from 8:00 in the person's time zone, once a week, only for people who turned it on.
insert into notification_prefs (user_id, weekly_digest) values ('00000000-0000-0000-0000-00000000000d', true)
  on conflict (user_id) do update set weekly_digest = true, digest_sent_at = null;
select pg_temp.expect(exists (select 1 from due_digests(1000, '2030-01-07 08:30+07') where user_id = '00000000-0000-0000-0000-00000000000d'), 'the digest goes Monday morning');
select pg_temp.expect(not exists (select 1 from due_digests(1000, '2030-01-08 09:00+07') where user_id = '00000000-0000-0000-0000-00000000000d'), 'not on Tuesday');
update notification_prefs set digest_sent_at = '2030-01-07 08:31+07' where user_id = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect(not exists (select 1 from due_digests(1000, '2030-01-07 09:30+07') where user_id = '00000000-0000-0000-0000-00000000000d'), 'once a week');
update notification_prefs set weekly_digest = false, digest_sent_at = null where user_id = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect(not exists (select 1 from due_digests(1000, '2030-01-07 08:30+07') where user_id = '00000000-0000-0000-0000-00000000000d'), 'never when turned off');
-- ---------- Job board sync ----------
reset role;
insert into job_sources (org_id, provider, board) values (:'gamma', 'greenhouse', 'gamma') returning id as src \gset
select pg_temp.fails($$insert into job_sources (org_id, provider, board) values (gen_random_uuid(), 'greenhouse', 'bad board/../x')$$, 'a board name is a plain name');
select pg_temp.fails(format($$insert into job_sources (org_id, provider, board) values (%L, 'greenhouse', 'gamma')$$, :'gamma'), 'each board is added once');
insert into jobs (org_id, slug, title, description, status, published_at, expires_at, source, source_id, external_id, apply_method, apply_url, eligible_countries, workplace)
  values (:'gamma', 'gamma-gh-1', 'Growth Marketer', 'Imported.', 'published', now(), now() + interval '30 days', 'ats', :'src', '101', 'external', 'https://boards.greenhouse.io/gamma/jobs/101', '{VN}', 'remote')
  returning id as gh1 \gset
select pg_temp.fails(format($$insert into jobs (org_id, slug, title, source, source_id, external_id, apply_method, apply_url) values (%L, 'gamma-gh-dup', 'Dup', 'ats', %L, '101', 'external', 'https://x.test')$$, :'gamma', :'src'), 'a board job is imported once');
select pg_temp.fails(format($$insert into jobs (org_id, slug, title, source, apply_method) values (%L, 'gamma-gh-2', 'No id', 'ats', 'external')$$, :'gamma'), 'an imported job keeps its board id');
select pg_temp.fails(format($$insert into jobs (org_id, slug, title, source, source_id, external_id, apply_method) values (%L, 'gamma-gh-3', 'On Ocelot', 'ats', %L, '103', 'ocelot')$$, :'gamma', :'src'), 'imported jobs apply on the company site');
select pg_temp.expect(exists (select 1 from due_sources() where id = :'src'), 'a new source syncs right away');
update job_sources set last_synced_at = now() - interval '1 hour' where id = :'src';
select pg_temp.expect(not exists (select 1 from due_sources() where id = :'src'), 'then waits 6 hours');
update job_sources set last_synced_at = now() - interval '7 hours' where id = :'src';
select pg_temp.expect(exists (select 1 from due_sources() where id = :'src'), 'and syncs again after');
update job_sources set active = false where id = :'src';
select pg_temp.expect(not exists (select 1 from due_sources() where id = :'src'), 'a paused source never syncs');

select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from job_sources) = 0, 'companies cannot see the sources list');
select pg_temp.fails(format($$insert into job_sources (org_id, provider, board) values (%L, 'lever', 'gamma')$$, :'gamma'), 'or add sources');
select pg_temp.fails($$select * from due_sources()$$, 'or run the sync list');
select pg_temp.fails($$select * from blocked_lanes$$, 'or see which systems block Ocelot');
select pg_temp.fails($$insert into blocked_lanes (lane) values ('greenhouse')$$, 'or stop a system from being read');
select pg_temp.fails($$select * from blocked_boards()$$, 'or list the boards that wait');
select pg_temp.fails(format($$update jobs set title = 'Changed' where id = %L$$, :'gh1'), 'the company cannot edit an imported job');
update jobs set status = 'closed' where id = :'gh1';
select pg_temp.expect((select status = 'closed' and closed_by_company from jobs where id = :'gh1'), 'but can close it');
select pg_temp.expect((select closed_at > now() - interval '1 minute' from jobs where id = :'gh1'), 'which saves when it closed');
reset role;

-- ---------- Milestone 16: when a job was posted and closed ----------
-- closed_at says when an employer closed a job. It's empty when Ocelot can't know that.
insert into jobs (org_id, slug, title, description, status, source, source_id, external_id, apply_method, apply_url, published_at, expires_at)
  select :'gamma', 'dates-' || g, 'Dated job ' || g, 'x', 'published', 'ats', :'src', 'dates-' || g, 'external', 'https://example.com/' || g, now(), now() + interval '9 days'
  from generate_series(1, 4) g;
select id as d1 from jobs where slug = 'dates-1' \gset
select id as d2 from jobs where slug = 'dates-2' \gset
select id as d3 from jobs where slug = 'dates-3' \gset
update jobs set status = 'closed', closed_at = '2026-12-20' where id = :'d1';
update jobs set status = 'closed' where id = :'d2';
update jobs set expires_at = now() - interval '1 hour' where id = :'d3';
select expire_jobs();
select pg_temp.expect((select closed_at = '2026-12-20' from jobs where id = :'d1'), 'the server says when a job left its board');
select pg_temp.expect((select closed_at is null from jobs where id = :'d2'), 'a job Ocelot took down has no closing date');
select pg_temp.expect((select status = 'expired' and closed_at is null from jobs where id = :'d3'), 'and neither has one whose 30 days ran out');
update jobs set title = 'Dated job one' where id = :'d1';
select pg_temp.expect((select closed_at = '2026-12-20' from jobs where id = :'d1'), 'a later change keeps the closing date');
update jobs set status = 'published' where id = :'d1';
select pg_temp.expect((select closed_at is null from jobs where id = :'d1'), 'opening again clears it');
select save_posted_dates(array[:'d1', :'d2']::uuid[], array['2026-12-01', '2026-12-02']::date[]);
select pg_temp.expect((select array_agg(posted_at order by slug) = '{2026-12-01,2026-12-02}' from jobs where id in (:'d1', :'d2')), 'posting dates are saved together');
select save_posted_dates(array[:'d1']::uuid[], array['2026-12-09']::date[]);
select pg_temp.expect((select posted_at = '2026-12-01' from jobs where id = :'d1'), 'the first one stays');
select save_posted_dates(array[:'d3']::uuid[], array[current_date + 1]::date[]);
select pg_temp.expect((select posted_at = (published_at at time zone 'utc')::date from jobs where id = :'d3'), 'a job seen before its board says it was posted keeps the day it was seen');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails(format($$select save_posted_dates(array[%L]::uuid[], array['2020-01-01']::date[])$$, :'d2'), 'companies cannot save posting dates');
insert into jobs (org_id, slug, title, created_by, posted_at, closed_at) values (:'gamma', 'dates-own', 'Our own job', '00000000-0000-0000-0000-0000000000a2', '2020-01-01', '2020-01-02') returning id as own \gset
select pg_temp.expect((select posted_at is null and closed_at is null from jobs where id = :'own'), 'or set the dates on a job they add');
update jobs set posted_at = '2020-01-01', closed_at = '2020-01-02' where id = :'own';
select pg_temp.expect((select posted_at is null and closed_at is null from jobs where id = :'own'), 'or on one they have');
update jobs set status = 'closed', closed_at = '2020-01-02' where id = :'d1';
select pg_temp.expect((select closed_at > now() - interval '1 minute' from jobs where id = :'d1'), 'closing a job always saves today');
reset role;
delete from jobs where slug like 'dates-%';
-- ---------- Job board discovery ----------
reset role;
select pg_temp.expect((select count(*) from board_candidates) > 400, 'the list of companies to look for is filled in');
insert into orgs (name, slug) values ('Lumen Labs', 'lumen-labs');
select pg_temp.expect((select name from board_candidates where slug = 'lumenlabs') = 'Lumen Labs', 'a new company on Ocelot is looked for too');
update board_candidates set checked_at = now();
select pg_temp.expect(not exists (select 1 from due_candidates()), 'names checked this week wait');
update board_candidates set checked_at = now() - interval '8 days' where slug in ('stripe', 'lumenlabs');
select pg_temp.expect((select array_agg(slug order by slug) from due_candidates()) = '{lumenlabs,stripe}', 'and are checked again after a week');
update board_candidates set skip = true where slug = 'lumenlabs';
update board_candidates set source_id = :'src' where slug = 'stripe';
select pg_temp.expect(not exists (select 1 from due_candidates()), 'boards already added, or deleted by Ocelot, are not looked for');
select pg_temp.fails($$insert into board_candidates (slug, name) values ('Bad Slug!', 'x')$$, 'names on the list are plain board names');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from board_candidates) = 0, 'companies cannot see the list');
select pg_temp.fails($$insert into board_candidates (slug, name) values ('sneaky', 'Sneaky')$$, 'or add to it');
select pg_temp.fails($$select * from due_candidates()$$, 'or run it');
reset role;
-- ---------- US and Canada first ----------
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b9', 'nora@mail.test');
select pg_temp.expect((select time_zone from profiles where id = '00000000-0000-0000-0000-0000000000b9') = 'America/New_York', 'new accounts start in New York time');
select pg_temp.expect((select count(*) from places where kind = 'city' and country_code in ('US', 'CA')) >= 30, 'US and Canadian cities are on the list');
select pg_temp.expect((select slug from places where kind = 'country' order by sort limit 1) = 'united-states', 'the United States comes first');
select pg_temp.act('00000000-0000-0000-0000-0000000000b9');
update profiles set salary_hope_min = 90000, salary_hope_currency = 'CAD', salary_hope_period = 'year', city = 'toronto' where id = auth.uid();
select pg_temp.expect((select salary_hope_currency = 'CAD' and country_code = 'CA' from profiles where id = auth.uid()), 'pay in CAD and Canadian cities work on profiles');
select pg_temp.fails($$update profiles set salary_hope_currency = 'XYZ' where id = auth.uid()$$, 'unknown currencies are still refused');
reset role;
select pg_temp.expect((select count(*) from job_sources where niche_only or cardinality(countries) <> (select count(*) from places where kind = 'country')) = 0, 'every job board takes every role from every country on the list (044_open_up.sql)');
-- ---------- The hourly run's pass ----------
reset role;
insert into cron_passes (token) values (repeat('a', 48));
insert into cron_passes (token, created_at) values (repeat('b', 48), now() - interval '10 minutes');
select pg_temp.expect(take_cron_pass(repeat('a', 48)), 'a fresh pass works');
select pg_temp.expect(not take_cron_pass(repeat('a', 48)), 'once');
select pg_temp.expect(not take_cron_pass(repeat('b', 48)), 'an old pass does not');
select pg_temp.expect(not take_cron_pass(repeat('c', 48)), 'nor a made-up one');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails($$insert into cron_passes (token) values (repeat('d', 48))$$, 'people cannot make passes');
select pg_temp.fails($$select take_cron_pass(repeat('d', 48))$$, 'or use them');
select pg_temp.fails($$update app_settings set last_cron_at = now() where id$$, 'or change the run record');
reset role;
-- ---------- Company logos ----------
reset role;
update orgs set logo_url = null, logo_checked_at = null where id = :'gamma';
select pg_temp.expect(exists (select 1 from due_logos() where org_id = :'gamma' and board = 'gamma'), 'a company with a job board and no logo gets one looked for');
update orgs set logo_checked_at = now() - interval '1 day' where id = :'gamma';
select pg_temp.expect(not exists (select 1 from due_logos() where org_id = :'gamma'), 'then waits 30 days');
update orgs set logo_checked_at = now() - interval '31 days' where id = :'gamma';
select pg_temp.expect(exists (select 1 from due_logos() where org_id = :'gamma'), 'and is looked at again after');
update orgs set logo_url = 'https://example.com/own.png' where id = :'gamma';
select pg_temp.expect(not exists (select 1 from due_logos() where org_id = :'gamma'), 'a company with its own logo is never touched');
update orgs set logo_url = null, logo_checked_at = null where id = :'zeta';
select pg_temp.expect(not exists (select 1 from due_logos() where org_id = :'zeta'), 'companies with no job board are left alone');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails($$select * from due_logos()$$, 'companies cannot run the logo list');
select pg_temp.fails(format($$update orgs set logo_checked_at = now() where id = %L$$, :'gamma'), 'or change when it was looked at');
reset role;
-- Clearing wrong logos (migration 061, run again here on sample companies) never touches what a company set itself.
insert into orgs (id, name, slug, website, logo_url, logo_checked_at)
select id::uuid, name, slug, website, replace(logo, 'ID', id), now() from (values
  ('00000000-0000-0000-0061-000000000001', 'Logo Test One', 'logo-test-one', 'https://ats.rippling.com', 'https://db.test/logos/ID/board-logo.png?v=1'),
  ('00000000-0000-0000-0061-000000000002', 'Breezy', 'logo-test-breezy', 'https://breezy.hr', 'https://db.test/logos/ID/board-logo.png?v=1'),
  ('00000000-0000-0000-0061-000000000003', 'Logo Test Own', 'logo-test-own', 'https://careers-own.icims.com', 'https://db.test/logos/ID/own.png'),
  ('00000000-0000-0000-0061-000000000004', 'Logo Test Team', 'logo-test-team', 'https://acme.breezy.hr', 'https://db.test/logos/ID/board-logo.png?v=1'),
  ('00000000-0000-0000-0061-000000000006', 'Logotestsix', 'logo-test-six', 'https://logotestsix.breezy.hr', 'https://db.test/logos/ID/board-logo.png?v=1'),
  ('00000000-0000-0000-0061-000000000005', 'Logo Test Right', 'logo-test-right', 'https://logotestright.com', 'https://db.test/logos/ID/board-logo.png?v=1')
) as v(id, name, slug, website, logo);
insert into org_members (org_id, user_id, role) values ('00000000-0000-0000-0061-000000000004', '00000000-0000-0000-0000-0000000000a2', 'owner');
\ir ../../supabase/migrations/061_wrong_logos.sql
select pg_temp.expect((select logo_url is null and website is null and logo_checked_at is null from orgs where slug = 'logo-test-one'), 'a job board system''s logo and address are cleared, and looked for again');
select pg_temp.expect((select logo_url is null and website is null from orgs where slug = 'logo-test-six'), 'also when the company''s name is part of that address');
select pg_temp.expect((select logo_url is not null and website = 'https://breezy.hr' from orgs where slug = 'logo-test-breezy'), 'the system''s own company keeps its own');
select pg_temp.expect((select logo_url like '%/own.png' and website is not null from orgs where slug = 'logo-test-own'), 'a logo the company uploaded stays');
select pg_temp.expect((select logo_url is not null and website is not null from orgs where slug = 'logo-test-team'), 'a company with people on Ocelot is left alone');
select pg_temp.expect((select logo_url is not null and website is not null and logo_checked_at is not null from orgs where slug = 'logo-test-right'), 'a right logo stays');
delete from orgs where slug like 'logo-test-%';
-- ---------- Search: companies take turns, more filters ----------
reset role;
insert into orgs (name, slug) values ('Mix One', 'mix-one'), ('Mix Two', 'mix-two'), ('Mix Three', 'mix-three');
insert into jobs (org_id, slug, title, description, status, published_at, expires_at, apply_method, apply_url, eligible_countries, workplace, salary_min, salary_max, salary_currency, salary_period)
select o.id, v.slug, 'Mixword Seller ' || v.slug, 'Sell things.', 'published', now() - v.age, now() + interval '30 days', 'external', 'https://example.com/apply', '{US}', 'remote', v.lo, v.hi, v.cur, v.per
from (values ('mix-one', 'm1a', interval '1 hour', null::int, null::int, null, null), ('mix-one', 'm1b', interval '2 hours', null, null, null, null),
             ('mix-one', 'm1c', interval '3 hours', null, null, null, null), ('mix-two', 'm2a', interval '10 days', 100000, 120000, 'USD', 'year'),
             ('mix-two', 'm2b', interval '12 days', null, null, null, null)) v(org, slug, age, lo, hi, cur, per)
join orgs o on o.slug = v.org;
select pg_temp.expect((select array_agg(left(slug, 2) order by ord) from (select slug, row_number() over () as ord from search_jobs(q => 'mixword')) s) in ('{m1,m2,m1,m2,m1}', '{m2,m1,m2,m1,m1}'), 'companies take turns: each one''s best job first');
select pg_temp.expect((select array_agg(slug order by ord) from (select slug, row_number() over () as ord from search_jobs(q => 'mixword', sort => 'new')) s) = '{m1a,m1b,m1c,m2a,m2b}', 'or newest first');
select pg_temp.expect((select count(*) from search_jobs(q => 'mixwo')) = 5, 'part of a word finds titles');
select pg_temp.expect((select array_agg(slug) from search_jobs(q => 'mixword', posted_days => 7)) @> '{m1a}' and not exists (select 1 from search_jobs(q => 'mixword', posted_days => 7) where slug = 'm2a'), 'posted in the last days');
select pg_temp.expect((select array_agg(slug) from search_jobs(q => 'mixword', min_pay => 100000)) = '{m2a}' and not exists (select 1 from search_jobs(q => 'mixword', min_pay => 150000)), 'lowest yearly pay');
select pg_temp.expect((select array_agg(slug order by slug) from search_jobs(company => 'mix-two')) = '{m2a,m2b}', 'one company');
select pg_temp.act(null);
select pg_temp.expect(exists (select 1 from live_companies() where slug = 'mix-one') and not exists (select 1 from live_companies() where slug = 'mix-three'), 'the company list has companies with live jobs only');
select pg_temp.expect((select count(*) from search_jobs(q => 'mixword')) = 5, 'visitors can search');
reset role;
-- ---------- Wrong boards on the look-for list ----------
reset role;
select pg_temp.expect((select string_agg(slug || ':' || name || ':' || coalesce(provider, '-'), ',' order by slug) from board_candidates where slug in ('meta', 'wise', 'disney'))
  = 'disney:Disney:-,meta:Meta:-,wise:Wise:-', 'names that came from someone else''s board go back to the company, with no board');
-- ---------- States and provinces ----------
reset role;
insert into orgs (name, slug) values ('Region Co', 'region-co');
insert into job_sources (org_id, provider, board) select id, 'lever', 'regionco' from orgs where slug = 'region-co';
insert into jobs (org_id, slug, title, description, status, published_at, expires_at, apply_method, apply_url, eligible_countries, workplace, office_places, office_regions, source, source_id, external_id)
select o.id, v.slug, 'Regionword Rep', 'Sell.', 'published', now(), now() + interval '30 days', 'external', 'https://example.com', v.c::text[], v.w, v.p::text[], v.r::text[], v.src,
  case when v.src = 'ats' then (select id from job_sources where board = 'regionco') end, case when v.src = 'ats' then v.slug end
from (values ('rg-austin', '{US}', 'on_site', '{austin}', '{}', 'employer'), ('rg-memphis', '{US}', 'on_site', '{}', '{US-TN}', 'ats'),
             ('rg-remote', '{US}', 'remote', '{}', '{}', 'ats'), ('rg-sneaky', '{US}', 'on_site', '{boston}', '{US-TX}', 'employer'),
             ('rg-toronto', '{CA}', 'hybrid', '{toronto}', '{}', 'employer')) v(slug, c, w, p, r, src)
join orgs o on o.slug = 'region-co';
select pg_temp.expect((select office_regions from jobs where slug = 'rg-austin') = '{US-TX}', 'a job gets the state of its office city');
select pg_temp.expect((select office_regions from jobs where slug = 'rg-memphis') = '{US-TN}', 'an imported job keeps the state its board names');
select pg_temp.expect((select office_regions from jobs where slug = 'rg-sneaky') = '{US-MA}', 'a company''s own job only gets the states of its cities');
select pg_temp.expect((select array_agg(slug order by slug) from search_jobs(q => 'regionword', region => 'US-TX')) = '{rg-austin,rg-remote}', 'Texas: offices there and remote jobs open to the US');
select pg_temp.expect((select array_agg(slug order by slug) from search_jobs(q => 'regionword', region => 'CA-ON')) = '{rg-toronto}', 'Ontario');
select pg_temp.expect((select array_agg(slug order by slug) from search_jobs(q => 'regionword', region => 'US-TN')) = '{rg-memphis,rg-remote}', 'a state from the location text');
select pg_temp.fails($$update jobs set office_regions = '{XX-YY}' where slug = 'rg-memphis'$$, 'only state and province codes are kept');
reset role;
-- ---------- More job boards ----------
reset role;
select pg_temp.expect((select count(*) from board_candidates where found_by = 'crawl') > 40000, 'boards from the web crawl are on the list');
select pg_temp.expect((select count(distinct provider) from board_candidates where found_by = 'crawl') = 18, 'of every kind Ocelot reads (ADP''s wait for a decision on its terms)');
update board_candidates set checked_at = now() - interval '8 days' where slug in ('wd-salesforce.wd12.external_career_site', 'ramp');
select pg_temp.expect(exists (select 1 from due_candidates() where slug = 'ramp') and not exists (select 1 from due_candidates() where found_by = 'crawl'), 'crawl boards wait a month');
update board_candidates set checked_at = now() - interval '31 days' where found_by = 'crawl' and provider = 'workday';
select pg_temp.expect(exists (select 1 from due_candidates(5000) where provider = 'workday'), 'then are checked again');
update board_candidates set checked_at = now();
insert into job_sources (org_id, provider, board) select id, 'workday', 'acme.wd5.External' from orgs where slug = 'region-co';
select pg_temp.expect(exists (select 1 from job_sources where provider = 'workday'), 'Workday boards can be added');
update job_sources set sync_hours = 24, last_synced_at = now() - interval '7 hours', active = true where provider = 'workday';
select pg_temp.expect(not exists (select 1 from due_sources() where provider = 'workday'), 'crawl boards sync once a day');
update job_sources set last_synced_at = now() - interval '25 hours' where provider = 'workday';
select pg_temp.expect(exists (select 1 from due_sources() where provider = 'workday'), 'and sync again after a day');
select pg_temp.expect((select max_imported_jobs from app_settings) = 1000000, 'imported jobs are capped at 1 million on Ocelot''s own database (065_common_words.sql)');
select pg_temp.expect(not exists (select 1 from due_sources(p_skip => '{workday:wd5}') where provider = 'workday'), 'a system that asked Ocelot to slow down is left out');
-- Systems take turns (075_board_lanes.sql).
update board_candidates set checked_at = null where found_by = 'crawl';
select pg_temp.expect((select count(distinct provider) from due_candidates(60) where found_by = 'crawl') = (select count(distinct provider) from board_candidates where found_by = 'crawl'), 'every system is among the first boards looked at, whatever its name starts with');
select pg_temp.expect(not exists (select 1 from due_candidates(200, now(), '{workday:wd1}') where board like '%.wd1.%') and exists (select 1 from due_candidates(200, now(), '{workday:wd1}') where board like '%.wd3.%'), 'one Workday data center can rest while the others go on');
update board_candidates set checked_at = now();
insert into job_sources (org_id, provider, board, last_synced_at) select id, 'lever', 'lane-' || g, now() - interval '30 days' from orgs, generate_series(1, 30) g where slug = 'region-co';
select pg_temp.expect((select provider from due_sources(2) offset 1) <> (select provider from due_sources(1)), 'the longest wait of each system comes first, not the longest of all');
delete from job_sources where board like 'lane-%';
insert into job_sources (org_id, provider, board) select id, 'oracle', 'acme.fa.us2.CX_1' from orgs where slug = 'region-co';
select pg_temp.expect(exists (select 1 from due_sources(100) where provider = 'oracle') and not exists (select 1 from due_sources(100, now(), '{oracle:us2}') where provider = 'oracle'), 'Oracle boards can be added, and rest by region');
delete from job_sources where provider = 'oracle';
insert into job_sources (org_id, provider, board) select id, p, 'acme' from orgs, unnest('{paylocity,adp}'::text[]) p where slug = 'region-co';
select pg_temp.expect((select count(*) from due_sources(100) where provider in ('paylocity', 'adp')) = 2, 'Paylocity and ADP boards can be added');
delete from job_sources where provider in ('paylocity', 'adp');
set role authenticated;
select pg_temp.fails($$select board_lane('lever', 'x')$$, 'people can''t call the server''s helper');
reset role;
select pg_temp.fails($$insert into job_sources (org_id, provider, board) select id, 'myspace', 'acme' from orgs where slug = 'region-co'$$, 'unknown board kinds are refused');
select pg_temp.fails($$insert into board_candidates (slug, name, found_by) values ('odd', 'Odd', 'rumor')$$, 'a list entry says where it came from');
reset role;
-- ---------- Duplicate jobs ----------
reset role;
insert into orgs (name, slug) values ('Dupe Co', 'dupe-co'), ('Dupe Co, Inc.', 'dupe-co-inc'), ('Other Dupe', 'other-dupe');
insert into job_sources (org_id, provider, board) select id, 'lever', 'dupeco' from orgs where slug = 'dupe-co-inc';
insert into jobs (org_id, slug, title, description, status, published_at, expires_at, apply_method, apply_url, eligible_countries, workplace, office_places, source, source_id, external_id)
select o.id, v.slug, v.title, v.descr, 'published', now() - v.age, now() + interval '30 days', 'external', 'https://example.com', '{US}', v.w, v.p::text[], v.src,
  case when v.src = 'ats' then (select id from job_sources where board = 'dupeco') end, case when v.src = 'ats' then v.slug end
from (values
  ('dupe-co', 'dp-a', 'Dupeword Account Executive - Remote, US', 'Short.', interval '3 hours', 'remote', '{}', 'employer'),
  ('dupe-co-inc', 'dp-b', 'Dupeword Account Executive', 'A much longer description of the same job.', interval '1 hour', 'remote', '{}', 'ats'),
  ('dupe-co', 'dp-c', 'Dupeword Account Executive - Enterprise', 'Other job.', interval '2 hours', 'remote', '{}', 'employer'),
  ('dupe-co', 'dp-d', 'Dupeword Account Executive', 'Office job.', interval '2 hours', 'on_site', '{austin}', 'employer'),
  ('other-dupe', 'dp-e', 'Dupeword Account Executive - Remote, US', 'Another company.', interval '2 hours', 'remote', '{}', 'employer')) v(org, slug, title, descr, age, w, p, src)
join orgs o on o.slug = v.org;
select pg_temp.expect((select dupe_key from jobs where slug = 'dp-a') = (select dupe_key from jobs where slug = 'dp-b'), 'the same job at the same company is one job, whatever the place words in its title');
select pg_temp.expect((select count(distinct dupe_key) from jobs where slug in ('dp-a', 'dp-c', 'dp-d', 'dp-e')) = 4, 'other titles, places and companies stay apart');
select pg_temp.expect((select array_agg(slug order by slug) from search_jobs(q => 'dupeword')) = '{dp-a,dp-c,dp-d,dp-e}', 'search shows one copy: the one posted on Ocelot');
select pg_temp.expect((select count(*) from search_jobs(q => 'dupeword')) = 4, 'and counts it once');
select pg_temp.expect(shown_copy((select dupe_key from jobs where slug = 'dp-b')) = 'dp-a', 'the other copy knows which one is shown');
update jobs set featured_until = now() + interval '1 day' where slug = 'dp-b';
select pg_temp.expect((select array_agg(slug order by slug) from search_jobs(q => 'dupeword')) = '{dp-b,dp-c,dp-d,dp-e}', 'a promoted copy is shown first');
update orgs set name = 'Renamed Dupe' where slug = 'dupe-co-inc';
select pg_temp.expect((select dupe_key from jobs where slug = 'dp-a') <> (select dupe_key from jobs where slug = 'dp-b'), 'a new company name changes the match');
select pg_temp.act(null);
select pg_temp.expect(shown_copy((select dupe_key from jobs where slug = 'dp-a')) = 'dp-a', 'visitors can ask which copy is shown');
reset role;
-- ---------- Role and place pages ----------
reset role;
select refresh_seo_counts();
select pg_temp.act(null);
select pg_temp.fails($$select refresh_seo_counts()$$, 'visitors cannot recount');
delete from seo_page_counts;
select pg_temp.expect((select count(*) from seo_page_counts) > 0, 'or change the counts');
select pg_temp.expect((select jobs from seo_counts() where area = 'all' and place = 'all') = (select count(*) from search_jobs()), 'page counts match search: one copy of each live job');
select pg_temp.expect((select jobs from seo_counts() where area = 'all' and place = 'region:US-TX') = (select count(*) from search_jobs(region => 'US-TX')) - (select coalesce(max(jobs), 0) from seo_counts() where area = 'all' and place = 'remote-in:US'),
  'a state counts its offices; remote jobs open to the whole country are counted apart');
select pg_temp.expect((select count(*) from sitemap_jobs()) = (select count(*) from search_jobs()), 'the sitemap lists each live job once');
reset role;
insert into jobs (org_id, slug, title, description, status, published_at, expires_at, apply_method, apply_url, eligible_countries, workplace)
select o.id, v.slug, 'Sitemapword Rep', 'Sell.', 'published', now(), now() + interval '30 days', 'external', 'https://example.com', '{US}', 'remote'
from (values ('sm-1'), ('sm-2')) v(slug) join orgs o on o.slug = 'region-co';
select pg_temp.act(null);
select pg_temp.expect((select count(*) from sitemap_jobs() where slug in ('sm-1', 'sm-2')) = 1, 'and leaves the other copy out');
reset role;
update orgs set suspended_at = now() where slug = 'region-co';
select refresh_seo_counts();
select pg_temp.act(null);
select pg_temp.expect(not exists (select 1 from sitemap_jobs() where slug like 'sm-%') and (select jobs from seo_counts() where area = 'all' and place = 'all') = (select count(*) from search_jobs()),
  'a suspended company''s jobs leave the sitemap and the counts');
reset role;
update orgs set suspended_at = null where slug = 'region-co';
-- ---------- Shown copies (036_search_speed.sql) ----------
reset role;
select pg_temp.expect(not exists (select dupe_key from jobs where status = 'published' group by dupe_key having count(*) filter (where shown) <> 1),
  'each live job group has exactly one shown copy');
select pg_temp.expect(not exists (select 1 from jobs where shown and status <> 'published'), 'jobs that are not live are never shown');
create temp table shown_probe as
  select j.id, j.shown from jobs j join orgs o on o.id = j.org_id join org_members m on m.org_id = o.id
  where m.user_id = '00000000-0000-0000-0000-00000000000a' and j.status = 'published' limit 1;
grant select on shown_probe to authenticated;
select pg_temp.expect((select count(*) from shown_probe) = 1, 'Ana has a live job to try with');
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
update jobs set shown = not shown where id = (select id from shown_probe);
reset role;
select pg_temp.expect((select j.shown from jobs j join shown_probe p on p.id = j.id) = (select shown from shown_probe), 'a company member cannot change which copy is shown');
select pg_temp.act(null);
select pg_temp.fails($$select refresh_shown()$$, 'visitors cannot recompute shown copies');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000c');
select pg_temp.fails($$select refresh_shown()$$, 'nor can signed-in people');
reset role;
-- Search runs as the owner (036_search_speed.sql), so it must apply the visitor rule itself.
reset role;
update orgs set suspended_at = now() where slug = 'region-co';
select pg_temp.act(null);
select pg_temp.expect(not exists (select 1 from search_jobs() where status <> 'published' or published_at is null), 'search shows only live jobs');
select pg_temp.expect(not exists (select 1 from search_jobs() j join orgs o on o.id = j.org_id where o.slug = 'region-co'), 'search hides a suspended company''s jobs')
  ;
select pg_temp.expect(not exists (select 1 from hiring_companies(5000) where slug = 'region-co'), 'and the companies list hides it');
select pg_temp.expect(search_jobs_count() = (select count(*) from search_jobs()), 'the search count matches the list');
select pg_temp.expect((select count(*) from search_jobs(p_limit => 2)) <= 2 and (select array_agg(id) from search_jobs(p_limit => 2, p_offset => 1)) is not distinct from
  (select array_agg(id) from (select id from search_jobs() offset 1 limit 2) x), 'a page is the same jobs as that part of the full list');
reset role;
update orgs set suspended_at = null where slug = 'region-co';
-- ---------- Search at 300,000 jobs (057_search_300k.sql) ----------
reset role;
select pg_temp.expect(not exists (select 1 from jobs j where j.status = 'published' and j.shown and j.published_at is not null
    and not exists (select 1 from private.search_rows s where s.id = j.id))
  and not exists (select 1 from private.search_rows s join jobs j on j.id = s.id where j.status <> 'published' or not j.shown or j.title <> s.title),
  'search''s short rows match the shown live jobs');
select pg_temp.act(null);
select pg_temp.fails($$select count(*) from private.search_rows$$, 'visitors cannot read the short rows');
select pg_temp.fails($$select * from private.words('sales')$$, 'or call the search helpers');
select pg_temp.expect(not exists (select 1 from pg_proc p where p.pronamespace = 'private'::regnamespace
  and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), 'no private helper can be run from outside');
select pg_temp.fails($$select private.sync_search_row(gen_random_uuid())$$, 'or rewrite a short row');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
select pg_temp.fails($$select count(*) from private.search_rows$$, 'nor can a company member');
reset role;
-- Every page, read one at a time, gives the full list in the same order, in both orders.
select pg_temp.expect((select array_agg(id order by n) from (select id, row_number() over () as n from search_jobs()) x) =
  (select array_agg(id order by p, n) from generate_series(0, 20) p, lateral (select id, row_number() over () as n from search_jobs(p_limit => 3, p_offset => p * 3)) y),
  'pages put together are the whole list');
select pg_temp.expect((select array_agg(id order by n) from (select id, row_number() over () as n from search_jobs(sort => 'new')) x) =
  (select array_agg(id order by p, n) from generate_series(0, 20) p, lateral (select id, row_number() over () as n from search_jobs(sort => 'new', p_limit => 3, p_offset => p * 3)) y),
  'newest first too');
-- Searches with words (065_common_words.sql) take shortcuts for the first pages, so they're checked against the full
-- list too, with every kind of match: in the title, in the text only, inside a longer word, and in the company's name.
-- Some jobs are promoted, some companies have several jobs, one is suspended.
begin;
insert into orgs (name, slug, suspended_at) select case when g = 5 then 'Zebraword Labs' else 'Word Co ' || g end, 'word-co-' || g, case when g = 9 then now() end from generate_series(1, 9) g;
insert into jobs (org_id, slug, title, description, status, published_at, featured_until, expires_at, apply_method, apply_url, eligible_countries, workplace)
select o.id, 'word-' || o.slug || '-' || n,
  case when (g + n) % 4 = 0 then 'Zebraword Lead ' || g || n when (g + n) % 4 = 1 then 'Zebrawordy Rep ' || g || n else 'Planner ' || g || n end,
  case when g % 3 = 0 or n % 2 = 0 then 'All about zebraword.' else 'Something else.' end,
  'published', now() - make_interval(hours => (g * 7 + n * 5) % 11), case when (g * n) % 7 = 3 then now() + interval '3 days' end, now() + interval '20 days',
  'external', 'https://example.com', case when n % 3 = 0 then '{DE}' else '{US}' end::text[], 'remote'
from generate_series(1, 9) g join orgs o on o.slug = 'word-co-' || g cross join lateral generate_series(1, 1 + g % 5) n;
create function pg_temp.same_pages(p_q text, p_sort text, p_country text, p_size int) returns boolean language sql as $$
  select (select array_agg(id order by n) from (select id, row_number() over () as n from search_jobs(q => p_q, sort => p_sort, country => p_country)) x)
    is not distinct from
    (select array_agg(id order by p, n) from generate_series(0, 60) p,
      lateral (select id, row_number() over () as n from search_jobs(q => p_q, sort => p_sort, country => p_country, p_limit => p_size, p_offset => p * p_size)) y)
$$;
select pg_temp.expect(pg_temp.same_pages(w, s, c, n), format('pages of "%s" (%s, %s, %s a page) are the whole list', w, s, coalesce(c, 'anywhere'), n))
from unnest(array['zebraword', 'zebra', 'about zebraword', 'planner', 'word co 3', 'nothinghere']) w, unnest(array['best', 'new']) s, unnest(array[null, 'DE']) c, unnest(array[1, 4]) n;
select pg_temp.expect((select count(*) from search_jobs(q => 'zebraword')) = search_jobs_count(q => 'zebraword') and search_jobs_count(q => 'zebraword') =
  (select count(*) from jobs j join orgs o on o.id = j.org_id where j.slug like 'word-%' and o.suspended_at is null and j.shown
    and (j.title ilike '%zebraword%' or j.description ilike '%zebraword%' or o.name ilike '%zebraword%')), 'a word finds every kind of match once, and the count agrees');
select pg_temp.expect((select title from search_jobs(q => 'zebraword', p_limit => 1, p_offset => (select count(*)::int from jobs where slug like 'word-%' and shown and featured_until > now()
    and org_id in (select id from orgs where suspended_at is null) and id in (select id from search_jobs(q => 'zebraword'))))) ilike '%zebraword%', 'after promoted jobs, title matches come first');
-- Suggestions: two letters match the start of a word, three or more match anywhere.
select pg_temp.expect(exists (select 1 from search_suggestions('ze') where kind = 'title' and label like 'Zebraword Lead%')
  and exists (select 1 from search_suggestions('la') where kind = 'company' and label = 'Zebraword Labs')
  and not exists (select 1 from search_suggestions('br') where label like 'Zebra%')
  and exists (select 1 from search_suggestions('bra') where label like 'Zebra%'), 'suggestions match the start of a word for two letters, and anywhere for more');
select pg_temp.expect(not exists (select 1 from search_suggestions('z')) and not exists (select 1 from search_suggestions(null)), 'one letter suggests nothing');
rollback;
-- The sitemap in parts: each part starts after the last job of the one before.
select pg_temp.act(null);
select pg_temp.expect((select array_agg(slug) from sitemap_jobs(null, null, 1000)) = (select array_agg(slug) from (
    select slug from sitemap_jobs(null, null, 2)
    union all select slug from sitemap_jobs((select published_at from sitemap_jobs(null, null, 2) offset 1), (select slug from sitemap_jobs(null, null, 2) offset 1), 1000)) x),
  'the sitemap reads part after part with nothing missed or repeated');
reset role;
-- A new job with no other copy is shown at once; the hourly pass mends a group with two shown copies or none.
insert into jobs (org_id, slug, title, description, status, published_at, expires_at, apply_method, apply_url, eligible_countries, workplace)
select o.id, 'lone-1', 'Loneword Rep', 'Sell.', 'published', now(), now() + interval '30 days', 'external', 'https://example.com', '{US}', 'remote'
from orgs o where o.slug = 'region-co';
select pg_temp.expect((select shown from jobs where slug = 'lone-1') and exists (select 1 from search_jobs(q => 'loneword')), 'a new job that is the only copy is shown at once');
alter table jobs disable trigger jobs_refresh_shown_update;
update jobs set shown = true where slug in ('sm-1', 'sm-2');
update jobs set shown = false where slug = 'lone-1';
alter table jobs enable trigger jobs_refresh_shown_update;
select refresh_shown();
select pg_temp.expect((select count(*) from jobs where slug in ('sm-1', 'sm-2') and shown) = 1 and (select shown from jobs where slug = 'lone-1')
  and (select count(*) from search_jobs(q => 'sitemapword')) = 1, 'the hourly pass leaves one shown copy in each group');
select pg_temp.expect((select shown_checked_at from app_settings) is not null, 'and notes when it ran');
-- ---------- Pages with one extra filter (037_seo_more.sql) ----------
reset role;
update jobs set seniority = 'senior', employment_type = 'contract', salary_min = 120000, salary_max = 160000, salary_currency = 'USD', salary_period = 'year'
where slug in ('sm-1', 'sm-2');
select refresh_seo_counts();
select pg_temp.act(null);
create or replace function pg_temp.page(p_area text, p_place text, p_extra text) returns int language sql as $$
  select coalesce((select jobs from seo_page_counts where area = p_area and place = p_place and extra = p_extra), 0)
$$;
select pg_temp.expect(pg_temp.page('all', 'all', 'level:senior') = search_jobs_count(seniorities => '{senior}') and search_jobs_count(seniorities => '{senior}') > 0,
  'a level page counts what search finds');
select pg_temp.expect(pg_temp.page('all', 'all', 'type:contract') = search_jobs_count(types => '{contract}'), 'a job type page counts what search finds');
select pg_temp.expect(pg_temp.page('all', 'all', 'pay:100000') = search_jobs_count(min_pay => 100000)
  and pg_temp.page('all', 'all', 'pay:150000') = search_jobs_count(min_pay => 150000), 'pay pages count what search finds');
select pg_temp.expect(pg_temp.page('all', 'remote', 'level:senior') = search_jobs_count(workplaces => '{remote}', seniorities => '{senior}'), 'and so do remote pages with an extra');
select pg_temp.expect((select (search_summary()->>'jobs')::int) = search_jobs_count(), 'a page summary counts the same jobs as search');
select pg_temp.expect((select (search_summary(seniorities => '{senior}')->>'pay_listed')::int) >= 1
  and (select (search_summary(seniorities => '{senior}')->>'pay_low')::numeric) between 120000 and 160000, 'and reads the pay range from listed yearly pay');
select pg_temp.expect((select count(*) from seo_counts()) = (select count(*) from seo_page_counts where extra = ''), 'seo_counts still lists the pages without an extra');
reset role;
update orgs set suspended_at = now() where slug = 'region-co';
select refresh_seo_counts();
select pg_temp.act(null);
select pg_temp.expect(pg_temp.page('all', 'all', 'level:senior') = search_jobs_count(seniorities => '{senior}'), 'a suspended company leaves the extra pages too');
select pg_temp.expect(not exists (select 1 from company_area_counts() where slug = 'region-co'), 'and the company pages by area');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(search_summary()->'top') t where t->>'slug' = 'region-co'), 'and page summaries');
reset role;
update orgs set suspended_at = null where slug = 'region-co';
select refresh_seo_counts();
-- ---------- Agencies (039_agencies.sql) ----------
-- Ava owns the agency Hire Co, Rex is her recruiter, Zoe owns another agency, Oli owns the company Omega, Cy is a candidate.
reset role;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'ava@hireco.test'),
  ('00000000-0000-0000-0000-0000000000c2', 'rex@hireco.test'),
  ('00000000-0000-0000-0000-0000000000c3', 'zoe@other.test'),
  ('00000000-0000-0000-0000-0000000000c4', 'oli@omega.test'),
  ('00000000-0000-0000-0000-0000000000c5', 'cy@mail.test');
update profiles set full_name = 'Cy Le' where id = '00000000-0000-0000-0000-0000000000c5';

select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select create_agency('Hire Co', 'hire-co') as hireco \gset
select create_agency_invite(:'hireco', 'rex@hireco.test', 'recruiter') as rex_token \gset
select pg_temp.fails($$select create_agency_invite('$$ || :'hireco' || $$', 'x@hireco.test', 'owner')$$, 'an agency can''t invite someone as owner');
select create_agency_client(:'hireco', 'Client One', 'client-one') as client1 \gset
select pg_temp.fails(format($$update orgs set agency_id = null where id = %L$$, :'client1'), 'nobody moves a company between agencies by hand');

select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select pg_temp.fails(format($$select accept_agency_invite(%L)$$, :'rex_token'), 'an agency invite works only for the invited email');
select create_agency('Other Agency', 'other-agency') as other \gset

select pg_temp.act('00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect((select count(*) from agencies) = 0, 'Rex sees no agency before he joins');
select accept_agency_invite(:'rex_token');
select pg_temp.fails(format($$select accept_agency_invite(%L)$$, :'rex_token'), 'an agency invite link works once');
select pg_temp.expect((select count(*) from orgs where id = :'client1') = 1, 'a recruiter sees the agency''s clients');
select pg_temp.fails(format($$select create_agency_invite(%L, 'y@hireco.test')$$, :'hireco'), 'a recruiter can''t invite staff');
select pg_temp.fails(format($$select create_agency_client(%L, 'Client Two', 'client-two')$$, :'hireco'), 'a recruiter can''t add clients');
update agency_members set role = 'owner' where user_id = auth.uid();
select pg_temp.expect((select role from agency_members where user_id = auth.uid()) = 'recruiter', 'a recruiter can''t promote himself');
update orgs set about = 'Changed by a recruiter' where id = :'client1';
select pg_temp.expect((select about from orgs where id = :'client1') is null, 'a recruiter can''t edit the client''s company page');
insert into jobs (org_id, slug, title, created_by, workplace, eligible_countries, role, seniority, employment_type, description)
  values (:'client1', 'client-one-sdr', 'SDR', auth.uid(), 'remote', '{US}', 'growth', 'mid', 'full_time', repeat('Book meetings with new customers. ', 10));
update jobs set status = 'pending_review' where org_id = :'client1';
select pg_temp.expect((select status from jobs where org_id = :'client1') = 'pending_review', 'a recruiter posts a job for a client, and it goes to review');
select pg_temp.expect(can_write_logo('agencies/' || :'hireco' || '/logo.png') = false, 'a recruiter can''t change the agency logo');

select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.fails($$delete from agency_members where user_id = auth.uid()$$, 'the only owner can''t leave while others are in the agency');
update orgs set about = 'Hiring for sales teams' where id = :'client1';
select pg_temp.expect((select about from orgs where id = :'client1') = 'Hiring for sales teams', 'an agency owner edits the client''s company page');
select pg_temp.expect(can_write_logo('agencies/' || :'hireco' || '/logo.png') and can_write_logo(:'client1' || '/logo.png'), 'an agency owner can change the agency and client logos');
select pg_temp.expect(not can_write_logo('agencies/' || :'other' || '/logo.png') and not can_write_logo('not-a-folder/logo.png'), 'but not another agency''s logo');

select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select pg_temp.expect((select count(*) from orgs where agency_id = :'hireco') = 0, 'another agency can''t see Hire Co''s clients');
select pg_temp.expect((select count(*) from jobs where org_id = :'client1') = 0, 'or their jobs under review');
select pg_temp.expect((select count(*) from agency_members where agency_id = :'hireco') = 0, 'or Hire Co''s staff');
select pg_temp.expect((select count(*) from agency_team(:'hireco')) = 0, 'or the staff list');
select pg_temp.fails(format($$select create_agency_client(%L, 'Sneaky', 'sneaky')$$, :'hireco'), 'another agency can''t add clients to Hire Co');

-- The job goes live, Cy applies, and only Hire Co sees the application.
reset role;
set role service_role;
update jobs set status = 'published', published_at = now(), expires_at = now() + interval '30 days' where org_id = :'client1';
reset role;
select pg_temp.act(null);
select pg_temp.expect((select count(*) from agencies where id = :'hireco') = 1, 'visitors see an agency once a client has a live job');
select pg_temp.expect((select count(*) from agencies where id = :'other') = 0, 'and not an agency with no live jobs');
select pg_temp.expect((select count(*) from agency_members) = 0, 'visitors never see agency staff');

reset role;
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-0000000000c5', 'Cy CV', '00000000-0000-0000-0000-0000000000c5/cv.pdf', 'application/pdf', 1000)
  returning id as cy_cv \gset
select pg_temp.act('00000000-0000-0000-0000-0000000000c5');
select apply_to_job((select id from jobs where org_id = :'client1'), :'cy_cv', '{}', 'Hello Hire Co');
select stage as cy_stage from tracker_items where job_id = (select id from jobs where org_id = :'client1') \gset

select pg_temp.act('00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect((select count(*) from applications where org_id = :'client1') = 1, 'a recruiter sees applications sent to the client');
select pg_temp.expect(not exists (select 1 from applications where org_id <> :'client1'), 'and no other company''s applications');
select pg_temp.expect((select count(*) from tracker_items) = 0 and (select count(*) from tracker_events) = 0, 'agency staff can''t reach a candidate''s tracker');
select pg_temp.expect((select count(*) from tasks) = 0 and (select count(*) from interviews) = 0, 'or their tasks and interviews');
select pg_temp.expect((select count(*) from saved_jobs) = 0 and (select count(*) from saved_searches) = 0, 'or their saved jobs and searches');
select pg_temp.expect(not exists (select 1 from documents d where not exists (
  select 1 from applications a where a.resume_id = d.id and a.org_id = :'client1')), 'agency staff see only résumés sent to their clients');
select pg_temp.expect((select count(*) from profiles) = 1, 'agency staff can''t read a candidate''s live profile');
update applications set hiring_stage = 'reviewing' where org_id = :'client1';
insert into application_notes (application_id, author_id, body) select id, auth.uid(), 'Good fit for the client' from applications where org_id = :'client1';
select pg_temp.fails(format($$select apply_to_job((select id from jobs where org_id = %L), null, '{}', '')$$, :'client1'), 'agency staff can''t apply to their own client''s job');

select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select pg_temp.expect((select count(*) from applications where org_id = :'client1') = 0, 'another agency can''t see Hire Co''s applicants');
select pg_temp.expect((select count(*) from application_notes) = 0, 'or its hiring notes');

select pg_temp.act('00000000-0000-0000-0000-0000000000c5');
select pg_temp.expect((select stage from tracker_items where job_id = (select id from jobs where org_id = :'client1')) = :'cy_stage',
  'an agency''s hiring stage never moves the candidate''s card');

-- An existing company: Omega has its own team. The agency asks, and only Omega's owner can say yes.
select pg_temp.act('00000000-0000-0000-0000-0000000000c4');
select create_org('Omega', 'omega') as omega \gset
insert into jobs (org_id, slug, title, created_by) values (:'omega', 'omega-draft', 'AE', auth.uid());

select pg_temp.act('00000000-0000-0000-0000-0000000000c2');
select pg_temp.fails($$select request_agency_client('$$ || :'hireco' || $$', 'omega')$$, 'a recruiter can''t ask a company to become a client');

select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select request_agency_client(:'hireco', 'omega') as omega_req \gset
select pg_temp.fails($$select request_agency_client('$$ || :'hireco' || $$', 'omega')$$, 'an agency asks a company once at a time');
select pg_temp.expect((select count(*) from jobs where org_id = :'omega') = 0, 'asking gives the agency nothing');
select pg_temp.fails(format($$select answer_agency_client_request(%L, true)$$, :'omega_req'), 'the agency can''t answer its own request');
reset role;
insert into orgs (name, slug) values ('Imported Co', 'imported-co');
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.fails($$select request_agency_client('$$ || :'hireco' || $$', 'imported-co')$$, 'an agency can''t take over a company with no team, such as an imported one');

select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select request_agency_client(:'other', 'omega') as other_req \gset

select pg_temp.act('00000000-0000-0000-0000-0000000000c4');
select pg_temp.expect((select count(*) from agency_client_requests) = 2, 'the company owner sees the requests');
select answer_agency_client_request(:'omega_req', true);
select pg_temp.expect((select accepted from agency_client_requests where id = :'other_req') = false, 'saying yes to one agency says no to the others');
select pg_temp.expect((select count(*) from agencies) = 1, 'the company''s team sees its agency');

select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect((select count(*) from jobs where org_id = :'omega') = 1, 'once accepted, the agency sees the company''s jobs');
select pg_temp.fails(format($$insert into org_members (org_id, user_id, role) values (%L, auth.uid(), 'owner')$$, :'omega'), 'agency staff can''t join the company''s own team');
update org_members set role = 'member' where org_id = :'omega';
select pg_temp.expect((select role from org_members where org_id = :'omega') = 'owner', 'agency staff can''t change the company''s team');
delete from org_members where org_id = :'omega';
reset role;
select pg_temp.expect((select count(*) from org_members where org_id = :'omega') = 1, 'agency staff can''t remove the company''s team');
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.fails(format($$select create_invite(%L, 'friend@hireco.test')$$, :'omega'), 'agency staff can''t invite people to the company''s team');
select pg_temp.fails(format($$select delete_agency_client(%L)$$, :'omega'), 'an agency can''t delete a company that has its own team');

select pg_temp.act('00000000-0000-0000-0000-0000000000c4');
select remove_agency_client(:'omega');
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect((select count(*) from jobs where org_id = :'omega') = 0, 'removing the agency cuts off its access at once');

-- Suspending an agency hides every client job. Only Ocelot can do it.
select pg_temp.fails(format($$select suspend_agency(%L, 'testing it')$$, :'hireco'), 'people can''t suspend an agency');
reset role;
select suspend_agency(:'hireco', 'Charged candidates a fee');
select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs where org_id = :'client1') = 0, 'a suspended agency''s client jobs leave public pages');
select pg_temp.expect(not exists (select 1 from search_jobs() where org_id = :'client1'), 'and search');
select pg_temp.expect((select count(*) from agencies where id = :'hireco') = 0, 'and the agency page goes too');
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.fails(format($$select create_agency_client(%L, 'Client Three', 'client-three')$$, :'hireco'), 'a suspended agency can''t add clients');
reset role;
select unsuspend_agency(:'hireco');
select pg_temp.act(null);
select pg_temp.expect((select count(*) from jobs where org_id = :'client1') = 1, 'lifting the suspension brings the client jobs back');

-- Deleting a client the agency runs alone: owners only.
select pg_temp.act('00000000-0000-0000-0000-0000000000c2');
select pg_temp.fails(format($$select delete_agency_client(%L)$$, :'client1'), 'a recruiter can''t delete a client');
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select delete_agency_client(:'client1');
reset role;
select pg_temp.expect(not exists (select 1 from orgs where id = :'client1'), 'an agency owner deletes a client it runs alone');
-- ---------- Agency labels (040_agency_labels.sql) ----------
-- Ava's agency posts for a new client; Cy applies. Search can hide agency jobs or show one agency's.
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select create_agency_client(:'hireco', 'Client Four', 'client-four') as client4 \gset
insert into jobs (org_id, slug, title, created_by, workplace, eligible_countries, role, seniority, employment_type, description)
  values (:'client4', 'client-four-ae', 'Account Executive', auth.uid(), 'remote', '{US}', 'growth', 'mid', 'full_time', repeat('Close new business. ', 10));
reset role;
set role service_role;
update jobs set status = 'published', published_at = now(), expires_at = now() + interval '30 days' where org_id = :'client4';
reset role;

select pg_temp.act(null);
select pg_temp.expect(exists (select 1 from search_jobs() where org_id = :'client4'), 'agency jobs show in search');
select pg_temp.expect(not exists (select 1 from search_jobs(no_agency => true) where org_id = :'client4'), '"Hide agency jobs" leaves them out');
select pg_temp.expect(not exists (select 1 from search_jobs(no_agency => true) j join orgs o on o.id = j.org_id where o.agency_id is not null), 'and leaves out every agency client');
select pg_temp.expect(search_jobs_count(no_agency => true) = (select count(*) from search_jobs(no_agency => true)), 'the count matches the list without agency jobs');
select pg_temp.expect((select count(*) from search_jobs(agency => 'hire-co')) = 1
  and not exists (select 1 from search_jobs(agency => 'hire-co') where org_id <> :'client4'), 'an agency''s page lists only its clients'' jobs');
select pg_temp.expect(exists (select 1 from hiring_agencies() where slug = 'hire-co'), 'an agency with live jobs is listed for the sitemap');
select pg_temp.expect((select name from agencies where slug = 'hire-co') = 'Hire Co', 'visitors can read the agency name for the job label');

select pg_temp.act('00000000-0000-0000-0000-0000000000c5');
select apply_to_job((select id from jobs where org_id = :'client4'), :'cy_cv', '{}', 'Hello again');
select pg_temp.expect((select agency_name from applications where org_id = :'client4') = 'Hire Co', 'the application records the agency that received it');
insert into saved_searches (user_id, name, query, filters) values (auth.uid(), 'No agencies', '', '{"no_agency": true}') returning id as no_agency_search \gset

reset role;
update saved_searches set checked_at = now() - interval '1 day' where id = :'no_agency_search';
select pg_temp.expect(not exists (select 1 from alert_jobs(:'no_agency_search') where org_id = :'client4'), 'alerts honor "Hide agency jobs"');
update agencies set name = 'Hire Co Renamed' where id = :'hireco';
update applications set agency_name = 'Edited', agency_id = null where org_id = :'client4';
select pg_temp.expect((select agency_name from applications where org_id = :'client4') = 'Hire Co', 'renaming the agency or editing the row never changes what the application recorded');
update agencies set name = 'Hire Co' where id = :'hireco';

select suspend_agency(:'hireco', 'Checking the agency filter');
select pg_temp.act(null);
select pg_temp.expect(not exists (select 1 from search_jobs(agency => 'hire-co')), 'a suspended agency''s page lists no jobs');
select pg_temp.expect(not exists (select 1 from hiring_agencies() where slug = 'hire-co'), 'and leaves the sitemap');
reset role;
select unsuspend_agency(:'hireco');
-- ---------- Agency credits (041_agency_credits.sql) ----------
-- Hire Co buys credits once and spends them on any client. A company's own credits go first, and a company's own
-- team never spends its agency's credits.
reset role;
select set_payments(true);
create or replace function pg_temp.client_job(p_org uuid, p_slug text) returns uuid language sql as $$
  insert into jobs (org_id, slug, title, created_by, role, seniority, employment_type, workplace, eligible_countries, description)
  values (p_org, p_slug, 'Sales Lead', auth.uid(), 'growth', 'mid', 'full_time', 'remote', '{US}', repeat('Lead a sales team. ', 14)) returning id $$;

select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.fails(format($$insert into entitlements (agency_id, package) values (%L, 'founding')$$, :'hireco'), 'an agency can''t give itself credits');
select pg_temp.fails(format($$select grant_agency_credits(%L, 5, auth.uid())$$, :'hireco'), 'or call the founding credit function');
select pg_temp.fails(format($$insert into orders (agency_id, package) values (%L, 'standard')$$, :'hireco'), 'or write orders');
reset role;
select grant_agency_credits(:'hireco', 2, null);
select pg_temp.fails(format($$insert into orders (org_id, agency_id, package) values (%L, %L, 'standard')$$, :'client4', :'hireco'), 'an order belongs to a company or an agency, not both');

select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select pg_temp.expect((select count(*) from entitlements where agency_id = :'hireco') = 0, 'another agency can''t see Hire Co''s credits');

select pg_temp.act('00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect((select count(*) from entitlements where agency_id = :'hireco' and job_id is null) = 2, 'a recruiter sees the agency''s credits');
select pg_temp.client_job(:'client4', 'client-four-lead') as c4job \gset
select pg_temp.expect(attach_credit(:'c4job') = 'founding', 'a recruiter spends an agency credit on a client''s job');
select pg_temp.expect((select agency_id from entitlements where job_id = :'c4job') = :'hireco', 'the credit stays recorded as the agency''s');
delete from jobs where id = :'c4job';
select pg_temp.expect((select count(*) from entitlements where agency_id = :'hireco' and job_id is null) = 2, 'deleting the draft gives the credit back to the agency');
select pg_temp.client_job(:'client4', 'client-four-lead-1') as c4job1 \gset
select attach_credit(:'c4job1');
update jobs set status = 'pending_review' where id = :'c4job1';
select pg_temp.expect((select status from jobs where id = :'c4job1') = 'pending_review', 'with an agency credit, the client''s job goes to review');

-- Omega (its own team) joins Hire Co again and has one credit of its own.
select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select request_agency_client(:'hireco', 'omega') as omega_req2 \gset
select pg_temp.act('00000000-0000-0000-0000-0000000000c4');
select answer_agency_client_request(:'omega_req2', true);
reset role;
select grant_credits(:'omega', 1, null);

select pg_temp.act('00000000-0000-0000-0000-0000000000c1');
select pg_temp.client_job(:'omega', 'omega-lead-1') as om1 \gset
select pg_temp.client_job(:'omega', 'omega-lead-2') as om2 \gset
select attach_credit(:'om1');
select pg_temp.expect((select org_id from entitlements where job_id = :'om1') = :'omega', 'the company''s own credit goes first');
select attach_credit(:'om2');
select pg_temp.expect((select agency_id from entitlements where job_id = :'om2') = :'hireco', 'then the agency''s');

select pg_temp.act('00000000-0000-0000-0000-0000000000c4');
select pg_temp.client_job(:'omega', 'omega-lead-3') as om3 \gset
select pg_temp.fails(format($$select attach_credit(%L)$$, :'om3'), 'the company''s own team never spends its agency''s credits');
select pg_temp.expect((select count(*) from entitlements where job_id in (:'om1', :'om2')) = 2, 'the company sees the listing on each of its jobs, whoever paid');
select pg_temp.expect((select count(*) from entitlements where agency_id = :'hireco' and job_id is null) = 0, 'but not the agency''s unused credits');

-- The webhook: an agency order for a client's job sends it to review; for any other company's job, the credit
-- stays with the agency.
reset role;
select pg_temp.act('00000000-0000-0000-0000-0000000000c2');
select pg_temp.client_job(:'client4', 'client-four-lead-2') as c4job2 \gset
reset role;
insert into orders (agency_id, job_id, package, amount_cents, currency, stripe_session_id)
  values (:'hireco', :'c4job2', 'standard', 4900, 'USD', 'cs_ag1') returning id as ag1 \gset
select pg_temp.expect(record_payment('evt_ag1', 'checkout.session.completed', :'ag1', 'cs_ag1', 4900, 'usd', 'pi_ag1') = 'sent', 'an agency payment for a client''s job sends it to review');
select pg_temp.expect((select agency_id = :'hireco' and org_id is null from entitlements where job_id = :'c4job2'), 'and the credit is the agency''s');
select pg_temp.expect((select agency_name from orders where id = :'ag1') = 'Hire Co', 'the order keeps the agency''s name');
insert into orders (agency_id, job_id, package, amount_cents, currency, stripe_session_id)
  values (:'hireco', :'z6', 'standard', 4900, 'USD', 'cs_ag2') returning id as ag2 \gset
select pg_temp.expect(record_payment('evt_ag2', 'checkout.session.completed', :'ag2', 'cs_ag2', 4900, 'usd', 'pi_ag2') = 'credit added', 'an agency payment never attaches to a company that isn''t its client');
select pg_temp.expect((select job_id is null and agency_id = :'hireco' from entitlements where order_id = :'ag2'), 'the credit waits with the agency');

select pg_temp.act('00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect((select count(*) from orders where agency_id = :'hireco') = 2, 'agency staff see the agency''s orders');
select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select pg_temp.expect((select count(*) from orders where agency_id = :'hireco') = 0, 'another agency can''t');
select pg_temp.act('00000000-0000-0000-0000-0000000000c4');
select pg_temp.expect((select count(*) from orders where agency_id = :'hireco') = 0, 'and neither can a client''s own team');

-- When Omega leaves, the agency keeps its unused credits and Omega keeps the listings already on its jobs.
select remove_agency_client(:'omega');
select pg_temp.expect((select count(*) from entitlements where job_id = :'om2') = 1, 'a listing paid by the agency stays on the company''s job');
reset role;
select pg_temp.expect((select count(*) from entitlements where agency_id = :'hireco' and job_id is null) = 1, 'and the agency keeps its unused credit');

-- A deleted agency's credit on a job of a company with its own team becomes that company's.
select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select request_agency_client(:'other', 'omega') as other_req2 \gset
select pg_temp.act('00000000-0000-0000-0000-0000000000c4');
select answer_agency_client_request(:'other_req2', true);
reset role;
select grant_agency_credits(:'other', 1, null);
select pg_temp.act('00000000-0000-0000-0000-0000000000c3');
select attach_credit(:'om3');
reset role;
delete from agencies where id = :'other';
select pg_temp.expect((select org_id = :'omega' and agency_id is null from entitlements where job_id = :'om3'), 'a deleted agency''s credit on a job stays there as the company''s');
select pg_temp.expect((select agency_id is null from orgs where id = :'omega'), 'and the company is on its own again');
-- Deleting an agency with a credit on a job of a client it ran alone: the client, its job and the credit go.
select create_agency('Short Lived', 'short-lived') as short_lived \gset
select grant_agency_credits(:'short_lived', 1, null);
insert into orgs (name, slug, agency_id) values ('Solo Client', 'solo-client', :'short_lived') returning id as solo_client \gset
insert into jobs (org_id, slug, title) values (:'solo_client', 'solo-client-job', 'Solo') returning id as solo_job \gset
update entitlements set job_id = :'solo_job', used_at = now() where agency_id = :'short_lived';
delete from agencies where id = :'short_lived';
select pg_temp.expect(not exists (select 1 from orgs where id = :'solo_client') and not exists (select 1 from entitlements where job_id = :'solo_job'),
  'deleting an agency removes the clients it ran alone, with their jobs and credits');
-- ---------- Résumé sync (049): job areas and the default résumé are the owner's alone ----------
reset role;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'fay@mail.test'),
  ('00000000-0000-0000-0000-0000000000e2', 'gus@mail.test');
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-0000000000e1', 'Fay marketing', '00000000-0000-0000-0000-0000000000e1/a.pdf', 'application/pdf', 1000) returning id as fay_mkt \gset
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-0000000000e1', 'Fay general', '00000000-0000-0000-0000-0000000000e1/b.pdf', 'application/pdf', 1000) returning id as fay_gen \gset
insert into documents (user_id, name, storage_path, mime_type, size_bytes)
  values ('00000000-0000-0000-0000-0000000000e2', 'Gus CV', '00000000-0000-0000-0000-0000000000e2/c.pdf', 'application/pdf', 1000) returning id as gus_cv \gset
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
insert into resume_prefs (document_id, user_id, areas) values (:'fay_mkt', auth.uid(), '{marketing}');
select pg_temp.expect((select areas from resume_prefs where document_id = :'fay_mkt') = '{marketing}', 'people can tag their résumés with job areas');
select pg_temp.fails(format($$insert into resume_prefs (document_id, user_id, areas) values (%L, auth.uid(), '{sales}')$$, :'gus_cv'), 'nobody can tag someone else''s résumé');
select pg_temp.fails(format($$update resume_prefs set areas = '{astrology}' where document_id = %L$$, :'fay_mkt'), 'job areas come from the list');
select set_default_resume(:'fay_gen');
select set_default_resume(:'fay_mkt');
select pg_temp.expect((select count(*) from resume_prefs where is_default) = 1 and (select is_default from resume_prefs where document_id = :'fay_mkt'), 'one default résumé at a time');
select pg_temp.fails(format($$select set_default_resume(%L)$$, :'gus_cv'), 'nobody can make someone else''s résumé their default');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from resume_prefs) = 0, 'another candidate cannot see someone''s job areas or default');
select pg_temp.fails(format($$insert into resume_prefs (document_id, user_id, areas) values (%L, '00000000-0000-0000-0000-0000000000e1', '{sales}')$$, :'fay_mkt'), 'nobody can write job areas for someone else');
update resume_prefs set areas = '{sales}' where document_id = :'fay_mkt';
reset role;
select pg_temp.expect((select areas from resume_prefs where document_id = :'fay_mkt') = '{marketing}', 'and cannot change them');
-- A company that got a résumé sees its file details, never how the candidate files it.
insert into resume_prefs (document_id, user_id, areas, is_default) values (:'dee_m4', '00000000-0000-0000-0000-00000000000d', '{sales}', true);
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from documents where id = :'dee_m4') = 1, 'the company still sees the résumé it got');
select pg_temp.expect((select count(*) from resume_prefs) = 0, 'but not its job areas or whether it''s the default');
select pg_temp.act(null);
select pg_temp.expect((select count(*) from resume_prefs) = 0, 'visitors see no job areas');
select pg_temp.fails(format($$select set_default_resume(%L)$$, :'fay_mkt'), 'visitors cannot set a default résumé');
-- "Did you apply?" records the résumé sent with an outside application, only the person's own.
reset role;
update jobs set expires_at = now() + interval '20 days' where id = :'sdr';
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
select mark_applied(:'sdr', :'fay_mkt') as fay_card \gset
select pg_temp.expect((select stage = 'applied' and resume_id = :'fay_mkt' from tracker_items where id = :'fay_card'), 'saying which résumé went out records it on the card');
select pg_temp.fails(format($$select mark_applied(%L, %L)$$, :'sdr', :'gus_cv'), 'a card cannot record someone else''s résumé');
select mark_applied(:'sdr');
select pg_temp.expect((select resume_id from tracker_items where id = :'fay_card') = :'fay_mkt', 'asking again without a résumé keeps the one recorded');
reset role;
-- ---------- Job search status (050): private, and job alerts follow it ----------
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
update profiles set search_status = 'paused' where id = auth.uid();
select pg_temp.expect((select search_status = 'paused' and search_status_at is not null from profiles where id = auth.uid()), 'people can set their job search status');
select pg_temp.fails($$update profiles set search_status = 'retired' where id = auth.uid()$$, 'the status comes from the list');
select pg_temp.fails($$update profiles set search_status_at = now() - interval '1 year' where id = auth.uid()$$, 'only the database stamps when it changed');
select pg_temp.fails($$select * from due_alerts()$$, 'people cannot call the alert list');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
update profiles set search_status = 'hired' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect((select count(*) from profiles where id = '00000000-0000-0000-0000-0000000000e1') = 0, 'another person cannot read someone''s status');
reset role;
select pg_temp.expect((select search_status from profiles where id = '00000000-0000-0000-0000-0000000000e1') = 'paused', 'or change it');
update profiles set search_status = 'open' where id = '00000000-0000-0000-0000-00000000000d';
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from profiles where id = '00000000-0000-0000-0000-00000000000d') = 0, 'a company cannot read the status of someone who applied');
select pg_temp.expect((select not (snapshot ? 'search_status') from applications where id = :'dee_app'), 'and applications never carry it');
reset role;
insert into saved_searches (user_id, name, query, filters, frequency, checked_at) values
  ('00000000-0000-0000-0000-0000000000e1', 'Fay daily', 'marketing', '{}', 'daily', now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000000e2', 'Gus daily', 'sales', '{}', 'daily', now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000000e2', 'Gus daily, quiet for a week', 'sales', '{}', 'daily', now() - interval '8 days');
update profiles set search_status = 'open' where id = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.expect(not exists (select 1 from due_alerts() where user_id = '00000000-0000-0000-0000-0000000000e1'), 'no job alerts while the search is paused');
select pg_temp.expect((select count(*) from due_alerts() where user_id = '00000000-0000-0000-0000-0000000000e2') = 1, 'open to offers turns daily alerts into weekly ones');
update profiles set search_status = 'active' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect(exists (select 1 from due_alerts() where user_id = '00000000-0000-0000-0000-0000000000e1'), 'alerts come back when the search resumes');
insert into notification_prefs (user_id, weekly_digest) values ('00000000-0000-0000-0000-0000000000e1', true), ('00000000-0000-0000-0000-0000000000e2', true)
  on conflict (user_id) do update set weekly_digest = true;
update profiles set search_status = 'hired' where id = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.expect(exists (select 1 from due_digests(1000, '2026-11-30 15:00+00') where user_id = '00000000-0000-0000-0000-0000000000e1')
  and not exists (select 1 from due_digests(1000, '2026-11-30 15:00+00') where user_id = '00000000-0000-0000-0000-0000000000e2'), 'no weekly digest after getting a job');
-- ---------- Job matches (051): private settings, several countries and areas in search, alerts that follow them ----------
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
update profiles set match_areas = '{marketing,sales}', match_levels = '{senior}', match_min_pay = 100000, work_countries = '{US}' where id = auth.uid();
select pg_temp.expect((select match_areas = '{marketing,sales}' and match_min_pay = 100000 from profiles where id = auth.uid()), 'people can set their job matches');
select pg_temp.fails($$update profiles set match_areas = '{astrology}' where id = auth.uid()$$, 'job areas come from the list');
select pg_temp.fails($$update profiles set match_levels = '{boss}' where id = auth.uid()$$, 'levels come from the list');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from profiles where id = '00000000-0000-0000-0000-0000000000e1') = 0, 'nobody else can read someone''s job matches');
update profiles set match_areas = '{legal}' where id = '00000000-0000-0000-0000-0000000000e1';
reset role;
select pg_temp.expect((select match_areas from profiles where id = '00000000-0000-0000-0000-0000000000e1') = '{marketing,sales}', 'or change them');
-- Search with several areas and countries finds a job in any of them.
update jobs set expires_at = now() + interval '20 days' where id = :'sdr';
select category as sdr_area, eligible_countries[1] as sdr_country from jobs where id = :'sdr' \gset
select pg_temp.act(null);
select pg_temp.expect(exists (select 1 from search_jobs(categories => array[:'sdr_area', 'legal']) where id = :'sdr'), 'search finds a job in any of several job areas');
select pg_temp.expect(not exists (select 1 from search_jobs(categories => array['legal']) where id = :'sdr'), 'and not in others');
select pg_temp.expect(exists (select 1 from search_jobs(countries => array['ZZ', :'sdr_country']) where id = :'sdr'), 'search finds a job open in any of several countries');
select pg_temp.expect(not exists (select 1 from search_jobs(since => now() + interval '1 minute') where id = :'sdr'), 'since leaves out older jobs');
select pg_temp.expect((select search_jobs_count(categories => array[:'sdr_area'])) >= 1, 'counting takes the same filters');
-- A saved search made with Use my profile follows the profile when the alert goes out.
reset role;
update profiles set match_areas = array[:'sdr_area'], match_levels = '{}', match_min_pay = null, open_to = '{}', work_countries = array[:'sdr_country'] where id = '00000000-0000-0000-0000-0000000000e1';
insert into saved_searches (user_id, name, query, filters, frequency, checked_at)
  values ('00000000-0000-0000-0000-0000000000e1', 'My matches', '', '{"mine": true}', 'daily', now() - interval '400 days') returning id as fay_mine \gset
select pg_temp.expect(exists (select 1 from alert_jobs(:'fay_mine') where id = :'sdr'), 'an alert made with Use my profile finds jobs in the profile''s areas');
update profiles set match_areas = '{legal}' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect(not exists (select 1 from alert_jobs(:'fay_mine') where id = :'sdr'), 'and follows the profile when it changes');
update saved_searches set filters = '{"mine": true, "off": ["area"]}' where id = :'fay_mine';
select pg_temp.expect(exists (select 1 from alert_jobs(:'fay_mine') where id = :'sdr'), 'a part the person took out is left out');
-- ---------- Hiding and viewed jobs (052): each person's own ----------
select org_id as sdr_org from jobs where id = :'sdr' \gset
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
insert into hidden_jobs (user_id, job_id) values (auth.uid(), :'sdr');
insert into hidden_companies (user_id, org_id) values (auth.uid(), :'sdr_org');
insert into viewed_jobs (user_id, job_id) values (auth.uid(), :'sdr');
select pg_temp.expect((select count(*) from hidden_jobs) = 1 and (select count(*) from hidden_companies) = 1 and (select count(*) from viewed_jobs) = 1, 'people can hide jobs and companies and keep viewed jobs');
select pg_temp.fails(format($$insert into hidden_jobs (user_id, job_id) values (%L, %L)$$, '00000000-0000-0000-0000-0000000000e2', :'sdr'), 'nobody can hide a job for someone else');
select pg_temp.fails(format($$insert into viewed_jobs (user_id, job_id) values (%L, %L)$$, '00000000-0000-0000-0000-0000000000e2', :'sdr'), 'or mark it viewed for them');
select mark_jobs_seen() as first_before \gset
select pg_temp.expect(:'first_before'::timestamptz < now() - interval '23 hours', 'a first visit counts the last day as new');
select pg_temp.expect(mark_jobs_seen() = :'first_before'::timestamptz, 'a refresh during the same visit keeps what''s new');
select pg_temp.fails($$update profiles set jobs_seen_before = now() where id = auth.uid()$$, 'only the visit function sets when the last visit was');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from hidden_jobs) = 0 and (select count(*) from hidden_companies) = 0 and (select count(*) from viewed_jobs) = 0, 'another person sees none of it');
delete from hidden_jobs; delete from viewed_jobs;
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from hidden_jobs) = 0 and (select count(*) from hidden_companies) = 0 and (select count(*) from viewed_jobs) = 0, 'employers see none of it, even for their own jobs');
reset role;
select pg_temp.expect((select count(*) from hidden_jobs where user_id = '00000000-0000-0000-0000-0000000000e1') = 1 and (select count(*) from viewed_jobs where user_id = '00000000-0000-0000-0000-0000000000e1') = 1, 'and nobody else can remove it');
select pg_temp.act(null);
select pg_temp.fails($$select mark_jobs_seen()$$, 'visitors have no visits to mark');
reset role;
-- Views older than 180 days are pruned when a new one comes in.
update viewed_jobs set viewed_at = now() - interval '200 days' where user_id = '00000000-0000-0000-0000-0000000000e1';
insert into viewed_jobs (user_id, job_id) select '00000000-0000-0000-0000-0000000000e1', id from jobs where id <> :'sdr' limit 1;
select pg_temp.expect((select count(*) from viewed_jobs where user_id = '00000000-0000-0000-0000-0000000000e1' and job_id = :'sdr') = 0, 'old views are pruned');
-- ---------- Followed companies and saved-search visits (053): each person's own ----------
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
insert into company_follows (user_id, org_id) values (auth.uid(), :'sdr_org');
select pg_temp.expect((select count(*) from company_follows) = 1, 'people can follow a company');
select pg_temp.fails(format($$insert into company_follows (user_id, org_id) values (%L, %L)$$, '00000000-0000-0000-0000-0000000000e2', :'sdr_org'), 'nobody can follow a company for someone else');
update saved_searches set viewed_at = now() where id = :'fay_mine';
select pg_temp.expect((select viewed_at > now() - interval '1 minute' from saved_searches where id = :'fay_mine'), 'people can mark their saved search as opened');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from company_follows) = 0, 'another person cannot see who someone follows');
update saved_searches set viewed_at = now() - interval '9 days' where id = :'fay_mine';
delete from company_follows;
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from company_follows) = 0, 'a company cannot see who follows it');
reset role;
select pg_temp.expect((select count(*) from company_follows where user_id = '00000000-0000-0000-0000-0000000000e1') = 1
  and (select viewed_at > now() - interval '1 minute' from saved_searches where id = :'fay_mine'), 'and nobody else can change them');
-- ---------- Job stats (054): counted views with no names, readable by the job's company only ----------
reset role;
select count_job_view(:'sdr');
select count_job_view(:'sdr');
select pg_temp.expect((select views from job_daily_views where job_id = :'sdr' and day = current_date) = 2, 'the server counts each view of a job for today');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select views from job_daily_views where job_id = :'sdr') = 2, 'the company sees its job''s view count');
select pg_temp.expect((select views = 2 and applies >= 1 from job_stats(:'sdr_org') where job_id = :'sdr'), 'and its job stats');
select pg_temp.fails(format($$select count_job_view(%L)$$, :'sdr'), 'a company cannot add views itself');
select pg_temp.fails(format($$update job_daily_views set views = 9999 where job_id = %L$$, :'sdr'), 'or change the count');
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect((select count(*) from job_daily_views where job_id = :'sdr') = 0, 'other companies cannot see the views');
select pg_temp.expect((select count(*) from job_stats(:'sdr_org')) = 0, 'or the stats');
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect((select count(*) from job_daily_views) = 0 and (select count(*) from job_stats(:'sdr_org')) = 0, 'candidates cannot see them');
select pg_temp.fails(format($$select count_job_view(%L)$$, :'sdr'), 'or add views');
select pg_temp.act(null);
select pg_temp.fails(format($$select count_job_view(%L)$$, :'sdr'), 'visitors cannot add views directly');
select pg_temp.fails(format($$select * from job_stats(%L)$$, :'sdr_org'), 'or read stats');
reset role;
-- ---------- Applicant review (055): yes or no answers, team ratings, rejection notes ----------
reset role;
update job_questions set kind = 'yes_no', wanted = 'yes' where job_id = :'sdr' and position = 2 returning id as yn_q \gset
select pg_temp.fails($$update job_questions set kind = 'text', wanted = 'yes' where position = 2$$, 'only a yes or no question has an answer it needs');
update profiles set full_name = 'Gus Hale' where id = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.fails(format($$select apply_to_job(%L, %L, %L)$$, :'sdr', :'gus_cv', :'answers'), 'a yes or no question takes only yes or no');
select apply_to_job(:'sdr', :'gus_cv', jsonb_set(:'answers'::jsonb, array[:'yn_q'], '"no"')) as gus_app \gset
select pg_temp.expect((select a->>'kind' = 'yes_no' and a->>'wanted' = 'yes' and a->>'answer' = 'no'
  from applications, jsonb_array_elements(snapshot->'answers') a where id = :'gus_app' and a->>'prompt' = 'Question number 2'), 'the snapshot keeps the question''s kind and the answer it needs');
select pg_temp.fails(format($$insert into application_ratings (application_id, user_id, stars) values (%L, auth.uid(), 5)$$, :'gus_app'), 'a candidate cannot rate an application');
select pg_temp.fails(format($$select reject_with_note(%L, 'nope')$$, :'gus_app'), 'or reject one');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
insert into application_ratings (application_id, user_id, stars) values (:'gus_app', auth.uid(), 4);
select pg_temp.expect((select stars from application_ratings where application_id = :'gus_app') = 4, 'the company''s team can rate an applicant');
select pg_temp.fails(format($$insert into application_ratings (application_id, user_id, stars) values (%L, auth.uid(), 6)$$, :'gus_app'), 'ratings are 1 to 5');
select pg_temp.fails(format($$insert into application_ratings (application_id, user_id, stars) values (%L, '00000000-0000-0000-0000-0000000000a3', 1)$$, :'gus_app'), 'nobody can rate for a teammate');
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect((select count(*) from application_ratings) = 0, 'other companies cannot see ratings');
select pg_temp.fails(format($$insert into application_ratings (application_id, user_id, stars) values (%L, auth.uid(), 1)$$, :'gus_app'), 'or rate someone else''s applicant');
select pg_temp.fails(format($$select reject_with_note(%L, 'nope')$$, :'gus_app'), 'or reject them');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from application_ratings) = 0, 'the candidate never sees ratings');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails(format($$select reject_with_note(%L, %L)$$, :'gus_app', repeat('x', 3001)), 'a rejection note has a length limit');
select reject_with_note(:'gus_app', 'Thank you, Gus. We went with someone with more SDR leadership.');
select pg_temp.expect((select hiring_stage = 'rejected' from applications where id = :'gus_app'), 'not moving forward with a note moves the applicant');
select pg_temp.fails(format($$select reject_with_note(%L, 'again')$$, :'gus_app'), 'and only once');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select message from application_events where application_id = :'gus_app' and to_stage = 'rejected') = 'Thank you, Gus. We went with someone with more SDR leadership.',
  'the candidate sees the note on their update');
reset role;
-- ---------- Interview invites (056): the company offers times, the candidate picks, it lands in their tracker ----------
reset role;
update profiles set full_name = 'Fay Doe' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
select apply_to_job(:'sdr', :'fay_mkt', jsonb_set(:'answers'::jsonb, array[:'yn_q'], '"yes"')) as fay_app \gset
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails(format($$select send_interview_invite(%L, array[now() - interval '1 day'])$$, :'fay_app'), 'interview times must be in the future');
select pg_temp.fails(format($$select send_interview_invite(%L, array[now() + interval '1 day', now() + interval '2 days', now() + interval '3 days', now() + interval '4 days'])$$, :'fay_app'), 'up to three times');
select send_interview_invite(:'fay_app', array[now() + interval '2 days', now() + interval '3 days'], 45, 'https://meet.example.com/fay', 'Pick a time') as fay_inv \gset
select pg_temp.expect((select hiring_stage = 'interviewing' from applications where id = :'fay_app'), 'sending times moves the applicant to Interviewing');
select pg_temp.fails($$insert into interview_invites (application_id, org_id, slots) select id, org_id, array[now() + interval '5 days'] from applications limit 1$$, 'invites are made only through the function');
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect((select count(*) from interview_invites) = 0, 'other companies cannot see invites');
select pg_temp.fails(format($$select send_interview_invite(%L, array[now() + interval '1 day'])$$, :'fay_app'), 'or send them');
select pg_temp.fails(format($$select cancel_interview_invite(%L)$$, :'fay_inv'), 'or cancel them');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from interview_invites) = 0, 'other candidates cannot see someone''s invite');
select pg_temp.fails(format($$select choose_interview_slot(%L, (select slots[1] from interview_invites where id = %L))$$, :'fay_inv', :'fay_inv'), 'or pick a time on it');
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect((select count(*) from interview_invites where id = :'fay_inv') = 1, 'the candidate sees their invite');
select pg_temp.fails(format($$update interview_invites set status = 'cancelled' where id = %L$$, :'fay_inv'), 'and cannot change it directly');
select pg_temp.fails(format($$select choose_interview_slot(%L, now() + interval '9 days')$$, :'fay_inv'), 'only an offered time can be picked');
select slots[2] as fay_slot from interview_invites where id = :'fay_inv' \gset
select choose_interview_slot(:'fay_inv', :'fay_slot') as fay_interview \gset
select pg_temp.expect((select starts_at = :'fay_slot'::timestamptz and meeting_url = 'https://meet.example.com/fay' and item_id = (select id from tracker_items where application_id = :'fay_app')
  from interviews where id = :'fay_interview'), 'picking a time puts the interview on the candidate''s own card');
select pg_temp.fails(format($$select choose_interview_slot(%L, %L)$$, :'fay_inv', :'fay_slot'), 'a time is picked once');
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select status = 'chosen' and chosen_slot = :'fay_slot'::timestamptz from interview_invites where id = :'fay_inv'), 'the company sees the picked time');
select pg_temp.expect((select count(*) from interviews) = 0 and (select count(*) from tracker_items) = 0, 'but never the candidate''s interviews or tracker');
select pg_temp.fails(format($$select send_interview_invite(%L, array[now() + interval '6 days'])$$, :'fay_app'), 'new times need the picked one cancelled first');
select cancel_interview_invite(:'fay_inv');
select pg_temp.expect((select status from interview_invites where id = :'fay_inv') = 'cancelled', 'the company can cancel');
select send_interview_invite(:'fay_app', array[now() + interval '6 days']) as fay_inv2 \gset
select pg_temp.expect((select count(*) from interview_invites where application_id = :'fay_app' and status in ('open', 'chosen')) = 1, 'and send new times');
-- ---------- Résumé builder (058): the form is the candidate's alone; companies only get the PDF ----------
reset role;
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
insert into resume_builds (user_id, name, data) values (auth.uid(), 'Fay marketing', '{"contact": {"name": "Fay Doe", "phone": "+1 555 0100"}}')
  returning id as fay_build \gset
select pg_temp.expect((select count(*) from resume_builds) = 1, 'a candidate sees their own résumé draft');
update resume_builds set data = '{"contact": {"name": "Fay Doe"}, "summary": "Ten years in SDR teams."}', template = 'modern' where id = :'fay_build';
select pg_temp.expect((select template = 'modern' and data->>'summary' = 'Ten years in SDR teams.' from resume_builds where id = :'fay_build'), 'and can edit it');
select pg_temp.fails($$insert into resume_builds (user_id, name) values ('00000000-0000-0000-0000-0000000000e2', 'Not mine')$$, 'nobody can add a draft for someone else');
select pg_temp.fails(format($$update resume_builds set document_id = %L where id = %L$$, :'fay_mkt', :'fay_build'), 'people cannot link a draft to a résumé file themselves');
select pg_temp.fails(format($$insert into resume_builds (user_id, name, document_id) values (auth.uid(), 'x', %L)$$, :'fay_mkt'), 'or add one already linked');
select pg_temp.fails(format($$update resume_builds set saved_at = now() where id = %L$$, :'fay_build'), 'or mark it saved');
select pg_temp.fails(format($$update resume_builds set user_id = '00000000-0000-0000-0000-0000000000e2' where id = %L$$, :'fay_build'), 'or hand it to someone else');
select pg_temp.fails($$insert into resume_builds (user_id, data) values (auth.uid(), '[]')$$, 'the form is a JSON object');
select pg_temp.fails($$insert into resume_builds (user_id, template) values (auth.uid(), 'fancy')$$, 'styles come from the list');
-- The server saves the PDF as one of Fay's résumés and links it (service role, after checking who is asking).
reset role;
set role service_role;
update resume_builds set document_id = :'fay_mkt', saved_at = now() where id = :'fay_build';
reset role;
-- Another candidate can't see, change or delete the draft.
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from resume_builds) = 0, 'another candidate cannot see someone''s résumé draft');
update resume_builds set name = 'Taken' where id = :'fay_build';
delete from resume_builds where id = :'fay_build';
-- A company Fay applied to gets the résumé she sent, never the form behind it.
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from documents where id = :'fay_mkt') = 1, 'the company sees the résumé sent with the application');
select pg_temp.expect((select count(*) from resume_builds) = 0, 'but never the builder draft behind it');
update resume_builds set name = 'Taken' where id = :'fay_build';
select pg_temp.fails($$insert into resume_builds (user_id, name) values ('00000000-0000-0000-0000-0000000000e1', 'Planted')$$, 'and cannot add drafts for a candidate');
select pg_temp.act('00000000-0000-0000-0000-0000000000a3');
select pg_temp.expect((select count(*) from resume_builds) = 0, 'other companies cannot see drafts');
select pg_temp.act(null);
select pg_temp.fails($$select count(*) from resume_builds$$, 'visitors cannot read drafts');
reset role;
select pg_temp.expect((select name = 'Fay marketing' and document_id = :'fay_mkt' from resume_builds where id = :'fay_build'), 'the draft is unchanged by anyone else');
-- Up to 10 drafts each.
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
insert into resume_builds (user_id, name) select auth.uid(), 'Draft ' || n from generate_series(2, 10) n;
select pg_temp.fails($$insert into resume_builds (user_id, name) values (auth.uid(), 'One too many')$$, 'a candidate has at most 10 drafts');
delete from resume_builds where name like 'Draft %';
delete from resume_builds where id = :'fay_build';
select pg_temp.expect((select count(*) from resume_builds) = 0, 'a candidate can delete their drafts');
reset role;
select pg_temp.expect((select count(*) from documents where id = :'fay_mkt') = 1, 'deleting a draft keeps the résumé it saved');
-- ---------- Résumé check (059): saved results and usage are the candidate's alone ----------
reset role;
insert into resume_checks (user_id, document_id, job_id, job_version, score, result, model)
  values ('00000000-0000-0000-0000-0000000000e1', :'fay_mkt', :'sdr', 'v1', 70, '{"reason": "Good fit"}', 'claude-haiku-5-5') returning id as fay_check \gset
insert into resume_checks (user_id, document_id, job_id, job_version, score, result, model)
  values ('00000000-0000-0000-0000-00000000000d', :'dee_m4', :'sdr', 'v1', 55, '{"reason": "Some gaps"}', 'claude-haiku-5-5') returning id as dee_check \gset
insert into resume_check_usage (user_id, input_tokens, output_tokens, cost_usd) values
  ('00000000-0000-0000-0000-0000000000e1', 4000, 2500, 0.0017), ('00000000-0000-0000-0000-00000000000d', 4000, 2500, 0.0017);
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect((select count(*) from resume_checks) = 1 and (select id from resume_checks) = :'fay_check', 'people see their own résumé checks only');
select pg_temp.expect((select count(*) from resume_check_usage) = 1, 'and their own check usage only');
select pg_temp.fails(format($$insert into resume_checks (user_id, document_id, job_id, job_version, score, result, model) values (auth.uid(), %L, %L, 'v2', 99, '{}', 'x')$$, :'fay_mkt', :'sdr'), 'people cannot write check results themselves');
select pg_temp.fails(format($$update resume_checks set score = 100 where id = %L$$, :'fay_check'), 'or change a saved score');
select pg_temp.fails($$insert into resume_check_usage (user_id) values (auth.uid())$$, 'usage is written by the server only');
select pg_temp.fails($$delete from resume_check_usage$$, 'nobody can clear their usage to get more checks');
select pg_temp.fails($$update resume_check_usage set cost_usd = 0$$, 'or lower the month''s spend');
select pg_temp.fails($$select resume_check_spend(now() - interval '1 month')$$, 'only the server reads what everyone''s checks cost');
reset role;
select pg_temp.expect(resume_check_spend(now() - interval '1 day') >= 0.0034, 'the month''s spend counts everyone''s checks');
select pg_temp.act('00000000-0000-0000-0000-0000000000e2');
select pg_temp.expect((select count(*) from resume_checks) = 0 and (select count(*) from resume_check_usage) = 0, 'another candidate cannot see someone''s checks or usage');
delete from resume_checks where id = :'fay_check';
reset role;
select pg_temp.expect(exists (select 1 from resume_checks where id = :'fay_check'), 'or delete them');
-- Dee sent this résumé to the company with her application. The company still never sees a check on it.
select pg_temp.act('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect((select count(*) from documents where id = :'dee_m4') = 1, 'the company can see the résumé it got');
select pg_temp.expect((select count(*) from resume_checks) = 0 and (select count(*) from resume_check_usage) = 0, 'but never the candidate''s résumé checks or usage');
select pg_temp.act(null);
select pg_temp.expect((select count(*) from resume_checks) = 0 and (select count(*) from resume_check_usage) = 0, 'visitors see no résumé checks');
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
delete from resume_checks where id = :'fay_check';
reset role;
select pg_temp.expect(not exists (select 1 from resume_checks where id = :'fay_check'), 'people can delete their own saved checks');
select pg_temp.expect((select count(*) from resume_check_usage where user_id = '00000000-0000-0000-0000-0000000000e1') = 1, 'deleting a check keeps the usage, so the daily limit holds');
-- A deleted résumé takes its checks with it, also one that went to a company and is only hidden (014).
insert into resume_checks (user_id, document_id, job_id, job_version, score, result, model)
  values ('00000000-0000-0000-0000-0000000000e1', :'fay_gen', :'sdr', 'v1', 60, '{}', 'claude-haiku-5-5') returning id as fay_gen_check \gset
update documents set deleted_at = now() where id = :'fay_gen';
select pg_temp.expect(not exists (select 1 from resume_checks where id = :'fay_gen_check'), 'a hidden résumé''s checks are deleted');
insert into resume_checks (user_id, document_id, job_id, job_version, score, result, model)
  values ('00000000-0000-0000-0000-0000000000e2', :'gus_cv', :'sdr', 'v1', 40, '{}', 'claude-haiku-5-5') returning id as gus_check \gset
delete from documents where id = :'gus_cv';
select pg_temp.expect(not exists (select 1 from resume_checks where id = :'gus_check'), 'a removed résumé''s checks are deleted');
reset role;

-- ---------- Milestone 13: early access and the company count ----------
insert into early_access (email, company, uses) values ('buyer@data.test', 'Data Co', '{api,crm}');
select pg_temp.fails($$insert into early_access (email) values ('buyer@data.test')$$, 'one early access row per person');
select pg_temp.fails($$insert into early_access (email, uses) values ('x@data.test', '{everything}')$$, 'only the listed uses');
select pg_temp.fails($$insert into early_access (email) values ('not an email')$$, 'a real email address');
select pg_temp.act(null);
select pg_temp.fails($$select * from early_access$$, 'visitors cannot read who asked for early access');
select pg_temp.fails($$insert into early_access (email) values ('v@data.test')$$, 'or write to it past the server''s checks');
select pg_temp.expect(hiring_company_count() = (select count(*) from hiring_companies(5000)), 'the company count matches the list of companies hiring');
select pg_temp.act('00000000-0000-0000-0000-0000000000e1');
select pg_temp.fails($$select * from early_access$$, 'signed-in people cannot read it');
select pg_temp.fails($$update early_access set email = 'z@data.test'$$, 'or change it');
select pg_temp.fails($$delete from early_access$$, 'or delete it');
reset role;
select pg_temp.expect((select count(*) from early_access) = 1, 'early access rows are untouched');

-- ---------- Milestone 16, part 2: data accounts, keys and credits ----------
-- Dana and Eli buy job data. Dana's keys, credits and history are hers alone, and only the server spends credits.
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000071', 'dana@data.test', now()),
  ('00000000-0000-0000-0000-000000000072', 'eli@data.test', now()),
  ('00000000-0000-0000-0000-000000000073', 'finn@data.test', null);
select pg_temp.expect((select data_open from app_settings), 'the API is open to everyone');
select pg_temp.expect((select not data_sales from app_settings), 'and opening it doesn''t start selling credits');
update app_settings set data_open = false;
select pg_temp.act('00000000-0000-0000-0000-000000000071');
select pg_temp.fails($$select create_data_account('Dana Data', data_terms_version())$$, 'no new data accounts while sign-ups are paused');
select pg_temp.fails($$update app_settings set data_open = true$$, 'and only the server opens them');
reset role;
update app_settings set data_open = true;
select pg_temp.act(null);
select pg_temp.fails($$select create_data_account('Nobody', data_terms_version())$$, 'a data account needs a login');
select pg_temp.act('00000000-0000-0000-0000-000000000073');
select pg_temp.fails($$select create_data_account('Finn Data', data_terms_version())$$, 'and a confirmed email, so free credits go to real people');
select pg_temp.act('00000000-0000-0000-0000-000000000071');
select pg_temp.fails($$select create_data_account('  ', data_terms_version())$$, 'and a name');
select create_data_account(' Dana Data ', data_terms_version()) as dana \gset
select pg_temp.fails($$select create_data_account('Dana Two', data_terms_version())$$, 'one data account per person');
select pg_temp.expect((select name = 'Dana Data' from data_accounts where id = :'dana'), 'Dana sees her account');
select create_data_key('Website') as dana_key \gset
select pg_temp.expect(:'dana_key' ~ '^ocelot_live_[0-9a-f]{64}$', 'a new key is shown once');
select id as dana_key_id from data_keys \gset
select pg_temp.expect((select name = 'Website' and hint = right(:'dana_key', 4) and revoked_at is null from data_keys), 'after that Dana sees its name and last 4 characters');
select pg_temp.fails($$select hash from data_keys$$, 'the stored fingerprint stays on the server');
select pg_temp.expect((select left_now = 250 and free_left = 250 from data_balance()), 'every account starts with 250 free credits');
select pg_temp.expect((select count(*) = 1 from data_balance(), data_credits), 'given once');
select data_balance();
select pg_temp.expect((select sum(amount) = 250 from data_credits), 'however often she looks');
select pg_temp.act('00000000-0000-0000-0000-000000000072');
select create_data_account('Eli Data', data_terms_version()) as eli \gset
select create_data_key('Eli key') as eli_key \gset
select left_now from data_balance();
select pg_temp.expect((select count(*) from data_accounts) = 1 and (select count(*) from data_keys) = 1 and (select count(*) from data_credits) = 1, 'Eli sees only his own account, keys and credits');
select pg_temp.fails(format($$select revoke_data_key(%L)$$, :'dana_key_id'), 'and cannot switch off Dana''s key');
update data_accounts set name = 'Taken over' where id = :'dana';
select pg_temp.fails($$update data_accounts set suspended_at = null$$, 'nobody lifts their own suspension');
select pg_temp.fails($$update data_accounts set owner_id = '00000000-0000-0000-0000-000000000071'$$, 'or moves an account');
select pg_temp.fails($$insert into data_accounts (name, owner_id) values ('X', auth.uid())$$, 'or adds one past the checks');
select pg_temp.fails(format($$insert into data_credits (account_id, kind, amount, expires_at) values (%L, 'bought', 1000, now() + interval '1 year')$$, :'eli'), 'nobody writes their own credits');
select pg_temp.fails($$update data_credits set used = 0$$, 'or resets what they used');
select pg_temp.fails($$delete from data_credits$$, 'or deletes them');
select pg_temp.fails(format($$insert into data_keys (account_id, name, hash, hint) values (%L, 'x', repeat('a', 64), 'aaaa')$$, :'eli'), 'or adds a key by hand');
select pg_temp.fails($$update data_keys set revoked_at = null$$, 'or turns a key back on');
select pg_temp.fails($$select * from data_taken$$, 'which jobs were taken stays on the server');
select pg_temp.fails($$select * from data_hidden_orgs$$, 'and so do the companies that asked to be left out');
select pg_temp.fails($$insert into data_usage (account_id, day, jobs, credits) select id, current_date, 0, 0 from data_accounts$$, 'nobody writes their own use');
select pg_temp.fails(format($$select * from api_take(%L, '{}')$$, :'eli'), 'signed-in people cannot take jobs past the API');
select pg_temp.fails($$select * from api_key_account(repeat('a', 64))$$, 'or look keys up');
select pg_temp.fails(format($$select grant_data_credits(%L, 100, 12, null)$$, :'eli'), 'or give credits');
select pg_temp.act(null);
select pg_temp.expect((select count(*) from data_accounts) = 0, 'visitors see no accounts');
select pg_temp.fails($$select * from data_balance()$$, 'or credits');
reset role;
select pg_temp.expect((select name = 'Dana Data' from data_accounts where id = :'dana'), 'Dana''s account kept its name');

-- Keys: up to 5 at a time, found by their fingerprint, dead once switched off.
select encode(sha256(convert_to(:'dana_key', 'UTF8')), 'hex') as dana_hash \gset
select pg_temp.expect((select account_id = :'dana' and key_id = :'dana_key_id' and not suspended from api_key_account(:'dana_hash')), 'a key finds its account');
select pg_temp.expect((select last_used_at is not null from data_keys where id = :'dana_key_id'), 'and remembers when it was last used');
select pg_temp.act('00000000-0000-0000-0000-000000000071');
select create_data_key('k' || g) from generate_series(2, 5) g;
select pg_temp.fails($$select create_data_key('k6')$$, 'five keys at a time');
select revoke_data_key(:'dana_key_id');
select create_data_key('k6');
reset role;
select pg_temp.expect(not exists (select 1 from api_key_account(:'dana_hash')), 'a key that was switched off finds nothing');

-- Taking jobs. 300 on a board, one company's own post, and a company that asked to be left out.
insert into orgs (name, slug) values ('Data Co', 'data-co') returning id as dco \gset
insert into orgs (name, slug) values ('Leave Us Out', 'leave-us-out') returning id as out_co \gset
insert into data_hidden_orgs (org_id, note) values (:'out_co', 'Asked by email');
insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, published_at)
  select :'dco', 'data-' || g, 'Data job ' || g, 'x', 'published', 'ats', 'd' || g, 'external', 'https://example.com/' || g, now() from generate_series(1, 300) g;
insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, published_at)
  values (:'out_co', 'data-out', 'Hidden job', 'x', 'published', 'ats', 'o1', 'external', 'https://example.com/o', now()) returning id as j_out \gset
insert into jobs (org_id, slug, title, description, status, source, apply_method, apply_url, published_at)
  values (:'dco', 'data-own', 'Own post', 'x', 'published', 'employer', 'external', 'https://example.com/own', now()) returning id as j_own \gset
create temp table dj as select id, substring(slug from 6)::int as n from jobs where slug ~ '^data-[0-9]+$';
create or replace function pg_temp.dj(a int, b int) returns uuid[] language sql as $$ select array_agg(id order by n) from dj where n between a and b $$;

select pg_temp.expect((select ok and charged = 100 and left_now = 150 and cardinality(jobs) = 100 from api_take(:'dana', pg_temp.dj(1, 100))), '100 jobs cost 100 credits');
select pg_temp.expect((select ok and charged = 0 and left_now = 150 and cardinality(jobs) = 100 from api_take(:'dana', pg_temp.dj(1, 100))), 'the same jobs again are free');
select pg_temp.expect((select ok and charged = 10 and left_now = 140 from api_take(:'dana', pg_temp.dj(91, 110))), 'only the new ones on a page count');
select pg_temp.expect((select charged = 1 and cardinality(jobs) = 1 from api_take(:'dana', pg_temp.dj(111, 111) || pg_temp.dj(111, 111))), 'a job named twice counts once');
select pg_temp.expect((select ok and charged = 0 and jobs = '{}' from api_take(:'dana', array[:'j_own', :'j_out', gen_random_uuid()]::uuid[])), 'companies'' own posts, companies left out and unknown jobs are never sold');
select pg_temp.expect((select not ok and reason = 'not_enough_credits' and fresh = 140 and charged = 0 and left_now = 139 and jobs = '{}' from api_take(:'dana', pg_temp.dj(112, 251))), 'too few credits: nothing is sent');
select pg_temp.expect((select left_now = 139 from api_balance(:'dana')) and (select count(*) = 111 from data_taken where account_id = :'dana'), 'and nothing is charged');
select pg_temp.expect((select left_now = 250 from api_balance(:'eli')) and not exists (select 1 from data_taken where account_id = :'eli'), 'none of it touched Eli');
select pg_temp.expect((select jobs = 221 and credits = 111 from data_usage where account_id = :'dana'), 'use is added up by day: jobs sent, and credits spent');
update data_taken set taken_at = now() - interval '91 days' where account_id = :'dana' and job_id = any (pg_temp.dj(1, 5));
select pg_temp.expect((select charged = 5 from api_take(:'dana', pg_temp.dj(1, 10))), 'after 90 days a job counts again');
select pg_temp.expect((select charged = 0 from api_take(:'dana', pg_temp.dj(1, 10))), 'once');

-- The credits that end soonest go first, and ended ones are gone.
select grant_data_credits(:'dana', 1000, 12, null);
select pg_temp.expect((select left_now = 1134 and free_left = 134 from api_balance(:'dana')), 'given credits add up with the free ones');
select charged from api_take(:'dana', pg_temp.dj(112, 121));
select pg_temp.expect((select used = 126 from data_credits where account_id = :'dana' and kind = 'free') and (select used = 0 from data_credits where account_id = :'dana' and kind = 'gift'), 'free credits go first, since they end first');
select charged from api_take(:'dana', pg_temp.dj(122, 251));
select pg_temp.expect((select used = 250 from data_credits where account_id = :'dana' and kind = 'free') and (select used = 6 from data_credits where account_id = :'dana' and kind = 'gift'), 'one page can use both');
update data_credits set expires_at = now() - interval '1 second' where account_id = :'dana' and kind = 'gift';
select pg_temp.expect((select left_now = 0 from api_balance(:'dana')), 'credits past their end date are gone');
select pg_temp.fails(format($$update data_credits set used = amount + 1 where account_id = %L$$, :'dana'), 'the table itself refuses to go below zero');
update data_credits set month = month - interval '1 month', expires_at = now() - interval '1 second' where account_id = :'dana' and kind = 'free';
select pg_temp.expect((select left_now = 250 and free_left = 250 from api_balance(:'dana')), 'a new month brings 250 new free credits, and last month''s don''t carry over');

-- A suspended account keeps its data and gets nothing.
update data_accounts set suspended_at = now(), suspended_reason = 'Resold the list' where id = :'dana';
select pg_temp.expect((select not ok and reason = 'suspended' and charged = 0 from api_take(:'dana', pg_temp.dj(260, 261))), 'a suspended account gets no jobs');
select pg_temp.act('00000000-0000-0000-0000-000000000071');
select pg_temp.fails($$select create_data_key('again')$$, 'or new keys');
reset role;
select pg_temp.fails(format($$select * from api_take(%L, (select array_agg(gen_random_uuid()) from generate_series(1, 1001)))$$, :'eli'), 'at most 1,000 jobs in one go');
delete from auth.users where id = '00000000-0000-0000-0000-000000000071';
select pg_temp.expect(not exists (select 1 from data_accounts where id = :'dana') and not exists (select 1 from data_taken where account_id = :'dana'), 'deleting a login deletes its data account');
-- ---------- The jobs API, part 3: invited testers, limits, search and status (069_data_api.sql) ----------
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000081', 'gus@data.test', now()),
  ('00000000-0000-0000-0000-000000000082', 'hal@data.test', null);
insert into data_invites (email) values ('gus@data.test'), ('hal@data.test');
update app_settings set data_open = false;
select pg_temp.act('00000000-0000-0000-0000-000000000082');
select pg_temp.expect(not can_create_data_account(), 'an invited person has to confirm their email first');
select pg_temp.act('00000000-0000-0000-0000-000000000072');
select pg_temp.expect(not can_create_data_account(), 'someone who wasn''t invited has to wait');
select pg_temp.fails($$select * from data_invites$$, 'who was invited stays on the server');
select pg_temp.fails($$insert into data_invites (email) values ('eli@data.test')$$, 'nobody invites themselves');
select pg_temp.fails($$select * from api_call(repeat('a', 64))$$, 'signed-in people can''t reach the API''s functions: calls');
select pg_temp.fails($$select * from api_search()$$, 'search');
select pg_temp.fails($$select api_count()$$, 'count');
select pg_temp.fails(format($$select * from api_status(%L, '{}')$$, :'eli'), 'status');
select pg_temp.fails($$select * from api_companies('data')$$, 'companies');
select pg_temp.act('00000000-0000-0000-0000-000000000081');
select pg_temp.expect(can_create_data_account(), 'an invited person can start before the API opens');
select create_data_account('Gus Data', data_terms_version()) as gus \gset
select create_data_key('Gus key') as gus_key \gset
reset role;
select encode(sha256(convert_to(:'gus_key', 'UTF8')), 'hex') as gus_hash \gset

-- Calls: 500 a day until someone buys credits.
select pg_temp.expect((select account_id = :'gus' and allowed and not paid and not suspended and calls = 1 and texts from api_call(:'gus_hash')), 'a call counts towards the day');
select pg_temp.expect(not exists (select 1 from api_call(repeat('b', 64))), 'an unknown key gets nothing');
update data_usage set calls = 499 where account_id = :'gus';
select pg_temp.expect((select allowed and calls = 500 from api_call(:'gus_hash')), 'the 500th call of the day is answered');
select pg_temp.expect((select not allowed and calls = 500 from api_call(:'gus_hash')), 'the next one isn''t');
select grant_data_credits(:'gus', 100, 1, null);
select pg_temp.expect((select not allowed from api_call(:'gus_hash')), 'given credits don''t lift the limit');
insert into data_credits (account_id, kind, amount, expires_at) values (:'gus', 'bought', 1, now() + interval '1 year');
select pg_temp.expect((select allowed and paid and calls = 501 from api_call(:'gus_hash')), 'bought ones do');
update app_settings set data_texts = false;
select pg_temp.expect((select not texts from api_call(:'gus_hash')), 'job text can be left out for everyone');
update app_settings set data_texts = true;
update data_accounts set suspended_at = now(), suspended_reason = 'x' where id = :'gus';
select pg_temp.expect((select suspended and not allowed from api_call(:'gus_hash')), 'a suspended account is told so');
update data_accounts set suspended_at = null, suspended_reason = null where id = :'gus';

-- Search: newest first, every job once, only what's sold. Many jobs share a moment, as they do when a board is read.
update jobs set published_at = timestamptz '2026-12-20 10:00:00.123456+00' - make_interval(hours => (substring(slug from 6)::int) / 40), posted_at = date '2026-12-01' + (substring(slug from 6)::int) % 10
  where slug ~ '^data-[0-9]+$';
create or replace function pg_temp.pages(p_size int, p_words text) returns uuid[] language plpgsql as $$
declare got uuid[] := '{}'; r record; n int; at timestamptz; last uuid;
begin
  loop
    n := 0;
    for r in select * from api_search(p_words => p_words, p_company => (select id from orgs where slug = 'data-co'), p_limit => p_size, p_at => at, p_id => last) loop
      got := got || r.id; at := r.first_seen; last := r.id; n := n + 1;
    end loop;
    exit when n < p_size;
  end loop;
  return got;
end $$;
select pg_temp.expect(pg_temp.pages(7, null) = (select array_agg(id order by published_at desc, id desc) from jobs where slug ~ '^data-[0-9]+$'), 'paging gives every job once, newest first');
select pg_temp.expect(pg_temp.pages(33, 'data job') = pg_temp.pages(7, null), 'the same with words');
select pg_temp.expect(not exists (select 1 from api_search(p_words => 'Hidden job', p_limit => 100)) and api_count(p_words => 'Hidden job') = 0, 'companies left out are never found');
select pg_temp.expect(not exists (select 1 from api_search(p_words => 'Own post', p_limit => 100)) and api_count(p_words => 'Own post') = 0, 'or companies'' own posts');
select pg_temp.expect(api_count(p_words => 'data job') = 300, 'the count is what search gives');
select pg_temp.expect(api_count(p_words => 'data job', p_posted_after => '2026-12-10') = 30 and (select count(*) from api_search(p_words => 'data job', p_posted_after => '2026-12-10', p_limit => 100)) = 30, 'posted after a day');
select pg_temp.expect(api_count(p_words => 'data job', p_seen_after => '2026-12-20 07:00:00+00') = 159, 'first seen after a time');
select pg_temp.expect(api_count(p_words => 'data job', p_seen_before => '2026-12-20 04:00:00+00') = 21, 'first seen before a time');
select pg_temp.expect(api_count(p_company => gen_random_uuid()) = 0, 'a company that doesn''t exist has no jobs, not all of them');
update orgs set suspended_at = now() where id = :'dco';
select pg_temp.expect(api_count(p_words => 'data job') = 0, 'a suspended company''s jobs are never sold');
update orgs set suspended_at = null where id = :'dco';

-- Status: only for jobs the account had, and 'removed' when they shouldn't be shown any more.
select id as taken from jobs where slug = 'data-1' \gset
select id as closed from jobs where slug = 'data-2' \gset
select id as gone from jobs where slug = 'data-3' \gset
select id as other from jobs where slug = 'data-4' \gset
select ok from api_take(:'gus', array[:'taken', :'closed', :'gone']::uuid[]);
select ok from api_take(:'eli', array[:'other']::uuid[]);
update jobs set status = 'closed', closed_at = now() where id = :'closed';
delete from jobs where id = :'gone';
select pg_temp.expect((select array_agg(status order by status) from api_status(:'gus', array[:'taken', :'closed', :'gone', :'other']::uuid[])) = array['closed', 'open', 'removed'], 'status covers the account''s own jobs');
select pg_temp.expect((select closed_at is not null from api_status(:'gus', array[:'closed']::uuid[])), 'with the closing date');
insert into data_hidden_orgs (org_id, note) values (:'dco', 'Asked');
select pg_temp.expect((select status = 'removed' and closed_at is null from api_status(:'gus', array[:'closed']::uuid[])), 'jobs of a company that asked to be left out come down');
select pg_temp.expect(not exists (select 1 from api_companies('data co')), 'and it isn''t in the company list');
delete from data_hidden_orgs where org_id = :'dco';
select pg_temp.expect((select id = :'dco' and open_jobs = 298 from api_companies('data')), 'companies are found by name, with their open jobs');
select pg_temp.expect(not exists (select 1 from api_companies('%')), 'a % is just a character');
delete from auth.users where id in ('00000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-000000000082');
delete from data_taken where account_id = :'eli'; delete from data_usage where account_id = :'eli'; delete from data_credits where account_id = :'eli';
insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, published_at)
  values (:'dco', 'data-3', 'Data job 3', 'x', 'published', 'ats', 'd3', 'external', 'https://example.com/3', now());
-- Eli's account and these jobs stay for tests/db/race.sh.

-- ---------- The jobs API, part 4: buying credits (070_data_orders.sql) ----------
-- Ivy and Jo have accounts. Only Stripe's payment, passed on by the server, turns an order into credits.
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000091', 'ivy@data.test', now()),
  ('00000000-0000-0000-0000-000000000092', 'jo@data.test', now());
insert into data_invites (email) values ('ivy@data.test'), ('jo@data.test');
select pg_temp.act('00000000-0000-0000-0000-000000000091');
select create_data_account('Ivy Data', data_terms_version()) as ivy \gset
select pg_temp.act('00000000-0000-0000-0000-000000000092');
select create_data_account('Jo Data', data_terms_version()) as jo \gset
reset role;

-- Who can start an order.
\set ivy_id '00000000-0000-0000-0000-000000000091'
\set jo_id '00000000-0000-0000-0000-000000000092'
select pg_temp.expect((select not data_sales from app_settings), 'packs aren''t on sale until an admin says so');
select pg_temp.fails(format($$select start_data_order(%L, 2000, 1900, data_terms_version())$$, :'ivy_id'), 'so nobody can start an order');
insert into platform_admins (user_id) values (:'jo_id');
select pg_temp.expect(start_data_order(:'jo_id', 2000, 1900, data_terms_version()) is not null, 'except an admin, to try it first');
delete from platform_admins where user_id = :'jo_id';
update app_settings set data_sales = true;
select pg_temp.fails($$select start_data_order('00000000-0000-0000-0000-00000000000c', 2000, 1900, data_terms_version())$$, 'someone without an account can''t buy');
update data_accounts set suspended_at = now(), suspended_reason = 'x' where id = :'ivy';
select pg_temp.fails(format($$select start_data_order(%L, 2000, 1900, data_terms_version())$$, :'ivy_id'), 'nor can a suspended account');
update data_accounts set suspended_at = null, suspended_reason = null where id = :'ivy';
select start_data_order(:'ivy_id', 2000, 1900, data_terms_version()) as o1 \gset
update data_orders set stripe_session_id = 'cs_d1' where id = :'o1';
select pg_temp.expect((select status = 'pending' and account_id = :'ivy' and account_name = 'Ivy Data' and credits = 2000 and amount_cents = 1900 and currency = 'USD' from data_orders where id = :'o1'), 'an order waits for its payment');
select pg_temp.expect((select left_now = 250 from api_balance(:'ivy')), 'and gives nothing yet');

-- Nobody but the server touches orders or payments.
select pg_temp.act(:'ivy_id');
select pg_temp.expect((select count(*) = 1 from (select id, credits, amount_cents, currency, status, receipt_url, created_at from data_orders) x), 'Ivy sees her own order');
select pg_temp.fails($$select stripe_session_id from data_orders$$, 'Stripe''s ids stay on the server');
select pg_temp.fails($$update data_orders set status = 'paid'$$, 'nobody marks their own order paid');
select pg_temp.fails(format($$insert into data_orders (account_id, account_name, credits, amount_cents) values (%L, 'x', 1, 1)$$, :'ivy'), 'or adds one');
select pg_temp.fails($$delete from data_orders$$, 'or deletes one');
select pg_temp.fails(format($$select start_data_order(%L, 200000, 1, data_terms_version())$$, :'ivy_id'), 'or names their own price');
select pg_temp.fails(format($$select record_data_payment('evt_mine', 'checkout.session.completed', %L, 'cs_d1', 1900, 'usd', 'pi_x')$$, :'o1'), 'or records a payment');
select pg_temp.fails(format($$select begin_data_refund(%L)$$, :'o1'), 'or refunds one');
select pg_temp.fails(format($$select finish_data_refund(%L)$$, :'o1'), 'or finishes a refund');
select pg_temp.fails($$update app_settings set data_sales = false$$, 'or turns sales on or off');
select pg_temp.fails($$update data_accounts set low_mailed_at = now()$$, 'or changes when they were told about low credits');
select pg_temp.act(:'jo_id');
select pg_temp.expect((select count(*) = 1 and bool_and(account_id = :'jo') from (select account_id from data_orders) x), 'Jo sees only his own');
select pg_temp.act(null);
select pg_temp.fails($$select id from data_orders$$, 'visitors see none');
reset role;

-- The payment.
select pg_temp.expect(record_data_payment('evt_d1', 'checkout.session.completed', :'o1', 'cs_other', 1900, 'usd', 'pi_d1') = 'no order', 'a payment from another checkout is ignored');
select pg_temp.expect(record_data_payment('evt_d1', 'checkout.session.completed', :'o1', 'cs_d1', 1900, 'usd', 'pi_d1') = 'credits added', 'the right one adds the credits, even when Stripe sends the same event again');
select pg_temp.expect(record_data_payment('evt_d1', 'checkout.session.completed', :'o1', 'cs_d1', 1900, 'usd', 'pi_d1') = 'repeat', 'the same event counts once');
select pg_temp.expect(record_data_payment('evt_d1b', 'checkout.session.async_payment_succeeded', :'o1', 'cs_d1', 1900, 'usd', 'pi_d1') = 'already paid', 'and so does the same order');
select pg_temp.expect((select left_now = 2250 and free_left = 250 from api_balance(:'ivy')) and (select left_now = 250 from api_balance(:'jo')), 'Ivy has 2,000 more credits, and Jo has none of them');
select pg_temp.expect((select count(*) = 1 and bool_and(kind = 'bought' and expires_at between now() + interval '364 days' and now() + interval '367 days') from data_credits where order_id = :'o1'), 'they last 12 months');
select start_data_order(:'ivy_id', 200000, 34900, data_terms_version()) as o2 \gset
update data_orders set stripe_session_id = 'cs_d2' where id = :'o2';
select pg_temp.expect(record_data_payment('evt_d2', 'checkout.session.completed', :'o2', 'cs_d2', 1900, 'usd', 'pi_d2') = 'amount mismatch', 'too little money buys nothing');
select pg_temp.expect((select status = 'failed' from data_orders where id = :'o2') and (select left_now = 2250 from api_balance(:'ivy')), 'and the order fails');
select start_data_order(:'ivy_id', 2000, 1900, data_terms_version()) as o3 \gset
update data_orders set stripe_session_id = 'cs_d3' where id = :'o3';
select pg_temp.expect(record_data_payment('evt_d3', 'checkout.session.completed', :'o3', 'cs_d3', 1900, 'sgd', 'pi_d3') = 'amount mismatch', 'nor does the right number in another currency');
select pg_temp.expect(record_payment('evt_d4', 'checkout.session.completed', :'o3', 'cs_d3', 1900, 'usd', 'pi_d3') = 'no order', 'an API order never becomes a listing credit');
select pg_temp.fails(format($$insert into data_credits (account_id, kind, amount, expires_at, order_id) values (%L, 'bought', 1, now() + interval '1 day', %L)$$, :'ivy', :'o1'), 'one order can only give credits once');
select pg_temp.fails(format($$insert into data_credits (account_id, kind, amount, expires_at, order_id) values (%L, 'gift', 1, now() + interval '1 day', %L)$$, :'ivy', :'o2'), 'and only bought ones');

-- Refunds: a pack nobody used goes back whole.
select start_data_order(:'ivy_id', 10000, 5900, data_terms_version()) as o5 \gset
update data_orders set stripe_session_id = 'cs_d5' where id = :'o5';
select record_data_payment('evt_d5', 'checkout.session.completed', :'o5', 'cs_d5', 5900, 'usd', 'pi_d5');
select pg_temp.fails(format($$select finish_data_refund(%L)$$, :'o5'), 'a refund starts by taking the credits back');
select pg_temp.expect((select payment = 'pi_d5' and cents is null and credits = 10000 from begin_data_refund(:'o5')), 'a refund gives back Stripe''s id for the payment');
select pg_temp.expect((select status = 'refunding' from data_orders where id = :'o5'), 'and the credits go first');
select pg_temp.expect((select left_now = 2250 from api_balance(:'ivy')), 'so they can''t be spent while Stripe sends the money back');
select pg_temp.expect((select payment = 'pi_d5' and cents is null from begin_data_refund(:'o5')), 'and it can be tried again');
select finish_data_refund(:'o5');
select pg_temp.expect((select status = 'refunded' and refunded_at is not null from data_orders where id = :'o5'), 'then it''s refunded');
select pg_temp.fails(format($$select begin_data_refund(%L)$$, :'o5'), 'once');
select ok from api_take(:'ivy', pg_temp.dj(10, 260));
select pg_temp.expect((select used = 1 from data_credits where order_id = :'o1'), 'the free credits went first');

-- And one someone started using gives back the unused part, at the price paid for each credit.
select pg_temp.expect((select payment = 'pi_d1' and cents = 1899 and credits = 1999 from begin_data_refund(:'o1')), 'one credit of 2,000 used: $18.99 of $19 goes back');
select pg_temp.expect((select left_now = 0 from api_balance(:'ivy')) and (select amount = 1 and used = 1 from data_credits where order_id = :'o1'), 'the unused credits go first, and the used one stays');
select pg_temp.expect((select payment = 'pi_d1' and cents = 1899 and credits = 1999 from begin_data_refund(:'o1')), 'trying again gives the same amount');
select finish_data_refund(:'o1');
select pg_temp.expect((select status = 'partly_refunded' and refund_cents = 1899 and refund_credits = 1999 and refunded_at is not null from data_orders where id = :'o1'), 'the order says what went back');
select pg_temp.fails(format($$select begin_data_refund(%L)$$, :'o1'), 'and that happens once');
select pg_temp.act(:'ivy_id');
select pg_temp.expect((select refund_cents = 1899 from data_orders where id = :'o1'), 'Ivy sees it too');
reset role;
update data_accounts set low_mailed_at = null where id = :'ivy';
select start_data_order(:'ivy_id', 200000, 34900, data_terms_version()) as o7 \gset
update data_orders set stripe_session_id = 'cs_part7' where id = :'o7';
select record_data_payment('evt_part7', 'checkout.session.completed', :'o7', 'cs_part7', 34900, 'usd', 'pi_part7');
update data_credits set used = amount where order_id = :'o7';
select pg_temp.fails(format($$select begin_data_refund(%L)$$, :'o7'), 'a pack that''s used up has nothing to refund');
update data_credits set used = amount - 2 where order_id = :'o7';
select pg_temp.fails(format($$select begin_data_refund(%L)$$, :'o7'), 'nor do credits worth less than a cent');
update data_credits set used = 100, expires_at = now() - interval '1 day' where order_id = :'o7';
select pg_temp.fails(format($$select begin_data_refund(%L)$$, :'o7'), 'or credits that ended');
select pg_temp.expect((select status = 'paid' and refund_cents is null from data_orders where id = :'o7') and (select amount = 200000 from data_credits where order_id = :'o7'), 'and those stay as they were');
select start_data_order(:'jo_id', 2000, 1900, data_terms_version()) as o6 \gset
select pg_temp.fails(format($$select begin_data_refund(%L)$$, :'o6'), 'an order nobody paid has nothing to refund');

-- Told once when credits run low: under a fifth left, or a page that costs more than what's left.
update data_accounts set low_mailed_at = null where id = :'jo';
select pg_temp.expect((select ok and not low from api_take(:'jo', pg_temp.dj(10, 209))), 'a fifth left isn''t low yet');
select pg_temp.expect((select ok and charged = 1 and low from api_take(:'jo', pg_temp.dj(210, 210))), 'less than that is, and is said once');
select pg_temp.expect((select ok and charged = 1 and not low from api_take(:'jo', pg_temp.dj(211, 211))), 'not again on the next call');
select pg_temp.expect((select not ok and not low from api_take(:'jo', pg_temp.dj(10, 290))), 'or when a page is too big');
select grant_data_credits(:'jo', 10, 12, null);
select pg_temp.expect((select not ok and left_now = 58 and low from api_take(:'jo', pg_temp.dj(10, 290))), 'once more after new credits, when a page needs more than there is');
update data_accounts set low_mailed_at = null where id = :'jo';
select pg_temp.expect((select ok and charged = 0 and not low from api_take(:'jo', pg_temp.dj(10, 20))), 'jobs they already have don''t ask for it');

-- A pack that's used up says nothing about the next one.
update data_credits set used = amount where account_id = :'jo';
insert into data_credits (account_id, kind, amount, used, expires_at) values (:'jo', 'bought', 200000, 200000, now() + interval '1 month');
insert into data_credits (account_id, kind, amount, expires_at) values (:'jo', 'bought', 2000, now() + interval '1 year');
select pg_temp.expect((select ok and charged = 1 and left_now = 1999 and not low from api_take(:'jo', pg_temp.dj(212, 212))), 'a new pack isn''t low because the last one is used up');
update data_credits set used = amount - 1 where account_id = :'jo';
update data_credits set used = amount where account_id = :'jo' and amount <> 2000;
select pg_temp.expect((select ok and left_now = 0 and low from api_take(:'jo', pg_temp.dj(213, 213))), 'the last credit is');

-- Leaving: the order stays as a record, without its owner. A payment that lands afterwards is kept for a refund.
select start_data_order(:'jo_id', 2000, 1900, data_terms_version()) as o7 \gset
update data_orders set stripe_session_id = 'cs_d7' where id = :'o7';
delete from auth.users where id in (:'ivy_id', :'jo_id');
select pg_temp.expect((select account_id is null and created_by is null and account_name = 'Ivy Data' and status = 'partly_refunded' and amount_cents = 1900 from data_orders where id = :'o1'), 'a paid order outlives its account');
select pg_temp.expect(not exists (select 1 from data_credits where order_id = :'o1'), 'its credits don''t');
select pg_temp.expect(record_data_payment('evt_d7', 'checkout.session.completed', :'o7', 'cs_d7', 1900, 'usd', 'pi_d7') = 'no account', 'a payment after that gives nobody credits');
select pg_temp.expect((select status = 'paid' from data_orders where id = :'o7'), 'but it''s recorded');
select pg_temp.expect((select payment = 'pi_d7' and cents is null from begin_data_refund(:'o7')), 'and can be refunded');
update app_settings set data_sales = false;

-- ---------- The API, part 5: company data (071_company_data.sql) ----------
-- Four companies. Kiwi names Salesforce and HubSpot, Lark names Salesforce, Moss makes a tool and names it, Nest names none.
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-000000000093', 'kay@data.test', now());
\set kay_id '00000000-0000-0000-0000-000000000093'
insert into data_invites (email) values ('kay@data.test');
select pg_temp.act(:'kay_id');
select create_data_account('Kay Data', data_terms_version()) as kay \gset
select pg_temp.fails($$select * from term_runs()$$, 'signed-in people can''t see when words were looked for');
select pg_temp.fails($$select refresh_company_term('tool', 'x', '{x}')$$, 'or look for new ones');
select pg_temp.fails($$select drop_company_terms('{}')$$, 'or clear them');
select pg_temp.fails($$select * from api_company_search()$$, 'or search companies past the API');
select pg_temp.fails($$select api_company_count()$$, 'or count them');
select pg_temp.fails($$select * from api_company_facts('{}')$$, 'or read what was found');
select pg_temp.fails(format($$select * from api_take_companies(%L, '{}')$$, :'kay'), 'or take companies');
select pg_temp.fails($$select * from data_taken_companies$$, 'which companies were taken stays on the server');
select pg_temp.fails($$select * from private.company_terms$$, 'and so does what was found');
select pg_temp.act(null);
select pg_temp.fails($$select * from api_company_facts('{}')$$, 'visitors can''t read it either');
reset role;

insert into orgs (id, name, slug, website) values
  ('00000000-0000-0000-0000-0000000005a1', 'Kiwi Foods', 'kiwi-foods', 'https://kiwi.test'), ('00000000-0000-0000-0000-0000000005a2', 'Lark Homes', 'lark-homes', null),
  ('00000000-0000-0000-0000-0000000005a3', 'Zorbix Inc', 'zorbix', null), ('00000000-0000-0000-0000-0000000005a4', 'Nest Farm', 'nest-farm', null),
  ('00000000-0000-0000-0000-0000000005a5', 'Greenhouse', 'greenhouse-board', null);
\set kiwi '00000000-0000-0000-0000-0000000005a1'
\set lark '00000000-0000-0000-0000-0000000005a2'
\set zorb '00000000-0000-0000-0000-0000000005a3'
\set nest '00000000-0000-0000-0000-0000000005a4'
\set green '00000000-0000-0000-0000-0000000005a5'
create or replace function pg_temp.post(p_org uuid, p_slug text, p_text text, p_area text, p_level text, p_country text, p_days int, p_source text default 'ats') returns void language sql as $$
  insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, source_url, published_at, eligible_countries, category, seniority, workplace)
  values (p_org, p_slug, 'Quokka ' || p_slug, p_text, 'published', p_source, case when p_source = 'ats' then p_slug end, 'external', 'https://x.test', 'https://x.test/' || p_slug, now() - make_interval(days => p_days), array[p_country], p_area, p_level, 'remote')
$$;
select pg_temp.post(:'kiwi', 'ki-1', 'You run Zorbix and Plimsol One every day.', 'sales', 'director', 'CA', 5);
select pg_temp.post(:'kiwi', 'ki-2', 'Zorbix reports for the whole team.', 'marketing', 'mid', 'US', 9);
select pg_temp.post(:'lark', 'la-1', 'Zorbix experience is nice to have.', 'sales', 'mid', 'US', 2);
select pg_temp.post(:'zorb', 'zo-1', 'Join Zorbix and build Zorbix.', 'engineering', 'mid', 'CA', 1);
select pg_temp.post(:'nest', 'ne-1', 'No tools here. Zorbix de bord is French for a dashboard.', 'operations', 'mid', 'CA', 3);
select pg_temp.post(:'green', 'gr-1', 'Zorbix again.', 'sales', 'mid', 'CA', 1);
select pg_temp.post(:'nest', 'ne-own', 'Plimsol One, on a post made on Ocelot.', 'sales', 'mid', 'CA', 1, 'employer');

select pg_temp.expect(refresh_company_term('tool', 'zorbix', '{Zorbix}', '{zorbix de}') = 3, 'a tool is found in every company that names it, but not in its maker''s own posts or a post with the other meaning');
select pg_temp.expect(refresh_company_term('tool', 'plimsol', '{"Plimsol One", "Plimsol 1"}') = 1, 'two words count only next to each other, and never from a post made on Ocelot');
select pg_temp.expect((select open_jobs = 2 and areas = '{marketing,sales}' and first_seen::date = (now() - interval '9 days')::date and last_seen > now() - interval '1 minute' and job_id = (select id from jobs where slug = 'ki-1')
  from private.company_terms where term = 'zorbix' and org_id = :'kiwi'), 'with how many posts, which teams, since when, and the newest one as proof');
select pg_temp.fails($$select refresh_company_term('tool', 'nothing', '{}')$$, 'a tool needs words');
select pg_temp.fails($$select refresh_company_term('tool', 'nothing', '{"!!"}')$$, 'real ones');
select refresh_company_term('signal', 'new_leader', '{}'), refresh_company_term('signal', 'growing_team', '{}');
select pg_temp.expect((select areas = '{sales}' and open_jobs = 1 from private.company_terms where term = 'new_leader' and org_id = :'kiwi'), 'a director''s job is a new leader');
select pg_temp.expect(not exists (select 1 from private.company_terms where term = 'growing_team' and org_id in (:'kiwi', :'lark')), 'two jobs aren''t a growing team');
select pg_temp.post(:'lark', 'la-g' || g, 'Come and help.', 'sales', 'mid', 'US', 4) from generate_series(1, 9) g;
select refresh_company_term('signal', 'growing_team', '{}');
select pg_temp.expect((select areas = '{sales}' and open_jobs = 10 from private.company_terms where term = 'growing_team' and org_id = :'lark'), 'ten in one area are');

-- Finding them.
create or replace function pg_temp.names(p uuid[]) returns text language sql as $$ select string_agg(left(o.name, 4), ' ' order by x.n) from unnest(p) with ordinality x(id, n) join orgs o on o.id = x.id $$;
select pg_temp.expect((select pg_temp.names(array_agg(id order by newest desc)) = 'Lark Kiwi' from api_company_search(p_tools => '{zorbix}')), 'companies that name a tool, newest job first');
select pg_temp.expect((select pg_temp.names(array_agg(id)) = 'Kiwi' from api_company_search(p_all_tools => '{zorbix,plimsol}')), 'or every one of several');
select pg_temp.expect((select pg_temp.names(array_agg(id)) = 'Lark' from api_company_search(p_tools => '{zorbix}', p_without_tools => '{plimsol}')), 'or one without another');
select pg_temp.expect((select pg_temp.names(array_agg(id)) = 'Kiwi' and min(matching_jobs) = 1 from api_company_search(p_tools => '{zorbix}', p_countries => '{CA}', p_levels => '{director}')), 'the job filters describe one open job');
select pg_temp.expect((select bool_and(s.org_id = f.id and s.published_at = f.newest) from api_company_search(p_countries => '{CA}') f left join private.search_rows s on s.id = f.newest_job),
  'and each company says which job fits, the newest one');
select pg_temp.expect((select count(*) = 0 from api_company_search(p_tools => '{zorbix}', p_countries => '{US}', p_levels => '{director}')), 'so a US job and a director''s job in Canada don''t add up to one');
select pg_temp.expect((select pg_temp.names(array_agg(id)) = 'Lark' from api_company_search(p_signals => '{growing_team}', p_words => 'quokka')), 'by signal, with words');
select pg_temp.expect((select pg_temp.names(array_agg(id)) = 'Lark' from api_company_search(p_tools => '{zorbix}', p_named_after => now() - interval '7 days')), 'or only when the tool is new to the company');
select pg_temp.expect((select pg_temp.names(array_agg(id)) = 'Lark' from api_company_search(p_tools => '{zorbix}', p_min_open_jobs => 5)) and (select pg_temp.names(array_agg(id)) = 'Kiwi' from api_company_search(p_tools => '{zorbix}', p_max_open_jobs => 5)), 'by how many jobs are open');
select pg_temp.expect((select count(*) from api_company_search(p_words => 'quokka')) = 4 and not exists (select 1 from api_company_search(p_words => 'quokka') where id = :'green'), 'jobs filed under a job board''s own name never sell a company');
select pg_temp.expect(api_company_count(p_words => 'quokka') = 4 and api_company_count(p_tools => '{zorbix}') = 2 and api_company_count(p_tools => '{zorbix}', p_countries => '{CA}') = 1, 'counting gives the same numbers');
select newest as at1, id as id1 from api_company_search(p_words => 'quokka', p_limit => 2) order by newest limit 1 \gset
select pg_temp.expect((select count(distinct id) = 4 from (select id from api_company_search(p_words => 'quokka', p_limit => 2) union all select id from api_company_search(p_words => 'quokka', p_limit => 2, p_at => :'at1', p_id => :'id1')) t), 'pages don''t repeat or skip anyone');

-- What's sent about one.
select pg_temp.expect((select open_jobs = 2 and areas @> '[{"id":"sales","open_jobs":1}]' and countries @> '[{"id":"US","open_jobs":1}]' and jsonb_array_length(terms) = 3
  and terms @> '[{"kind":"tool","term":"zorbix","open_jobs":2,"job":{"title":"Quokka ki-1"}}]' from api_company_facts(array[:'kiwi'::uuid])), 'a company has its jobs by area and country, and everything found with proof');
select pg_temp.expect((select open_jobs = 1 from api_company_facts(array[:'nest'::uuid])), 'a post made on Ocelot isn''t counted');

-- Paying: 3 credits a company, once in 90 days, from the same balance as jobs.
select pg_temp.expect((select ok and fresh = 2 and charged = 6 and left_now = 244 and cardinality(companies) = 2 from api_take_companies(:'kay', array[:'kiwi', :'lark']::uuid[])), 'two companies cost 6 credits');
select pg_temp.expect((select ok and charged = 3 and left_now = 241 and cardinality(companies) = 2 from api_take_companies(:'kay', array[:'kiwi', :'nest']::uuid[])), 'only the new one counts after that');
select pg_temp.expect((select ok and charged = 0 and cardinality(companies) = 1 from api_take_companies(:'kay', array[:'kiwi', :'kiwi']::uuid[])), 'the same one again is free');
select pg_temp.expect((select ok and companies = '{}' and charged = 0 from api_take_companies(:'kay', array[:'green']::uuid[])), 'a job board''s own name isn''t for sale');
select pg_temp.expect((select companies = 5 and credits = 9 and jobs = 0 from data_usage where account_id = :'kay'), 'the use by day counts them');
select pg_temp.expect((select ok and charged = 1 and left_now = 240 from api_take(:'kay', array[(select id from jobs where slug = 'ki-1')])), 'a company doesn''t include its jobs, which cost a credit each');
update data_taken_companies set taken_at = now() - interval '91 days' where org_id = :'kiwi';
select pg_temp.expect((select charged = 3 from api_take_companies(:'kay', array[:'kiwi']::uuid[])), 'after 90 days it counts again');
update data_credits set used = amount - 2 where account_id = :'kay';
select pg_temp.expect((select not ok and reason = 'not_enough_credits' and fresh = 1 and charged = 0 and left_now = 2 and companies = '{}' from api_take_companies(:'kay', array[:'kiwi', :'zorb']::uuid[])), '2 credits don''t buy a company, and nothing is sent');
select pg_temp.expect((select ok and charged = 0 and cardinality(companies) = 1 from api_take_companies(:'kay', array[:'kiwi']::uuid[])), 'the ones Kay has still come');
insert into data_hidden_orgs (org_id, note) values (:'kiwi', 'asked');
select pg_temp.expect((select companies = '{}' from api_take_companies(:'kay', array[:'kiwi']::uuid[])) and (select count(*) = 1 from api_company_search(p_tools => '{zorbix}')), 'a company that asked to be left out is neither found nor sent');
delete from data_hidden_orgs where org_id = :'kiwi';
update orgs set suspended_at = now() where id = :'lark';
select pg_temp.expect((select companies = '{}' from api_take_companies(:'kay', array[:'lark']::uuid[])) and (select pg_temp.names(array_agg(id)) = 'Kiwi' from api_company_search(p_tools => '{zorbix}')), 'nor a suspended one');
update orgs set suspended_at = null where id = :'lark';
update data_accounts set suspended_at = now() where id = :'kay';
select pg_temp.expect((select not ok and reason = 'suspended' from api_take_companies(:'kay', array[:'kiwi']::uuid[])), 'a suspended account gets no companies');

-- When the posts are gone, what they said stays with its last date, and nobody finds the company by it any more.
update jobs set status = 'closed', closed_at = now() where slug = 'la-1';
update private.company_terms set last_seen = now() - interval '1 day' where org_id = :'lark' and term = 'zorbix';
select refresh_company_term('tool', 'zorbix', '{Zorbix}', '{zorbix de}');
select pg_temp.expect((select open_jobs = 0 and last_seen < now() - interval '23 hours' from private.company_terms where org_id = :'lark' and term = 'zorbix'), 'a tool no live post names keeps the day it was last named');
select pg_temp.expect((select pg_temp.names(array_agg(id)) = 'Kiwi' from api_company_search(p_tools => '{zorbix}')) and not exists (select 1 from api_company_search(p_words => 'quokka', p_without_tools => '{zorbix}') where id = :'lark'), 'search needs a live one, and "without" remembers it');
select pg_temp.expect((select terms @> '[{"term":"zorbix","open_jobs":0,"job":{"title":"Quokka la-1"}}]' from api_company_facts(array[:'lark'::uuid])), 'the company still shows it');
select drop_company_terms('{"tool zorbix","signal new_leader","signal growing_team"}');
select pg_temp.expect(not exists (select 1 from private.company_terms where term = 'plimsol') and exists (select 1 from private.company_terms where term = 'zorbix') and (select count(*) = 3 from term_runs()), 'a tool taken off the list is forgotten');
delete from auth.users where id = :'kay_id';

-- ---------- Before the API is sold (072_api_launch.sql) ----------
-- Agreeing to the terms: nobody makes an account, a key or an order without it, and the record can't be changed.
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000b1', 'lea@data.test', now()),
  ('00000000-0000-0000-0000-0000000000b2', 'mo@data.test', now());
insert into data_invites (email) values ('lea@data.test'), ('mo@data.test');
\set lea_id '00000000-0000-0000-0000-0000000000b1'
\set mo_id '00000000-0000-0000-0000-0000000000b2'
select pg_temp.act(:'lea_id');
select pg_temp.fails($$select create_data_account('Lea Data')$$, 'no account without agreeing to the terms');
select pg_temp.fails($$select create_data_account('Lea Data', '2020-01-01')$$, 'or by agreeing to old ones');
select pg_temp.expect(not exists (select 1 from data_accounts), 'and nothing is left behind');
select create_data_account('Lea Data', data_terms_version()) as lea \gset
select pg_temp.expect((select count(*) = 1 and bool_and(version = data_terms_version() and place = 'account') from (select version, place from data_agreements) x), 'Lea sees what she agreed to');
select create_data_key('Lea key');
select agree_data_terms(data_terms_version());
select pg_temp.expect((select count(*) = 1 from (select id from data_agreements) x), 'agreeing again adds nothing');
select pg_temp.fails($$update data_agreements set version = 'x'$$, 'nobody changes their own record');
select pg_temp.fails($$delete from data_agreements$$, 'or deletes it');
select pg_temp.fails(format($$insert into data_agreements (account_id, account_name, version, place) values (%L, 'x', 'x', 'later')$$, :'lea'), 'or writes one');
select pg_temp.fails($$select user_id from data_agreements$$, 'who ticked the box stays on the server');
reset role;
-- Mo's account is from before the terms.
insert into data_accounts (owner_id, name) values (:'mo_id', 'Mo Data') returning id as mo \gset
select pg_temp.act(:'mo_id');
select pg_temp.expect(not exists (select id from data_agreements), 'Mo can''t see Lea''s');
select pg_temp.fails($$select create_data_key('k')$$, 'an older account agrees before it makes a key');
select pg_temp.fails($$select agree_data_terms(null)$$, 'which takes a tick');
select pg_temp.fails($$select agree_data_terms('2020-01-01')$$, 'to today''s terms');
select agree_data_terms(data_terms_version());
select create_data_key('k');
select pg_temp.expect((select place = 'later' from (select place from data_agreements) x), 'and then it works');
reset role;
select pg_temp.act(null);
select pg_temp.fails($$select id from data_agreements$$, 'visitors see none');
select pg_temp.fails($$select agree_data_terms(data_terms_version())$$, 'or agree');
reset role;
select data_sales as had_sales from app_settings \gset
update app_settings set data_sales = true;
select pg_temp.fails(format($$select start_data_order(%L, 2000, 1900)$$, :'lea_id'), 'no order without the terms');
select pg_temp.expect(not exists (select 1 from data_orders where account_id = :'lea'), 'and no half-made one');
select start_data_order(:'lea_id', 2000, 1900, data_terms_version()) as l1 \gset
select pg_temp.expect((select place = 'purchase' and user_id = :'lea_id' from data_agreements where order_id = :'l1'), 'each order keeps the terms it was made under');
update app_settings set data_sales = :'had_sales';
set role service_role;
select pg_temp.fails($$update data_agreements set version = 'x'$$, 'not even the server changes the record');
select pg_temp.fails($$delete from data_agreements$$, 'or deletes it');
reset role;
delete from auth.users where id = :'mo_id';
select pg_temp.expect((select account_name = 'Mo Data' and version = data_terms_version() from data_agreements where account_id is null and place = 'later'), 'it stays when the account is gone');

-- Taking a job out: gone from the website and the API, and it stays gone when the board is read again.
insert into orgs (name, slug) values ('Nimbus Works', 'nimbus-works') returning id as nim \gset
insert into job_sources (org_id, provider, board, feed_hash) values (:'nim', 'greenhouse', 'nimbusworks', 'same') returning id as nim_src \gset
insert into jobs (org_id, slug, title, description, status, source, source_id, external_id, apply_method, apply_url, published_at, source_hash) values
  (:'nim', 'ni-1', 'Pilot', 'You''ll report to Jane  Smith. JANE SMITH''s team flies. Write to jane.smith@nimbus.test. Janet Smithson says hi. Uses quibble.', 'published', 'ats', :'nim_src', 'n1', 'external', 'https://nim.test/1', now(), 'h1'),
  (:'nim', 'ni-2', 'Pilot', 'The same post on another board.', 'published', 'ats', :'nim_src', 'n2', 'external', 'https://nim.test/2', now(), 'h2'),
  (:'nim', 'assistant-to-jane-smith-x', 'Assistant to Jane Smith', 'Plan the days of Sean O’Neil.', 'published', 'ats', :'nim_src', 'n3', 'external', 'https://nim.test/3', now(), 'h3');
insert into jobs (org_id, slug, title, description, status, source, apply_method) values (:'nim', 'ni-own', 'Own post', 'Ask Jane Smith.', 'draft', 'employer', 'ocelot');
insert into orgs (name, slug) values ('Other Works', 'other-works') returning id as oth \gset
insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, published_at)
  values (:'oth', 'ot-1', 'Baker', 'You''ll report to Jane Smith.', 'published', 'ats', 'o1', 'external', 'https://oth.test/1', now());
select id as n1 from jobs where slug = 'ni-1' \gset
select id as n3 from jobs where slug = 'assistant-to-jane-smith-x' \gset
select refresh_company_term('tool', 'quibble', '{quibble}', '{}');
select ok from api_take(:'lea', array[:'n1', :'n3']::uuid[]);
select pg_temp.act(:'lea_id');
select pg_temp.fails(format($$select remove_job(%L, 'x', null)$$, :'n1'), 'signed-in people take nothing out');
select pg_temp.fails(format($$select * from hide_name(%L, 'Jane Smith', 'jane-smith', 'x', null)$$, :'nim'), 'jobs or names');
select pg_temp.fails($$select * from find_name('Jane Smith')$$, 'or look people up');
select pg_temp.fails($$select * from removed_jobs$$, 'or see what was');
select pg_temp.fails($$select * from hidden_names$$, 'or whose name');
select pg_temp.fails(format($$select * from data_copies(array[%L]::uuid[])$$, :'n1'), 'or who has a copy');
reset role;

-- A name first.
select pg_temp.expect((select count(*) = 2 and sum(jobs) = 3 from find_name('Jane Smith') f where f.org_id in (:'nim', :'oth')), 'a search finds the companies whose posts say it');
select pg_temp.fails(format($$select * from hide_name(%L, 'Jane Smith', 'jane-smith', ' ', null)$$, :'nim'), 'it needs a note');
select pg_temp.fails(format($$select * from hide_name(%L, ' - ', '', 'asked', null)$$, :'nim'), 'and a real name');
select cardinality(jobs) = 2 and :'n1' = any (jobs) and in_address = 1 as found from hide_name(:'nim', ' Jane   Smith ', 'jane-smith', 'asked by email', null) \gset
select pg_temp.expect(:'found', 'the name is found in two posts and one address');
select pg_temp.expect((select description from jobs where id = :'n1') = 'You''ll report to [name removed]. [name removed]''s team flies. Write to jane.smith@nimbus.test. Janet Smithson says hi. Uses quibble.', 'whole names go, in capitals or not, and longer names stay');
select pg_temp.expect((select title = 'Assistant to [name removed]' from jobs where id = :'n3'), 'from titles too');
select pg_temp.expect((select description like '%Jane Smith%' from jobs where slug = 'ot-1'), 'another company''s Jane Smith stays');
select pg_temp.expect((select description like '%Jane Smith%' from jobs where slug = 'ni-own'), 'and so does what a company writes on Ocelot itself');
select pg_temp.expect(not exists (select 1 from private.search_rows where id = :'n1' and search @@ phraseto_tsquery('simple', 'jane smith')), 'search doesn''t find it either');
update jobs set title = 'Pilot', description = 'Jane Smith is back, with Jane.', source_hash = 'h1b' where id = :'n1';
select pg_temp.expect((select description = '[name removed] is back, with Jane.' from jobs where id = :'n1'), 'when the board is read again, it stays out');
insert into jobs (org_id, slug, title, description, status, source, source_id, external_id, apply_method, apply_url, published_at)
  values (:'nim', 'ni-4', 'Chef', 'Cook for jane smith', 'published', 'ats', :'nim_src', 'n4', 'external', 'https://nim.test/4', now());
select pg_temp.expect((select description = 'Cook for [name removed]' from jobs where slug = 'ni-4'), 'also in new posts');
select pg_temp.fails(format($$select * from hide_name(%L, 'jane smith', 'jane-smith', 'again', null)$$, :'nim'), 'once is enough');
select * from hide_name(:'nim', 'Sean O''Neil', 'sean-oneil', 'asked', null);
select pg_temp.expect((select description = 'Plan the days of [name removed].' from jobs where id = :'n3'), 'either apostrophe counts');
select * from hide_name(:'nim', 'a.b+c@nimbus.test (x)', 'x', 'asked', null);
select pg_temp.expect((select account_name = 'Lea Data' and email = 'lea@data.test' and jobs = array(select unnest(array[:'n1', :'n3']::uuid[]) order by 1) from data_copies(array[:'n1', :'n3']::uuid[])), 'customers with a copy can be told');
select show_name(id) from hidden_names where org_id = :'nim' and name = 'Jane Smith';
select pg_temp.expect((select source_hash is null from jobs where id = :'n1') and (select feed_hash is null from job_sources where id = :'nim_src'), 'taken off the list, the text comes back with the next reading');

-- Then a whole job, with its copy.
update job_sources set feed_hash = 'same' where id = :'nim_src';
update jobs set title = 'Pilot', description = 'Uses quibble.' where slug in ('ni-1', 'ni-2');
select pg_temp.fails(format($$select remove_job(%L, '', null)$$, :'n1'), 'taking a job out needs a note');
select pg_temp.fails($$select remove_job(id, 'x', null) from jobs where slug = 'ni-own'$$, 'a company''s own post isn''t ours to take out');
select pg_temp.expect(remove_job(:'n1', 'asked by email', null) = 2, 'the job goes, with the copy that would show in its place');
select pg_temp.expect(not exists (select 1 from private.search_rows s join jobs j on j.id = s.id where j.slug in ('ni-1', 'ni-2')), 'out of search');
select pg_temp.act(null);
select pg_temp.expect(not exists (select 1 from jobs where slug = 'ni-1'), 'off the website');
reset role;
select pg_temp.expect((select status = 'removed' from api_status(:'lea', array[:'n1']::uuid[])) and (select jobs = '{}' from api_take(:'lea', array[:'n1']::uuid[])), 'out of the API, where customers see it as removed');
select pg_temp.expect((select terms @> '[{"term": "quibble", "job": null}]' from api_company_facts(array[:'nim'::uuid])), 'and no longer shown as proof');
select pg_temp.fails(format($$select remove_job(%L, 'x', null)$$, :'n1'), 'once');
select put_back_job(:'n1');
select pg_temp.expect((select status = 'closed' and not closed_by_company from jobs where id = :'n1') and (select feed_hash is null from job_sources where id = :'nim_src'), 'put back, it waits for its board to be read');
select pg_temp.fails(format($$select put_back_job(%L)$$, :'n1'), 'and is off the list');
delete from auth.users where id = :'lea_id';
delete from orgs where id in (:'nim', :'oth');

-- ---------- Unlimited accounts and companies by website (078_unlimited_accounts.sql) ----------
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000d91', 'omni@data.test', now()),
  ('00000000-0000-0000-0000-000000000d92', 'pat@data.test', now());
insert into data_invites (email) values ('omni@data.test'), ('pat@data.test');
\set omni_id '00000000-0000-0000-0000-000000000d91'
\set pat_id '00000000-0000-0000-0000-000000000d92'
select pg_temp.act(:'pat_id');
select create_data_account('Pat Data', data_terms_version()) as pat \gset
select pg_temp.fails($$update data_accounts set unlimited = true$$, 'nobody makes their own account unlimited');
select pg_temp.fails($$select * from api_companies_by_site('{kiwi.test}')$$, 'or looks companies up past the API');
select pg_temp.fails($$select * from unnamed_boards()$$, 'or sees which boards have no name');
select pg_temp.fails($$select * from due_logos_and_sites()$$, 'or which companies still need a website');
select pg_temp.fails($$select move_board(gen_random_uuid(), gen_random_uuid())$$, 'or moves a board');
select pg_temp.act(:'omni_id');
select create_data_account('Omni', data_terms_version()) as omni \gset
select create_data_key('Omni key') as omni_key \gset
reset role;
select encode(sha256(convert_to(:'omni_key', 'UTF8')), 'hex') as omni_hash \gset
select pg_temp.expect((select not unlimited and not paid from api_call(:'omni_hash')), 'an account starts with limits');
-- Only Ocelot's owner turns it on, one account at a time, and never the app's server key.
insert into platform_admins (user_id) values (:'pat_id');
select pg_temp.act(:'pat_id');
select pg_temp.fails(format('select set_data_unlimited(%L, true)', :'omni'), 'an admin who isn''t the owner can''t make an account unlimited');
select pg_temp.fails($$update platform_admins set owner = true$$, 'or make themselves the owner');
reset role;
set role service_role;
select pg_temp.fails($$update data_accounts set unlimited = true$$, 'the server key can''t turn it on');
select pg_temp.fails($$update platform_admins set owner = true$$, 'or pick the owner');
select pg_temp.fails($$insert into platform_admins (user_id, owner) values (gen_random_uuid(), true)$$, 'or add one');
reset role;
update platform_admins set owner = true where user_id = :'pat_id';
select pg_temp.fails(format('insert into platform_admins (user_id, owner) values (%L, true)', :'omni_id'), 'there is one owner');
select pg_temp.act(null);
select pg_temp.fails(format('select set_data_unlimited(%L, true)', :'omni'), 'someone signed out can''t turn it on');
select pg_temp.act(:'pat_id');
select set_data_unlimited(:'omni', true);
select pg_temp.fails(format('select set_data_unlimited(%L, true)', :'pat'), 'a second account can''t be unlimited');
reset role;
select pg_temp.expect((select count(*) = 1 from audit_events where action = 'data.unlimited' and target_id = :'omni' and actor_id = :'pat_id'), 'and the owner''s change is in the audit log');
delete from platform_admins where user_id = :'pat_id';
select pg_temp.act(:'omni_id');
select pg_temp.fails(format('select set_data_unlimited(%L, false)', :'omni'), 'the account itself can''t turn it off');
select pg_temp.expect((select unlimited from data_accounts), 'the owner sees that it''s unlimited');
select pg_temp.fails($$update data_accounts set unlimited = false$$, 'and can''t change it');
select pg_temp.act(:'pat_id');
select pg_temp.expect((select count(*) = 1 and not bool_or(unlimited) from data_accounts), 'nobody else is, or sees it');
reset role;
update data_usage set calls = 5000 where account_id = :'omni';
select pg_temp.expect((select unlimited and paid and allowed and calls = 5001 from api_call(:'omni_hash')), 'an unlimited account has no daily limit');

update orgs set website = 'https://www.kiwi.test/about' where id = :'kiwi';
update orgs set website = 'http://kiwi.test' where id = :'nest';
update orgs set website = 'https://zorbix.test' where id = :'zorb';
update orgs set website = 'https://greenhouse.test' where id = :'green';
select pg_temp.expect((select count(*) = 2 and bool_and(id = case site when 'kiwi.test' then :'kiwi'::uuid else :'zorb'::uuid end) from api_companies_by_site('{kiwi.test,kiwi.test,zorbix.test,nobody.test,greenhouse.test}')),
  'companies by website: the one with the most jobs when two share it, and never a job board''s own name');
insert into data_hidden_orgs (org_id, note) values (:'kiwi', 'asked');
select pg_temp.expect((select array_agg(id) = array[:'nest'::uuid] from api_companies_by_site('{kiwi.test}')), 'a company that asked to be left out isn''t found by its website');
select pg_temp.expect((select ok and companies = '{}' from api_take_companies(:'omni', array[:'kiwi']::uuid[])), 'or sent to an unlimited account');
select pg_temp.expect((select ok and jobs = '{}' from api_take(:'omni', array[(select id from jobs where slug = 'ki-1')])), 'and neither are its jobs');
delete from data_hidden_orgs where org_id = :'kiwi';

update jobs set posted_at = '2026-12-01' where slug = 'ki-1';
select pg_temp.expect((select terms @> '[{"term":"zorbix","job":{"title":"Quokka ki-1","posted_at":"2026-12-01"}}]' from api_company_facts(array[:'kiwi'::uuid])), 'the job shown as proof has the day it was posted');

update data_credits set used = amount where account_id = :'omni';
select pg_temp.expect((select ok and fresh = 2 and charged = 0 and left_now = 0 and not low and cardinality(companies) = 2 from api_take_companies(:'omni', array[:'kiwi', :'zorb']::uuid[])), 'companies are free for it, with no credits left');
select pg_temp.expect((select ok and fresh = 1 and charged = 0 and not low and cardinality(jobs) = 1 from api_take(:'omni', array[(select id from jobs where slug = 'ki-1')])), 'and so are jobs');
select pg_temp.expect((select status = 'open' from api_status(:'omni', array[(select id from jobs where slug = 'ki-1')])), 'whose status it can check');
select pg_temp.expect((select credits = 0 and companies = 2 and jobs = 1 from data_usage where account_id = :'omni'), 'its use is still counted');
select pg_temp.expect((select charged = 3 from api_take_companies(:'pat', array[:'kiwi']::uuid[])), 'everyone else pays as before');
update data_credits set used = amount where account_id = :'pat';
select pg_temp.expect((select not ok and reason = 'not_enough_credits' from api_take_companies(:'pat', array[:'zorb']::uuid[])), 'and needs credits');
update data_accounts set suspended_at = now(), suspended_reason = 'x' where id = :'omni';
select pg_temp.expect((select suspended and not allowed from api_call(:'omni_hash')) and (select not ok from api_take_companies(:'omni', array[:'kiwi']::uuid[])), 'suspending stops an unlimited account too');
delete from auth.users where id in (:'omni_id', :'pat_id');

-- ---------- Company names and websites (079_company_names_and_sites.sql) ----------
insert into orgs (id, name, slug) values ('00000000-0000-0000-0000-0000000005b1', 'BambooHR', 'bamboohr-board'), ('00000000-0000-0000-0000-0000000005b2', 'Pine Labs', 'pine-labs-x');
insert into job_sources (org_id, provider, board) values ('00000000-0000-0000-0000-0000000005b1', 'bamboohr', 'pinelabsx') returning id as pine_src \gset
insert into jobs (org_id, slug, title, description, status, source, source_id, external_id, apply_method, apply_url, published_at, eligible_countries, workplace)
  select '00000000-0000-0000-0000-0000000005b1', 'pine-' || g, 'Tree surgeon ' || g, 'x', case g when 3 then 'closed' else 'published' end, 'ats', :'pine_src', 'p' || g, 'external', 'https://x.test', now(), '{CA}', 'remote' from generate_series(1, 3) g;
select pg_temp.expect((select array_agg(board) = '{pinelabsx}' from unnamed_boards()), 'a board filed under BambooHR''s own name is found');
select pg_temp.fails(format($$select move_board(%L, gen_random_uuid())$$, :'pine_src'), 'a board only moves to a company that exists');
select pg_temp.expect(move_board(:'pine_src', '00000000-0000-0000-0000-0000000005b2') = 3, 'it moves with every job, also closed ones');
select pg_temp.expect((select count(*) = 2 from private.search_rows where org_id = '00000000-0000-0000-0000-0000000005b2') and not exists (select 1 from private.search_rows where org_id = '00000000-0000-0000-0000-0000000005b1')
  and not exists (select 1 from unnamed_boards()), 'search follows');
update orgs set logo_url = 'https://x.test/l.png' where id = '00000000-0000-0000-0000-0000000005b2';
select pg_temp.expect(exists (select 1 from due_logos_and_sites(1000) where org_id = '00000000-0000-0000-0000-0000000005b2'), 'a company with a logo and no website is still looked at');
insert into org_members (org_id, user_id, role) select '00000000-0000-0000-0000-0000000005b2', id, 'owner' from auth.users limit 1;
select pg_temp.expect(not exists (select 1 from due_logos_and_sites(1000) where org_id = '00000000-0000-0000-0000-0000000005b2'), 'unless people run it here: its website is theirs to set');
delete from org_members where org_id = '00000000-0000-0000-0000-0000000005b2';
update orgs set website = 'https://pine.test' where id = '00000000-0000-0000-0000-0000000005b2';
select pg_temp.expect(not exists (select 1 from due_logos_and_sites(1000) where org_id = '00000000-0000-0000-0000-0000000005b2'), 'or once it has one');
delete from orgs where id in ('00000000-0000-0000-0000-0000000005b1', '00000000-0000-0000-0000-0000000005b2');

select set_payments(false);
\echo 'All boundary tests passed.'
