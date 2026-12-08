# ✏️ Editing your site

Hi Nina! 👋 This is your guide to changing anything on your site: words, photos, projects,
chat answers, songs, places and links. Everything personal lives in
**`src/content/`**, so you never need to touch the page code. Edit a file, save it, and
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
11. [🚪 `chapters.ts`: the pages, their words and the door](#11--chaptersts-the-pages-their-words-and-the-door)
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
2. Open **http://localhost:5173/?inside**. The `?inside` part starts you past the door.
3. Edit a file in `src/content/` and save. The page updates by itself in a second.
4. When you're happy, check that everything still builds:
   ```bash
   npm run lint
   npm run build
   ```
   If both finish without errors, GitHub will build it fine too. Then
   [publish](#12--publishing-your-changes).

**Going straight to one thing:** these addresses open something over the sky, which is
great for checking your edits quickly (they work on the live site too).

| URL (after `http://localhost:5173`) | Shows |
| --- | --- |
| `/?inside` | the pages, without the door |
| `/#/project/sikao` | one project to read (swap `sikao` for any project id) |
| `/#/about` | About me |
| `/#/letter` | the letter in the door's mailbox |
| `/#/play/hoops` · `/#/play/flags` | a game |

Most of your friends will visit on their phones, so check your edits at phone size too.
Your browser's device toolbar (F12 → the phone icon) makes it look like a real phone.

On your own computer the guestbook, the likes and the high scores stay on your device:
nothing you try there reaches the real site.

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
| `src/content/chapters.ts` | the pages in order: each one's big word and its line; what the door says ([section 11](#11--chaptersts-the-pages-their-words-and-the-door)) | every page, the door |
| `src/content/profile.ts` | your name, bio, intro, photos, fun facts, languages | the Connect page (your prints and its line), About me, the letter |
| `src/content/projects.ts` | your 4 categories and all your projects | Explore, Build, Lead, Keep; each project's story |
| `src/content/chat.ts` | the chat greeting, questions and your answers | Ask |
| `src/content/music.ts` | your songs | Listen |
| `src/content/links.ts` | Instagram, GitHub and other links | the last page, the letter, the privacy note |
| `src/content/places.ts` | your homes and the places you've been, with a note for each ([section 9](#9--placests-your-travel-map)) | Go (the globe) |
| `public/media/` | all photos | everywhere |
| `src/games/hoops/engine.ts` (top of the file) | Hoops' rules: the misses a round allows (`MISSES`) and the levels (`LEVELS`: after how many baskets each starts, and how the hoop moves in it). The Hoops check in `supabase/likes-arcade.sql` allows up to 16 points a second: keep it above what the game can make | Hoops |
| `src/games/flags/countries.ts` | the countries in the flag quiz: each one's English name and how well known its flag is (`tier` 1–3: a round starts with tier 1), the look-alike flags that make the later questions tricky, and the near-identical pairs never offered together. The flags themselves are `public/flags/<code>.svg` | Flags |
| `src/games/flags/quiz.ts` (top of the file) | Flags' rules: the seconds of thinking time (`ROUND`), the seconds a wrong guess costs (`PENALTY`) and how many in a row make you "on fire" (`FIRE_AT`). Keep the Flags checks in `supabase/likes-arcade.sql` in step | Flags |

---

## 4. 👋 `profile.ts`: you

This is one `profile` object. Here is every field:

| Field | What it is | Example from your file |
| --- | --- | --- |
| `name` | your short name: the door's brass plate, the corner of every page, the letter's signature | `'Nina'` |
| `fullName` | your full name, only on About me and the last page | `'Nina (Ja In Won)'` |
| `aka` | your other names (optional) | `'Ja In, Ziyin or Nina'` |
| `age` | a **number**, no quotes (not shown on this site) | `19` |
| `tagline` | a one-liner about you (not shown on the pages; the chat's AI knows it) | `'19 · builder · dreamer'` |
| `origin` | where you're from (optional) | `'South Korea & China 🇰🇷🇨🇳'` |
| `superpower` | your signature line: big on About me, and in the letter (optional) | `'to 🔗 connect, with my passion for change…'` |
| `intro` | short first-person intro lines, one string per line. **The first one is the line on the Connect page**; all of them open the letter (optional) | `['Hello! I\'m Ja In…', …]` |
| `describedAs` | words people use to describe you | `['bright', 'talkative', 'brave', …]` |
| `bio` | your About Me paragraphs, **one string per paragraph** | |
| `currently` | little "currently" facts, each `{ label, value }` (the chat's AI knows them) | `{ label: 'building', value: 'this little sky (you are here!)' }` |
| `funFacts` | one string per fun fact | |
| `avatar` / `avatarAlt` | your round profile photo and its description (optional) | `'media/about/avatar.webp'` |
| `photos` | your photos, each `{ src, alt, caption? }`: **the pile of prints on the Connect page**, and About me (optional) | see below |
| `languages` | languages you speak (optional) | `['Korean', 'Chinese (Mandarin)', 'English']` |
| `location` | where you are now (optional, not set right now) | |
| `placeholder` | `true` while it's still draft copy (optional) | |

🎂 **On your birthday:** update `age` *and* the number in `tagline`. They're separate.

**Adding a photo of you:** put the file in `public/media/about/`, then add one item to
`photos` (the first one is on top of the pile; the caption is the handwriting under a print):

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

**A project's category decides its page, and what it looks like there:**

| `categoryId` | Page | Each project is… |
| --- | --- | --- |
| `explorations` | **Explore** | a strip of film made of every photo it has (cover, story photos, gallery) |
| `initiatives` | **Build** | a program on the old monitor: run it and the screen shows its cover, `role`, `year` and first three `stats` |
| `leadership` | **Lead** | a book on the shelf (its `colors` are the cloth; its `title` and `emoji` are on the spine) |
| `pursuits` | **Keep** | a polaroid of its cover on the string |

Whatever it looks like on its page, clicking it opens the same thing: the project to read.

### 5.1 Categories

```ts
  {
    id: 'initiatives',          // projects point at this with categoryId
    label: 'Initiatives',       // the name people see
    emoji: '🚀',
    color: 'var(--lavender-500)', // not shown on this site (the first one tinted with it)
    blurb: 'Ideas I turned into action: …', // one line in your words (optional)
  },
```

The four ids are **`explorations`**, **`initiatives`**, **`leadership`** and **`pursuits`**.

- To **rename** a category, change its `label` (shown above a project's title when it's
  open) but keep its `id`. Every project, and its page in `chapters.ts`, points at the `id`.
- The big word on a category's page (Explore, Build …) isn't the label: it's in
  `chapters.ts` ([section 11](#11--chaptersts-the-pages-their-words-and-the-door)).
- A **fifth category** would need a page of its own with something new standing in the
  middle of it, and that is code. It's much easier to put a new project in one of the four.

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
    colors: ['#FFE1D2', '#D6C8FF'], // two colors: the book's cloth on Lead, the program's icon on Build, the picture when there's no photo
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
    featured: true,                // optional: not used on this site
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
   (after one project's closing `},`). The order in the file is the order on its page.
4. **Fill it in**, then delete the fields you don't need.
5. **Check it:** open `/?inside`, scroll to its page and open it. You can also go
   straight to `/#/project/<your-id>`. Check it at phone size too.

**How many fit?** The pages were drawn around what's there now: two films, two programs,
six books, six polaroids. One or two more on a page is fine (the shelf gets a little
tighter, the string a little longer); if a page starts to look crowded on a phone, that's
the sign it's full.

### 5.4 Dates: `year` vs `sortDate`

- **`year`** is the text people see. Leave it `''` if you'd rather not show a date.
- **`sortDate`** is a number like `202409` (that's September 2024). It's only used to put
  projects in order, where bigger numbers are more recent. Use `0` for "undated", and those
  projects land in an **"along the way"** group instead of getting a fake date.

You can keep a rough `sortDate` for ordering while `year` stays empty. Several imported
projects do exactly that.

### 5.5 Featured projects

`featured: true` did something on the first site (a big tile). Here every project on a page
is the same size, so the line does nothing: leave it or delete it.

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
- Two to four stats look best. The monitor on the Build page shows the first three; the
  story shows them all.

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

`placeholder: true` means "this is draft content, not the real thing yet". It's a note to
yourself: the site shows the project either way. When the real words and photos are in,
delete the line. Profiles, songs and contact links have the same flag.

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

- **`greeting`**: the bubbles you send when someone reaches the Ask page. Each string is one bubble.
- **`questions`**: what visitors can tap. Four show at a time, in the order of the file; as
  one is asked, the next one takes its place. Each one looks like this:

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

**The optional button** after an answer can open a project, or take the visitor somewhere:

- `openProjectId: '<project id>'` opens that project to read. Use an id from the
  [list above](#512-reordering-hiding-and-removing). If you set both, `openProjectId` wins
  over `openApp`.
- `openApp: 'about'` opens About me, `openApp: 'projects'` scrolls to the Explore page and
  `openApp: 'contact'` opens your letter. (The name is left from the first site, where
  these were apps. Any other value shows no button.)
- `openLabel` is the button text, like `'open about me'`. Without it there's no button.

**Voice tips:** write like you're texting a friend. Lowercase is fine, keep bubbles short,
and use at most one emoji per bubble. Three bubbles per answer feels natural.

<details>
<summary>🤫 Spoiler for Nina only: the secrets</summary>

The site has two: the konami code (↑ ↑ ↓ ↓ ← → ← → B A on a keyboard) brings a meteor
shower, and turning every tick in the corner gold brings "Make a wish". The `secret`
question in the chat gives the first one away, so keep the two in step if you change it.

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
      spotifyId: '0abcDEFghiJKLmnoPQRst1',      // (example id) plays the song through Spotify. No id = not on the page
      cover: 'media/music/lovesick-girls.webp', // optional (example path)
      colors: ['#ffb3d1', '#2a1842'],           // two colors that go with the song
    },
```

- **`listen('…')`** is a little helper at the top of the file. It turns words into a
  YouTube search link. You can also paste any full link: `url: 'https://…'`.
- **`spotifyId`** is what puts a song on the Listen page: the page lists the songs that
  have one, in the order of the file, and plays them through Spotify.
- **`colors`** is required: two hex colors that go with the song.
- **`note`** is why you love the song. It shows in your handwriting under the song while
  it's the one playing. Lowercase and short.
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

---

## 8. 📬 `links.ts`: contact links

```ts
  {
    id: 'instagram',      // unique
    label: 'Instagram',
    handle: '@ninaa123942', // shown beside the label in the letter
    href: 'https://www.instagram.com/ninaa123942/',
    emoji: '📸',
  },
```

- **Add a link:** copy one block and change it. Some examples:
  - LinkedIn: `href: 'https://www.linkedin.com/in/<you>/'`
  - Email: `href: 'mailto:you@example.com'` with `handle: 'you@example.com'`
- **Remove a link:** delete its block.
- They show on the last page, in the letter (the door's mailbox) and at the end of the
  privacy note.
- 🔒 **Think before adding an email or phone number.** Anything on the site is public, and
  bots collect email addresses. Your old site's email and phone were left out on purpose.
  The guestbook and Instagram are friendlier ways for people to say hi.

---

## 9. 📍 `places.ts`: your travel map

Your places are the lights on the glass globe on the **Go** page. Your two homes are
glowing hearts ♥, everywhere else is a small light ✦. Visitors can drag the globe, or pick
a country's flag under it: the globe turns to that place and its card comes up, with hello
in the local language, your note, a photo if there is one, and the projects that happened
there. The line on the page ("16 countries, 47 places so far.") counts itself.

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
       emoji: '⛩️',              // shown before the name on its card
       greetings: [HELLO.ja],    // how people say hello there (see HELLO near the top)
       note: '',                 // your note, see below
     },
   ```
3. Save. The light on the globe, the count on the page and the row of flags all update by
   themselves.
4. Check it at `http://localhost:5173/?inside`: scroll to **Go** and pick the country's
   flag. Check it at phone size too.

**A new country?** Add it to `COUNTRIES` too (its code, English name, its name in its own
language, and the continent) and the row under the globe gets its flag (the flags are the
quiz's, `public/flags/<code>.svg`, so nearly every country already has one). If the
language is new, add a hello to `HELLO`, e.g.
`es: { text: 'Hola', language: 'Spanish', lang: 'es' }` (add `romanized` when the script
isn't Latin letters).

**A whole region** (like Gansu): put one pin near its middle and add `approx: true` (a
note that the spot is only roughly right).

### Writing your notes ✏️

Every place has `note: ''`, empty on purpose: the notes are yours to write. Put a line or
two between the quotes and it appears on the place's card. Until you do, the card simply
has no note, so it never looks unfinished.

- **A photo:** put it in `public/media/` (for example `public/media/places/kyoto.webp`, see
  [Photos](#10--photos-in-publicmedia)) and add `photo: 'media/places/kyoto.webp'` plus a
  `photoAlt` describing it. It goes at the top of the place's card (if the crop cuts off
  a face, `photoFocus: '50% 75%'` moves it: across, then down). Without a photo the card
  is just words.
- **Projects that happened there:** `relatedProjects: ['dance', 'basketball']` (project ids
  from `projects.ts`) adds links to the card that open those projects. Only add a project
  to the place where it really happened.

### Good to know

- The globe starts out facing your homes and turns slowly by itself whenever nobody is
  touching it.
- A country with several places shows "2 of 5 in Japan" on the card, with arrows to step
  through them.
- Don't edit `src/geo/world.ts` by hand: it's the world's coastlines, generated by a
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

Why: paths stay relative to wherever the site lives, so it keeps working if it ever moves
into a sub-folder. A leading `/` breaks there.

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

After adding or replacing photos, run **`python3 scripts/resize-photos.py`** and commit
what it makes. It needs Pillow; with [uv](https://docs.astral.sh/uv/) that's one line
with nothing to install first: `uv run --with pillow scripts/resize-photos.py`. It saves a
small 640px copy next to each WebP photo (`cover.webp` → `cover-640.webp`) and updates
`src/lib/photoWidths.ts`, so film frames, book covers, polaroids and gallery thumbnails
load the small copy instead of the big photo. Don't edit or rename the `-640` files yourself. If you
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
JPEG (right now it's the door), and keep the file name `og.jpg`.
Keep it **small, ideally under ~150 KB and never over 300 KB**, because some chat apps
(WhatsApp, for one) drop preview pictures that are too big. Saving as JPEG at quality
80–85 is plenty. Chat apps remember previews for a while, so a new picture can take a
day or so to show up.

The little picture in the browser tab is `public/favicon.svg`, and the one a phone uses
when someone adds the site to their home screen is `public/apple-touch-icon.png`.

---

## 11. 🚪 `chapters.ts`: the pages, their words and the door

**`src/content/chapters.ts`** is the site's table of contents: one line per page, top to
bottom.

```ts
export const chapters: Chapter[] = [
  { id: 'connect', verb: 'Connect', line: profile.intro?.[0] ?? `Hello! I'm ${profile.name}.` },
  { id: 'explore', verb: 'Explore', line: 'My roots, and my own reflection.', category: 'explorations' },
  { id: 'build', verb: 'Build', line: 'Ideas I turned into action.', category: 'initiatives' },
  // …
  { id: 'end', verb: '', line: 'To be both compassionate and true.' },
]
```

- **`verb`** is the big italic word. One word works best: it has to fit on a phone.
- **`line`** is the sentence under it. One short sentence; two lines on a phone at most.
  A few lines count for themselves (`${placeStats.countries} countries…`,
  `${playlist.tracks.length} songs…`): leave the `${…}` parts as they are and change the
  words around them.
- **`id`** ties a page to the thing standing in the middle of it (your prints, the film,
  the monitor …). **Don't change the ids.**
- **`category`** is which projects a page shows (a category `id` from `projects.ts`).
- **Reordering:** move a whole line up or down and the pages, the sky's shapes and the
  ticks in the corner all follow. Keep `end` last.
- **Hiding a page:** put `//` in front of its line. (The door, `connect` and `end` should stay.)

Under the list:

```ts
export const door = {
  name: profile.name,       // the brass plate
  also: 'Ja In · Ziyin',    // the smaller line under it (also under the letter's signature)
  hint: 'Open the door',
  scroll: 'Scroll down',
}

export const endNote = 'from a poem I wrote about myself'  // under the last page's line
```

### Colours

The site is black, white and one gold on purpose, and the colours live with the code
(`src/sky/sky.css`, the `:root` block at the top: `--gold`, `--gold-deep`). Changing
`--gold` changes every lit thing at once: the ticks, the links, the focus ring. The
particles' own colours are in `src/sky/shapes.ts` and the six firework inks in
`src/sky/chapters/Leave.tsx` (`INK`); both are small lists of colours near the top of the
file.

`src/styles/tokens.css` is the first site's palette. Only the two games use it now.

---

## 12. 🌍 Publishing your changes

Once the repo is connected to Vercel, the site rebuilds and goes live by itself whenever
its live branch changes on GitHub. More in the [README](../README.md#-deploying-vercel).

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

1. A minute or two later it's live at your site's address (vercel.com → the project →
   **Deployments** shows each build).
2. GitHub's **Actions** tab shows a run of **Check the site**: the same lint and build.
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
| A project is missing from its page | `categoryId` typo | It must exactly match a category `id`. |
| A chat answer has no button | `openProjectId` doesn't match a project id, or `openLabel` is missing | Fix the id (they're case-sensitive) and give it a label. |
| A song isn't on the Listen page | it has no `spotifyId` | Add one ([how to find it](#finding-a-spotify-track-id)). |
| Actions run failed at **Lint** or **Build** | same as the above, caught by GitHub | Run `npm run lint` and `npm run build` locally to see the error, fix it, push again. |
| A YouTube video says "unavailable" | the video is private, or embedding is turned off | On YouTube, make it Public or Unlisted and allow embedding. |
| A Drive link asks for access | the file isn't shared publicly | In Drive: **Share → General access → Anyone with the link**. |

Stuck? The words in every red error are search-friendly, so copy them into a search
engine. You've got this. 🔗
