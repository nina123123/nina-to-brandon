# ✦ Nina · open the door

**hi, i'm nina. this is my website: a door, and a night sky behind it.**

Nina's personal website. You open a green door and scroll through a sky of tiny lights
that gathers into a new shape on every page: one page per verb, with a thing to play with
in the middle of each.

The form is after [Brandon's site](https://aura.my/brandon), whose sky this one follows.
The code, drawings and words here are this site's own.

**Anonymous on purpose.** The site gives a first name and nothing else that points at a
person: no photos, no surname, no age, no hometown, no names of schools, organisations,
competitions or other people, no contact links, and no shared database. Where a photo
would be there is a drawn card in the project's colours.
[docs/EDITING.md](docs/EDITING.md#keeping-it-anonymous) has the short list to keep to
when editing.

---

## ✨ What's inside

- **The door.** A green door in a wooden frame, a brass plate with Nina's name and a
  mailbox with a letter in it. Click it, scroll, swipe up or press ↓ / Space / Enter and it
  swings open.
- **The sky.** Thousands of points of light (WebGL) that drift into a shape for each page:
  two linked rings, the dust in a projector's beam, a frame of loose pixels, warm motes
  over a shelf, orbits, the air around a globe, a record and its arm, a hoop with a ball
  on its way, a listening orb and, at the end, water. A gold firefly follows the pointer
  and a meteor crosses now and then.
- **Eleven pages**, each a big italic word and one line:

  | Page | In the middle of it |
  | --- | --- |
  | **Connect** | a pile of drawn cards about Nina: click and the top one goes to the back. *About me* opens her story. |
  | **Explore** | two strips of film drifting past each other, one per project, a title card for each part of its story |
  | **Build** | an old monitor with a program for each initiative: run one for its numbers and its story |
  | **Lead** | a shelf of books, one per role, sorted by shelf or by time |
  | **Keep** | polaroids pegged on a string |
  | **Go** | a glass globe of the places Nina has been: drag it, or pick a flag |
  | **Listen** | her songs, played through Spotify, over a turning record |
  | **Play** | two game boxes: 🏀 **Hoops** and 🌍 **Flags**, each with a leaderboard |
  | **Ask** | a chat: tap a question for Nina's own words, or type anything and an AI version of her replies (the page says so) |
  | **Leave** | the guestbook: every note goes up as a firework |
  | *(the last page)* | a line from her poem, a ♥ like button, the letter and the privacy note |

- **Stories.** A book, a frame of film, a program or a polaroid opens that project to read:
  its story and numbers that count up. (The page can also show photos, a gallery with a
  lightbox and videos; this site carries none.)
- **Little lights.** The ticks in the corner turn gold once you've played with a page.
  Light them all and you get to make a wish. There's one more secret for people who
  remember an old cheat code. 🤫
- Optional synthesized sound (the ♪ in the corner).
- **Accessible by design**: real buttons and links, keyboard paging (↑ ↓, Page Up/Down,
  Space, Home, End), visible focus rings, screen-reader labels and
  `prefers-reduced-motion` support. Without WebGL the sky is a still, painted one and
  everything else works.

## 🚀 Quick start

You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
npm install     # once, to download everything
npm run dev     # start the local dev server
```

Then open the address it prints, usually **http://localhost:5173/**. When you save a
file, the page updates on its own.

### Handy URLs while developing

| URL | What it does |
| --- | --- |
| `/?inside` | Starts past the door |
| `/#/project/water-pumps` | Opens one project to read (any project id) |
| `/#/about` · `/#/letter` · `/#/privacy` | About me, the letter from the mailbox, the privacy note |
| `/#/play/hoops` · `/#/play/flags` | Straight into a game |

These work on the live site too, so any of them can be shared as a link.

Neither the dev server nor the built site has a database connection (unless you add one,
see [docs/GUESTBOOK.md](docs/GUESTBOOK.md)): notes, likes and scores stay on the device
they were made on.

## ✏️ Editing content

Every word, project, chat answer, song and place lives in **`src/content/`**, so you never
have to touch the page code to update the site.

👉 **[docs/EDITING.md](docs/EDITING.md)** walks through every file step by step: the pages
and their words, adding a project, chat answers, songs and places, and what to leave out
so the site stays anonymous.

## 🌍 Deploying

### GitHub Pages

The repo publishes itself: on every push to the default branch,
[`.github/workflows/pages.yml`](.github/workflows/pages.yml) builds the site and puts it on
the `gh-pages` branch, which GitHub Pages serves at
**https://nina123123.github.io/nina-to-brandon/**.

Pages is switched on once, by hand:

1. The repo has to be **public** on GitHub's free plan (**Settings → General → Danger Zone →
   Change repository visibility**). With GitHub Pro a private repo works too; the site
   itself is public either way.
2. **Settings → Pages → Build and deployment**: Source **Deploy from a branch**, Branch
   **`gh-pages`**, folder **`/ (root)`**, **Save**. A minute or two later the site is up,
   and from then on every push goes live by itself.

GitHub Pages serves files and nothing else, so that build has no AI on the Ask page (it
needs a server function): the chat keeps to Nina's written answers, and the privacy note
says so. Everything else is the same site. A custom domain goes in **Settings → Pages →
Custom domain**; then set the repo variable `SITE_URL` (Settings → Secrets and variables →
Actions → Variables) to the new address, so link previews point at it.

### Vercel

Vercel runs the same site with the AI replies:

1. On vercel.com: **Add New… → Project** → import this repo. The Vite preset is right as
   it is (`npm run build`, output `dist`).
2. Pick the branch that should be live (**Settings → Environments → Production → Branch
   Tracking**). Every push to it then goes live a minute or two later.
3. For the Ask page's AI replies, add `ANTHROPIC_API_KEY` under **Settings → Environment
   Variables** ([docs/CHAT.md](docs/CHAT.md)). Without it the chat keeps to Nina's
   pre-written answers.

Link previews (the picture a chat app shows for the link) need the site's full address.
Both hosts fill it in by themselves; anywhere else, set `VITE_SITE_URL` (for example
`https://example.com`) when building.

GitHub Actions ([`.github/workflows/check.yml`](.github/workflows/check.yml)) runs the
lint and the same build on every push as a safety check, and warns about photos in the
repo that still carry hidden metadata.

<details>
<summary>Something went wrong? 🩹</summary>

- **The site didn't update:** GitHub's **Actions** tab shows each publish; a red ✗ opens
  its log, with the file and line (on Vercel: the project → **Deployments**). Run `npm run lint` and `npm run build` locally to see the same
  error. Usually it's a missing comma or quote in a content file. The live site keeps
  the last good version until a build passes.
- **Go back to an earlier version:** undo the change on GitHub (open the commit →
  **Revert**) and the site publishes again. On Vercel: **Deployments** → an older
  deployment → **Promote to Production**.
- **Old version still showing:** hard-refresh (Ctrl/Cmd + Shift + R), or pull to refresh
  on a phone.

</details>

## 💌 Guestbook, ♥ likes and 🏀 🌍 high scores

**This site is not connected to a database** (`.env.production` is empty on purpose), so
each visitor's notes stay in their own browser, the like button only remembers their own
like, and the games keep their own scores. Nothing a visitor types is sent anywhere or
shown to anyone else, and the privacy note on the site says so.

The guestbook, the like count and the games' leaderboards can be shared between visitors
with a free [Supabase](https://supabase.com) database: make a new Supabase project for
this site (don't reuse another site's, or both would show the same notes, names
included), run the SQL files in `supabase/` there and put its URL and key in
`.env.production`. Notes are then public as soon as they're sent.

👉 **[docs/GUESTBOOK.md](docs/GUESTBOOK.md)** covers the project and its tables (the SQL
files), taking notes down, looking after the leaderboards, the settings and what visitors
are told.

## 💬 The chat's AI

Typed messages on the Ask page get a reply from an AI version of Nina: a small Vercel
Function (`api/chat.js`) asks Anthropic's Claude to answer in Nina's voice (her
personality prompt, `api/_persona.js`) from what the site itself says (`api/_facts.js`,
made from `src/content/` by `npm run build`, and checked against a private list of words
it must never say). The API key
lives only in Vercel. Without it, the chat keeps to Nina's pre-written answers. Flood
guards and, once `supabase/chat.sql` has been run, a daily cap for the whole site (200
replies) keep the cost small; the spend limit on the Anthropic account is the hard ceiling.

👉 **[docs/CHAT.md](docs/CHAT.md)** covers the key, the spend limit, the daily cap, what it
costs, editing the personality and turning it off.

## 🔒 Privacy

The site is static and keeps visitors' data to a minimum. The same note is on the site
itself: **Privacy** on the last page (`/#/privacy`).

- Hosted on **GitHub Pages** or **Vercel**, which keep standard server logs.
- No ads, analytics or tracking cookies. Whether sound is on, which pages a visitor has
  lit up, the guestbook's "you just signed" timer and the games' personal bests are saved
  in the visitor's own browser (`localStorage`) and never sent anywhere.
- **Guestbook, likes, scores**: kept in the visitor's own browser, since no database is
  connected. With one connected (see above), the site asks Supabase for the like count and
  the games' high scores in one small request once the door is open, and otherwise only
  when the guestbook page or a game comes up, a round starts, or a like, a score or a note
  is sent; notes are then public as soon as they're sent, a like is counted with a random
  id the visitor's browser keeps, and scores show only the name people type with them.
- **Ask**: the question chips are answered with Nina's pre-written words. On GitHub Pages
  so is everything typed, in the visitor's own browser. On Vercel, a typed message
  is sent, with the conversation so far, to **Anthropic** (Claude) for the AI reply,
  through the site's own Vercel Function; the site doesn't store or log it. The only thing
  kept is how many AI replies were asked for each day (a number in Supabase when one is
  connected, nothing about visitors).
- The **Spotify** player loads only when someone presses play.
- Fonts are self-hosted, so no font service sees visitors.
- About Nina herself the site says little on purpose: a first name, no photos, no contact
  links (`src/content/links.ts` is empty). If a photo is ever added, run
  `python3 scripts/resize-photos.py` first: it removes hidden metadata (GPS position,
  device, dates), and the build strips anything that slips through.

## 🗺️ Project structure

```
src/
  content/      ✏️ all personal content (the pages, profile, projects, places, chat, music, links)
  sky/          the site itself: the door, the particle sky, the scrolling pages, the overlays
    chapters/   what stands in the middle of each page (one file per page)
  games/        Hoops, Flags and the leaderboard they share
  geo/          the world's coastlines and the globe's maths
  lib/          non-UI helpers (Supabase: guestbook, likes, scores; the chat's AI; Spotify; sound)
  styles/       fonts, resets and the games' design tokens
api/            the chat's AI, a Vercel Function (chat.js), Nina's personality prompt, the site's facts
public/media/   where photos would go (WebP, one folder per project): there are none
public/flags/   the flags for the Flags quiz and the globe (flag-icons, MIT)
scripts/        photo prep (metadata + small copies), world-map generator, screenshots
supabase/       guestbook, likes-arcade and chat (its daily cap) SQL: the tables + their security rules
docs/           how it's built, how it looks, how to edit it
```

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**: how the pieces fit together (the sky's
  engine, the pages, the overlays, the content model).
- **[docs/DESIGN.md](docs/DESIGN.md)**: the design brief (the form, colour, type, motion,
  accessibility).

## 🧰 Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the local dev server with hot reload |
| `npm run build` | Type-checks, then builds the production site into `dist/` |
| `npm run preview` | Serves the built `dist/` locally, so you can check it before pushing |
| `npm run lint` | Lints the code with [oxlint](https://oxc.rs) |
| `node scripts/screenshot.mjs <url> <out.png>` | Takes a screenshot with Playwright (see the file header for options like `--mobile`) |

Built with [Vite](https://vite.dev), [React 19](https://react.dev), TypeScript and
[Zustand](https://zustand.docs.pmnd.rs); the sky is plain WebGL and canvas, no 3D library.
Apart from the chat's one Vercel Function (and Supabase, if you connect one), it's a
static site.

## 💐 Credits

- **The form** (a door, then a scrolling particle sky with one verb per page) is after
  [Brandon's site](https://aura.my/brandon), with thanks. Nothing of it is copied: the
  code, the shapes and the drawings were made for this site.
- **Fonts** (self-hosted through [Fontsource](https://fontsource.org), SIL Open Font License):
  [DM Sans](https://fontsource.org/fonts/dm-sans) for text,
  [Caveat](https://fontsource.org/fonts/caveat) for handwriting,
  [DM Mono](https://fontsource.org/fonts/dm-mono) for the monitor and, in the games,
  [Fraunces](https://fontsource.org/fonts/fraunces). The big italic words are set in the
  visitor's own serif (Georgia and friends).
- **Coastlines** from [Natural Earth](https://www.naturalearthdata.com) (public domain),
  via [world-atlas](https://github.com/topojson/world-atlas).
- **Flags** from [flag-icons](https://github.com/lipis/flag-icons) by Panayiotis
  Lipiridis (MIT License, see `public/flags/LICENSE`).
- **Words** © Nina. Please ask before reusing them. 🔗
