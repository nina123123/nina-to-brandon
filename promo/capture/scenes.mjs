/*
 * The promo's shots, one function per clip. Each takes a Recorder that is open on a
 * fresh page (see capture.mjs), sets the scene up off-camera (r.recording false),
 * then records the take with generous head and tail. Times in comments are virtual
 * (clip) time; r.mark() names the beats for the editor.
 */
import { DESKTOP_2X, DESKTOP_HI, PHONE, ease } from './lib.mjs'

const BASE = process.env.NINAOS_URL || 'http://localhost:5601/'
const SKIP = `${BASE}?skipboot`

/* ── shared moves ──────────────────────────────────────────────────── */

/** Desktop after ?skipboot with the welcome card settled. */
async function desktop(r) {
  await r.goto(SKIP)
  await r.hold(1600)
}

/** Close the welcome card off-camera and park the cursor (orb settles, sparkles fade). */
async function closeWelcome(r, park = { x: 760, y: 470 }) {
  const p = await r.center('.win__float-close')
  await r.moveNow(p.x, p.y)
  await r.hold(100)
  await r.click()
  await r.hold(700)
  await r.moveNow(park.x, park.y)
  await r.hold(1200)
}

/** Open a desktop app by double-clicking its icon (off-camera when not recording). */
async function openIcon(r, name, glideMs = 0) {
  const sel = `.dicon:has-text("${name}")`
  if (glideMs) await r.glideTo(sel, glideMs, { curve: 0.1 }, 0.5, 0.42)
  else {
    const p = await r.center(sel, 0.5, 0.42)
    await r.moveNow(p.x, p.y)
  }
  await r.hold(120)
  await r.dblclick()
}

/**
 * Apps are code-split: the first time one opens, React shows a spinner for ~300 ms
 * before the content pops in. Open and close it once off-camera so the on-camera
 * open springs out with its content already inside (what a second open looks like).
 */
async function prime(r, name, appSel) {
  await openIcon(r, name)
  await r.waitFor(`.win:has(${appSel})`)
  await r.hold(900)
  const p = await r.center(`.win:has(${appSel}) .win__ctl--close`)
  await r.moveNow(p.x, p.y)
  await r.hold(80)
  await r.click()
  await r.hold(700)
  // click the empty desktop so no icon stays selected
  await r.moveNow(1000, 640)
  await r.hold(80)
  await r.click()
  await r.hold(600)
}

/** Tag the scroll container around `selector` and return a selector for it. */
async function scrollerOf(r, selector, tag) {
  const ok = await r.page.locator(selector).first().evaluate((el, t) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 2) {
        p.setAttribute('data-cap-scroll', t)
        return true
      }
    }
    return false
  }, tag)
  if (!ok) throw new Error(`no scroll container around ${selector}`)
  return `[data-cap-scroll="${tag}"]`
}

/** Offset of `selector` inside scroller `sc` (CSS px from the scroller's content top). */
async function offsetIn(r, sc, selector) {
  return r.page
    .locator(`${sc} ${selector}`)
    .first()
    .evaluate((el, scSel) => {
      const s = document.querySelector(scSel)
      return el.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop
    }, sc)
}

/* ── S1 · boot ─────────────────────────────────────────────────────── */

export const s1_boot = {
  scene: 'S1',
  device: DESKTOP_HI,
  settings: { seenBoot: false },
  notes:
    'First-visit boot (2.6 s): dawn sky brightens, the sun rises with its reflection, "NinaOS" floats in letter by letter with a coral shimmer, progress pill with playful messages, then the scene zooms away to the desktop. No cursor. Cut to S2 before ~2.85 s: after that the welcome card\'s first open shows the code-split loading spinner for ~0.3 s and then pops in (real first-visit behaviour; S2 starts on the frame the card appears).',
  async run(r) {
    await r.goto(BASE)
    r.start()
    r.mark('boot starts (frame 1)')
    await r.hold(1000)
    r.mark('sun up, wordmark in')
    await r.hold(1080)
    r.mark('boot exit zoom starts')
    await r.hold(520)
    r.mark('desktop revealed, welcome card opening')
    await r.hold(2900)
    r.mark('welcome card settled')
    await r.hold(500)
  },
}

/* ── S2 · hello ────────────────────────────────────────────────────── */

