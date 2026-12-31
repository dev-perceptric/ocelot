-- The API opens to everyone (docs/m16-jobs-api.md): anyone with a confirmed email can make an account and a key.
-- Selling credits stays a switch of its own (app_settings.data_sales). Admin → API can close sign-ups again.
update public.app_settings set data_open = true;
