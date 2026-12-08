# ✏️ Editing NinaOS

Hi Nina! 👋 This is your guide to changing anything on your site: words, photos, projects,
chat answers, songs, links and even colors. Everything personal lives in
**`src/content/`**, so you never need to touch the app code. Edit a file, save it, and
the site updates.

**Contents**

1. [The editing loop (preview as you go)](#1-the-editing-loop)
2. [A tiny TypeScript survival kit](#2-a-tiny-typescript-survival-kit)
3. [Which file controls what](#3-which-file-controls-what)
4. [👋 `profile.ts`: you](#4--profilets-you)
5. [📁 `projects.ts`: categories and projects](#5--projectsts-categories-and-projects)
6. [💬 `chat.ts`: chat with Nina](#6--chatts-chat-with-nina)
7. [🎵 `music.ts`: the playlist](#7--musicts-the-playlist)
8. [📬 `links.ts`: contact links](#8--linksts-contact-links)
9. [📍 `places.ts`: your travel map](#9--placests-your-travel-map)
10. [📸 Photos in `public/media/`](#10--photos-in-publicmedia)
11. [🎨 Colors and moods in `tokens.css`](#11--colors-and-moods-in-tokenscss)
12. [🌍 Publishing your changes](#12--publishing-your-changes)
13. [🩹 When something breaks](#13--when-something-breaks)

---

## 1. The editing loop

**One time:** install [Node.js](https://nodejs.org/) (version 22 or newer), open a
terminal in the project folder and run:

```bash
npm install
```

**Every time you edit:**

1. Start the dev server:
   ```bash
   npm run dev
   ```
2. Open **http://localhost:5173/?skipboot**. The `?skipboot` part skips the boot animation.
3. Edit a file in `src/content/` and save. The page updates by itself in a second.
4. When you're happy, check that everything still builds:
   ```bash
   npm run lint
   npm run build
   ```
   If both finish without errors, GitHub will build it fine too. Then
   [publish](#12--publishing-your-changes).

**Looking at one app at a time:** the dev harness shows a single app on its own, which is
great for checking your edits quickly.

| URL (after `http://localhost:5173`) | Shows |
| --- | --- |
| `/?app=projects` | the Projects app in a desktop window |
| `/?app=projects&mobile=1` | the Projects app in the phone layout |
| `/?app=about&mood=night` | About Me in the night mood (`sunrise`, `sunset` or `night`) |
| `/?app=map&params=%7B%22place%22%3A%22busan%22%7D` | the Map app with one place's postcard open (swap `busan` for any place id) |
| `/?app=project&params=%7B%22projectId%22%3A%22sikao%22%7D` | one project window (swap `sikao` for any project id) |

Most of your friends will visit on their phones, so check your edits with `&mobile=1` too.
Your browser's device toolbar (F12 → the phone icon) makes it look like a real phone.

---

## 2. A tiny TypeScript survival kit

The content files are TypeScript, but you only need a few rules:

- **Text goes inside quotes:** `'like this'`.
- **Apostrophes inside text need a backslash:** `'I\'m Ja In'`. Without it, the `'` in
  `I'm` ends the text early and the file breaks. You can also wrap the text in double
  quotes instead: `"I'm Ja In"`.
- **Every item in a list ends with a comma,** including the last one (that's allowed and
  makes adding the next one easier).
- **`[ ]` is a list** and **`{ }` is one thing with named fields** (`title: 'SIKAO'`).
- **Numbers have no quotes:** `value: 4`, not `value: '4'`.
- **A `?` in `types.ts` means the field is optional.** Leave it out if you don't need it.
- **Emoji work everywhere.** 🔗
- Lines starting with `//`, or wrapped in `/* … */`, are comments. The site ignores them.

Your editor will underline mistakes in red. Hover over the red line to see what's wrong.
Every field is described in **`src/content/types.ts`** if you ever want the full list.

---

## 3. Which file controls what

| File | What's in it | Where it shows up |
| --- | --- | --- |
| `src/content/profile.ts` | your name, greeting, bio, intro, photos, fun facts, languages | greetings, About Me, Contact |
| `src/content/projects.ts` | your 4 categories and all your projects | Projects, project windows, chat buttons |
| `src/content/chat.ts` | the chat greeting, questions and your answers | Chat |
| `src/content/music.ts` | your playlist | Music |
| `src/content/links.ts` | Instagram, GitHub and other links | Contact |
| `src/content/places.ts` | your homes and the places you've been, with a postcard note for each ([section 9](#9--placests-your-travel-map)) | the map on the desktop, Map |
| `public/media/` | all photos | everywhere |
| `src/styles/tokens.css` | colors, moods, fonts, sizes | everywhere |
| `src/apps/hoops/engine.ts` (top of the file) | Hoops' rules: the misses a round allows (`MISSES`) and the levels (`LEVELS`: after how many baskets each starts, and how the hoop moves in it). The Hoops check in `supabase/likes-arcade.sql` allows up to 16 points a second: keep it above what the game can make | Hoops |
| `src/apps/flags/countries.ts` | the countries in the flag quiz: each one's English name and how well known its flag is (`tier` 1–3: a round starts with tier 1), the look-alike flags that make the later questions tricky, and the near-identical pairs never offered together. The flags themselves are `public/flags/<code>.svg` | Flags |
| `src/apps/flags/quiz.ts` (top of the file) | Flags' rules: the seconds of thinking time (`ROUND`), the seconds a wrong guess costs (`PENALTY`) and how many in a row make you "on fire" (`FIRE_AT`). Keep the Flags checks in `supabase/likes-arcade.sql` in step | Flags |

---

## 4. 👋 `profile.ts`: you

This is one `profile` object. Here is every field:

| Field | What it is | Example from your file |
| --- | --- | --- |
| `name` | the short name used in greetings ("hi, i'm …") | `'Nina'` |
| `fullName` | your full name, only on About and Contact | `'Nina (Ja In Won)'` |
| `aka` | your other names (optional) | `'Ja In, Ziyin or Nina'` |
| `age` | a **number**, no quotes | `19` |
| `tagline` | the one-liner under the greeting | `'19 · builder · dreamer'` |
| `origin` | where you're from (optional) | `'South Korea & China 🇰🇷🇨🇳'` |
| `superpower` | your signature line, shown big (optional) | `'to 🔗 connect, with my passion for change…'` |
| `intro` | short first-person intro lines, one string per line (optional) | `['Hello! I\'m Ja In…', …]` |
| `describedAs` | words people use to describe you | `['bright', 'talkative', 'brave', …]` |
| `bio` | your About Me paragraphs, **one string per paragraph** | |
| `currently` | little "currently" facts, each `{ label, value }` | `{ label: 'building', value: 'NinaOS (you are here!)' }` |
| `funFacts` | one string per fun fact | |
| `avatar` / `avatarAlt` | your round profile photo and its description (optional) | `'media/about/avatar.webp'` |
| `photos` | photos for About Me, each `{ src, alt, caption? }` (optional) | see below |
| `languages` | languages you speak (optional) | `['Korean', 'Chinese (Mandarin)', 'English']` |
| `location` | where you are now (optional, not set right now) | |
| `placeholder` | `true` while it's still draft copy (optional) | |

🎂 **On your birthday:** update `age` *and* the number in `tagline`. They're separate.

**Adding an About Me photo:** put the file in `public/media/about/`, then add one item to
`photos`:

```ts
    {
      src: 'media/about/h7.webp',
      alt: 'Describe what is in the photo for someone who cannot see it',
      caption: 'a short caption 💫',
    },
```

---

## 5. 📁 `projects.ts`: categories and projects

This file has two lists: `categories` (your four ways to 🔗 connect) and `projects`.

### 5.1 Categories

```ts
  {
    id: 'initiatives',          // projects point at this with categoryId
    label: 'Initiatives',       // the name people see
    emoji: '🚀',
    color: 'var(--lavender-500)', // tint for chips and folders
    blurb: 'Ideas I turned into action: …', // one line in your words (optional)
  },
```

The four ids are **`explorations`**, **`initiatives`**, **`leadership`** and **`pursuits`**.

- To **rename** a category, change its `label` but keep its `id`. Every project points at
  the `id`.
- To **add** a category, add another `{ … }` with a new `id`. For `color`, use one of the
  palette colors from `src/styles/tokens.css`, such as `var(--coral-400)`,
  `var(--lavender-500)`, `var(--mint-400)`, `var(--butter-400)`, `var(--peach-400)`,
  `var(--sky-300)` or `var(--pink-300)`.

### 5.2 Anatomy of a project

Here is a complete project with every field. Copy it as a starting point. The `//`
comments are notes for you, and you can delete them.

```ts
  {
    id: 'my-new-project',          // lowercase-with-dashes, unique. Also the photo folder name.
    title: 'My New Project',
    subtitle: 'what it is · my role', // optional small line under the title
    year: '2026',                  // what people see: '2026', '2025 – 2026', 'Since Grade 6', or ''
    sortDate: 202603,              // YYYYMM as a number, only used for ordering. 0 = undated.
    categoryId: 'initiatives',     // explorations | initiatives | leadership | pursuits
    emoji: '🌱',
    colors: ['#FFE1D2', '#D6C8FF'], // two colors for the dreamy cover drawn when there's no photo
    cover: 'media/my-new-project/cover.webp', // optional
    coverAlt: 'Describe the cover photo for someone who cannot see it',
    summary: 'One sentence that makes people want to click.',
    role: 'Founder',               // optional
    stats: [                       // optional: big numbers that count up
      { label: 'people at the first workshop', value: 40 },
    ],
    story: [                       // the sections of the story, top to bottom
      {
        heading: 'How it started',
        body: 'First paragraph.\n\nSecond paragraph.',
        image: 'media/my-new-project/g1.webp', // optional
        imageAlt: 'What the photo shows',
      },
    ],
    gallery: [                     // optional: photos that open in a lightbox
      { src: 'media/my-new-project/g1.webp', alt: 'What the photo shows', caption: 'optional caption' },
    ],
    videos: [                      // optional: YouTube only
      { youtubeId: 'abcDEF12345', title: 'Recap video' },
    ],
    links: [                       // optional: buttons to anything else
      { label: 'Read the final report', href: 'https://example.com/report' },
    ],
    tags: ['workshop', 'community'],
    featured: true,                // optional: big tile, shown first
    placeholder: true,             // optional: marks it as a draft. Delete when it's real.
  },
```

**Required fields:** `id`, `title`, `year`, `sortDate`, `categoryId`, `emoji`, `colors`,
`summary`, `story` (it can be `[]`) and `tags` (also allowed to be `[]`). Everything else is
optional.

### 5.3 Adding a project, step by step

1. **Pick an id.** Use lowercase words joined by dashes, like `water-hub-2026`. It must be
   different from every other project id.
2. **Add photos.** Make a folder `public/media/<your-id>/` and put your photos in it, for
   example `cover.webp`, `g1.webp` and `g2.webp`. See [Photos](#10--photos-in-publicmedia).
3. **Copy the template** above into the `projects` list, between two existing projects
   (after one project's closing `},`). The order in the file is the order in the app.
4. **Fill it in**, then delete the fields you don't need.
5. **Check it:** open `/?skipboot`, find it in Projects and open it. You can also go
   straight to `/?app=project&params=%7B%22projectId%22%3A%22<your-id>%22%7D`. Check the
   phone layout too (`&mobile=1`).

### 5.4 Dates: `year` vs `sortDate`

- **`year`** is the text people see. Leave it `''` if you'd rather not show a date.
- **`sortDate`** is a number like `202409` (that's September 2024). It's only used to put
  projects in order, where bigger numbers are more recent. Use `0` for "undated", and those
  projects land in an **"along the way"** group instead of getting a fake date.

You can keep a rough `sortDate` for ordering while `year` stays empty. Several imported
projects do exactly that.

### 5.5 Featured projects

`featured: true` gives a project a big tile and puts it first. Right now Cross-Generational
Connection, SIKAO, Set-Up Sensei, Human Libraries and Dance are featured. Keep it to a
handful (about 4–6) so they stay special. To un-feature one, delete its `featured: true,` line.

### 5.6 Stats (the numbers that count up)

```ts
    stats: [
      { label: 'water pumps for Kachorwa', value: 4 },
      { label: 'won at the Lighthouse Pitch', value: 10000, prefix: '£' },
      { label: 'documentary workshop in rural China', value: 2, suffix: ' days' },
    ],
```

- `value` must be a plain number with no commas or quotes. `10000` shows up as **10,000**.
- `prefix` goes before the number (`'£'`, `'$'`, `'#'`) and `suffix` goes after it
  (`'+'`, `'%'`, `' days'`; note the space in `' days'`).
- The `label` is read right after the number ("4 water pumps for Kachorwa"), so write it
  as the rest of the sentence.
- Two to four stats look best.

### 5.7 Story sections

Each section is `{ heading, body, image?, imageAlt? }`, shown top to bottom.

- Separate paragraphs inside `body` with **`\n\n`**:
  ```ts
  body: 'Roots is a documentary I self-directed and edited.\n\nI went all the way back to Zibo…',
  ```
- A section's `image` is optional. When you add one, always add `imageAlt` too.

### 5.8 Gallery

A list of `{ src, alt, caption? }`. These photos open in a lightbox. Up to about 8 per
project keeps things fast. The `alt` text describes the photo, and the `caption` is your
little comment underneath.

### 5.9 Videos (YouTube)

```ts
    videos: [
      { youtubeId: 'KWCPm5Gl9iE', title: 'Current situation in Kachorwa (filmed by Aman\'s parents)' },
    ],
```

**Finding the YouTube id:** it's the 11-character code in the video link.

| Link | id |
| --- | --- |
| `https://www.youtube.com/watch?v=KWCPm5Gl9iE` | `KWCPm5Gl9iE` |
| `https://youtu.be/KWCPm5Gl9iE?si=xyz` | `KWCPm5Gl9iE` (stop before the `?`) |
| `https://www.youtube.com/shorts/KWCPm5Gl9iE` | `KWCPm5Gl9iE` |

The site shows a thumbnail first and only loads YouTube's player when someone taps it, so
pages stay fast and private.

**Google Drive videos aren't YouTube**, so they go in `links` instead. Make sure the Drive
file is shared as **"Anyone with the link → Viewer"**, or your friends will hit a
"request access" page.

### 5.10 Links

```ts
    links: [
      { label: 'GoMakeADifference project page', href: 'https://www.gomakeadifference.global/…' },
    ],
```

Always use the full address, starting with `https://`. The same Drive sharing rule from
above applies to Google Docs and PDFs.

### 5.11 The `placeholder` flag

`placeholder: true` means "this is draft content, not the real thing yet". The site may show
a subtle draft marker on it. When the real words and photos are in, delete the line.
Profiles, songs and contact links have the same flag.

### 5.12 Reordering, hiding and removing

- **Reorder:** cut a whole project, from its `{` to its `},`, and paste it somewhere else in
  the list.
- **Remove:** delete the whole block, from `{` to `},`. Then search `chat.ts` for its id. If
  a chat answer has `openProjectId: '<that id>'`, change or delete that line, or the button
  will have nothing to open.
- **Hide for now:** there's no hide switch, but you can move the block into a comment
  (`/* … */`) so it's easy to bring back.

**Project ids right now:** `cross-generational-connection`, `amnesty-headshave`, `sikao`,
`set-up-sensei`, `human-libraries`, `anti-racism-council`, `east-asia-regional-leader`,
`symposium`, `korean-language-teaching`, `student-disciplinary-board`, `dance`,
`basketball`, `rural-factory-workshops`, `robotics`, `chinese-poetry` and `band`.

---

## 6. 💬 `chat.ts`: chat with Nina

```ts
export const chat: ChatScript = {
  greeting: ['hiii 👋', 'i\'m nina! tap a question and i\'ll answer 💬'],
  questions: [ … ],
}
```

> 🤖 Typed messages that aren't one of these questions get a reply from an AI version of you,
> made from your personality prompt (`api/_persona.js`) and everything the site says. Setup and
> how to change its personality: [CHAT.md](CHAT.md). After changing any content, run
> `npm run build` and commit `api/_facts.js` too, so the AI knows what's new.

- **`greeting`**: the bubbles you send when someone opens the chat. Each string is one bubble.
- **`questions`**: what visitors can tap. Each one looks like this:

```ts
    {
      id: 'proudest',                 // unique, lowercase-with-dashes
      q: 'what are you proudest of?', // what the visitor taps
      a: [                            // your reply: one string = one chat bubble
        'ooh hard to pick one, but sikao is way up there 💧',
        'aman jayswal and i co-founded it to fight water poverty…',
      ],
      openProjectId: 'sikao',         // optional: offers a button that opens this project
      openLabel: 'open sikao',        // the text on that button
    },
```

**The optional button** after an answer can open a project or an app:

- `openProjectId: '<project id>'` opens that project's window. Use an id from the
  [list above](#512-reordering-hiding-and-removing). If you set both, `openProjectId` wins
  over `openApp`.
- `openApp: '<app id>'` opens an app. The app ids are `projects`, `about`, `chat`, `music`,
  `guestbook`, `contact`, `trash` and `welcome` (the hello card).
- `openLabel` is the button text, like `'open about me'`.

**Voice tips:** write like you're texting a friend. Lowercase is fine, keep bubbles short,
and use at most one emoji per bubble. Three bubbles per answer feels natural.

<details>
<summary>🤫 Spoiler for Nina only: chat and the secrets</summary>

One of the 7 secrets ("chatterbox") is found by asking **every** question in the chat.
Adding questions makes that secret take a few more taps, and removing them makes it
quicker. Both are totally fine. The `secret` question hints at another one (the
konami code).

</details>

---

## 7. 🎵 `music.ts`: the playlist

```ts
export const playlist: Playlist = {
  name: "nina's dance floor",
  description: "songs i've taught, choreographed & performed 💃",
  url: 'https://open.spotify.com/playlist/…', // optional: link to a full playlist
  tracks: [ … ],
}
```

Each song in `tracks`:

```ts
    {
      title: 'Lovesick Girls',
      artist: 'BLACKPINK',
      note: 'the song i taught my very first k-pop dance club, in 9th grade in qingdao', // optional
      url: listen('Lovesick Girls BLACKPINK'), // optional "listen" link
      spotifyId: '0abcDEFghiJKLmnoPQRst1',      // optional (example id): shows Spotify's player
      cover: 'media/music/lovesick-girls.webp', // optional (example path): otherwise a vinyl label is drawn
      colors: ['#ffb3d1', '#2a1842'],           // two colors for that vinyl label
    },
```

- **`listen('…')`** is a little helper at the top of the file. It turns words into a
  YouTube search link. You can also paste any full link: `url: 'https://…'`.
- **`colors`** is required. It's two colors for the generated vinyl label (and the vibe
  of the player). Pick any hex colors you like.
- **`note`** is why you love the song. Lowercase and short, like the others.
- **`cover`** is optional. If you add one, put the image in a folder like
  `public/media/music/` (square photos look best).

### Finding a Spotify track id

1. In Spotify, find the song → **⋯** (or right-click on a computer) → **Share** →
   **Copy Song Link**.
2. You get a link like
   `https://open.spotify.com/track/0abcDEFghiJKLmnoPQRst1?si=8d2f…`
3. The id is the part **between `/track/` and `?`**: `0abcDEFghiJKLmnoPQRst1` (22
   characters).
4. Add it as `spotifyId: '0abcDEFghiJKLmnoPQRst1',` to that song.

Friends who aren't logged in to Spotify usually hear a 30-second preview in the player.
Keep the `url` too, so there's always a full "listen" link.

---

## 8. 📬 `links.ts`: contact links

```ts
  {
    id: 'instagram',      // unique
    label: 'Instagram',
    handle: '@ninaa123942', // shown under the label
    href: 'https://www.instagram.com/ninaa123942/',
    emoji: '📸',
  },
```

- **Add a link:** copy one block and change it. Some examples:
  - LinkedIn: `href: 'https://www.linkedin.com/in/<you>/'`
  - Email: `href: 'mailto:you@example.com'` with `handle: 'you@example.com'`
- **Remove a link:** delete its block.
- 🔒 **Think before adding an email or phone number.** Anything on the site is public, and
  bots collect email addresses. Your old site's email and phone were left out on purpose.
  The guestbook and Instagram are friendlier ways for people to say hi.

---

## 9. 📍 `places.ts`: your travel map

Your places show up twice: on the glass globe slowly turning in the middle of the desktop
(on its own, like part of the wallpaper: clicking it opens the map), and in the **Map** app (on
phones it's on the home screen), which also has the title and the numbers. Your two homes are glowing hearts ♥,
everywhere else is a twinkling star ✦, and a little flight arc links every place to the
home it's closest to 🔗. Hovering a pin says hello in the local language, and clicking it
opens a postcard.

### Adding a place to your map

1. Open **`src/content/places.ts`** and find the section for that country (they're marked
   `// ── Japan 🇯🇵 ──` and so on).
2. Copy one block (from `{` to `},`), paste it right below, and change it:

   ```ts
     {
       id: 'kyoto',              // short, unique, lowercase-with-dashes
       name: 'Kyoto',            // in English
       local: '京都',             // in the local script (leave the line out if it's the same)
       country: 'Japan',
       countryCodes: ['JP'],     // the two-letter code (see COUNTRIES near the top)
       kind: 'visited',          // or 'home' for a heart ♥
       lat: 35.01,               // right-click the spot in Google Maps and copy the
       lon: 135.77,              // two numbers (latitude first; west and south are negative)
       emoji: '⛩️',              // shown on the stamp and in the list
       greetings: [HELLO.ja],    // how people say hello there (see HELLO near the top)
       note: '',                 // your postcard note, see below
     },
   ```
3. Save. The pin, its flight arc, the stats ("15 countries · 39 places") and the country
   chips all update by themselves.
4. Check it at `http://localhost:5173/?app=map` (click the country's chip to zoom in) and
   at `/?app=map&mobile=1`.

**A new country?** Add it to `COUNTRIES` too (its code, English name, its name in its own
language, and the continent) and the filter gets a chip for it. If the language is new,
add a hello to `HELLO`, e.g. `es: { text: 'Hola', language: 'Spanish', lang: 'es' }` (add
`romanized` when the script isn't Latin letters). The map draws its own little flags for
the countries on it today; a new country gets a soft card with its two letters until a
flag is drawn for it in `src/apps/map/Flag.tsx`.

**A whole region** (like Gansu): put one pin near its middle and add `approx: true`. The
postcard then shows `≈` before the coordinates.

### Writing your postcards ✏️

Every place has `note: ''`, empty on purpose: the notes are yours to write. Put a line or
two between the quotes and it appears in your handwriting on the postcard's ruled lines
(`\n` starts a new line). Until you do, the postcard shows a handwritten "wish you were
here", so it never looks unfinished.

- **A photo:** put it in `public/media/` (for example `public/media/places/kyoto.webp`, see
  [Photos](#10--photos-in-publicmedia)) and add `photo: 'media/places/kyoto.webp'` plus a
  `photoAlt` describing it. It becomes the "greetings from" side of the postcard (if a crop
  cuts off a face, `photoFocus: '50% 75%'` moves the crop: across, then down). Without a
  photo, that side is a dreamy picture made from the place's emoji and country colours.
- **Projects that happened there:** `relatedProjects: ['dance', 'basketball']` (project ids
  from `projects.ts`) adds chips to the postcard that open those projects. Only add a project
  to the place where it really happened.

### Good to know

- Places that are very close together (Kobe and Osaka, Strasbourg and the border) are gently
  nudged apart while the map is small, with a thin thread back to their real spot, and sit at
  their real spots once you zoom in. Nothing to do.
- The desktop globe picks up a new place by itself too (its pin and flight arc), and starts
  out facing your homes (turned a little west, so Europe shows on its edge). It needs WebGL;
  without it the desktop shows a flat see-through map instead, with the same pins.
- Don't edit `src/apps/map/world.ts` by hand: it's the world's coastlines, generated by a
  script (see `docs/ARCHITECTURE.md`).

---

## 10. 📸 Photos in `public/media/`

### Where they go

```
public/media/
  about/                  ← About Me photos + avatar
  sikao/                  ← one folder per project, named exactly like the project id
    cover.webp
    g1.webp
    g2.webp
```

### How to point at them

Write the path **starting at `media/`**: no `public/` and **no slash at the start**.

```ts
cover: 'media/sikao/cover.webp',   // ✅
cover: '/media/sikao/cover.webp',  // ❌ the leading slash breaks in a sub-folder
cover: 'public/media/sikao/cover.webp', // ❌
```

Why: paths stay relative to wherever the site lives (the top of `jainwonpersonalwebsite.vercel.app/`), so
it keeps working if it ever moves into a sub-folder. A leading `/` breaks there.

### File names

- **lowercase, no spaces**: `cover.webp`, `g1.webp`, `team-photo.webp`.
- ⚠️ **Capital letters count online.** `Cover.WEBP` and `cover.webp` are the same file on
  your laptop, but *different* files on the live site. If a photo works locally but is
  missing on the live site, check the capitals first.

### Size and format

- **WebP** is the best choice because it's small and sharp. JPG and PNG work too.
- Make the **long side about 1600px** for covers and about **1200–1400px** for gallery
  photos, and aim for **under ~250 KB** per photo.
- Easiest converter: **[squoosh.app](https://squoosh.app)** (free, in your browser). Drop
  in a photo, pick **WebP**, set quality to about **75–80**, resize to 1600px, then
  download.

### Small copies for thumbnails

After adding or replacing photos, run **`python3 scripts/resize-photos.py`** (it needs
Pillow: `pip install pillow`) and commit what it makes. It saves a small 640px copy next to
each WebP photo (`cover.webp` → `cover-640.webp`) and updates
`src/components/photoWidths.ts`, so project tiles, gallery thumbnails and the dock load the
small copy instead of the big photo. Don't edit or rename the `-640` files yourself. If you
skip this step (say, you uploaded from your phone), nothing breaks: new photos just load at
full size until you run it. One catch: a photo you *replaced* under the same name keeps its
old small copy in thumbnails until you run the script.

### Alt text (always!)

Every photo needs an `alt` (or `coverAlt` / `imageAlt` / `avatarAlt`) that describes what's
in it for people using screen readers, for example *"Nina handing out paper surveys to
young women seated at desks in a crowded yellow classroom"*. Say what's in the picture.
Don't start with "image of".

### Privacy check before you upload

Look for phone numbers, emails, addresses, license plates, other people's private messages
and close-ups of kids' faces. The import of your old site skipped photos like these on
purpose, and it's a good habit to keep. 💛

### The link preview image

When someone shares your link in a group chat, the preview picture is **`public/og.jpg`**
(set by the `og:image` and `twitter:image` tags in `index.html`). Make it a **1200 × 630 px**
JPEG, maybe a photo or a screenshot of NinaOS you love, and keep the file name `og.jpg`.
Keep it **small, ideally under ~150 KB and never over 300 KB**, because some chat apps
(WhatsApp, for one) drop preview pictures that are too big. Saving as JPEG at quality
80–85 is plenty. Chat apps remember previews for a while, so a new picture can take a
day or so to show up.

Next to it, **`public/og.mp4`** is the link preview video (the `og:video` tags): a 14-second,
silent, looping 1200 × 630 MP4 tour of NinaOS whose first frame is the same picture. Only some
apps play it; everywhere else the picture shows. If you replace it, keep it small (around
1–2 MB), H.264, without sound, and start it on the same picture as `og.jpg`.

---

## 11. 🎨 Colors and moods in `tokens.css`

All colors live in **`src/styles/tokens.css`**. **Only change the values. Never rename the
`--names`**, because the app code uses them.

### The raw palette (top of the file)

```css
--lavender-200: #e9e1ff;
--peach-200: #ffe1d2;
--butter-200: #fff4c7;
--coral-500: #ff6b5b;
--plum-800: #3b2559;
/* … */
```

These are your crayons. Change one and everything that uses it updates.

### The moods

| Block | Mood |
| --- | --- |
| `:root { … }` | ☀️ **sunrise**, the default. Every token is defined here. |
| `:root[data-mood='sunset'] { … }` | 🌇 **sunset**. It only overrides some tokens and borrows the rest from sunrise. |
| `:root[data-mood='night'] { … }` | 🌙 **night**, the dark mode. |

Inside each mood, the **semantic** tokens decide what each color is *for*:

| Token | Used for |
| --- | --- |
| `--ink`, `--ink-2`, `--ink-3` | main text, secondary text, small captions |
| `--accent` | the brave coral pop: main buttons, highlights, the cursor's hover glow |
| `--accent-ink` | coral-colored *text* (it must stay readable) |
| `--on-accent` | text on top of accent buttons |
| `--surface`, `--surface-strong` | frosted window glass and cards on top of it |
| `--bg`, `--bg-grad` | the page background behind the wallpaper |
| `--wp-a` … `--wp-e` | the WebGL wallpaper blob colors (**hex only**, like `#ffd9c7`, no `var(…)`) |

**Example:** to make night mood's accent pinker, change
`--accent: #ff7d6e;` inside the night block to something like `--accent: #ff8fb8;`.

✅ **Check contrast** whenever you change `--ink`, `--accent-ink` or `--on-accent`: text
needs a contrast ratio of at least **4.5 : 1** against its background. Paste both colors into
[WebAIM's contrast checker](https://webaim.org/resources/contrastchecker/).

The **default mood** for first-time visitors is `sunrise` (set in `src/os/settings.ts`).
After that, each visitor's own choice is remembered on their device.

---

## 12. 🌍 Publishing your changes

The site rebuilds and goes live by itself (on Vercel) whenever **`main`** changes on
GitHub. More in the [README](../README.md#-deploying-vercel).

### From your computer

With the terminal:

```bash
git add -A
git commit -m "add my new project"
git push
```

Or with **GitHub Desktop**: write a summary, click **Commit**, then **Push origin**.

### From your phone or any browser (no laptop needed!)

On a phone, if you don't see the ✏️ pencil, switch your browser to **Desktop site**.

- **Edit text:** on github.com, open the file (for example `src/content/profile.ts`) → tap
  the ✏️ pencil → make your change → **Commit changes…** → commit to the default branch.
- **Add photos:** open the folder (for example `public/media/sikao/`) → **Add file** →
  **Upload files** → pick your photos → **Commit changes**. On a computer you can drag a
  whole folder in.

### Then

1. A minute or two later it's live at **https://jainwonpersonalwebsite.vercel.app/** (vercel.com →
   the project → **Deployments** shows each build).
2. GitHub's **Actions** tab shows a run of **Check NinaOS**: the same lint and build.
   A yellow ⚠ on the run lists photos that still carry hidden metadata in the repo (see
   the photo script above).
3. Still seeing the old version? Hard-refresh (Ctrl/Cmd + Shift + R), or pull to refresh
   on a phone.

💡 If a build fails, **nothing breaks**. The live site keeps the last version that worked
until a fixed version builds.

---

## 13. 🩹 When something breaks

| What you see | What's probably wrong | Fix |
| --- | --- | --- |
| Red error screen or a blank page in `npm run dev` | a missing comma, quote or bracket | The error names the file and line. Look just *before* that spot, too. |
| `Unterminated string literal` | an apostrophe inside `'…'` | Write `\'` (`'I\'m'`), or use double quotes. |
| `Property 'summary' is missing` | a required field was deleted | Add it back (see [required fields](#52-anatomy-of-a-project)). |
| A photo doesn't show | wrong path, leading `/`, `public/` in the path, or capital letters | Path should be `media/<folder>/<file>.webp`, all lowercase. |
| A project is missing from its category | `categoryId` typo | It must exactly match a category `id`. |
| A chat button does nothing | `openProjectId` doesn't match a project id | Fix the id (they're case-sensitive). |
| Actions run failed at **Lint** or **Build** | same as the above, caught by GitHub | Run `npm run lint` and `npm run build` locally to see the error, fix it, push again. |
| A YouTube video says "unavailable" | the video is private, or embedding is turned off | On YouTube, make it Public or Unlisted and allow embedding. |
| A Drive link asks for access | the file isn't shared publicly | In Drive: **Share → General access → Anyone with the link**. |

Stuck? The words in every red error are search-friendly, so copy them into a search
engine. You've got this. 🔗
