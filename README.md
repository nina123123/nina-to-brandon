# ☀️ NinaOS

**hi, i'm nina, and this is my website. it's a tiny operating system.**

NinaOS is the personal website of Nina (Ziyin Yuan): a dreamy little made-up
operating system where you explore her projects, stories, songs and secrets the way
you'd poke around a friend's laptop. Expect pastel gradients, frosted glass and soft
floating shapes, with a brave pop of coral.

🌐 **Live:** https://jainwonpersonalwebsite.vercel.app/

---

## ✨ What's inside

- **Two layouts, one OS.** On a computer you get a menu bar, desktop icons, frosted-glass
  windows (drag, resize, minimize, maximize), a bouncy dock, the travel globe and Nina's
  arcade; the icons rest in one calm colour that follows the mood and show their own when
  you point at them. After boot Nina's welcome card has the desktop to itself, and the rest
  comes in once it's closed (or after a few seconds). On a phone, where most visitors open links, the same OS becomes a home screen
  whose first screen is just Nina (a big photo, her name, who she is and two buttons); the
  games, widgets and app grid come in as you scroll, and apps open as full-screen sheets.
- **Apps**
  - 🗂️ **Projects** is the centerpiece: every project, grouped into Nina's four ways to
    🔗 connect, each with its story, count-up stats, photo gallery and videos.
  - 🏀 **Hoops**: an arcade shootout in a packed arena. Swipe the ball through a hoop
    that starts sliding, zigzagging and bobbing as the levels go up, swish for 3, catch
    fire for double points, and keep going until your third miss. Then put your name on
    the world leaderboard.
  - 🌍 **Flags**: a flag quiz. Name as many of the world's flags as you can in 60 seconds,
    four names to choose from; five in a row and every flag counts double, a wrong guess
    costs 3 seconds. It starts with famous flags and gets trickier (look-alikes!), and it
    has its own leaderboard.
  - Both games stand right on the desktop in **Nina's arcade**, a widget with a tab for
    each, ready to play (and they're in the dock); on a phone they're the first thing under
    Nina's photo.
  - 👋 **About Me**: who Nina is, in her own words and photos.
  - 🗺️ **Map**: the places Nina has been, on a pastel world map with
    postcards. On a computer, a see-through glass globe also turns slowly on the desktop.
  - 💬 **Chat**: tap a question and Nina "texts" back in her own words, or type anything and an
    AI version of Nina (Claude, with Nina's own personality prompt) replies. The chat says so.
  - 🎵 **Music**: songs from her dance journey.
  - 💌 **Guestbook**: visitors leave a note with a sticker, and it goes up on the wall
    right away (powered by Supabase).
  - ✉️ **Contact**: how to reach Nina.
  - 🗑️ **Trash**: definitely nothing interesting in here.
- **A like button ♥** in the menu bar and on the phone home screen: visitors
  like NinaOS and everyone sees how many times it's been liked (once Supabase is connected).
- **A living WebGL wallpaper** with slow, calm, floating 3D blobs. It falls back to a soft
  gradient when WebGL isn't available.
- **A custom cursor**: a glowy orb with a sparkle trail that turns coral over clickable
  things and bursts into little stars when you click. It's only for mouse and trackpad
  users, so phones keep their normal touch behavior.
- **Three moods:** ☀️ sunrise, 🌇 sunset and 🌙 night (dark mode). Switch whenever the
  vibe changes.
- **7 hidden secrets.** No spoilers. Go find them. 🤫
- Optional synthesized sound effects.
- **Accessible by design**: real buttons and links, keyboard navigation, visible focus
  rings, screen-reader labels, and `prefers-reduced-motion` support. Everything still
  works without the custom cursor or WebGL.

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
| `/?skipboot` | Opens the whole OS without the boot animation |
| `/?app=projects` | **Dev harness:** shows one app on its own, in a glass window |
| `/?app=projects&mobile=1` | The same app in the phone layout (shrink the browser or use your browser's device toolbar) |
| `/?app=about&mood=night` | Any app in the `night` or `sunset` mood |
| `/?app=project&params=%7B%22projectId%22%3A%22sikao%22%7D` | One project window (the params are `{"projectId":"sikao"}`, URL-encoded) |

The dev harness (`?app=…`) only exists in dev mode. The live site ignores it.

## ✏️ Editing content

Every word, photo, project, chat answer and song lives in **`src/content/`**, so you never
have to touch the app code to update the site.

👉 **[docs/EDITING.md](docs/EDITING.md)** walks through every file step by step: adding a
project, photos, videos, chat answers, songs, links and colors.

## 🌍 Deploying (Vercel)

The live site is hosted on [Vercel](https://vercel.com) (project **personalwebsite** in
nina123123's account) and deploys itself: every push to **`main`** goes live at
**https://jainwonpersonalwebsite.vercel.app/** a minute or two later. Vercel runs `npm run build`
(its Vite preset), which also strips any hidden photo metadata from the build.

GitHub Actions ([`.github/workflows/check.yml`](.github/workflows/check.yml)) runs the
lint and the same build on every push as a safety check, and warns about photos in the
repo that still carry hidden metadata. It doesn't deploy anything.

<details>
<summary>Something went wrong? 🩹</summary>

- **The site didn't update:** on vercel.com, open the project → **Deployments**. A failed
  deployment shows its build log, with the file and line (a red ✗ in GitHub's **Actions**
  tab shows the same). Run `npm run lint` and `npm run build` locally to see the same
  error. Usually it's a missing comma or quote in a content file. The live site keeps
  the last good version until a build passes.
- **Go back to an earlier version:** on vercel.com → **Deployments**, open an older
  deployment and choose **Promote to Production** (Vercel's Instant Rollback).
- **Old version still showing:** hard-refresh (Ctrl/Cmd + Shift + R), or pull to refresh
  on a phone.

</details>

## 💌 Guestbook, ♥ likes and 🏀 🌍 high scores

The guestbook, the like count and the arcade leaderboards (Hoops, Flags) live in a free
[Supabase](https://supabase.com) database, in tables of this site's own. Guestbook notes go
up on the wall right away, and you can take any note down from the Supabase dashboard.
The site is connected to a Supabase project of its own (`.env.production`). A part whose
tables haven't been made there yet (two SQL files, run once) keeps to each visitor's own
device instead: the Guestbook says it opens soon, the like button only remembers each
visitor's own like (no number shows), and the games keep each visitor's scores on their
own device. The site never breaks either way. A third, optional file gives the chat's AI its
daily cap (`supabase/chat.sql`, see [docs/CHAT.md](docs/CHAT.md)).

**When a SQL file changes, run it again** in Supabase → SQL Editor (paste the whole file →
Run). It's safe to run again: likes, scores and notes stay. Right now
`supabase/likes-arcade.sql` needs one more run for the new Hoops rules; until then,
Hoops scores from rounds shorter than 40 seconds or over 520 points are refused.

👉 **[docs/GUESTBOOK.md](docs/GUESTBOOK.md)** covers creating the project and the tables
(the SQL files), taking notes down, looking after the leaderboards, the settings and what
visitors are told.

## 💬 The chat's AI

Typed messages in the Chat app get a reply from an AI version of Nina: a small Vercel Function
(`api/chat.js`) asks Anthropic's Claude to answer in Nina's voice (her personality prompt,
`api/_persona.js`) from what the site itself says (`api/_facts.js`, made from `src/content/`
by `npm run build`, with campus clues taken out). The API key lives only in Vercel. Without
it, the chat keeps to Nina's pre-written answers. Flood guards and, once
`supabase/chat.sql` has been run, a daily cap for the whole site (200 replies) keep
the cost small; the spend limit on the Anthropic account is the hard ceiling.

👉 **[docs/CHAT.md](docs/CHAT.md)** covers the key, the spend limit, the daily cap, what it
costs, editing the personality and turning it off.

## 🔒 Privacy

The site is static and keeps visitors' data to a minimum. The same note is on the site
itself: **NinaOS → Privacy** in the desktop menu bar, or **about & privacy** at the bottom
of the phone home screen (both open About NinaOS at its privacy section).

- Hosted on **Vercel**, which keeps standard server logs.
- No ads, analytics or tracking cookies. Settings (mood, sound, icon spots), the
  guestbook's "you just signed" timer and the games' personal bests are saved in the visitor's
  own browser (`localStorage`) and never sent anywhere.
- **Supabase**: once it's connected, the site asks it for the like count and the games' high
  scores in one small request after it opens. Otherwise only when the Guestbook or a game
  opens, a round starts, or a like, a score or a note is sent. Notes are public as soon
  as they're sent; a like is counted with a random id the visitor's browser keeps; scores show
  only the name people type with them.
- **Chat**: the question chips are answered with Nina's pre-written words. A typed message is
  sent, with the conversation so far, to **Anthropic** (Claude) for the AI reply, through the
  site's own Vercel Function; the site doesn't store or log it. The only thing kept is how
  many AI replies were asked for each day (a number in Supabase, nothing about visitors).
- **Spotify** and **YouTube** players load only when someone presses play. Project windows
  with videos show thumbnails from YouTube's image server.
- Fonts are self-hosted, so no font service sees visitors.
- Photos: run `python3 scripts/resize-photos.py` before committing new ones. It removes
  hidden metadata (GPS position, device, dates) without touching the picture, and the
  deploy strips anything that slips through from the live site too.

To change the contact details, edit `src/content/links.ts`.

## 🗺️ Project structure

```
src/
  content/      ✏️ all personal content (profile, projects, chat, music, links)
  styles/       design tokens (colors, moods, fonts) + global styles
  os/           the "operating system": window manager, settings, app registry, secrets
  shell/        desktop shell (menu bar, windows, dock), mobile shell, boot screen
  apps/         one folder per app (projects, about, chat, music, guestbook, …)
  fx/           wallpaper, cursor, click bursts, easter eggs, toasts
  components/   shared bits (icons, logo, cover art, scroll reveal, count-up)
  lib/          non-UI helpers (the Supabase client: guestbook, likes, leaderboards; the chat's AI)
api/            the chat's AI, a Vercel Function (chat.js), Nina's personality prompt, the site's facts
public/media/   photos (WebP), one folder per project
public/flags/   the flags for the Flags quiz (flag-icons, MIT)
scripts/        photo prep (metadata + small copies), world-map generator, screenshots
supabase/       guestbook, likes-arcade and chat (its daily cap) SQL: the tables + their security rules
docs/           how it's built, how it looks, how to edit it
```

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**: how the pieces fit together (window
  manager, app contract, cursor, layers, content model).
- **[docs/DESIGN.md](docs/DESIGN.md)**: the design brief (vibe, palette, moods, type,
  motion, accessibility).

## 🧰 Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the local dev server with hot reload |
| `npm run build` | Type-checks, then builds the production site into `dist/` |
| `npm run preview` | Serves the built `dist/` locally, so you can check it before pushing |
| `npm run lint` | Lints the code with [oxlint](https://oxc.rs) |
| `node scripts/screenshot.mjs <url> <out.png>` | Takes a screenshot with Playwright (see the file header for options like `--mobile`) |

Built with [Vite](https://vite.dev), [React 19](https://react.dev), TypeScript,
[Motion](https://motion.dev) and [Zustand](https://zustand.docs.pmnd.rs). Apart from Supabase
(guestbook, likes, scores) and the chat's one Vercel Function, it's a static site.

## 💐 Credits

- **Fonts** (self-hosted through [Fontsource](https://fontsource.org), SIL Open Font License):
  [Fraunces](https://fontsource.org/fonts/fraunces) for display,
  [DM Sans](https://fontsource.org/fonts/dm-sans) for UI and body text,
  [Caveat](https://fontsource.org/fonts/caveat) for handwritten notes and
  [DM Mono](https://fontsource.org/fonts/dm-mono) for OS details.
- **Map** coastlines from [Natural Earth](https://www.naturalearthdata.com) (public domain),
  via [world-atlas](https://github.com/topojson/world-atlas).
- **Flags** in the quiz from [flag-icons](https://github.com/lipis/flag-icons) by Panayiotis
  Lipiridis (MIT License, see `public/flags/LICENSE`).
- **Words and photos** © Nina. Please ask before reusing them. 🔗