export const s2_hello = {
  scene: 'S2',
  device: DESKTOP_HI,
  notes:
    'Desktop (?skipboot) from the frame the welcome card appears, desktop icons and dock still staggering in, the card\'s content rising in: "hi, i\'m nina", her selfie avatar with the 👋, the flipping "i\'m bright/…" word, superpower note. No cursor for the first ~3.6 s (clean for the push-in + captions); then the glowing orb drifts in from the lower right and settles on "see what i made" (coral hover). 2400×1350 for a crisp push-in.',
  async run(r) {
    await r.goto(SKIP)
    // the welcome app is code-split: start on the frame its card mounts (skips ~0.3 s of spinner)
    await r.waitFor('.wl-card')
    r.start()
    r.mark('welcome card appears, content rising in')
    await r.hold(1400)
    r.mark('card settled (no cursor)')
    await r.hold(2200)
    await r.rect('welcome card', '.wl-card')
    await r.rect('avatar', '.wl-peek')
    r.mark('cursor enters')
    await r.moveNow(1250, 790)
    await r.hold(60)
    await r.glideTo('.wl-btn--primary', 1500, { curve: 0.08, fn: ease.out }, 0.42, 0.55)
    r.mark('cursor on "see what i made"')
    await r.hold(1800)
  },
}

/* ── S3 · projects ─────────────────────────────────────────────────── */

export const s3_projects = {
  scene: 'S3',
  device: DESKTOP_HI,
  notes:
    'Clean desktop, the cursor glides to the Projects icon and double-clicks; the Projects window springs out of the icon into the bento grid of real project photos ("16 projects · 4 ways i 🔗 connect" header). The cursor then glides over the featured Cross-Generational Connection tile (3D tilt + glare + "open ✨" label) and across the small tiles.',
  async run(r) {
    await desktop(r)
    await closeWelcome(r, { x: 640, y: 520 })
    await prime(r, 'Projects', '.pj')
    await r.moveNow(640, 520)
    await r.hold(1000)
    r.start()
    r.mark('clean desktop')
    await r.hold(600)
    await openIcon(r, 'Projects', 950)
    r.mark('double-click → window zooms out of the icon')
    await r.hold(1400)
    await r.rect('projects window', '.win:has(.pj)')
    r.mark('bento grid settled')
    await r.glideTo('.pj-tile >> nth=0', 900, { curve: 0.1 }, 0.38, 0.38)
    r.mark('hover featured tile (tilt)')
    await r.glideTo('.pj-tile >> nth=0', 1300, { curve: -0.25, fn: ease.inOutSine }, 0.72, 0.62)
    await r.glideTo('.pj-tile >> nth=1', 800, { curve: 0.1 }, 0.55, 0.45)
    r.mark('hover small tile')
    await r.hold(500)
    await r.glideTo('.pj-tile >> nth=2', 700, { curve: -0.1 }, 0.45, 0.4)
    await r.hold(1200)
  },
}

/* ── S4 · SIKAO story ──────────────────────────────────────────────── */

