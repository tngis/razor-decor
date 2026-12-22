-- Phone + 4-digit passcode sign-in (as on Vonscent). The passcode itself is the
-- user's Supabase password, peppered by the server (src/lib/passcode.ts);
-- only the guessing guard lives here. 10 000 combinations need a hard limit
-- that survives restarts and is shared by every server instance.
create table public.login_attempts (
  key text primary key,              -- 'phone:99112233' or 'ip:<address>'
  fails integer not null default 0,
  locked_until timestamptz,
  last_at timestamptz not null default now()
);
-- No policies: service role only.
alter table public.login_attempts enable row level security;

-- Counts the attempt BEFORE the passcode is checked, so parallel requests
-- cannot all slip through on the same count. Every p_max misses lock the key,
-- each time for twice as long (at most a day).
create function public.login_attempt_begin(p_key text, p_max integer, p_lock_minutes integer, p_forget interval)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a public.login_attempts;
begin
  insert into public.login_attempts as t (key, fails) values (p_key, 0)
  on conflict (key) do update set key = excluded.key
  returning * into a;   -- the row is now locked until this transaction ends

  if a.locked_until > now() then
    return jsonb_build_object('locked_minutes', ceil(extract(epoch from a.locked_until - now()) / 60)::int);
  end if;

  a.fails := case when a.last_at < now() - p_forget then 1 else a.fails + 1 end;
  update public.login_attempts
     set fails = a.fails,
         last_at = now(),
         locked_until = case when a.fails % p_max = 0
           then now() + make_interval(mins => least(1440, p_lock_minutes * (2 ^ least(a.fails / p_max - 1, 10))::int)) end
   where key = p_key;
  return jsonb_build_object('left', case when a.fails % p_max = 0 then 0 else p_max - a.fails % p_max end);
end $$;

-- The passcode was right (or was just set again through SMS): the phone starts
-- clean. The address only gets its one attempt back, or a guesser could reset
-- it by signing in to an account of their own.
create function public.login_attempt_ok(p_phone_key text, p_ip_key text default null)
returns void language sql security definer set search_path = public as $$
  delete from public.login_attempts where key = p_phone_key or last_at < now() - interval '30 days';
  update public.login_attempts set fails = greatest(fails - 1, 0), locked_until = null where key = p_ip_key;
$$;

revoke all on function public.login_attempt_begin(text, integer, integer, interval) from public, anon, authenticated;
revoke all on function public.login_attempt_ok(text, text) from public, anon, authenticated;
grant execute on function public.login_attempt_begin(text, integer, integer, interval) to service_role;
grant execute on function public.login_attempt_ok(text, text) to service_role;
