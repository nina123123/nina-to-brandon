# 💌 The guestbook (and ♥ likes, 🏀 🌍 high scores)

> The like button and the arcade leaderboards (Hoops, Flags) use the same Supabase project as
> the guestbook, with one more SQL file. See [Likes and high scores](#likes-and-high-scores).

Visitors leave a note on the **Leave** page: a line (up to 280 characters), a name or
nickname and one of six colours. A note goes **up right away**, as a firework: there's no
approval step, and you can take a note down whenever you like. While the page is on
screen the notes go up one after the other, round and round, each one's words hanging in
the sky for a moment where it bursts. The site's privacy note (**Privacy** on the last
page) tells visitors that notes show for everyone right away and asks them to leave
personal info out.

After sending, they see *"up it goes. thank you!"* and their own firework has the sky to
itself for a few seconds.

> **Not connected, on purpose.** `.env.production` is empty, so right now every note stays
> in the browser it was written in ([on-device mode](#before-the-table-exists-opens-soon)):
> nothing a visitor types is sent anywhere, and nobody else sees it. The same goes for the
> like and the games' scores. Everything below is how to give the site a shared guestbook:
> use a **new** Supabase project made for this site (never another site's: both would show
> the same notes, names included) and put its URL and key in `.env.production`. Remember
> that notes are then public the moment they're sent, with whatever name the visitor types.

The notes live in a free **[Supabase](https://supabase.com)** database (a hosted Postgres
with a friendly dashboard), in a table of this site's own: **`public.guestbook`**.

> **Status: not connected.** `.env.production` has no project URL or key
> ([step 2](#2-connect-the-site)), so the live guestbook shows three sample notes and
> keeps each visitor's own ([on-device mode](#before-the-table-exists-opens-soon)). Once
> the values are in: if it still only shows the samples, the table isn't in that project
> yet; run `supabase/guestbook.sql` there ([step 1](#1-create-the-project-and-the-table-once)).
> Notes used to wait for approval: if the project was set up before that changed, run
> `supabase/guestbook.sql` again (SQL Editor → paste everything → Run) so new notes go
> up right away. Notes that were still waiting stay hidden until you put them up
> ([step 3](#3-take-a-note-down)).

```
 visitor ──▶ the site (static, Vercel)
               │  reads the notes · sends new notes (up right away)
               ▼
            Supabase ── table public.guestbook
                         🔒 Row Level Security decides what visitors may do
               ▲
 you ──────────┘  Table Editor: take a note down by setting hidden = true
```

**Contents:** [1. Create the project and table](#1-create-the-project-and-the-table-once) ·
[2. Connect the site](#2-connect-the-site) · [3. Take a note down](#3-take-a-note-down) ·
[4. Test it](#4-test-it) ·
[When a SQL file changes](#when-a-sql-file-changes) ·
[Before the table exists](#before-the-table-exists-opens-soon) ·
[Settings](#settings-url-key-and-table-name) ·
[Is the key safe to share?](#is-it-safe-that-the-key-is-public) ·
[Privacy](#privacy) · [Troubleshooting](#troubleshooting) ·
[Likes and high scores](#likes-and-high-scores)

---

## 1. Create a free Supabase project

1. In the **[Supabase dashboard](https://supabase.com/dashboard)**, click **New project**
   and make a fresh one for this site. Use a project that belongs to this site alone, not
   one another website already uses: the site's publishable key is public, and it works
   for every table in its project that lets visitors in.
2. In the new project: **SQL Editor** (left sidebar) → **New query**.
3. In this repo, open **[`supabase/guestbook.sql`](../supabase/guestbook.sql)**,
   copy **everything** and paste it into the editor.
4. Click **Run**. You should see *"Success. No rows returned"*. 🎉
5. For the like button and the arcade leaderboards: **New query** again, paste **everything**
   from **[`supabase/likes-arcade.sql`](../supabase/likes-arcade.sql)** and
   **Run** (more in [Likes and high scores](#likes-and-high-scores)).
6. Optional, for the chat's AI: the same once more with
   **[`supabase/chat.sql`](../supabase/chat.sql)**, its daily cap (see
   [CHAT.md](CHAT.md)).

Each script is safe to run again (see [When a SQL file changes](#when-a-sql-file-changes)),
and none of them touches any other table in the project. While you're in the dashboard, two
good habits for a project you own: **Authentication → Sign In / Providers → turn off "Allow
new users to sign up"** (this site never signs anyone in), and turn on **two-factor
authentication** for your Supabase account.

1. In your project, open **SQL Editor** in the left sidebar → **New query**.
2. In this repo, open **[`supabase/guestbook.sql`](../supabase/guestbook.sql)**, copy
   **everything** and paste it into the editor.
3. Click **Run**. You should see *"Success. No rows returned"*. 🎉

The script is safe to run again later (for example, if a future version of the site
updates it).

**What it creates:** a table called **`public.guestbook`**:

| Column | What it holds |
| --- | --- |
| `id` | a unique id, filled in automatically |
| `created_at` | when the note was posted, filled in automatically by the database |
| `name` | the visitor's name, 1–40 characters |
| `message` | the note, 1–280 characters |
| `sticker` | a sticker (the table has the column; notes from this site have none) |
| `color` | one of `lavender`, `peach`, `butter`, `mint`, `sky`, `pink` |
| `hidden` | **`true` = taken down**. New notes start as `false`, showing. |

…plus the rules that keep it safe:

- **Row Level Security (RLS) is on.** Visitors can **read the notes that are up** (`hidden =
  false`) and **send new notes**. That's all. Visitors can't edit, hide or delete anything,
  they can't bring back a note you took down, and they can't fake a date.
- **A flood guard** (a database trigger) pauses new notes for a minute if more than 30
  arrive in a minute, and stops taking new ones for a while after 300 in a day (a spam
  run). The site also asks each visitor to wait a minute between notes.
- **A short list of rude words is refused**, by the site as you type and by the database
  too (so skipping the site doesn't help). Keep the two lists in step:
  `src/lib/guestbookLocal.ts` and the trigger in the SQL file.
- Stickers and colours are limited to the ones the two sites offer.

## 3. Copy your two keys

Copy the new project's **Project URL** (Project Settings → Data API) and its **publishable
key** (Project Settings → API Keys, `sb_publishable_…`) into `.env.production`, or into the
Vercel project's Environment Variables (see [Settings](#settings-url-key-and-table-name)),
then push. The next deploy connects the guestbook.

## 3. Take a note down

New notes go straight up. Supabase doesn't notify you, so glance at the table now and
then (the dashboard works in a phone browser too; the fireworks only show a few notes at a
time, the table shows them all). When a note shouldn't be there (rude,
spam, someone's personal info):

1. Supabase → **Table Editor** → **guestbook**.
2. Find the note. Double-click its **`hidden`** cell, set it to **`true`** and save. It's
   gone the next time someone opens the site. Nothing is deleted.

Other things you can do:

- **Put a note back up:** set `hidden` back to `false`.
- **Delete a note for good** (spam, or someone asks you to remove theirs): tick the row's
  checkbox → **Delete**. As the project owner you can do this in the dashboard; visitors
  never can.
- **From the SQL Editor:**
  ```sql
  -- the newest notes
  select id, created_at, name, message, hidden from public.guestbook order by created_at desc limit 50;
  -- take one down (copy its id from the query above)
  update public.guestbook set hidden = true where id = '<the id>';
  -- notes that were waiting for approval under the older SQL: put them all up
  -- (this also brings back any note you took down)
  update public.guestbook set hidden = false where hidden;
  -- clear out spam
  delete from public.guestbook where message ilike '%spammy word%';
  ```

## 4. Test it

1. Open the site → scroll to **Leave** → write a test line and a name → **Launch**. You
   should see *"up it goes. thank you!"* and your firework.
2. Supabase → **Table Editor** → **guestbook**: there's your note, with `hidden` =
   `false`.
3. Set `hidden` to `true` and reload the site: the note no longer goes up.
4. Delete the test note when you're done.

---

## When a SQL file changes

The SQL files in `supabase/` are the database's half of the site. Pushing a change to one of
them doesn't reach Supabase by itself: the project keeps the rules it was given until you run
the file again. So whenever a SQL file changes in the repo:

1. Supabase → **SQL Editor** → **New query**.
2. Paste **everything** from the changed file → **Run**. *"Success. No rows returned"* means
   it's done.

Every file is safe to run again: it updates the rules and functions and keeps what's already
there (likes, scores, notes and the chat's count all stay).

> **To do now:** run `supabase/likes-arcade.sql` once more, for the new Hoops (a round
> now lasts until the third miss). Until then the database still checks Hoops scores against
> the old timed round, and refuses scores from rounds shorter than 40 seconds or over 520
> points (the player sees *"this round can't go on the board"*).

| File | What it's for |
| --- | --- |
| `supabase/guestbook.sql` | the guestbook's notes |
| `supabase/likes-arcade.sql` | the like count and the games' boards |
| `supabase/chat.sql` | optional: the chat AI's daily cap, one count per day (see [CHAT.md](CHAT.md)) |

---

## Before the table exists ("opens soon")

The guestbook never breaks. If the URL/key are missing (before
[step 2](#2-connect-the-site), or in local dev without `.env.local`), or the table hasn't
been created yet (the site gets a 404 from Supabase), it switches to an **on-device** mode:

- the sky shows three sample hellos from Nina, and any notes this visitor has written;
- notes a visitor writes are kept in **their own browser only**. Nothing is sent anywhere
  and nobody else sees them.

After one 404 the site stops asking Supabase for the rest of that visit, so there's no
stream of errors. As soon as the table exists, the next visit connects for real.

---

## Settings: URL, key and table name

The live values are in the committed **`.env.production`**:

```bash
VITE_SUPABASE_URL=https://<project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_…
VITE_GUESTBOOK_TABLE=guestbook
```

- `VITE_GUESTBOOK_TABLE` is optional; without it the site uses `guestbook`.
- **Where the values come from:** the project's **Project URL** (Project Settings → Data
  API) and its **publishable key** (Project Settings → API Keys, `sb_publishable_…`; older
  projects: the legacy `anon` `public` key, `eyJ…`). Use a project that only this site
  uses (see [step 1](#1-create-the-project-and-the-table-once)).
- **Moving to another Supabase project** later (for example one owned by the company):
  create the project, run `supabase/guestbook.sql` there, then swap in its URL and
  key and push.
- Vercel can also take `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project's
  **Environment Variables** (vercel.com → the project → Settings → Environment Variables).
  Set there, they win over `.env.production` on the next deploy.
- **Local dev:** `cp .env.example .env.local`, fill in the same values, and restart
  `npm run dev` (Vite only reads env files when it starts). `.env.local` is git-ignored.

> ⛔ **Never use the `service_role` key or a secret key (`sb_secret_…`).** Those skip all
> the safety rules and must never be put in the website, in `.env.local` or on GitHub.

## 4. Connect it for local dev

1. In the project folder, copy the example env file:
   ```bash
   cp .env.example .env.local
   ```
2. Open **`.env.local`** and paste your values after the `=` (no quotes, no spaces):
   ```bash
   VITE_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…
   ```
3. **Restart** the dev server (Ctrl + C, then `npm run dev`). Vite only reads env files
   when it starts.

`.env.local` is git-ignored, so it never gets committed.

## 5. Connect it for the live site

The live site is built by Vercel, which reads the committed **`.env.production`**: put the
project's two values there (Project URL and publishable key) and push. Vercel builds and
deploys within a minute or two.

To use different values without a commit, set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` in Vercel → the project → **Settings → Environment Variables**
(they override `.env.production`), then **Deployments → Redeploy**, because variables only
apply to new builds. Anything starting with `VITE_` gets baked into the public JavaScript,
so these are not secrets. That's fine, [here's why](#is-it-safe-that-the-key-is-public).

## 6. Test it

1. Open your site → **Guestbook** → leave a test note.
2. Refresh the page. The note should still be there, and the demo mode label should be gone.
3. In Supabase, open **Table Editor** → **guestbook**. There's your note as a row. 🎉
4. Hide your test note (see below) once you're done.

---

## Moderation: hiding a note

Someone wrote something you don't want in your sky? Hide it:

1. Supabase → **Table Editor** → **guestbook**.
2. Find the row, double-click its **`hidden`** cell and set it to **`true`**.
3. Save. The note disappears for visitors the next time the guestbook loads.

Nothing is deleted, so you can bring it back any time by setting `hidden` to `false`.

- **Delete for good:** tick the row's checkbox → **Delete**. As the project owner you're
  allowed to do this in the dashboard, while visitors never are.
- **Hide lots at once:** in **SQL Editor**, run something like
  ```sql
  update public.guestbook set hidden = true where message ilike '%spammy word%';
  ```
- The Supabase dashboard works in a phone browser too, so you can moderate from anywhere.

---

## Demo mode

If `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing (for example, local dev
without `.env.local`, or a deploy before you've added the GitHub variables), the guestbook
**doesn't break**. It switches to demo mode:

- You can still write notes and see the whole experience, but **notes stay on that
  visitor's own device**. Nothing is sent anywhere, and nobody else sees them.
- No requests go to Supabase at all.

As soon as both values are present at build time, the guestbook connects for real.

---

## Is it safe that the key is public?

Yes. The **publishable / anon key is designed to be public**. It's like the front door of a
shop: anyone can walk in, but every shelf is locked except the ones you chose to open. What
it may do is decided entirely by the **Row Level Security policies** from step 1: read the
notes that are up, and send new ones. Nothing else.

The thing to keep private is the **`service_role` / secret key**, which ignores those
rules. This site never uses it.

---

## Privacy

- Notes are public as soon as they're sent, and the site's privacy note says so. Take down notes with
  personal details (full names, phone numbers, addresses, school names…); when in doubt,
  delete.
- If someone asks for their note to be removed, delete the row.
- Supabase receives each visitor's IP address and browser info in its API logs when the
  Leave page first comes up or a note is sent.
- Optional housekeeping lives at the top of `supabase/guestbook.sql` (for example,
  keeping only the last 12 months of notes).

---

## Troubleshooting

| What you see | Likely cause | Fix |
| --- | --- | --- |
| Only three sample notes ever go up on the live site, and your own test note is gone after a reload on another device | no URL/key yet, or the table doesn't exist in that project yet | Do [steps 1–2](#1-create-the-project-and-the-table-once): run `supabase/guestbook.sql` in the project in `VITE_SUPABASE_URL`. |
| A note goes up for its writer but never for anyone else | the project still runs the older SQL, where notes waited for approval | Run `supabase/guestbook.sql` again, then put the waiting notes up ([step 3](#3-take-a-note-down)). |
| "let’s keep the sky kind. could you say it another way?" | the note has a word from the rude-word list | Reword it. |
| "that one didn’t take off. check your connection and try again?" | no connection, a wrong key (a typo, a cut-off paste, or a key from a different project), or the free project was **paused** (Supabase pauses free projects after about a week without activity) | Check the connection; copy the publishable key again, from the same project as the URL; in the Supabase dashboard, click **Restore project**. |
| "the sky is full right now. try again in a minute?" or "one firework a minute…" | the flood guard, the per-visitor cooldown, or 300+ notes in a day | Wait a minute; if spam is piling up, delete it ([step 3](#3-take-a-note-down)). |
| Works online, only sample notes locally | no `.env.local` (or the dev server wasn't restarted): that's the dev server's normal, safe state | See [Settings](#settings-url-key-and-table-name). |
| The like button shows no number, or a game's board says "this device" | no URL/key yet, or `supabase/likes-arcade.sql` hasn't been run in that project | Run it ([step 1.5](#1-create-the-project-and-the-table-once)). The guestbook can work while this one isn't set up, and the other way round. |
| "so much love right now" / "the leaderboard is extra busy" | the likes or scores flood guard (see below) | Wait a minute. |
| A fair Hoops round says "this round can't go on the board" | the project still runs an older `supabase/likes-arcade.sql`, from the timed Hoops | Run it again ([When a SQL file changes](#when-a-sql-file-changes)). |

---

## Likes and high scores

The like button ♥ (the heart on the last page) and the leaderboards of
the two arcade games, **Hoops** 🏀 and **Flags** 🌍 (one board each), live in the same
Supabase project as the guestbook, in tables of their own: `site_likes_ninaos`,
`arcade_runs_ninaos` and `arcade_scores_ninaos` (its `game` column says which board a score
is on: `hoops` or `flags`).

> **Status: connected** (the guestbook's project and key). They're live once
> `supabase/likes-arcade.sql` has been run in that project. Until then, the like
> button only remembers each visitor's own like and shows no number (never a made-up one),
> and each game's board shows the scores a visitor got on their own device, with a note
> that the world leaderboard opens soon. It needs one more run now, for the new Hoops (see
> [When a SQL file changes](#when-a-sql-file-changes)).

**Switch them on** (once, a minute): Supabase → **SQL Editor** → **New query** → paste
everything from [`supabase/likes-arcade.sql`](../supabase/likes-arcade.sql) →
**Run**. There's nothing else to set: they use the same URL and key as the guestbook
([step 2](#2-connect-the-site)). The script is safe to run again, and running it again is
also how an older copy learns what changed: Flags, names, and the new Hoops rules (re-run it
once now, see [When a SQL file changes](#when-a-sql-file-changes)).

Visitors can do exactly this, and nothing else:

- see the total number of likes and the visible high scores;
- like the site once per browser, or take the like back;
- post the score of a round they really played, under their name (or a nickname).

They never write to the tables directly. Every write goes through a database function that
checks it first:

- a score needs the id the database handed out when that round started, and each round can
  be posted only once. **Hoops** (a round lasts until the third miss): at most 3 hours
  after it started, at least 3 seconds after, and at most 16 points a second since then
  (faster than anyone can shoot). **Flags:** at most half an hour after it started, at least
  10 seconds after, and at most 5 points a second since then, 400 in all (60 seconds of
  thinking time, 3 off for each wrong guess: nobody names flags that fast);
- a name is 1–20 characters: letters and numbers in any script (Nina, 김지윤, 王小明,
  José), spaces and a little punctuation (. ' ’ - _ ·). No links, no emoji or symbols, and
  nothing invisible or direction-flipping (those can make one name pass for another). A
  short list of rude words is refused, in English, Korean, Chinese and Japanese: anywhere in
  the name for the unmistakable ones, as whole words for short ones that hide inside
  innocent names (Cassandra, Dickens, Essex, Matsushita). The site checks the same rules
  as you type (`src/lib/names.ts`; keep the two lists in step);
- flood guards for the whole site, a minute at a time, so none of them locks visitors out
  for longer than that: at most 120 likes, 600 new rounds and 30 posted scores a minute;
- only the best 500 scores are kept, so the table never grows without end.

These are casual-arcade rules: the game runs in the visitor's browser, so a determined
cheater could still post a fake score, and a script could add fake likes (up to the guard).
Like guestbook notes, scores show up right away, names and all, so glance at the boards now
and then. A
word list can't catch everything (a rude name in disguise, a made-up name that pretends to
be someone):

- **Hide a score** (a rude or made-up name, an impossible score): Table Editor →
  **arcade_scores_ninaos** → set its `hidden` to `true`. Or in the SQL Editor:
  ```sql
  update public.arcade_scores_ninaos set hidden = true where name = 'Some Name';
  ```
  (add `and game = 'flags'`, or `'hoops'`, to touch just one game's board).
- **Delete a score for good**: tick the row → **Delete**.
- **Start a board over**: `delete from public.arcade_scores_ninaos where game = 'hoops';`
  (or `'flags'`; both: `delete from public.arcade_scores_ninaos;`)
- **See the likes**: `select count(*) from public.site_likes_ninaos;` (reset them with
  `delete from public.site_likes_ninaos;`).
- **Remove a burst of fake likes**: look at when they came in (Table Editor, sort by
  `created_at`), then
  `delete from public.site_likes_ninaos where created_at between '2026-01-01 10:00' and '2026-01-01 10:30';`

**Privacy:** so that everyone sees the like count and the high scores, the site asks Supabase
for them once, right after it opens: one small request, so Supabase sees each visitor's IP
address and browser in its logs, as any website would. A like is stored with a random id the
visitor's browser made up and keeps, and nothing else about them. Opening a game loads its
board, and each round asks for its id when it starts. The site's privacy note says the
same.