export const s4_story = {
  scene: 'S4',
  device: DESKTOP_HI,
  notes:
    'Projects filtered to Initiatives; the cursor clicks the SIKAO tile and its project window grows out of the tile. Then a smooth scroll: hero (Nina explaining pump care at the water-management session) → the four stats counting up (4 water pumps, £10,000, 22 teams, 3 semesters) → the story: "Sikao: thinking, teaching & learning" → the Nepal trip photo of Nina and Aman at the pump installation.',
  async run(r) {
    await desktop(r)
    await closeWelcome(r)
    await openIcon(r, 'Projects')
    await r.hold(1500)
    const nav = await r.center('.pj-nav__item:has-text("Initiatives")')
    await r.moveNow(nav.x, nav.y)
    await r.hold(100)
    await r.click()
    await r.hold(1400)
    // prime the project window's code with another project, then close it
    const other = await r.center('.pj-tile:has-text("Set-Up Sensei")')
    await r.moveNow(other.x, other.y)
    await r.hold(80)
    await r.click()
    await r.waitFor('.pd-scroll')
    await r.hold(1200)
    const x = await r.center('.win:has(.pd-scroll) .win__ctl--close')
    await r.moveNow(x.x, x.y)
    await r.hold(80)
    await r.click()
    await r.hold(900)
    const tile = await r.center('.pj-tile:has-text("SIKAO")', 0.5, 0.35)
    await r.moveNow(tile.x + 140, tile.y + 160)
    await r.hold(1200)
    r.start()
    r.mark('Initiatives grid')
    await r.hold(500)
    await r.glide(tile.x, tile.y, 800, { curve: 0.1 })
    await r.hold(200)
    await r.click()
    r.mark('click → SIKAO window grows out of the tile')
    await r.hold(900)
    const sc = '.pd-scroll'
    await r.rect('SIKAO window', `.win:has(${sc})`)
    await r.glide(tile.x + 420, tile.y + 260, 900, { curve: 0.06 })
    r.mark('hero settled')
    await r.hold(600)
    const stats = await offsetIn(r, sc, '.pd-stats')
    const secs = await r.page.$$eval(`${sc} .pd-sec`, (els) => {
      const s = els[0].closest('.pd-scroll')
      const top = s.getBoundingClientRect().top - s.scrollTop
      return els.map((e) => ({ top: e.getBoundingClientRect().top - top, title: e.querySelector('.pd-sec__title')?.textContent }))
    })
    await r.scroll(sc, stats - 150, 1100)
    r.mark('stats counting up')
    await r.hold(1700)
    await r.scroll(sc, secs[0].top - 40, 1000)
    r.mark(`story: ${secs[0].title}`)
    await r.hold(1200)
    const nepal = secs.find((s) => /Nepal Trip/.test(s.title)) ?? secs[3]
    await r.scroll(sc, nepal.top - 40, 1700)
    r.mark(`story photo: ${nepal.title}`)
    await r.hold(1800)
  },
}

/* ── S5 · chat ─────────────────────────────────────────────────────── */

export const s5_chat = {
  scene: 'S5',
  device: DESKTOP_2X,
  notes:
    'Chat with Nina (2880×1620 so the 420×620 window can be cropped big; see rects). The cursor double-clicks the desktop Chat icon and the window springs out of it, Nina\'s greeting bubbles type in ("hiii 👋", "i\'m nina! pick a question…"), the cursor taps "what\'s your superpower?" → sent bubble + "read" → typing dots → "to connect 🔗" / "with my passion for change…" / "i connect with entrepreneurship, leadership and action!" → "see how i connect" action pill.',
  async run(r) {
    await desktop(r)
    await closeWelcome(r, { x: 520, y: 600 })
    await prime(r, 'Chat', '.chat')
    await r.moveNow(520, 600)
    await r.hold(1000)
    r.start()
    r.mark('desktop')
    await r.hold(400)
    await openIcon(r, 'Chat', 800)
    r.mark('double-click → chat opens, greeting types in')
    await r.hold(700)
    await r.rect('chat window', '.win:has(.chat)')
    const win = await r.center('.win:has(.chat)', 0.62, 0.55)
    await r.glide(win.x, win.y, 900, { curve: 0.08 })
    await r.waitFor('.chat__chip')
    await r.hold(900)
    const chip = await r.center('.chat__chip:has-text("superpower")')
    await r.glide(chip.x, chip.y, 800, { curve: 0.1 })
    await r.hold(200)
    await r.click()
    r.mark('tap "what\'s your superpower?"')
    await r.glide(chip.x + 250, chip.y - 120, 900, { curve: -0.1 })
    r.mark('typing dots')
    await r.hold(5200)
    r.mark('replies done')
    await r.rect('chat window (end)', '.win:has(.chat)')
    await r.hold(1200)
  },
}

/* ── S6 · music + guestbook ────────────────────────────────────────── */

export const s6_music = {
  scene: 'S6',
  device: DESKTOP_2X,
  notes:
    'Music app "nina\'s on repeat" (2880×1620 for a crop): Lovesick Girls · BLACKPINK on the deck; the cursor presses play → the tonearm swings in, the vinyl spins, the equalizer dances ("now spinning"), then skips to the next song (In-yeon 인연) so the record swaps.',
  async run(r) {
    await desktop(r)
    await closeWelcome(r, { x: 980, y: 620 })
    await openIcon(r, 'Music')
    await r.hold(1600)
    const play = await r.center('.music__play')
    await r.moveNow(play.x + 180, play.y + 120)
    await r.hold(1200)
    r.start()
    await r.rect('music window', '.win:has(.music)')
    r.mark('paused deck')
    await r.hold(500)
    await r.glide(play.x, play.y, 800, { curve: 0.1 })
    await r.hold(150)
    await r.click()
    r.mark('play → arm swings in, vinyl spins')
    await r.glide(play.x + 260, play.y + 40, 1000, { curve: -0.08 })
    await r.hold(2600)
    const next = await r.center('.music__ctl[aria-label="next song"]')
    await r.glide(next.x, next.y, 700, { curve: 0.1 })
    await r.click()
    r.mark('next song')
    await r.glide(next.x + 200, next.y + 60, 800, { curve: -0.1 })
    await r.hold(2200)
  },
}

