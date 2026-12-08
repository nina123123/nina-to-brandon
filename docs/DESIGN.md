# Design brief

## Who this is for

**Nina**, a builder who goes by her first name here and nothing more (see Privacy
below). People describe her as **bright, talkative, brave, extroverted and thoughtful**. In her own words, her
superpower is to **🔗 connect**, with her passion for change and her genuineness towards
the people around her. She connects through explorations, initiatives, leadership and
long-term pursuits (dance, basketball, robotics, poetry, her band). The site is for
**friends and classmates**, so most visits happen **on a phone** after someone taps a link
in a group chat. It has to feel personal and beautiful, be fun to poke at, and nobody
should get lost.

## Concept: a door, and a sky behind it

The form is after [Brandon's site](https://aura.my/brandon): a quiet door on a black
page, and behind it one long scroll through a sky of small lights.

- **The door.** The first thing anyone sees: a green door, a brass plate with her name, a
  mailbox. Nothing else on the page but "Open the door". It is the only decision a visitor
  has to make, and every way of saying yes works: click, scroll, swipe, a key.
- **One verb per page.** Connect, Explore, Build, Lead, Keep, Go, Listen, Play, Ask, Leave.
  A page is a big italic word, one line under it, and **one thing in the middle to play
  with**. Never two things. The words are what Nina does, so the site reads as a sentence
  about her rather than a menu.
- **The sky is the transition.** There are no page changes: the same particles that were a
  record become a hoop as you scroll. The thing in the middle fades in over the shape the
  particles made for it.
- **Real objects, drawn simply.** Cards, film, a monitor, books, polaroids, a globe, a
  record, game boxes, a note. Each is the object a friend would hand you ("here, look at
  this"), and each does the one thing that object does: cards shuffle, film runs, a
  program runs, books come off the shelf.
- **Drawn, not photographed.** The site carries no photos. Where a picture would be there
  is a drawn tile (`src/sky/Drawn.tsx`): the project's two colours and its emoji, pale on
  paper (a card, a polaroid), dark with cream words on film (a title card for each part of
  the story) and on the monitor.
- **Depth is one click away, never required.** The pages can be scrolled through in a
  minute. A story, the games and About open over the sky and close back to the same spot.

## Vibe: dark, warm, hand-held

- **Black** (`#000`) page; the light comes from the particles and the drawn tiles.
- **White** text at four strengths (`--fg`, `--soft`, `--dim`, `--faint`), hairlines
  (`--hair`).
- **Gold** (`--gold`, `--gold-deep`) is the one accent: the firefly, a lit tick, the
  thing you can press, a link's underline. Keep it sparing; if everything is gold nothing
  is lit.
- The objects carry their own colours (the door's green, a book's cloth, paper, film), and
  the guestbook's fireworks take the six inks a visitor can pick.
- It should feel **made by a person**: slightly rotated cards, handwriting on tape and
  sticky notes, a door that isn't perfectly symmetrical. No glassmorphism, no gradients as
  decoration, no cards with shadows floating on black.

## Typography

| Role | Font | Notes |
| --- | --- | --- |
| The verbs, titles in the reader, the door's plate | `var(--serif)` Georgia | Italic, weight 400, tight. The verb is `clamp(44px, 12.5vw, 80px)`. |
| Lines, labels, body | `var(--sans)` DM Sans | 15–16px; never bold for emphasis, use strength of white. |
| Handwriting (captions, sticky notes, the letter's signature) | `var(--hand)` Caveat | Short phrases only. |
| The monitor | DM Mono | Only on the CRT's screen. |

The games keep the type they were made with (Fraunces, DM Sans; `styles/tokens.css`).

Voice: the pages speak in **short, plain sentences with capitals** ("Ideas I turned into
action."); the chat keeps Nina's texting voice (lowercase, an emoji now and then). Buttons
say what they do ("Read the story →", "Launch").

## Layout

- Everything hangs off the **stage** (`measureStage()` → `--stage-top`, `--stage-height`,
  `--unit`): the band between the header and the words where the centrepiece stands. Size a
  centrepiece in `--unit`, never in viewport units, so it stays in step with the particles.
- The words sit bottom-left with a `--pad` margin (24px, 56px from 900px up); the ticks
  under them; the header mark top-left, the sound toggle top-right.
- Phone first: 390×844 must show the whole centrepiece and both lines of text without
  scrolling inside the page. A centrepiece may rearrange (two rows of polaroids, a
  narrower shelf) but never needs a sideways scroll.

## Motion

- Slow and soft: `--ease` (`cubic-bezier(0.2, 0.7, 0.2, 1)`), 0.4–0.9 s. The particles
  take about a second to resettle; the centrepiece follows them, it doesn't race them.
- Things respond to the hand: the sky leans with the pointer, the firefly follows it, the
  globe keeps the spin you gave it, a print flies to the back of the pile.
- Ambient movement (the film, the record, the globe's turn, a meteor now and then) is slow
  and stops when its page is off screen.
- **`prefers-reduced-motion`**: the door fades instead of swinging, the sky jumps between
  shapes and holds still, no firefly, meteors or sparks, and a guestbook note's words
  simply appear. Everything stays usable.

## Signature interactions

- **The firefly**: a small gold light that trails the pointer, and wanders by itself on a
  touch screen.
- **The ticks**: one per page, bottom-left. Click one to go there. A tick turns gold once
  you've really done something on its page, and stays gold on the next visit.
- **A line beside the pointer** names what you're over (a project's title, a book's
  subtitle). Mouse only; touch never needs it.
- **Fireworks for notes**: the guestbook has no wall. Every note goes up, bursts, and its
  words hang in the sky for a moment.
- **Two secrets**: the old cheat code brings a meteor shower; every tick gold brings a wish.
- Soft synthesized sounds, on by default after the first tap; the ♪ in the header turns
  them off.

## Accessibility (non-negotiable)

- Every interactive thing is a real `<button>` / `<a>` / input, reachable by keyboard, with
  a visible focus ring (gold) and an accessible name.
- The pages can be paged with the keyboard (↑ ↓, Page Up / Down, Space, Home, End), and a
  page that isn't on screen is `inert`, so Tab never lands on something out of sight.
- White on black, and gold on black, pass WCAG AA for text; `--faint` is only for things
  that aren't needed to understand the page.
- Aim for touch targets of at least 44px. The ticks are thin on purpose (12px wide, 40px
  tall to press): they're a shortcut for what scrolling already does.
- Overlays are dialogs with a name, close on Escape and give focus back.
- The drawn tiles and the canvases are decoration (`aria-hidden`); nothing is said only by
  them or by the particles. A photo, if one is ever added, needs real alt text.
- Everything works without WebGL and with reduced motion.

## Privacy (non-negotiable too)

- **Nina stays anonymous.** A first name only: no surname or other names, no age, no
  hometown, no names of schools, organisations, competitions or places where she lives,
  studies or worked, no exact dates or amounts, no photos, no contact links, no links out
  to pages that name her. `docs/EDITING.md` ("Keeping it anonymous") has the list.
- No analytics, ads or tracking cookies. Visitor settings live in `localStorage` only.
- No database is connected: guestbook notes, likes and scores stay in the visitor's
  browser. (If one is connected later, Supabase is asked when the guestbook page or a game
  comes up, a round starts, or a like or note is sent, plus one small request for the like
  count and the high scores once the door is open.)
- Third parties load only when a visitor asks for them: the Spotify player on play. Fonts
  and flags are self-hosted.
- A message typed on the Ask page goes, with the chat so far, through the site's own Vercel
  Function to Anthropic (Claude) for the AI reply; nothing of it is stored or logged, and
  the question chips stay pre-written. The AI is told only what the site says, and its
  rules forbid guessing the rest (`docs/CHAT.md`). The page says which answers are the AI's.
- Other people stay private. Use roles ("my co-founder", "a friend") instead of names.
- No contact details at all (email, phone, address, social accounts).
- Whenever any of this changes, update the privacy note on the site (`PrivacyPage` in
  `src/sky/Over.tsx`) so it stays true.
