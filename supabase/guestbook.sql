-- ─────────────────────────────────────────────────────────────────────────────
-- NinaOS guestbook: notes go up on the wall right away
--
-- This site has a table of its own, public.guestbook. Run it in a
-- Supabase project that belongs to this site alone: the site's publishable key
-- is public, and it works for every table in its project that lets visitors in.
-- This script doesn't touch any other table.
--
-- Set it up (once, a few minutes):
--   1. supabase.com → New project (a fresh one for this site).
--   2. SQL Editor → New query → paste this whole file → Run. You should see
--      "Success. No rows returned".
--   3. Put the project's URL and publishable key into .env.production
--      (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) or into the repo's Actions
--      Variables, and push. The table name (VITE_GUESTBOOK_TABLE=guestbook)
--      is already there.
--   Until then, the site's guestbook quietly says "opens soon" and keeps
--   visitors' notes on their own device.
--
-- How the wall works:
--   • A new note shows on the wall as soon as it's sent: there's no approval
--     step. Visitors can only read notes where hidden = false.
--   • TAKE A NOTE DOWN (rude, spam, someone's personal info…): Table Editor →
--     guestbook → double-click the note's `hidden` cell → set it to
--     true → Save. It's gone from the wall the next time someone opens the
--     guestbook. From the SQL Editor instead (copy the id from the Table Editor):
--       update public.guestbook set hidden = true where id = '<the id>';
--   • Put it back up: set hidden to false again.
--   • Delete a note for good: tick the row → Delete. You're the project owner,
--     so row level security doesn't apply to you in the dashboard.
--   • Visitors can never edit, hide or delete notes.
--   • A short list of rude words is refused, the same list the site checks as
--     you type (src/apps/guestbook/local.ts → isRude: keep the two in step).
--
-- Upgrading from the older copy where notes waited for approval: run this whole
-- file again. From then on new notes show right away. Notes that were still
-- waiting stay hidden; to put all of them on the wall at once (this also brings
-- back any note you had taken down):
--   update public.guestbook set hidden = false where hidden;
--
-- Optional housekeeping (run in the SQL Editor whenever you like):
--   -- keep the wall to the last 12 months
--   delete from public.guestbook where created_at < now() - interval '12 months';
--
-- The publishable (anon) key in .env.production is public by design. Row level
-- security below is what keeps this table safe. Never put the service_role /
-- secret key (sb_secret_…) in the website.
--
-- This script is safe to re-run.
-- ─────────────────────────────────────────────────────────────────────────────

create extension if not exists pgcrypto; -- gen_random_uuid() (already on in Supabase)

create table if not exists public.guestbook (
  id          uuid        primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text        not null,
  message     text        not null,
  sticker     text        not null default '',
  color       text        not null default 'lavender',
  -- true = taken down (off the wall). New notes always start on the wall.
  hidden      boolean     not null default false,

  constraint guestbook_name_length    check (char_length(btrim(name)) between 1 and 40 and char_length(name) <= 40),
  constraint guestbook_message_length check (char_length(btrim(message)) between 1 and 280 and char_length(message) <= 280),
  -- exactly the stickers the site offers (src/lib/guestbook.ts → STICKERS), or none
  constraint guestbook_sticker        check (sticker in ('', '🌷', '✨', '🍓', '🦋', '🌈', '🍑', '💌', '🧸')),
  constraint guestbook_color_palette  check (color in ('lavender', 'peach', 'butter', 'mint', 'sky', 'pink'))
);

-- An older copy of this file made new notes start hidden.
alter table public.guestbook alter column hidden set default false;

comment on table public.guestbook is
  'NinaOS guestbook. New notes show on the wall right away; take one down by setting hidden = true in the Table Editor.';
comment on column public.guestbook.hidden is
  'true = taken down: the note is off the wall. Set it back to false to put it up again. Visitors cannot change it.';

-- The wall reads the newest 100 notes; the flood guard counts recent ones.
create index if not exists guestbook_created_at_idx on public.guestbook (created_at desc);

-- ── Row level security ──────────────────────────────────────────────────────
alter table public.guestbook enable row level security;

-- Visitors (the publishable/anon key) see the notes on the wall, not the ones taken down.
drop policy if exists "guestbook: read approved notes" on public.guestbook;
drop policy if exists "guestbook: read the wall" on public.guestbook;
create policy "guestbook: read the wall"
  on public.guestbook
  for select
  to anon
  using (hidden = false);

-- Visitors can send a note, and it goes straight onto the wall.
-- (The trigger below sets hidden = false before this check runs.)
drop policy if exists "guestbook: send a note for approval" on public.guestbook;
drop policy if exists "guestbook: send a note" on public.guestbook;
create policy "guestbook: send a note"
  on public.guestbook
  for insert
  to anon
  with check (hidden = false);

-- No UPDATE or DELETE policies on purpose: with RLS on, those are denied.
-- Belt and braces: start from no privileges at all, then give visitors only
-- what the site needs. They can write the four columns the form sends (id,
-- created_at and hidden are always the database's own values) and read rows the
-- policy above lets through. Signed-in users ("authenticated") get nothing: this
-- site never signs anyone in.
revoke all on public.guestbook from anon, authenticated;
grant insert (name, message, sticker, color) on public.guestbook to anon;
grant select on public.guestbook to anon;

-- ── Checks + flood guard ────────────────────────────────────────────────────
-- Runs before every insert:
--   • the server's own timestamp, and every new note starts on the wall,
--   • rude words → "could you say that a little more kindly?" (the site asks the
--     same before sending; this catches anyone who skips the site),
--   • a global brake: more than 30 notes in the last minute → "try again in a
--     minute". The site also limits each visitor to one note a minute, but that
--     check lives in the browser and can be skipped.
--   • a daily cap: more than 300 notes in the last day (a spam run) → stop
--     taking new ones for a while, so the wall can't be flooded for long.
-- SECURITY DEFINER so it can count notes that were taken down too (RLS would hide them).
create or replace function public.guestbook_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Whole-ish words with light leetspeak, case-insensitive: the same list as isRude()
  -- in src/apps/guestbook/local.ts.
  rude constant text := '(^|[^a-z])('
    || 'f+u+c+k+\w*|f+u+k+|fck\w*|sh+i+t+\w*|b+i+t+c+h+\w*|a+s+s+h+o+l+e+\w*|b+a+s+t+a+r+d+\w*|'
    || 'c+u+n+t+\w*|d+i+c+k+(head)?s?|p+u+s+s+y+|w+h+o+r+e+\w*|s+l+u+t+\w*|tw+a+t+s?|wank\w*|'
    || 'retard\w*|stfu|kys'
    || ')(?=$|[^a-z])';
  recent  integer;
  today   integer;
begin
  -- Never trust client timestamps or the take-down flag.
  new.created_at := now();
  new.hidden := false;
  new.name := btrim(new.name);
  new.message := btrim(new.message);

  -- As typed, and with leetspeak undone (@4→a 3→e 1!|→i 0→o $5→s 7+→t *→u).
  if new.name ~* rude or new.message ~* rude
     or translate(lower(new.name), '@431!|0$57+*', 'aaeiiiossttu') ~* rude
     or translate(lower(new.message), '@431!|0$57+*', 'aaeiiiossttu') ~* rude then
    -- 23514 (check_violation) → HTTP 400; the site shows what comes after "guestbook: ".
    raise exception using errcode = '23514', message = 'guestbook: could you say that a little more kindly? try rephrasing 🌷';
  end if;

  select count(*) into recent
  from public.guestbook
  where created_at > now() - interval '1 minute';

  if recent >= 30 then
    -- PostgREST turns SQLSTATE 'PT429' into HTTP 429; the site shows a friendly "try again in a minute".
    raise sqlstate 'PT429' using message = 'guestbook flood guard: too many notes right now, try again in a minute';
  end if;

  select count(*) into today
  from public.guestbook
  where created_at > now() - interval '1 day';

  if today >= 300 then
    raise sqlstate 'PT429' using message = 'guestbook flood guard: lots of notes today, try again later';
  end if;

  return new;
end;
$$;

revoke all on function public.guestbook_before_insert() from public, anon, authenticated;

drop trigger if exists guestbook_before_insert on public.guestbook;
create trigger guestbook_before_insert
  before insert on public.guestbook
  for each row
  execute function public.guestbook_before_insert();