export const s6_guestbook = {
  scene: 'S6',
  device: DESKTOP_HI,
  notes:
    'Guestbook maximized (two columns: the note paper on the left, the wall of notes on the right). A visitor types "hiii nina! leaving a little hello on your wall 🌷", signs "a friend", picks the 🦋 sticker and peach paper, clicks "stick it on the wall 📌" and the note drops onto the wall. The local build runs the guestbook in demo mode (notes stay on the device; no backend is contacted), so a small "for now, notes you write here stay on your device" line shows at the top. The "sample" chips on Nina\'s own three notes are hidden for the film.',
  async run(r) {
    await desktop(r)
    // Nina's three demo-mode notes carry a "sample" chip; they are her own hellos, and in a
    // film the chip reads as a placeholder, so hide it (layout unchanged: the foot is
    // space-between, so the signature stays where it was)
    await r.page.addStyleTag({ content: '.gb__chip { display: none !important; }' })
    await closeWelcome(r)
    await openIcon(r, 'Guestbook')
    await r.hold(1300)
    const max = await r.center('.win:has(.gb) .win__ctl--max')
    await r.moveNow(max.x, max.y)
    await r.hold(100)
    await r.click()
    await r.hold(1200)
    // bring the form + wall into view
    const sc = await scrollerOf(r, '.gb__form', 'gb')
    const formTop = await offsetIn(r, sc, '.gb__layout')
    await r.page.$eval(sc, (el, v) => (el.scrollTop = v), Math.max(0, formTop - 24))
    await r.hold(1200)
    const msg = await r.center('.gb__msg', 0.3, 0.3)
    await r.moveNow(msg.x + 200, msg.y + 150)
    await r.hold(1200)
    r.start()
    await r.rect('guestbook window', '.win:has(.gb)')
    await r.rect('wall', '.gb__wall')
    r.mark('guestbook, paper + wall')
    await r.hold(400)
    await r.glide(msg.x, msg.y, 700, { curve: 0.1 })
    await r.click()
    r.mark('typing the note')
    await r.type('hiii nina! leaving a little hello on your wall 🌷', 1)
    const name = await r.center('.gb__name', 0.3, 0.5)
    await r.glide(name.x, name.y, 600, { curve: 0.1 })
    await r.click()
    await r.type('a friend', 2)
    await r.glideTo('.gb__sticker-opt:has-text("🦋")', 700, { curve: -0.1 })
    await r.click()
    await r.glideTo('.gb__color-opt[title="peach"]', 500, { curve: 0.1 })
    await r.click()
    await r.hold(300)
    await r.glideTo('.gb__submit', 700, { curve: 0.08 })
    await r.hold(150)
    await r.click()
    r.mark('stick it on the wall → note drops')
    await r.glide(r.mouse.x + 240, r.mouse.y - 60, 900, { curve: -0.1 })
    await r.hold(2600)
    await r.rect('wall (end)', '.gb__wall')
  },
}

/* ── S7 · moods + secrets ──────────────────────────────────────────── */

const moodTake = (mood) => ({
  scene: 'S7',
  device: DESKTOP_HI,
  settings: { mood },
  notes: `The same desktop + welcome card framing in the ${mood} mood, no cursor, identical timing and wallpaper motion across the three mood takes (seeded), so they line up for crossfades.`,
  async run(r) {
    await desktop(r)
    await r.hold(800)
    r.start()
    r.mark(`${mood} (steady)`)
    await r.hold(5000)
  },
})

export const s7_mood_sunrise = moodTake('sunrise')
export const s7_mood_sunset = moodTake('sunset')
export const s7_mood_night = moodTake('night')

