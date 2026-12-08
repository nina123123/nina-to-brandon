-- ─────────────────────────────────────────────────────────────────────────────
-- NinaOS: the chat's daily cap 💬
--
-- One number per day: how many AI replies the chat (api/chat.js) has sent. Each
-- Vercel server keeps its own per-visitor flood guards, but they can't see each
-- other, so this is the one count they share: while Supabase answers, the chat
-- sends at most CHAT_DAILY_LIMIT replies a day (200 unless you set it in
-- Vercel). Run it in the same Supabase project as the guestbook
-- (supabase/guestbook.sql), one that belongs to this site alone: the
-- site's publishable key is public. This script only touches its own table and
-- function (named *_ninaos / ninaos_*).
--
-- Set it up (once, a minute):
--   1. Supabase → SQL Editor → New query → paste this whole file → Run. You
--      should see "Success. No rows returned".
--   2. Nothing else: the chat uses the same Supabase project as the guestbook
--      and starts counting by itself on the next deploy.
--   Until then the chat still answers; it just has no shared daily cap (the
--   per-visitor guards and the spend limit in the Anthropic console stay).
--
-- No IPs, no messages, nothing about visitors is stored here: only a count per
-- day, kept for 30 days so you can see how busy the chat has been.
--
-- What it doesn't stop (a soft cap, not a lock):
--   • The function has to be open to the site's public key, so anyone who
--     copies that key from the site can call it and use up today's count
--     without ever chatting. That costs them and you nothing, but the AI goes
--     quiet until midnight UTC (the chat keeps Nina's pre-written answers and
--     says it's busy). If that happens, give the chat a fresh start (below);
--     a script that keeps at it can use it up again.
--   • When Supabase doesn't answer (paused, slow, or this file not run yet),
--     the chat skips the cap rather than go quiet: then only the per-visitor
--     guards and the spend limit in the Anthropic console hold it back. That
--     spend limit is the real ceiling.
--
-- Looking after it (SQL Editor, or the Table Editor):
--   • Today and the days before:  select * from public.chat_usage_ninaos order by day desc;
--   • Give the chat a fresh start today:
--       update public.chat_usage_ninaos set replies = 0 where day = (now() at time zone 'utc')::date;
--   • Change the limit: Vercel → Settings → Environment Variables →
--     CHAT_DAILY_LIMIT (a number), then redeploy. Nothing to change here.
--
-- The publishable (anon) key in .env.production is public by design; the row
-- level security and grants below are what keep the table safe. Never put the
-- service_role / secret key (sb_secret_…) in the website.
--
-- This script is safe to re-run.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.chat_usage_ninaos (
  -- a UTC day, and how many replies the chat was asked for that day (turned-away ones too)
  day      date    primary key,
  replies  integer not null default 0
);

comment on table public.chat_usage_ninaos is
  'NinaOS chat: one row per UTC day with the number of AI replies asked for. No visitor data.';

alter table public.chat_usage_ninaos enable row level security;
-- No policies and no grants: visitors can't read or write the table itself, only
-- call the function below.
revoke all on public.chat_usage_ninaos from anon, authenticated;

-- Count one more reply for today, and say whether the chat may send it: true
-- while today's count is still within p_limit. A missing or silly limit is a no.
create or replace function public.ninaos_chat_ticket(p_limit integer)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  used  integer;
begin
  if p_limit is null or p_limit < 1 then
    return false;
  end if;

  insert into public.chat_usage_ninaos as u (day, replies)
  values (today, 1)
  on conflict (day) do update set replies = u.replies + 1
  returning u.replies into used;

  -- a month of days is plenty to look back on
  delete from public.chat_usage_ninaos where day < today - 30;

  return used <= p_limit;
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────
-- Functions are callable by everyone by default: start from nothing, then let
-- the site (anon, the publishable key the Vercel Function uses) call just this
-- one. Signed-in users ("authenticated") get nothing: this site never signs
-- anyone in.
revoke all on function public.ninaos_chat_ticket(integer) from public, anon, authenticated;

grant execute on function public.ninaos_chat_ticket(integer) to anon;
