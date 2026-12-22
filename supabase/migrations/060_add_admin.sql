-- One more platform admin, asked for by Ocelot's owner on 22 December 2026. This repo is public, so the account is
-- matched by the SHA-256 of its email in lower case. Only an account that has confirmed its email counts; when there
-- isn't one, nobody is added.
with added as (
  insert into public.platform_admins (user_id)
  select id from auth.users
  where email_confirmed_at is not null
    and encode(sha256(convert_to(lower(email), 'UTF8')), 'hex') = '45f01bd7515f206b0088750f3d2ed487cdef57403ac7c97ffb2d26cc6d22c1c5'
  on conflict (user_id) do nothing
  returning user_id
)
insert into public.audit_events (action, target_table, target_id)
select 'admin.add', 'auth.users', user_id from added;
