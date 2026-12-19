-- pg_cron jobs (Supabase: enable the pg_cron extension in Database > Extensions,
-- or this migration does it). Skipped silently where pg_cron is unavailable.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;

    perform cron.schedule(
      'release-expired-reservations', '*/5 * * * *',
      $job$ select public.release_expired_reservations(); $job$
    );
    perform cron.schedule(
      'expire-cnc-quotes', '15 * * * *',
      $job$ select public.expire_cnc_quotes(); $job$
    );
    perform cron.schedule(
      'purge-phone-verifications', '30 3 * * *',
      $job$ delete from public.phone_verifications where created_at < now() - interval '2 days'; $job$
    );
  end if;
end $$;
