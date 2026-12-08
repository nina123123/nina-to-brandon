# NinaOS — design brief

## Who this is for

**Nina (Ja In / Ziyin Yuan)**, 19, a builder from South Korea & China 🇰🇷🇨🇳. People describe her as **bright, talkative, brave,
extroverted and thoughtful**. In her own words, her superpower is to **🔗 connect**, with her passion
for change and her genuineness towards the people around her. She connects through
explorations, initiatives, leadership and long-term pursuits (dance, basketball, robotics,
poetry, her band). "Connect" is the emotional thread of NinaOS: things linking, people
meeting, little 🔗 motifs. The site is for **friends and classmates**, so most visits
happen **on a phone** after someone taps a link in a group chat. It has to feel
personal, beautiful and fun to poke around in, and nobody should get lost.

## Concept: NinaOS

The website is a tiny invented operating system called **NinaOS**. Visitors explore
Nina's life the way they'd explore a friend's laptop:

- **Desktop (≥ 768px, mouse):** a menu bar (`NinaOS  File  Edit  Vibes  ☀ 12:04`), desktop
  icons, frosted-glass windows you can drag, resize, minimize and maximize, and a bouncy dock.
  After boot the welcome card has the desktop to itself (just it, the menu bar and the
  wallpaper); the icons, the globe, the arcade beside it and the dock come in once it's closed,
  another window opens, or a few seconds go by. The desktop keeps to those two widgets (the globe
  and Nina's arcade), and its icons and the dock's rest in one calm colour that follows the mood
  (lavender, peach, plum); pointed at, focused or open, an icon shows its own colours.
- **Phone:** the same OS as a phone home screen. One focus on the first screen: Nina (a big round
  photo, her name, who she is, "people say i'm …" and two buttons, from the status bar down to the
  dock). The games, the widgets and the app-icon grid wait below and come in as they're scrolled
  to; a dock row stays at the bottom, and apps open as full-screen sheets.

Apps: **Projects** (centerpiece), **About Me**, **Map** (every place Nina has been, on a
dreamy pastel world map with postcards; also a see-through glass globe turning slowly in the middle
of the desktop), **Chat**
(chat with Nina: the question chips get her own answers, anything typed a reply from an AI version
of her, and the chat says so), **Music**, **Guestbook**, **Contact**,
**Trash** (hides a secret), plus a **Hello** welcome card that opens after boot on desktop.
**About NinaOS** (the menu bar on desktop, "about & privacy" at the end of the phone home
screen) holds the secrets tracker and a short privacy note in plain words.

## Vibe: dreamy & soft, with a brave pop

- Pastel gradients from lavender to peach to butter, frosted glass, soft deep shadows, and
  slow floating 3D blobs in the wallpaper. The desktop's travel globe is made of the same pearly
  glass as those blobs (same light, rim and shimmer), see-through so the wallpaper shows through
  it, so it reads as one of them that happens to be a little Earth (with "my homes ♥" scribbled
  beside the hearts). It floats on its own, with no title or numbers over it: the Map app has those.
- **Coral** (`--accent`) is the brave pop. Use it for the primary action, highlights, the
  cursor's hover state, and small delights. Keep it sparing; coral everywhere stops being brave.
- It should feel **handmade and personal**, like a scrapbook energy living inside a sleek
  OS. Handwritten annotations, little stickers and doodles are welcome when used sparingly.
- Avoid anything that looks like a generic template, generic SaaS styling, or Mac/Windows
  clones. NinaOS has its own shapes: round control dots (coral / butter / mint), a
  rising-sun logo, and squircle icons with soft gradients, each app in its own colours.

## Moods (themes)

`<html data-mood>` is `sunrise` (default), `sunset` or `night` (dark). Only use the
**semantic tokens** in `src/styles/tokens.css` (`--ink`, `--ink-2`, `--surface`,
`--accent` …) so every mood works. Use raw palette tokens (`--lavender-300` …) only
for illustration where a fixed color is intended. `data-party="true"` marks party mode.

## Typography

| Role | Font | Notes |
| --- | --- | --- |
| Display / headings / big moments | `var(--font-display)` Fraunces | Always add `font-variation-settings: var(--display-axes)` (soft + wonky = dreamy). Weight 500–650. Italics are lovely for emphasis. |
| UI & body | `var(--font-body)` DM Sans | 15px base, 600 for UI labels. |
| Handwritten annotations, sticky notes | `var(--font-hand)` Caveat | Use `.hand`. Short phrases only. |
| OS metadata, kickers, timestamps | `var(--font-mono)` DM Mono | Use `.kicker` for uppercase labels. |

Voice is **lowercase-friendly, warm and short**, like Nina texting a friend:
"hi, i'm nina", "see what i made →". Use at most one emoji per line. Write **"Nina"** in
greetings. The full name *Nina (Ja In Won)* appears only on About and Contact.

## Shape, space & depth

- Radii: windows `--r-window` (22px), cards `--r-lg`, small controls `--r-sm`, buttons and chips `--r-pill`.
- Spacing is on a 4px grid (`--s-*`). Be generous with whitespace; dreamy needs air.
- Depth: `.glass` for windows and panels, `--shadow-window` / `--shadow-window-focus`; focused windows
  lift. Cards on glass use `--surface-strong`.

## Motion

- Springy but soft. Windows **open from the icon you clicked** (`origin` rect) and
  **minimize into their dock icon** (`getAnchor`). Hovered things lift 1–3px. Pressed
  things squish to 0.97.
- Use `motion/react` springs (≈ stiffness 380, damping 30 for windows; bouncier for icons).
- Scroll reveals inside windows use `<Reveal>`, and numbers use `<CountUp>`.
- Ambient loops (wallpaper blobs, the desktop globe's turn, sparkles) are slow and calm and never
  distract from reading. The globe stops turning while you point at it.
- **Respect `prefers-reduced-motion`**: no parallax, trails or big transforms, only quick fades.

## Signature interactions

- **Cursor:** a soft glowing orb that lazily follows the mouse with a tiny exact dot,
  leaves fading sparkles, swells and turns coral over clickable things, and can show a
  little label pill (`data-cursor-label`). A click makes a burst of little stars.
- **Easter eggs** (`src/os/secrets.ts`): konami code → party mode, typing "nina", night
  mood, clicking the logo 5×, the secret in the Trash, asking every chat question and signing
  the guestbook. Finding one triggers a "secret found! n/7" notification.
- Soft synthesized UI sounds, on by default (they start after the first tap/click). Toggle them in the Vibes menu on desktop or with the 🔊 chip in the phone status bar.

## Accessibility (non-negotiable)

- Every interactive thing is a real `<button>`/`<a>`/input, reachable by keyboard, with a
  visible focus ring (`:focus-visible` uses `--focus-ring`) and an accessible name.
- Something that shows no words still has a name and a keyboard way in: the desktop globe has a
  visually hidden heading (`.sr-only`) and an "open map" button that stays out of sight until it
  gets keyboard focus, then appears as a small solid pill with the focus ring (the skip-link pattern).
- Text contrast meets WCAG AA. Body text uses `--ink` / `--ink-2`; `--ink-3` is only for
  non-essential captions.
- Touch targets are at least 44×44px on mobile.
- Windows are `role="dialog"` with `aria-labelledby` pointing at their title. Menus use
  menu/menuitem roles with arrow-key support.
- Everything works without the custom cursor, without WebGL, and with reduced motion.

## Privacy (non-negotiable too)

- No analytics, ads or tracking cookies. Visitor settings live in `localStorage` only.
- Third parties load only when a visitor asks for them: Spotify and YouTube players on play
  (YouTube thumbnails when a project window with videos opens), Supabase when the Guestbook or
  a game (Hoops, Flags) opens, a round starts, or a like or note is sent. The one exception, so
  everyone sees them: once Supabase is connected, the site asks it for the like count and the
  games' high scores in one small request after boot. Fonts and the quiz's flags are
  self-hosted.
- A message typed into Chat goes, with the chat so far, through the site's own Vercel Function to
  Anthropic (Claude) for the AI reply; nothing of it is stored or logged, and the question chips
  stay pre-written. The AI is told only what the site says, without campus clues (`docs/CHAT.md`).
- Other people stay private. Use roles ("my co-founder", "a friend") instead of names, and no
  recognisable faces of friends, family, classmates or children without their OK.
- No private contact details (personal email, phone, home address, personal social accounts):
  her contact links.
- Photos lose their hidden metadata before they're committed (`python3 scripts/resize-photos.py`).
- Whenever any of this changes, update the privacy note in About NinaOS
  (`src/shell/desktop/AboutDialog.tsx`) so it stays true.
