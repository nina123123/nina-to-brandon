-- ─────────────────────────────────────────────────────────────────────────────
-- NinaOS: site likes ♥ and the arcade leaderboards 🏀 🌍
--
-- The like button (menu bar / phone home screen) and the high scores of the
-- two arcade games, Hoops and Flags (one board each). Run it in the same Supabase project as the guestbook
-- (supabase/guestbook.sql), one that belongs to this site alone: the
-- site's publishable key is public. This script only touches its own tables
-- and functions (all named *_ninaos / ninaos_*).
--
-- Set it up (once, a few minutes, see docs/GUESTBOOK.md):
--   1. Supabase → SQL Editor → New query → paste this whole file → Run. You
--      should see "Success. No rows returned".
--   2. The site uses the same VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY as the
--      guestbook. Once those are set and pushed, the like counter and the world
--      leaderboard switch on by themselves.
--   Until then the like button only remembers a visitor's own like, and the
--   leaderboard shows the scores a visitor got on their own device.
--
-- What visitors can do (and nothing else): read the total number of likes and
-- the visible high scores, like/unlike once per browser, and post a score for a
-- round they really played. They never touch the tables directly: every write
-- goes through the functions below, which check it first.
--
-- Looking after it (SQL Editor, or the Table Editor):
--   • Hide a score (a rude or made-up name, an impossible score):
--       update public.arcade_scores_ninaos set hidden = true where name = 'Some Name';
--     (add  and game = 'flags'  or  'hoops'  for just one game's board;
--     or Table Editor → arcade_scores_ninaos → set its `hidden` to true)
--   • Delete a score for good: Table Editor → tick the row → Delete.
--   • Start a leaderboard over:  delete from public.arcade_scores_ninaos where game = 'hoops';
--     (both:  delete from public.arcade_scores_ninaos;)
--   • See the likes:  select count(*) from public.site_likes_ninaos;
--   • Reset the likes:  delete from public.site_likes_ninaos;
--
-- How it stays fair (casual-arcade fair, not tournament-proof: the game runs in
-- the visitor's browser):
--   • A score can only be posted for a round that really started, once per
--     round. Hoops (a round lasts until the third miss): within 3 hours, at
--     least 3 seconds after it started, and at most 16 points a second since
--     then (more than the fastest possible shooting can make). Flags (60
--     seconds of thinking time, 3 off for each wrong guess): within half an
--     hour, at least 10 seconds after it started, and at most 5 points a
--     second since then, 400 in all (no one names flags that fast).
--   • A score goes on the board under the name the player types: 1–20
--     characters, letters and numbers in any script, spaces and a little
--     punctuation (. ' ’ - _ ·). No links, no emoji or symbols, nothing
--     invisible or direction-flipping, and a short list of rude words is
--     refused (src/lib/names.ts has the same rules). Names show up right away,
--     so glance at the board now and then and hide what doesn't belong.
--   • Flood guards for the whole site, a minute at a time (so no guard locks
--     visitors out for longer than that): at most 120 likes, 600 new rounds and
--     30 posted scores a minute. Only the best 500 scores are kept.
--   • A like is one per browser (a random id the browser keeps), so clearing
--     the browser's storage can like again. That's the price of not tracking
--     anyone. A determined script can still inflate the likes (up to the guard)
--     or post fake scores: take them out with the queries below.
--   • Remove a burst of fake likes (look at created_at first):
--       delete from public.site_likes_ninaos where created_at between '2026-01-01 10:00' and '2026-01-01 10:30';
--
-- The publishable (anon) key in .env.production is public by design; the row
-- level security and grants below are what keep these tables safe. Never put
-- the service_role / secret key (sb_secret_…) in the website.
--
-- This script is safe to re-run.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Likes ───────────────────────────────────────────────────────────────────

create table if not exists public.site_likes_ninaos (
  -- a random id the visitor's browser made up and keeps (nothing else about them)
  visitor     uuid        primary key,
  created_at  timestamptz not null default now()
);

comment on table public.site_likes_ninaos is
  'NinaOS likes: one row per browser that liked the site. The site shows count(*).';

create index if not exists site_likes_ninaos_created_at_idx on public.site_likes_ninaos (created_at desc);

alter table public.site_likes_ninaos enable row level security;
-- No policies and no grants: visitors can't read or write the table itself, only
-- call the functions below.
revoke all on public.site_likes_ninaos from anon, authenticated;

-- Like (p_like = true) or take the like back (false). Returns the new total.
create or replace function public.ninaos_like(p_visitor uuid, p_like boolean default true)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  recent integer;
  total  bigint;
begin
  if p_visitor is null then
    raise exception 'ninaos_like: missing visitor id' using errcode = '22023';
  end if;

  if coalesce(p_like, true) then
    -- one like at a time, so a burst can't slip past the guard between its count and its insert
    perform pg_advisory_xact_lock(hashtext('ninaos_like'));
    if not exists (select 1 from public.site_likes_ninaos where visitor = p_visitor) then
      select count(*) into recent from public.site_likes_ninaos where created_at > now() - interval '1 minute';
      if recent >= 120 then
        -- PostgREST turns SQLSTATE 'PT429' into HTTP 429 (the site says "try again in a minute")
        raise sqlstate 'PT429' using message = 'likes flood guard: too many likes right now, try again in a minute';
      end if;
      insert into public.site_likes_ninaos (visitor) values (p_visitor) on conflict (visitor) do nothing;
    end if;
  else
    delete from public.site_likes_ninaos where visitor = p_visitor;
  end if;

  select count(*) into total from public.site_likes_ninaos;
  return total;
end;
$$;

-- ── The arcade leaderboards (Hoops, Flags) ──────────────────────────────────

-- A round someone started. A score can be posted once per round, within half
-- an hour (Hoops: 3 hours) and not too soon for its game (see ninaos_arcade_submit).
create table if not exists public.arcade_runs_ninaos (
  id          uuid        primary key default gen_random_uuid(),
  game        text        not null,
  started_at  timestamptz not null default now(),
  used        boolean     not null default false
);

create index if not exists arcade_runs_ninaos_started_at_idx on public.arcade_runs_ninaos (started_at);

alter table public.arcade_runs_ninaos enable row level security;
revoke all on public.arcade_runs_ninaos from anon, authenticated;

create table if not exists public.arcade_scores_ninaos (
  id          uuid        primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  game        text        not null,
  -- the player's name: 1–20 characters (ninaos_arcade_submit checks what they may be)
  name        text        not null,
  score       integer     not null,
  -- true = taken off the board (you can hide a score any time; visitors can't)
  hidden      boolean     not null default false,

  constraint arcade_scores_ninaos_game  check (game in ('hoops', 'flags')),
  constraint arcade_scores_ninaos_name  check (char_length(name) between 1 and 20 and name = btrim(name)),
  -- a Hoops round has no time limit (it lasts until the third miss), so no small cap here:
  -- ninaos_arcade_submit checks each score against the time the round took
  constraint arcade_scores_ninaos_score check (score between 0 and 100000)
);

comment on table public.arcade_scores_ninaos is
  'NinaOS arcade high scores (game: hoops or flags). Hide one by setting hidden = true; visitors only see rows where hidden = false.';

-- A table made by an earlier copy of this script: let it take Flags scores (it was Hoops only), and
-- names (it was 1–3 initials)
alter table public.arcade_scores_ninaos drop constraint if exists arcade_scores_ninaos_game;
alter table public.arcade_scores_ninaos add constraint arcade_scores_ninaos_game check (game in ('hoops', 'flags'));
alter table public.arcade_scores_ninaos drop constraint if exists arcade_scores_ninaos_name;
alter table public.arcade_scores_ninaos add constraint arcade_scores_ninaos_name
  check (char_length(name) between 1 and 20 and name = btrim(name));
-- and Hoops scores past 520 (it was a 45-second round)
alter table public.arcade_scores_ninaos drop constraint if exists arcade_scores_ninaos_score;
alter table public.arcade_scores_ninaos add constraint arcade_scores_ninaos_score check (score between 0 and 100000);

create index if not exists arcade_scores_ninaos_board_idx on public.arcade_scores_ninaos (game, score desc, created_at);
create index if not exists arcade_scores_ninaos_created_at_idx on public.arcade_scores_ninaos (created_at desc);

alter table public.arcade_scores_ninaos enable row level security;

-- Visitors can read the board (visible scores only). Posting goes through ninaos_arcade_submit().
drop policy if exists "arcade_scores_ninaos: read the board" on public.arcade_scores_ninaos;
create policy "arcade_scores_ninaos: read the board"
  on public.arcade_scores_ninaos
  for select
  to anon
  using (hidden = false);

revoke all on public.arcade_scores_ninaos from anon, authenticated;
grant select on public.arcade_scores_ninaos to anon;

-- Start a round: returns its id, which the site sends back with the score.
create or replace function public.ninaos_arcade_start(p_game text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  recent integer;
  run    uuid;
begin
  if p_game is null or p_game not in ('hoops', 'flags') then
    raise exception 'ninaos_arcade_start: unknown game' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('ninaos_arcade_start'));
  -- rounds too old to be posted any more (see ninaos_arcade_submit): keep the table small
  delete from public.arcade_runs_ninaos
   where started_at < now() - interval '3 hours'
      or (game <> 'hoops' and started_at < now() - interval '30 minutes');

  select count(*) into recent from public.arcade_runs_ninaos where started_at > now() - interval '1 minute';
  if recent >= 600 then
    raise sqlstate 'PT429' using message = 'arcade flood guard: too many rounds right now, try again in a minute';
  end if;

  insert into public.arcade_runs_ninaos (game) values (p_game) returning id into run;
  return run;
end;
$$;

-- Post a round's score under the player's name. Returns { id, rank, top } where top
-- is the board's first 10 rows (id, name, score, created_at).
create or replace function public.ninaos_arcade_submit(p_run uuid, p_name text, p_score integer)
returns json
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  run     public.arcade_runs_ninaos%rowtype;
  -- single spaces, composed accents (é is one character), no spaces at the ends
  v_name  text := btrim(regexp_replace(normalize(coalesce(p_name, ''), NFC), '\s+', ' ', 'g'));
  played  double precision;
  recent  integer;
  new_id  uuid;
  place   bigint;
  board   json;
begin
  -- The name: the same rules as src/lib/names.ts (keep the two in step). Its reasons start with
  -- "name: " and the site shows the rest to the player.
  if char_length(v_name) < 1 then
    raise exception 'name: type your name first' using errcode = '23514';
  end if;
  if char_length(v_name) > 20 then
    raise exception 'name: 20 characters at most' using errcode = '23514';
  end if;
  -- letters and numbers in any script, spaces and . ' ’ - _ · ・ (at least one letter or number);
  -- no other punctuation, nothing invisible or direction-flipping, no symbols or emoji
  if v_name ~ '[\x01-\x1f\x21-\x26\x28-\x2c\x2f\x3a-\x40\x5b-\x5e\x60\x7b-\x9f\xad\x200b-\x200f\x202a-\x202e\x2060-\x2069\xfeff\x2190-\x2bff\xe000-\xf8ff\xfe00-\xfe0f\x1f000-\x1faff\xe0000-\xe007f]'
     or char_length(regexp_replace(v_name, '[ .''’_·・-]', '', 'g')) = 0 then
    raise exception 'name: just letters, numbers and spaces' using errcode = '23514';
  end if;
  if v_name ~* '(www|\.(com|net|org|io|co|kr|cn|jp|me|xyz|app|dev|gg|tv|ly)([^a-z0-9]|$))' then
    raise exception 'name: just a name, no links' using errcode = '23514';
  end if;
  -- a short list of rude words: anywhere in the name (spaces and punctuation ignored), or as
  -- whole words (inside longer words they're innocent: Cassandra, Dickens, Essex, Matsushita)
  if regexp_replace(lower(v_name), '[ .''’_·・-]', '', 'g')
       ~ '(fuck|cunt|nigger|nigga|faggot|whore|bitch|asshole|dickhead|motherf|wanker|rapist|hitler|시발|씨발|병신|좆|개새끼|지랄|傻逼|他妈|妈的|婊子|草泥马|操你|鸡巴|まんこ|ちんこ)'
     or regexp_split_to_array(lower(v_name), '[ .''’_·・-]+') && array[
       'ass', 'cum', 'dick', 'cock', 'tit', 'tits', 'fag', 'sex', 'kys', 'kkk', 'wtf', 'stfu', 'xxx',
       'rape', 'boob', 'boobs', 'shit', 'slut', 'porn', 'nazi', 'penis', 'vagina', 'retard', 'nsfw', 'piss'
     ] then
    raise exception 'name: pick a different name' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtext('ninaos_arcade_submit'));
  select * into run from public.arcade_runs_ninaos where id = p_run for update;
  played := extract(epoch from now() - run.started_at);
  if not found or run.used or played > (case when run.game = 'hoops' then 10800 else 1800 end) then
    -- PT409 → HTTP 409: an unknown, already posted or too old round
    raise sqlstate 'PT409' using message = 'arcade: this round can''t be posted';
  end if;

  -- each game's own sense of a real round (see the top of this file)
  if p_score is null or p_score < 0
     or (run.game = 'hoops' and (played < 3 or p_score > floor(played * 16)))
     or (run.game = 'flags' and (played < 10 or p_score > least(400, floor(played * 5))))
     or run.game not in ('hoops', 'flags') then
    raise sqlstate 'PT422' using message = 'arcade: that score doesn''t add up';
  end if;

  select count(*) into recent from public.arcade_scores_ninaos where created_at > now() - interval '1 minute';
  if recent >= 30 then
    raise sqlstate 'PT429' using message = 'arcade flood guard: too many scores right now, try again in a minute';
  end if;

  update public.arcade_runs_ninaos set used = true where id = run.id;
  insert into public.arcade_scores_ninaos (game, name, score)
  values (run.game, v_name, p_score)
  returning id into new_id;

  -- keep the best 500: the board never grows without end
  delete from public.arcade_scores_ninaos s
  where s.game = run.game
    and s.id not in (
      select k.id from public.arcade_scores_ninaos k
      where k.game = run.game
      order by k.score desc, k.created_at asc
      limit 500
    );

  -- 1 + the visible scores ahead of it (higher, or the same but earlier)
  select 1 + count(*) into place
  from public.arcade_scores_ninaos s
  where s.game = run.game and not s.hidden and s.id <> new_id and s.score >= p_score;

  select coalesce(json_agg(t), '[]'::json) into board
  from (
    select s.id, s.name, s.score, s.created_at
    from public.arcade_scores_ninaos s
    where s.game = run.game and not s.hidden
    order by s.score desc, s.created_at asc
    limit 10
  ) t;

  return json_build_object('id', new_id, 'rank', place, 'top', board);
end;
$$;

-- ── What the site reads when it opens ───────────────────────────────────────

-- The like total and each game's high score, in one small request.
create or replace function public.ninaos_stats()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'likes', (select count(*) from public.site_likes_ninaos),
    'hoops', (
      select json_build_object('name', s.name, 'score', s.score)
      from public.arcade_scores_ninaos s
      where s.game = 'hoops' and not s.hidden
      order by s.score desc, s.created_at asc
      limit 1
    ),
    'flags', (
      select json_build_object('name', s.name, 'score', s.score)
      from public.arcade_scores_ninaos s
      where s.game = 'flags' and not s.hidden
      order by s.score desc, s.created_at asc
      limit 1
    )
  );
$$;

-- ── Who may call what ───────────────────────────────────────────────────────
-- Functions are callable by everyone by default: start from nothing, then let
-- visitors (anon) call just these four. Signed-in users ("authenticated") get
-- nothing: this site never signs anyone in.
revoke all on function public.ninaos_like(uuid, boolean) from public, anon, authenticated;
revoke all on function public.ninaos_arcade_start(text) from public, anon, authenticated;
revoke all on function public.ninaos_arcade_submit(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.ninaos_stats() from public, anon, authenticated;

grant execute on function public.ninaos_like(uuid, boolean) to anon;
grant execute on function public.ninaos_arcade_start(text) to anon;
grant execute on function public.ninaos_arcade_submit(uuid, text, integer) to anon;
grant execute on function public.ninaos_stats() to anon;