export const s7_moods_live = {
  scene: 'S7',
  device: DESKTOP_HI,
  notes:
    'One continuous take: the cursor clicks the mood button in the menu bar, sunrise → sunset → night (the site switches mood instantly, a one-frame change at each click; the sun sticker becomes a moon and night shows the "secret found! night owl 1/6" toast), then the konami code (↑↑↓↓←→←→BA) switches on party mode: confetti rain, party wallpaper, the "party mode!" and "secret found" notifications.',
  async run(r) {
    await desktop(r)
    const mood = await r.center('.mbar__mood')
    await r.moveNow(mood.x - 260, mood.y + 300)
    await r.hold(1200)
    r.start()
    r.mark('sunrise')
    await r.hold(600)
    await r.glide(mood.x, mood.y, 900, { curve: 0.1 })
    await r.hold(150)
    await r.click()
    r.mark('→ sunset')
    await r.hold(2000)
    await r.click()
    r.mark('→ night')
    await r.hold(1200)
    // rest on empty desktop (right of the card, under the sticky note), out of the way
    await r.glide(1010, 640, 1100, { curve: -0.12 })
    await r.hold(500)
    r.mark('konami code')
    await r.keys(['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'], 2)
    r.mark('party mode: confetti')
    await r.hold(4200)
  },
}

export const s7_party = {
  scene: 'S7',
  device: DESKTOP_HI,
  settings: { mood: 'night' },
  notes:
    'Konami code on the night desktop with the welcome card, no cursor: confetti rain (3 s), party wallpaper and the "party mode!" + "secret found! 1/6" notifications, then party sprinkles.',
  async run(r) {
    await desktop(r)
    await r.hold(800)
    r.start()
    r.mark('night desktop')
    await r.hold(800)
    await r.keys(['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'], 2)
    r.mark('konami → party mode, confetti')
    await r.hold(4500)
  },
}

/* ── S8 · phone ────────────────────────────────────────────────────── */

export const s8_phone = {
  scene: 'S8',
  device: PHONE,
  notes:
    'Phone layout, 390×844 @3× (status bar with the 🔊 chip). Home screen (greeting widget "hi, i\'m nina", now-playing + currently widgets, icon grid, dock) → a finger taps Projects in the dock → the Projects sheet rises → scroll down the bento grid → tap SIKAO → the project sheet opens → scroll to the stats counting up. Touch taps show the little star burst. No device frame: put it in the mockup.',
  async run(r) {
    await r.goto(SKIP)
    await r.hold(2200)
    // prime the Projects + project sheets' code off-camera (see prime()), then back home
    await r.tapOn('.mhome__dock .mhome__app:has-text("Projects")')
    await r.waitFor('.pj-tile')
    await r.hold(1200)
    await r.tapOn('.pj-tile >> nth=0')
    await r.waitFor('.pd-scroll')
    await r.hold(1400)
    await r.tapOn('.msheet__back >> nth=-1')
    await r.hold(1200)
    await r.tapOn('.msheet__back >> nth=-1')
    await r.hold(2000)
    r.start()
    r.mark('home screen')
    await r.hold(1500)
    await r.pressOn('.mhome__dock .mhome__app:has-text("Projects")', 0.5, 0.4, 4)
    r.mark('tap Projects → sheet rises')
    await r.hold(1500)
    const sc = await scrollerOf(r, '.pj-tile', 'pj')
    const sikao = await offsetIn(r, sc, '.pj-tile:has-text("SIKAO")')
    await r.scroll(sc, sikao - 190, 1200)
    await r.hold(500)
    await r.pressOn('.pj-tile:has-text("SIKAO")', 0.5, 0.35, 4)
    r.mark('tap SIKAO → project sheet')
    await r.hold(1600)
    const psc = await scrollerOf(r, '.pd-stats', 'pd')
    const stats = await offsetIn(r, psc, '.pd-stats')
    await r.scroll(psc, stats - 260, 1100)
    r.mark('stats counting up')
    await r.hold(2200)
  },
}

export const ALL = {
  's1-boot': s1_boot,
  's2-hello': s2_hello,
  's3-projects': s3_projects,
  's4-story': s4_story,
  's5-chat': s5_chat,
  's6-music': s6_music,
  's6-guestbook': s6_guestbook,
  's7-mood-sunrise': s7_mood_sunrise,
  's7-mood-sunset': s7_mood_sunset,
  's7-mood-night': s7_mood_night,
  's7-moods-live': s7_moods_live,
  's7-party': s7_party,
  's8-phone': s8_phone,
}
