# Architecture & contracts

Stack: **Vite + React 19 + TypeScript**, `zustand` for the little state there is. The sky
is plain WebGL and a 2D canvas: no 3D or animation library. Plain CSS files beside the
components; class names are prefixed by what they belong to (`.gate__…`, `.crt__…`,
`.read__…`). **Don't add new npm dependencies.** If something seems to need one, write it
yourself.

```
src/
  main.tsx, App.tsx          root: SkyCanvas → Shell (the pages) → Gate (the door) → Player → Over (lazy)
  content/*.ts               ALL personal content + types.ts (see "Content")
    chapters.ts              the pages: their order, verbs and lines; what the door says
  sky/
    site.ts                  useSite (gate, active page, gold ticks, tooltip, wish) · openDoor() ·
                             goTo / goToChapter / step · the hash routes (parseRoute, openRoute, closeRoute)
    stage.ts                 sky() / fx(): the two canvases' handles · measureStage()
    engine.ts                the particle sky: WebGL points, all movement in the vertex shader
    shapes.ts                what the particles build on each page (seeded, the same sky every visit)
    fx.ts                    the 2D canvas on top: firefly, fireworks, meteors, sparkles
    Sky.tsx                  <SkyCanvas>: owns both canvases and the one animation loop
    Gate.tsx                 the door (SVG) and how it opens
    Shell.tsx                the scrolling pages, the header, the ticks, the tooltip, the secrets
    chapters/<Page>.tsx      what stands in the middle of each page; chapters.css
    Over.tsx, over.css       the overlays: a project to read, About me, Privacy, the letter (lazy)
    Games.tsx                the game overlay: a game and its board (lazy, inside Over)
    Pic.tsx                  <Pic>: a photo with its small copy in srcset (there are no photos now)
    Drawn.tsx                <Drawn>: a tile in two colours with an emoji, where a photo would be
    bits.ts                  small shared things: tip(), vars(), projectsOf(), openProject()
    sky.css                  the page's own tokens (--gold, --serif, --hand …) and everything not a chapter
  games/
    hoops/                   engine.ts (game + canvas), Cabinet.tsx, HoopArt.tsx, hoops.css
    flags/                   countries.ts, quiz.ts, FlagGame.tsx, flagUrl.ts, FlagFan.tsx, flags.css
    arcade/                  what the games share: Board, ScorePost, ScoreLine, usePageActive; arcade.css
  geo/
    projection.ts            Equal Earth projection (the generator and the globe's land sampler share it)
    world.ts                 GENERATED coastlines (scripts/build-world-map.mjs). Don't edit by hand.
    mapData.ts               pins from places.ts, country helpers
    globeGeo.ts              rotation maths and the land rasteriser for the globe
  lib/
    supabase.ts              the fetch-only Supabase client (env, headers, timeouts, rpc())
    guestbook.ts, guestbookLocal.ts   notes: read / send / validate · the on-device fallback
    stats.ts, likes.ts, arcade.ts, names.ts   like count, high scores, boards, what a name may be
    ninaChat.ts              the Ask page's side of the AI
    spotify.ts               one Spotify embed for the whole site, loaded on the first play
    sound.ts, settings.ts    synthesized sounds · useSettings (sound on/off)
    responsiveImage.ts, photoWidths.ts (GENERATED)   small copies of photos
    useMedia.ts              useIsMobile, useReducedMotion, useFinePointer, useMedia
  styles/
    global.css               fonts, reset, .btn .kicker .hand .sr-only (the games use them)
    tokens.css               the first site's tokens, night mood only: the games are styled with them
api/                         the chat's AI: chat.js (Vercel Function), _persona.js, _facts.js (GENERATED)
```

## The page, front to back

`index.html` paints black first (`<html class="sky gated">`), then `App` stacks:

1. **`<SkyCanvas>`** (fixed, behind everything): the WebGL particle canvas and, over it, the
   2D effects canvas. If WebGL can't start, `App` drops it and sets `data-flat` on the root:
   a still painted sky (CSS), and everything else works as usual.
2. **`<Shell>`**: the header (the mark and the sound toggle), the scroller with one
   full-height section per chapter, the ticks, the tooltip and the toasts.
