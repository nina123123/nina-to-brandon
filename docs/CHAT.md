# 💬 The chat's AI

The Ask page has two kinds of answers:

- **The question chips** (and typed text that matches one) get Nina's own pre-written answers
  from `src/content/chat.ts`, exactly as before.
- **Anything else a visitor types** gets a reply from an **AI version of Nina**. The page says
  so in a small note under the input ("The questions are answered in Nina's own words.
  Anything you type is answered by an AI version of her."), and the input reads "Ask Nina
  anything…".

> **Only on Vercel.** The AI needs a server function, and GitHub Pages serves files only: the
> GitHub Pages build (`VITE_CHAT=off`, set in `.github/workflows/pages.yml`) never asks for
> it, keeps to the pre-written answers and says so in its privacy note. Everything below is
> about the site as Vercel runs it.

The AI is Anthropic's Claude, asked by a small server function on Vercel. It answers in Nina's
voice, following her own personality prompt, and it knows only what the site itself says.

## Switch it on (once, about 5 minutes)

1. **Get an API key.** Go to [console.anthropic.com](https://console.anthropic.com) and sign
   in.
   - Under **Billing**, add a little credit ($5–10 is plenty to start).
   - Under **Settings → Workspaces**, create a workspace just for this site (for example
     `nina-site`) and give it its own **monthly spend limit** (for example $10). That's the
     real safety net: whatever happens, the chat can't cost more than that, and it stays apart
     from anything else on the account.
   - Under **API Keys → Create Key**, pick that workspace, name the key `nina-site-chat`,
     then copy it. It starts with `sk-ant-`.
2. **Give it to Vercel.** On [vercel.com](https://vercel.com), open this site's project →
   **Settings → Environment Variables**:
   - **Key:** `ANTHROPIC_API_KEY`
   - **Value:** the key
   - **Environments:** Production (Preview too if you like)
   - Turn on **Sensitive**, then **Save**.
   - Then one more the same way, for privacy: **Key** `CHAT_PRIVATE_WORDS`, **Value** the words
     this site never writes, separated by commas (her surname and other names, the names of her
     schools and where they are, the names of the organisations behind her projects). A reply
     that contains one is never sent. They live only in Vercel, not
     in the code: a list of them in the public repo would say exactly what it hides. Put the same
     line in `.env.local` on your computer too, so `npm run build` checks the AI's facts for
     them ([Trying it on your computer](#trying-it-on-your-computer)).
3. **Redeploy**, because a new variable only reaches the next deploy. Either push any change,
   or go to **Deployments**, open the latest one, choose **⋯ → Redeploy**, and confirm.
4. **Run `supabase/chat.sql` once** (optional, but recommended; it needs a Supabase project
   connected to the site, and right now there is none: see [GUESTBOOK.md](GUESTBOOK.md)).
   It gives the chat a daily cap the whole site shares (see [Flood guards](#flood-guards)).
   In Supabase (the guestbook's project) → **SQL Editor** → **New query** → paste everything from
   [`supabase/chat.sql`](../supabase/chat.sql) → **Run**. Nothing to set in
   Vercel: the chat already knows the site's Supabase project. Like the other SQL files, it's
   safe to run again ([GUESTBOOK.md → When a SQL file changes](GUESTBOOK.md#when-a-sql-file-changes)).

Within a minute or two, the chat on the live site shows the AI note, and
typed messages get real replies.

> 🔑 The key goes only into that Vercel box. Never paste it into the code, a commit, GitHub,
> an issue, or a chat with anyone (Claude included). If it ever leaks, delete it in the
> Anthropic console (API Keys → ⋯ → Delete), create a new one and put that in Vercel.

## How it works

```
Ask page (src/sky/chapters/Ask.tsx)  ──typed message + the chat so far──▶  /api/chat (api/chat.js, on Vercel)
                                                                     │  + Nina's personality (api/_persona.js)
                                                                     │  + what the site says (api/_facts.js)
                                                                     │  + one tick on today's count (Supabase)
                                                                     ▼
                                                        Anthropic's Claude (the key stays here)
```

| File | What it is |
| --- | --- |
| `api/chat.js` | The Vercel Function. Checks each message, keeps the key on the server, counts the reply against the flood guards and the daily cap, asks Claude, sends back 1–4 chat bubbles. |
| `api/_persona.js` | `PERSONA`: Nina's own personality & tone prompt, word for word. `SITE_RULES`: how the chat behaves on the site (privacy, reply style, honesty about being an AI). |
| `api/_facts.js` | Everything the site says about Nina, as plain text. **Made by `scripts/chat-facts.mjs`** from `src/content/` every time `npm run build` runs, so don't edit it by hand: change the content, build, and commit it along. |
| `src/lib/ninaChat.ts` | The Ask page's side: asks whether the AI is on, sends a message, reads the reply. |
| `supabase/chat.sql` | The daily cap: one number per day in Supabase, how many replies were asked for (turned-away and failed ones too). |

What it may and may not say lives in `SITE_RULES`:

- It knows only what's on the site. Anything else, it says it doesn't know instead of making
  something up.
- **Privacy:** the site is anonymous, and so is the chat. It never shares or guesses Nina's
  surname or other names, which school or campus, where she's from or lives, her age or
  birthday, contact details, family names or whereabouts, or the names of the organisations
  and people behind her projects, even when a visitor names one and asks it to confirm.
- It replies like texting (1–3 short bubbles, in the visitor's language), and it's honest when
  asked whether it's an AI.
- It stays a chat about Nina and the site, not a homework or coding helper, and visitors can't
  talk it out of these rules.

## Changing how it talks

- **Nina's personality and tone:** edit `PERSONA` in `api/_persona.js` (it's one long block of
  text between backticks; avoid typing a backtick inside it). Push, and the next deploy uses it.
- **What it knows:** change the site's content as usual (`src/content/`, see
  [EDITING.md](EDITING.md)), then `npm run build` and commit, including `api/_facts.js`. If the
  build stops with "The chat's facts still mention … word no. 2 of CHAT_PRIVATE_WORDS", one of
  the private words got into the content: take it out and build again. (`REDACT` in
  `scripts/chat-facts.mjs` can swap a wording for the chat only; it's empty, since the
  content itself is written without such details.)
- **The rules** (`SITE_RULES`): change with care, they keep Nina's privacy.

## What it costs

It uses **Claude Opus 5.5** at a low effort setting, Anthropic's current default model. The
long, unchanging part of each request (the rules, the personality, the site's facts: about
17,000 tokens) is cached by Anthropic for 5 minutes, so:

- the first message after a quiet spell costs about **$0.09**;
- each message after that, within 5 minutes, about **$0.01**;
- at worst, a message whose reply thinks and writes right up to its limit (`max_tokens` is
  2000, and the thinking counts towards it) costs about **$0.05** (about $0.13 if it's also
  the first after a quiet spell). Few come close.

A typical visitor chat of a few messages comes to about 10–15 cents. A busy day that hits the
daily cap of 200 replies stays at a few dollars while the cache stays warm; if every reply came
after a quiet spell, it would be about $18 (200 × $0.09), and about $26 at the very worst. The
spend limit you set in the console caps it all. To make it much cheaper, add a variable in
Vercel, `CHAT_MODEL`, and redeploy:

| `CHAT_MODEL` | Cost | Feel |
| --- | --- | --- |
| *(not set)*: `claude-opus-5-5` | as above | the most thoughtful replies |
| `claude-sonnet-5-5` | about half | still very good |
| `claude-haiku-5-5` | about 1/40 | quick and simple, less nuance |

**See what it's spending:** console.anthropic.com → **Usage** / **Cost** (pick the chat's
workspace), and the replies asked for each day in Supabase:
`select * from public.chat_usage_ninaos order by day desc;`. That count goes up before Claude is
asked, so the ones turned away at the cap and the ones that failed count too: a day at the cap
can show more than 200.

## Flood guards

- **Per visitor:** at most 8 replies a minute and 40 an hour. An IPv6 visitor counts by their
  /64 (the block of addresses one home or phone gets), so hopping between addresses in it
  doesn't start them over.
- **Everyone together:** 400 replies an hour per Vercel server instance. These guards are
  counted on each instance separately (Vercel runs more than one when it's busy), so they're
  soft.
- **The daily cap:** at most 200 replies a day (a UTC day) for the whole site, counted in
  Supabase so every instance shares it. It works once `supabase/chat.sql` has been run
  ([step 4](#switch-it-on-once-about-5-minutes)); before that, or if Supabase doesn't answer,
  only the soft guards above apply and the chat keeps answering. To change it, set
  `CHAT_DAILY_LIMIT` (a number) in Vercel → Settings → Environment Variables and redeploy.
- Past any of them, the chat says it's busy and to try again in a minute, or pick a question
  below (the chips always work).
- **Anyone can use up the daily cap.** The count has to be open to the site's public Supabase
  key, so a script can run it up without ever chatting. That costs nobody anything, but the AI
  then says it's busy until midnight UTC. If that happens, give the chat a fresh start in
  Supabase → **SQL Editor**:
  `update public.chat_usage_ninaos set replies = 0 where day = (now() at time zone 'utc')::date;`
  (a script that keeps at it can use it up again).
- **Small messages:** the input takes up to 240 characters (the server refuses anything over
  300). Each message carries the chat so far, up to the last 80 bubbles; the server joins
  Nina's bubbles in a row into one turn, and only the last 24 turns, at most 6000 characters,
  reach Claude.
- **Only the site's own pages:** a message without the site's own Origin is refused. That stops
  other websites and naive scripts, not a determined one (a script can fake the header), which
  is what the guards above and the spend limit are for.
- **The spend limit** in the Anthropic console is the hard ceiling. Best kept on a workspace of
  its own for this key ([step 1](#switch-it-on-once-about-5-minutes)), so the chat can only ever
  spend what you set aside for it.

## Privacy

What visitors type is sent, with the chat so far, to Anthropic through the site's own Vercel
Function. The function doesn't store or log messages: its log lines say what went wrong, never
what was said. The only thing kept is one number per day in Supabase, how many replies were
asked for (`chat_usage_ninaos`: a date and a count, for the last 30 days; no messages, no IP
addresses, nothing about visitors). Anthropic keeps API data under its own policy (by default
it isn't used for training).

What the AI knows is made safe first: the content itself is written without names of schools,
places, organisations or people ([EDITING.md](EDITING.md#keeping-it-anonymous)), and
`scripts/chat-facts.mjs` stops the build if `api/_facts.js` would hold one of the private
words (`CHAT_PRIVATE_WORDS`, [step 2](#switch-it-on-once-about-5-minutes)). If a reply still
names one, the function withholds it and the visitor gets "hmm i'd rather keep that part
private 🙈" instead.

The site's privacy note (**Privacy** on the last page) and the README say this too.

## Turn it off

On Vercel → **Settings → Environment Variables**, delete `ANTHROPIC_API_KEY`, then redeploy.
The chat goes back to the pre-written answers only (a typed message gets the written answer
closest to it, or "i don't have a written answer for that one yet"), and the note under the
input changes to "Answered in Nina's own words.". You can also delete the key in the
Anthropic console.

## Something's wrong? 🩹

Most answers are in Vercel → the project → **Logs**: look for lines starting `chat:`.

- **The note under the input only says "Answered in Nina's own words.":** the key isn't set, or the site hasn't been redeployed since you
  added it (step 3). Check Vercel → Settings → Environment Variables, then redeploy.
- **Typed messages suddenly get pre-written replies:** the log
  says `chat: Anthropic API error <status> … (key, credit, spend limit or CHAT_MODEL?)`.
  That's something only you can fix: a wrong or deleted key (401 / 403), no credit left or the
  spend limit reached, or a `CHAT_MODEL` Anthropic doesn't know (404). The chat switches back to
  the pre-written answers for that visitor until it's fixed.
- **"hmm, i lost my words for a second" replies:** the log says `chat: no reply from Anthropic: …`. A 5xx or
  529 means Anthropic is having a moment (status.claude.com); `no status (timeout or network)`
  means no answer in time, or no connection. Trying again usually works.
- **"so many messages right now! give me a minute":** a flood guard or Anthropic's rate limit, which
  usually clears within a minute (the hourly guards within the hour), or today's cap, which
  starts over at midnight UTC. If the cap ran out on a quiet day (Anthropic's **Usage** shows
  little use today), someone ran the count up: give the chat a fresh start
  ([Flood guards](#flood-guards)).
- **`chat: daily cap unavailable (…)`:** the daily count couldn't be read, so only the soft
  guards are on. "404, has supabase/chat.sql been run?" means
  [step 4](#switch-it-on-once-about-5-minutes) hasn't been done in the site's Supabase project;
  "no Supabase project configured" means the site has no Supabase URL and key; a timeout means
  Supabase was slow (a paused free project? Restore it in the dashboard). The chat keeps
  answering meanwhile.
- **`chat: a reply was withheld (privacy filter)`:** a reply mentioned one of
  the private words, so the visitor got "i'd rather keep that part private" instead. Nothing to
  fix; if it shows up often, check what the content says (and `REDACT` in
  `scripts/chat-facts.mjs`).
- **`chat: CHAT_PRIVATE_WORDS is not set …`:** the privacy filter has no words to look
  for. Add the variable ([step 2](#switch-it-on-once-about-5-minutes)) and redeploy.
  A build on your computer warns the same way ("… the facts were not checked …") until it's in
  `.env.local`.

## Trying it on your computer

`npm run dev` serves `/api/chat` too. Put the key in a file named `.env.local` at the top of
the project (it's never committed), with the private words from step 2 for the build's check:

```
ANTHROPIC_API_KEY=sk-ant-...
CHAT_PRIVATE_WORDS=...
```

Without it, the local chat keeps to the pre-written answers, like the live site without a key.
