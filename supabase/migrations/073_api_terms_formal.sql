-- The API terms at /terms/api were rewritten as a formal agreement. A new version, so the record of who agreed to what
-- (data_agreements, 072_api_launch.sql) stays right. .2 is the second version of that day.
create or replace function public.data_terms_version() returns text language sql immutable as $$ select '2026-12-23.2'::text $$;