3. **`<Gate>`**: the door, until it's open.
4. **`<Player>`**: the Spotify embed, in a corner once a song plays.
5. **`<Over>`**: whatever the URL hash asks for, lazy-loaded.

### State (`sky/site.ts`)

`useSite` holds `gate` (`closed` → `opening` → `open`), `active` (the chapter on screen),
`got` (the chapters whose tick is gold; `localStorage['nina-sky-got']`), `tip` and `wished`.
Anything that changes pages goes through `goTo(index)`, `goToChapter(id)` or `step(±1)`,
which scroll the registered scroller; nothing else scrolls it.

### The door (`sky/Gate.tsx`)

An SVG drawn in code: frame, leaf with panels, a brass plate (`door.name`, `door.also` from
`content/chapters.ts`), a knob and a mailbox. `openDoor()` (in `site.ts`) sets `gate:
'opening'`, plays the sound, and after `SWING_MS` sets `open`; the gate then unmounts. It
opens on a click, a wheel or swipe upwards, or ↓ / Page Down / Space / Enter. The mailbox
opens the letter (`#/letter`) without opening the door. `main.tsx` starts with the door
already open when the URL carries a route or `?inside`. While the gate isn't open,
`<html>` has the class `gated` and the scroller is `inert`.

### The sky (`sky/engine.ts`, `shapes.ts`, `Sky.tsx`)

- `createSky(canvas, shapes, seeds)` returns the engine: `setProgress(p)` (scroll position
  in chapters, fractional), `setPointer`, `setStage`, `kick()` (a short swell), `setGlow`,
  `resize`, `draw(time)`, `destroy`. Returns `null` without WebGL.
- A **shape** is a list of positions, colours and sizes, one per particle. The first
  `STAR_SHARE` of the particles are stars and never join a shape. Between two chapters each
  particle flies from its place in one shape to its place in the next, a little earlier or
  later than its neighbours; all of that is in the vertex shader, so the page only sends
  three numbers a frame.
- `shapes.ts` draws every shape once from a seeded random generator (`buildShapes`).
  `Sky.tsx` maps chapters to shapes (`SHAPE_OF`) and picks the particle count by screen
  size and CPU (16 000 / 26 000 / 38 000).
- `Sky.tsx` runs the **one** `requestAnimationFrame` loop: it reads the scroller's position,
  feeds both canvases, and hands their handles to `stage.ts` (`setSky`), where the few
  callers that set something off get them: `sky()?.kick()`, `fx()?.launch(…)`.
- **The stage**: `measureStage()` is the part of the viewport a chapter's centrepiece stands
  in (`cx`, `cy`, `unit`, `top`, `bottom`). The shapes are placed with it, and the same
  numbers are on `<html>` as `--stage-top`, `--stage-height` and `--unit`, so the DOM
  centrepieces and the particles line up at every size.

### The effects (`sky/fx.ts`)

One 2D canvas: the firefly (follows a fine pointer, wanders on touch), fireworks
(`launch({ x, y, color, style, onBurst })`, five burst styles; `styleFor(key)` gives a note
the same style every time), meteors (`meteor()`, `shower(n)`) and `sparkle()`. Frames fade
rather than clear while something is alight; once it has been quiet for a moment the
canvas is wiped, because an 8-bit fade never quite reaches black.

### The pages (`sky/Shell.tsx`, `sky/chapters/`)

- The scroller is a scroll-snap container; each chapter is a `<section>` of one viewport
  with its verb and line (from `content/chapters.ts`) bottom-left and its **stage** in the
  middle. A section that isn't on screen is `inert`.
- A stage component gets `{ on }` (`ChapterProps`): true while its chapter is the one on
  screen. Stages mount the first time their chapter is near and stay mounted. `Go` is
  lazy (the globe and the coastlines are a chunk of their own).
- State that follows `on` is adjusted during render (`if (!on && running) setRunning(null)`),
  not in an effect.
- Keyboard: ↑ ↓, Page Up / Down, Space, Home and End page through; keys typed into inputs,
  or inside `[data-keys]` (a game), are left alone.
- `markGot(id)` turns a chapter's tick gold: call it when the visitor has really done
  something there (shuffled a print, run a program, sent a note).
- `tip('text')` (from `bits.ts`) spreads pointer handlers that show a line beside the
  pointer; touch never shows it.

| Chapter | Stage | Notes |
| --- | --- | --- |
| `connect` | `Connect.tsx` | drawn cards from `profile.moments`; a click sends the top one to the back |
| `explore` | `Explore.tsx` | one film strip per project of the category, a title card per `story` section |
| `build` | `Build.tsx` | a CRT; one program per project; sized in container units (`cqw`) |
| `lead` | `Lead.tsx` | books; Shelf / Time sort with a FLIP slide (Web Animations API) |
| `keep` | `Keep.tsx` | polaroids on a string, two rows when narrow |
| `go` | `Go.tsx` | canvas-2D globe: land dots sampled from `geo/`, pins, drag with inertia, flags, a place card |
| `listen` | `Listen.tsx` | tracks → `lib/spotify.ts`; `Player` is the embed's host |
| `play` | `Play.tsx` | two boxes with the high score → `#/play/<game>` |
| `ask` | `Ask.tsx` | scripted answers; `lib/ninaChat.ts` when the AI is on |
| `leave` | `Leave.tsx` | notes as fireworks (`fx().launch`), the form |
| `end` | `End.tsx` | the like, the links, the credit |

### Overlays and routes (`sky/Over.tsx`)

The hash is the router: `#/project/<id>`, `#/about`, `#/privacy`, `#/letter`,
`#/play/hoops`, `#/play/flags`. `openRoute()` pushes one (so the browser's Back closes
it), `closeRoute()` goes back, or just drops the hash when the visit started on it, and
Escape closes. While an overlay is up the pages behind are `inert`; focus moves into the
overlay and returns to where it was on close. The project reader has the
story, count-up stats, a gallery with a lightbox, YouTube videos that load on a click
(`youtube-nocookie.com`) and previous / next within the category.

### Secrets (`Shell.tsx` → `Secrets`)

↑↑↓↓←→←→BA brings a meteor shower; every tick gold (the last page has none) brings "Make
a wish" and a smaller one.

## The arcade (Hoops, Flags), likes and the leaderboards

Two games, each with its own leaderboard. On the Play page they are two boxes; the game
itself opens in the overlay (`sky/Games.tsx`: the game beside its `Board`).

**Hoops** (`games/hoops/`)

- `engine.ts` is the game with no React in it: `new Hoops({ mood, reduced, emit, sound })`,
  then `start()`, `step(dt)` (fixed 1/120 s steps), `draw(ctx)` and `pointer()` / `key()`
  input on a 360×480 canvas. The ball flies in real 3D (gravity, a rim it can rattle on, a
  backboard to bank off, a cloth net); the court is drawn with a made-up perspective. A
  shot comes from the swipe: its length is the power, its direction the aim. Rules: a
  basket 2, a swish 3, three in a row and you're on fire (every basket ×2 until a miss);
  the third miss ends the round (`MISSES`). Levels (`LEVELS`, by baskets made) make the hoop
  slide, zigzag and bob. With reduced motion there's no confetti, flames, shake or jumping
  crowd.
- `Cabinet.tsx` is the cabinet round it: the loop, the score bar, the intro / paused /
  game-over cards and the name form. A round holds still while it's out of sight, the tab
  is hidden or the page loses focus, and resumes only on "keep playing". It has two looks;
  this site uses `window` (`desk` is the first site's compact widget).

**Flags** (`games/flags/`)

- `countries.ts`: the UN member states except Afghanistan, each with its English name, a
  `tier` (1: most people know the flag, 3: a real test) and its region; `LOOKALIKES` and
  `TWINS` (near copies, never offered together). The flags are flag-icons' 4:3 SVGs
  (`public/flags/`), loaded one at a time (`flagUrl.ts`). The Go page's flag row uses the
  same files.
- `quiz.ts` is the quiz with no React in it: 60 seconds of thinking time, 1 point a flag, 2
  once you're on fire (five in a row), a wrong answer costs 3 seconds.
- `FlagGame.tsx` is the game round it: the clock, the flag, the four names (keys 1–4) and
  the cards. The flag's `alt` is "Mystery flag 3" (naming it would give the answer away),
  and a polite live region says each answer.

**What they share** (`games/arcade/`): `Board.tsx` (a game's top 10, the world's or this
device's while not connected), `ScorePost.tsx` (the name form on a round's end card),
`ScoreLine.tsx` (the high-score line on a game box) and `usePageActive.ts`.

**The like** (the heart on the last page) and **the leaderboards** keep their state in `lib/`:

- `lib/stats.ts`: `useStats` (`likes`, each game's top score, `status`). `initLikes()`
  (called once by `App` when the door is open and the page is idle) runs `loadStats()`:
  one `ninaos_stats` request, and nothing at all when not connected.
- `lib/likes.ts`: `useLike` + `toggleLike()`: one like per browser, shown at once and undone
  if the database says no (`localStorage['ninaos-like-v1']`).
- `lib/arcade.ts`, per game: `startRound`, `postScore`, `loadBoard` / `useBoard`, the
  personal bests and this device's boards (`localStorage['ninaos-hoops-v1']`,
  `['ninaos-flags-v1']`), `useHeadline(game)`.
- `lib/names.ts`: what a name on a board may be, kept in step with the SQL.
- `supabase/likes-arcade.sql`: the tables, row level security and the four functions
  (`ninaos_stats`, `ninaos_like`, `ninaos_arcade_start`, `ninaos_arcade_submit`) that do
  every write and check it. Setup and upkeep: `docs/GUESTBOOK.md` → Likes and high scores.

The storage keys and the database objects are named `ninaos`. No database is connected
right now (`.env.production` is empty), so only the `localStorage` keys are in use.

## Shared helpers (reuse instead of re-implementing)

- `playSound(name)` is safe to call anywhere; it's a no-op while sound is off, and silent
  until the page's first user gesture (`unlockAudio()`).
- `useReducedMotion()`, `useIsMobile()`, `useFinePointer()` from `lib/useMedia.ts`.
- `<Pic src alt sizes focus?>` for every content photo (lazy, async, small copy in `srcset`).
- `vars({ '--x': 1 })` for CSS custom properties in a `style` attribute.
- `openProject(id, from)` opens the reader and turns the tick of the chapter it came from gold.

## Content

All personal content lives in `src/content/*.ts` and is typed in `src/content/types.ts`.
UI must never hard-code personal facts.

- **Chapters** (`chapters.ts`): the pages in order, each with `id`, `verb`, `line` and, for
  the four project pages, the `category` whose projects it shows. `door` is what the door
  says.
- **Categories** are Nina's own four: Explorations, Initiatives, Leadership, Long-Term
  Pursuits. A project's `categoryId` decides its page.
- **Projects** may have `subtitle`, `cover` (+ `coverAlt`, `coverFocus`), `role`, `stats`,
  `story` sections (with optional `image`), `gallery`, `videos` (YouTube ids) and `links`.
  `year` may be `''` and `sortDate` may be `0` (undated). Story `body` paragraphs are
  separated by `\n\n`.
- **Profile** has `superpower`, `intro` lines (the first is the Connect page's line),
  `moments` (the drawn cards), `languages` and `funFacts`. No age, origin, other names or
  photos: the site is anonymous on purpose (`docs/EDITING.md` → Keeping it anonymous).
- **Chat** questions may have `openProjectId` (opens that project; it wins over `openApp`)
  or `openApp`: `about` → About me, `projects` → the Explore page, `contact` → the letter.
- **Places** (`places.ts`) are the globe's pins: visited places, each with lat/lon,
  country codes, `greetings` and a `note` (the `home` kind exists, drawn as a heart, but no
  place uses it, on purpose). Use the derived `placeStats` and `placeCountries` rather than
  counting in the UI.
- **Map geometry**: `geo/world.ts` is generated by `node scripts/build-world-map.mjs` from
  Natural Earth via the `world-atlas` + `topojson-client` devDependencies (only the
  generator imports them). Re-run it after changing any projection constant
  (`world.BUILT_FOR` must equal `PROJECTION_KEY`). Import `geo/` only from lazy code.
- There are no photos. Where one would be, `<Drawn>` (`sky/Drawn.tsx`) paints a tile in the
  project's two `colors` with its `emoji`. A photo, were one added, would be WebP in
  `public/media/<project-id>/`, referenced as `media/<id>/<file>.webp` (relative, so the
  site works at any path: `base: './'`).

## The chat's AI

Typed messages on the Ask page that aren't one of the questions go to `api/chat.js`, a
Vercel Function (the site's only server code; plain JavaScript, type-checked through JSDoc
by `tsconfig.api.json`). `src/lib/ninaChat.ts` asks it once whether it's on (`GET
/api/chat` → `{ on }`, true once `ANTHROPIC_API_KEY` is set on Vercel), then posts the
conversation so far; it answers with 1–4 bubbles, which the page types out like any other
answer. Off (no key, the dev server without `.env.local`, a build with `VITE_CHAT=off`), the page
answers a typed message with the nearest written question, or a fallback line, and its
note says the answers are Nina's own words. The function turns away a post without the
site's own Origin, checks the conversation, counts the reply against the flood guards and
the site's daily cap in Supabase (`ninaos_chat_ticket`, `supabase/chat.sql`), then asks
Claude with a cached system prompt: `SITE_RULES` + `api/_facts.js` (the site's content as
text, generated from `src/content/` by
`scripts/chat-facts.mjs`, which `npm run build` runs first) + Nina's `PERSONA`. A reply
that carries a word from `CHAT_PRIVATE_WORDS` is withheld. In dev,
`vite.config.ts` serves the same function at `/api/chat`. Setup, costs and limits:
[CHAT.md](CHAT.md).

## Link previews

`index.html` writes its `og:` and `twitter:` addresses as `%SITE_URL%/…`. A small Vite
plugin (`siteUrl()` in `vite.config.ts`) replaces that with `VITE_SITE_URL` (the GitHub
Pages workflow sets it), or on Vercel with the project's production address
(`VERCEL_PROJECT_PRODUCTION_URL`), or with nothing.

## Two hosts

- **GitHub Pages** (`.github/workflows/pages.yml`): builds on every push to the default
  branch and force-pushes `dist/` as one commit to `gh-pages`. Static files only, so it
  builds with `VITE_CHAT=off` (`AI_BUILT_IN` in `lib/ninaChat.ts` is false: `/api/chat` is
  never asked) and `VITE_HOST="GitHub Pages"` (the host's name in the privacy note). The
  site lives in a sub-folder there, which is why every path is relative (`base: './'`).
- **Vercel**: the same build plus `api/chat.js`.

## Privacy

The site is static and keeps what it sends to others to a minimum. Keep these true, and
keep the privacy note (`PrivacyPage` in `sky/Over.tsx`) in step with them:

- **No tracking**: no analytics, ads or cookies. `localStorage` holds only the sound
  setting (`nina-sky-settings`), the gold ticks (`nina-sky-got`), the guestbook's local
  bits, each game's best and this device's board, and the like (a random id and the liked
  flag, sent only with a like).
- **Third parties only on a visitor's action**: no database is connected, so notes, likes
  and scores never leave the browser. (With one connected: Supabase when the Leave page
  comes up or a note is sent, when a game opens (its board), a round starts or a score or a
  like is sent, plus one request from `lib/stats.ts` for the like count and the high scores
  once the door is open.) Spotify's script and embed load on the first press of
  play; YouTube thumbnails (`i.ytimg.com`, no referrer) when a project with videos is
  opened, and the `youtube-nocookie.com` player only on play. Fonts and flags are the
  site's own files. Don't add a script, font, image or iframe from another origin that
  loads on its own.
- **Ask**: the question chips stay pre-written and send nothing anywhere. A typed message
  goes, with the chat so far, through the site's own Vercel Function to Anthropic's Claude;
  the function stores and logs none of it. The only thing kept is a count per day of the
  replies asked for.
- **Photos**: `scripts/resize-photos.py` strips EXIF / XMP / IPTC losslessly from every
  image in `public/`; the build strips `dist/` again (`scripts/strip-dist.mjs`).
- **Content**: anonymous. A first name only, no photos, no contact details, no names of
  schools, places, organisations or other people (see `docs/DESIGN.md` → Privacy and
  `docs/EDITING.md` → Keeping it anonymous).

## Quality bar

- `npm run build` (tsc + vite) and `npm run lint` (oxlint) must pass.
- No console errors. Clean up every listener, rAF, timer and observer on unmount.
- One animation loop (`Sky.tsx`). Animate only `transform` / `opacity` in CSS.
- Respect `prefers-reduced-motion`. Work without WebGL. Keyboard and screen-reader friendly.
- Check a phone size (390×844) as well as a desktop one: most visitors arrive on a phone.
