/*
 * NinaOS promo: the edit, written as pure functions of time.
 *
 * Two places use this module:
 *   - promo/compose/compose.js draws frame n from frameState(n);
 *   - promo/render.mjs asks it which capture frames to extract and which UI
 *     accents to mix under the music.
 * Nothing in here reads a clock or the DOM. Frame n always produces the same
 * description, so frames can be rendered in any order on any number of workers.
 *
 * Units: t is in seconds (t = n / FPS). Capture coordinates are in the clip's own
 * pixels (2400×1350 desktop takes, 2880×1620 close-up takes, 1170×2532 phone).
 * A camera { cx, cy, z } centres the view on (cx, cy); z is the zoom relative to
 * "cover" (z = 1 fills the view with the whole capture, z = 2 shows half of it).
 */

export const FPS = 30
export const W = 1920
export const H = 1080
export const DURATION = 36
export const FRAMES = DURATION * FPS

/* ── music grid (promo/.cache/audio/beats.json) ──────────────────────── */

export const BPM = 105
export const BEAT = 60 / BPM
export const BAR = 4 * BEAT

/** Scene starts. Every one is a downbeat except S6, which starts on beat 3 (the build). */
export const CUT = {
  S1: 0,
  S2: 1 * BAR, // 2.286
  S3: 3 * BAR, // 6.857  lift: crash, claps
  S4: 5 * BAR, // 11.429 the electric-piano hook enters
  S5: 7 * BAR, // 16.000
  S6: 8.5 * BAR, // 19.429 the build
  S7: 10 * BAR, // 22.857 the drop
  S8: 12 * BAR, // 27.429
  S9: 14 * BAR, // 32.000 final chord
  END: DURATION,
}

/* ── the captures (promo/.cache/captures/<name>/<name>.mp4) ─────────── */

export const CLIPS = {
  boot: { name: 's1-boot', w: 2400, h: 1350, n: 180 },
  hello: { name: 's2-hello', w: 2400, h: 1350, n: 209 },
  projects: { name: 's3-projects', w: 2400, h: 1350, n: 259 },
  story: { name: 's4-story', w: 2400, h: 1350, n: 375 },
  chat: { name: 's5-chat', w: 2880, h: 1620, n: 397 },
  music: { name: 's6-music', w: 2880, h: 1620, n: 269 },
  guest: { name: 's6-guestbook', w: 2400, h: 1350, n: 306 },
  sunrise: { name: 's7-mood-sunrise', w: 2400, h: 1350, n: 150 },
  sunset: { name: 's7-mood-sunset', w: 2400, h: 1350, n: 150 },
  party: { name: 's7-party', w: 2400, h: 1350, n: 179 },
  phone: { name: 's8-phone', w: 1170, h: 2532, n: 298 },
}

/* ── easing ─────────────────────────────────────────────────────────── */

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, k) => a + (b - a) * k
/** 0 → 1 as t goes a → b (clamped). */
export const prog = (t, a, b) => clamp((t - a) / (b - a))

function springRaw(p, zeta, omega) {
  const wd = omega * Math.sqrt(1 - zeta * zeta)
  return 1 - Math.exp(-zeta * omega * p) * (Math.cos(wd * p) + ((zeta * omega) / wd) * Math.sin(wd * p))
}

export const ease = {
  linear: (p) => p,
  in: (p) => p * p * p,
  out: (p) => 1 - Math.pow(1 - p, 3),
  outQuint: (p) => 1 - Math.pow(1 - p, 5),
  inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  inOutSine: (p) => -(Math.cos(Math.PI * p) - 1) / 2,
  smooth: (p) => p * p * (3 - 2 * p),
  /** A soft damped spring (≈4 % overshoot) that lands exactly on 1 at p = 1. */
  spring: (p, zeta = 0.72, omega = 7.4) => (p <= 0 ? 0 : p >= 1 ? 1 : springRaw(p, zeta, omega) / springRaw(1, zeta, omega)),
}

/**
 * Keyframed numbers: list = [{ t, ...props, ease? }]. z (zoom) interpolates in log space.
 *
 * By default the keys are joined by a monotone cubic spline (Fritsch–Carlson tangents):
 * the motion eases out of the first key and into the last, and flows through the middle
 * keys without stopping, except where a value turns around (there its velocity passes
 * through zero, which is what a reversing camera does anyway). Never overshoots a key.
 * A key with an explicit `ease` uses that curve for the segment that ends on it instead.
 */
export function keys(list, t) {
  if (t <= list[0].t) return pick(list[0])
  const last = list[list.length - 1]
  if (t >= last.t) return pick(last)
  let i = 1
  while (t > list[i].t) i++
  const a = list[i - 1]
  const b = list[i]
  const u = (t - a.t) / (b.t - a.t)
  const o = {}
  for (const key of Object.keys(a)) {
    if (key === 't' || key === 'ease' || typeof a[key] !== 'number') continue
    const val = (k) => (key === 'z' ? Math.log(list[k][key]) : list[k][key])
    let y
    if (b.ease) y = lerp(val(i - 1), val(i), b.ease(u))
    else {
      const h = b.t - a.t
      const m0 = tangent(list, i - 1, val)
      const m1 = tangent(list, i, val)
      const u2 = u * u
      const u3 = u2 * u
      y = (2 * u3 - 3 * u2 + 1) * val(i - 1) + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * val(i) + (u3 - u2) * h * m1
    }
    o[key] = key === 'z' ? Math.exp(y) : y
  }
  return o
}
/** Fritsch–Butland tangent at key k (0 at the ends and at turning points, so no overshoot). */
function tangent(list, k, val) {
  if (k === 0 || k === list.length - 1) return 0
  const h0 = list[k].t - list[k - 1].t
  const h1 = list[k + 1].t - list[k].t
  const d0 = (val(k) - val(k - 1)) / h0
  const d1 = (val(k + 1) - val(k)) / h1
  if (d0 * d1 <= 0) return 0
  return (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1)
}
const pick = (k) => Object.fromEntries(Object.entries(k).filter(([key, v]) => key !== 't' && key !== 'ease' && typeof v === 'number'))

/**
 * Speed ramps. knots = [[outputFrame, clipFrame], …]; between knots the clip plays at
 * (Δclip / Δoutput)×, outside them at 1×. Integer knots keep 1×/2×/3× stretches on
 * exact whole-frame steps (no blended or repeated frames).
 */
export function warp(knots, n) {
  if (n <= knots[0][0]) return knots[0][1] + (n - knots[0][0])
  for (let i = 1; i < knots.length; i++) {
    const [n1, c1] = knots[i]
    if (n > n1) continue
    const [n0, c0] = knots[i - 1]
    return c0 + ((n - n0) * (c1 - c0)) / (n1 - n0)
  }
  const [nl, cl] = knots[knots.length - 1]
  return cl + (n - nl)
}

const fr = (clip, f) => clamp(Math.floor(f + 0.5 + 1e-6), 0, CLIPS[clip].n - 1)

/* ── per-clip timing: output frame n → capture frame ────────────────── */

/** Which capture frame each clip shows at output frame n (all 1× unless noted). */
export const MAP = {
  boot: (n) => n,
  hello: (n) => n - 69, // S2 clip frame 0 (the welcome card appearing) at 2.300 s
  projects: (n) => n - 176, // clip 1.0 s at the S3 cut; double-click at 7.53 s
  storyA: (n) => n - 304, // clip 1.30 s at the S4 cut; SIKAO tile click at 11.63 s
  storyB: (n) => n - 255, // the stats, as they scroll in and count up
  storyC: (n) => n - 117, // Nepal trip photo
  // chat: 1× tap → bubble, 3× through the typing dots, then 1× for the first two replies;
  // the scene hands off on the "typing…" dots before the third reply
  chat: (n) => warp([[480, 168], [531, 219], [543, 255]], n),
  music: (n) => n - 550, // play pressed at 19.80 s
  guest: (n) => n - 438, // "stick it on the wall" at 21.20 s, the note lands 21.53 s
  sunrise: (n) => n - 686,
  sunset: (n) => n - 686,
  party: (n) => n - 744, // konami → party mode at 26.27 s (the confetti beat)
  // phone: 1× settled home → tap Projects (28.37 s, after the phone has landed) → sheet,
  // 3× through the grid scroll, 1× from the SIKAO tap on
  phone: (n) => warp([[823, 21], [895, 93], [909, 135]], n),
}

/**
 * The guestbook window scrolls 324 px down while the new note drops (capture frames
 * 200–208, measured by matching the left column frame to frame). The S6 card follows
 * it, so the wall stays put and only the note moves.
 */
const GUEST_SCROLL = { 200: 0, 201: 2, 202: 17, 203: 59, 204: 140, 205: 238, 206: 294, 207: 318 }
const guestScroll = (f) => (f < 200 ? 0 : f > 207 ? 324 : GUEST_SCROLL[f])

/* ── layout ─────────────────────────────────────────────────────────── */

export const FULL = { x: 0, y: 0, w: W, h: H }
/** The floating NinaOS screen (16:9) with room under it for the caption pill. */
export const FLOAT = { x: 192, y: 42, w: 1536, h: 864 }
export const FLOAT_R = 26
/** Caption pill centre line, inside the 5 % title-safe area. */
export const CAPTION_Y = 970

/** S6 cards: the music window (lifted out whole) and a window onto the guestbook wall. */
export const MUSIC_CARD = { x: 152, y: 52, w: 600, h: 809 }
const MUSIC_CROP = { x: 898, y: 66, w: 916, h: 1236 } // window rect x896 y64 920×1240, 2 px inside
export const GUEST_CARD = { x: 808, y: 236, w: 960, h: 440 }
const GUEST_CROP = { x: 672, y: 166, w: 852, h: 391 } // pre-scroll capture px: 'the wall' + two notes, no empty band below

/** The S8 phone screen (390×844 CSS → 444×961 output), left of centre with its caption beside it. */
export const PHONE_SCREEN = { x: 470, y: 60, w: 444, h: 961 }

const lerpRect = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) })
const cover = (rect, clip) => Math.max(rect.w / CLIPS[clip].w, rect.h / CLIPS[clip].h)
/** Camera that shows exactly `crop` (capture px) in a view of size `rect`. */
const fitCam = (clip, rect, crop) => ({ cx: crop.x + crop.w / 2, cy: crop.y + crop.h / 2, z: rect.w / crop.w / cover(rect, clip) })

const layer = (clip, mapKey, n, cam, extra = {}) => ({ clip, map: mapKey, frame: fr(clip, MAP[mapKey](n)), cam, alpha: 1, blur: 0, ...extra })

/* ── cameras ────────────────────────────────────────────────────────── */

const CAM = {
  // S2: a slow push-in on the welcome card that carries on into the lift
  // Starts a touch in, so the dock (capture y ≥ 1220) is out of frame and the caption pill sits on
  // clean glass. Every edge is kept clear of text: the left edge stays left of the icon labels
  // (x 103), the bottom edge stays in the gap between the Contact label (y 1185) and the dock,
  // and the menu bar (y < 52) is whole at the start and has slid out of the top by the end, just
  // above Nina's avatar (y 57).
  hello: [
    { t: CUT.S2, cx: 1165, cy: 603, z: 1.12 },
    { t: 7.25, cx: 1120, cy: 629, z: 1.17, ease: ease.out },
  ],
  // S3: push in on the Projects icon for the double-click (7.53 s), pull back with the
  // window as it zooms out of the icon, then drift with the hover. At z 1.7 keep
  // cx ≥ 706 and cy ≥ 397 so the view stays inside the capture.
  projects: [
    { t: CUT.S3, cx: 1200, cy: 675, z: 1 },
    { t: 7.5, cx: 720, cy: 410, z: 1.7 },
    { t: 8.55, cx: 1130, cy: 571, z: 1.236 },
    { t: 11.6, cx: 1092, cy: 606, z: 1.3 },
  ],
  // S4: follow the SIKAO window out of its tile, then the stats, then the Nepal photo
  // (the SIKAO window spans capture x 535–1819: from 12.45 s on it fills the screen)
  storyA: [
    { t: 11.3, cx: 1092, cy: 606, z: 1.3 },
    { t: 11.66, cx: 1100, cy: 610, z: 1.31 },
    { t: 12.4, cx: 1176, cy: 598, z: 1.66 },
    { t: 12.9, cx: 1178, cy: 622, z: 1.84 },
    { t: 13.4, cx: 1178, cy: 640, z: 1.88 },
  ],
  // (the stats row is centred at cx ≈ 1180: further right cuts the first card; z ≈ 1.9 leaves
  // room for the summary's last lines above and the story heading below)
  storyB: [
    { t: 13.1, cx: 1180, cy: 540, z: 1.86 },
    { t: 13.55, cx: 1180, cy: 503, z: 1.9 },
    { t: 14.95, cx: 1180, cy: 506, z: 1.93 },
  ],
  storyC: [
    { t: 14.65, cx: 1177, cy: 400, z: 1.84 },
    { t: 15.05, cx: 1177, cy: 432, z: 1.86 },
    { t: 16.25, cx: 1177, cy: 444, z: 1.9 },
  ],
  // S5: close on the conversation (2× capture, so this is still ~1:1)
  chat: [
    { t: 15.8, cx: 1356, cy: 846, z: 2.0 },
    { t: 16.4, cx: 1356, cy: 832, z: 2.05 },
    { t: 19.6, cx: 1356, cy: 786, z: 2.12 },
  ],
  // S7: the same desktop in every mood
  // The whole desktop: the menu-bar sun sits at capture x≈25 and the clock ends at x≈2378, so
  // any push inside the capture cuts the wordmark or the time. S7's motion comes from the
  // floating screen itself instead (a slow dolly and turn, see frameState).
  mood: [{ t: CUT.S7, cx: 1200, cy: 675, z: 1 }],
}

/* ── sky (backdrop) moods ───────────────────────────────────────────── */

/** Mood weights for the backdrop and the caption glass: sunrise underneath, the others fade over it. */
export function skyAt(t) {
  const back = ease.smooth(prog(t, 27.3, 27.95)) // a new day for the phone
  const sunset = ease.smooth(prog(t, 23.84, 24.22)) * (1 - back)
  const night = ease.smooth(prog(t, 24.97, 25.35)) * (1 - back)
  const party = ease.smooth(prog(t, 26.24, 26.75)) * (1 - back)
  return { sunset, night, party, dark: Math.max(night, party) }
}

/* ── the edit ───────────────────────────────────────────────────────── */

/**
 * Everything a frame needs from the captures: views (rounded viewports with their
 * own transform) holding layers (one capture frame each, with a camera, alpha, blur
 * and an optional wipe mask). Drawn back to front.
 */
export function frameState(n) {
  const t = n / FPS
  const views = []

  /* S1 → S5: one screen. Full frame for the boot and the hello, then it lifts off into
     the floating NinaOS screen on the S3 downbeat and stays there through S5. */
  if (t < 19.6) {
    const liftK = ease.spring(prog(t, 6.62, 7.3), 0.78, 7.2)
    const liftBump = Math.sin(Math.PI * prog(t, 6.62, 7.24))
    const rect = lerpRect(FULL, FLOAT, liftK)
    const v = {
      id: 'screen',
      kind: 'screen',
      rect,
      radius: lerp(0, FLOAT_R, clamp(liftK)),
      shadow: clamp(liftK),
      opacity: 1,
      blur: 0,
      tf: { tx: 0, ty: 0, s: 1, rx: 4 * liftBump, ry: -6 * liftBump, rz: 0 },
      layers: [],
    }
    const L = v.layers

    // S1 boot, 1× from frame 0; S2 dissolves in on the downbeat as the boot zooms away
    if (n <= 76) L.push(layer('boot', 'boot', n, { cx: 1200, cy: 675, z: 1 }))
    if (n >= 69 && t < 7.05) {
      const k = ease.smooth(prog(t, CUT.S2, 2.534))
      const out = ease.smooth(prog(t, 6.7, 7.0))
      L.push(layer('hello', 'hello', n, keys(CAM.hello, t), { alpha: n <= 76 ? k : 1, blur: n <= 76 ? 6 * (1 - k) : 8 * out }))
    }
    // S3 projects (blur-dissolve in during the lift)
    if (t >= 6.7 && t < 11.58) {
      const k = ease.smooth(prog(t, 6.7, 7.0))
      const out = ease.smooth(prog(t, 11.3, 11.56))
      L.push(layer('projects', 'projects', n, keys(CAM.projects, t), { alpha: k, blur: 8 * (1 - k) + 6 * out }))
    }
    // S4 SIKAO: tile → window, the stats, the Nepal photo (soft scroll-dissolves)
    if (t >= 11.3 && t < 13.38) {
      const k = ease.smooth(prog(t, 11.3, 11.56))
      const out = ease.smooth(prog(t, 13.1, 13.36))
      L.push(layer('story', 'storyA', n, keys(CAM.storyA, t), { alpha: k, blur: 6 * (1 - k) + 6 * out }))
    }
    if (t >= 13.1 && t < 14.93) {
      const k = ease.smooth(prog(t, 13.1, 13.36))
      const out = ease.smooth(prog(t, 14.65, 14.91))
      L.push(layer('story', 'storyB', n, keys(CAM.storyB, t), { alpha: k, blur: 6 * (1 - k) + 6 * out }))
    }
    if (t >= 14.65 && t < 16.24) {
      const k = ease.smooth(prog(t, 14.65, 14.91))
      L.push(layer('story', 'storyC', n, keys(CAM.storyC, t), { alpha: k, blur: 6 * (1 - k) }))
    }
    // S5 chat: a frosted-glass pane wipes it in across the S5 downbeat
    if (t >= 15.8) {
      const p = ease.inOut(prog(t, 15.8, 16.22))
      L.push(layer('chat', 'chat', n, keys(CAM.chat, t), { wipe: p < 1 ? { kind: 'glass', p, angle: 10, band: 150 } : null }))
    }
    // T5: the screen pushes through and dissolves away as the S6 cards rise
    if (t >= 19.25) {
      const k = ease.inOut(prog(t, 19.25, 19.58))
      v.tf.s = 1 + 0.06 * k
      v.blur = 12 * k
      v.opacity = 1 - k
    }
    views.push(v)
  }

  /* S6: two cards, the record player and the guestbook wall, side by side */
  if (t >= 19.28 && t < CUT.S7) {
    const pre = ease.in(prog(t, 22.571, CUT.S7)) // the 8th-note gap before the drop: a tiny breath in
    // both cards lean in with the riser over the last bar of the build (so the picture never sits still)
    const lean = 1 + 0.03 * ease.inOutSine(prog(t, 21.6, 22.571))
    const card = (id, rect, clip, mapKey, crop, t0, tilt, phase) => {
      const float = 4 * Math.sin(((t - 19.3) / 3.4) * 2 * Math.PI + phase) // scrapbook cards breathe a little
      const k = ease.spring(prog(t, t0, t0 + 0.75), 0.74, 7.2)
      const a = ease.smooth(prog(t, t0, t0 + 0.28))
      const f = fr(clip, MAP[mapKey](n))
      const c = clip === 'guest' ? { ...crop, y: crop.y + guestScroll(f) } : crop
      return {
        id,
        kind: 'card',
        rect,
        radius: 28,
        shadow: 1,
        opacity: a,
        blur: 0,
        tf: { tx: 0, ty: 130 * (1 - k) + float, s: (0.9 + 0.1 * k) * lean * (1 - 0.022 * pre), rx: 0, ry: tilt * (1 - k), rz: 0 },
        layers: [{ clip, map: mapKey, frame: f, cam: fitCam(clip, rect, c), alpha: 1, blur: 0 }],
      }
    }
    views.push(card('music', MUSIC_CARD, 'music', 'music', MUSIC_CROP, 19.3, 10, 0))
    views.push(card('guest', GUEST_CARD, 'guest', 'guest', GUEST_CROP, 19.42, -10, 2.1))
  }

  /* S7: the floating screen again, hard cut on the drop. Sunrise → sunset → night
     (light-sweep wipes on the beats), then the konami code throws a party. */
  if (t >= CUT.S7 && t < 27.82) {
    const cam = keys(CAM.mood, t)
    const punch = 1 + 0.035 * (1 - ease.outQuint(prog(t, CUT.S7, 23.3)))
    const dolly = ease.inOutSine(prog(t, CUT.S7, 27.8)) // the screen drifts toward us and turns a touch
    const ex = ease.inOut(prog(t, 27.25, 27.8))
    const v = {
      id: 'screen7',
      kind: 'screen',
      rect: FLOAT,
      radius: FLOAT_R,
      shadow: 1,
      opacity: 1 - ease.smooth(prog(t, 27.42, 27.8)),
      blur: 9 * ex,
      tf: { tx: -600 * ex, ty: 10 * ex, s: punch * (1 + 0.04 * dolly) * (1 - 0.28 * ex), rx: 0.8 * (1 - dolly), ry: lerp(-1.6, 1.2, dolly) + 26 * ex, rz: 0 },
      layers: [],
    }
    // each sweep is centred on its beat (24.000 and 25.143 s)
    if (t < 24.28) v.layers.push(layer('sunrise', 'sunrise', n, cam))
    if (t >= 23.78 && t < 25.4) {
      const p = ease.inOutSine(prog(t, 23.8, 24.24))
      v.layers.push(layer('sunset', 'sunset', n, cam, { wipe: p < 1 ? { kind: 'sweep', p, angle: 14, feather: 240, glow: [255, 190, 140], glowA: 0.9 } : null }))
    }
    if (t >= 24.92) {
      const p = ease.inOutSine(prog(t, 24.93, 25.37))
      v.layers.push(layer('party', 'party', n, cam, { wipe: p < 1 ? { kind: 'sweep', p, angle: 14, feather: 240, glow: [175, 145, 255], glowA: 0.7 } : null }))
    }
    views.push(v)
  }

  /* S8: the phone. It swings in from beyond the right edge, opaque from its first visible
     frame (no double exposure over the departing desktop), with a touch of motion blur while
     it travels fast, and lands before the tap on Projects (28.37 s). */
  if (t >= 27.3 && t < 32.16) {
    const kin = ease.spring(prog(t, 27.3, 27.95), 0.76, 7.0)
    const kout = ease.inOut(prog(t, 31.62, 32.14))
    const settle = ease.inOutSine(prog(t, 28.1, 31.7))
    views.push({
      id: 'phone',
      kind: 'phone',
      rect: PHONE_SCREEN,
      radius: 58,
      shadow: 1,
      opacity: 1 - kout,
      blur: Math.max(7 * Math.pow(1 - clamp(kin), 1.5), 10 * kout),
      tf: {
        tx: 1480 * (1 - kin),
        ty: 50 * (1 - kin) - 46 * kout + 5 * Math.sin((t - 27.3) * 1.3),
        s: (0.84 + 0.16 * kin) * (1 - 0.08 * kout),
        rx: 3,
        ry: lerp(30, 10, kin) - 4 * settle, // turned a little toward its caption
        rz: 0,
      },
      layers: [layer('phone', 'phone', n, { cx: 585, cy: 1266, z: 1 })],
    })
  }

  /* S9 is drawn live by compose.js and holds on the full end card to the last frame (a player
     that stops there, and a looping one that cuts back to the boot sunrise, both show the URL) */

  return { n, t, views, sky: skyAt(t) }
}

/* ── captions ───────────────────────────────────────────────────────── */

/**
 * The caption track. <em> = Fraunces italic in coral (one per line), <hand> = Caveat.
 * `morph` slides the pill straight from the previous caption instead of re-entering.
 * `at` = [x, y] centre (default: bottom centre, under the floating screen); `size` scales the type.
 */
export const CAPTIONS = [
  { id: 'hi', in: 2.84, out: 4.72, html: 'hi, i’m <em>nina</em> 👋' },
  { id: 'welcome', in: 4.72, out: 6.7, html: 'welcome to my little <em>OS</em>', morph: true },
  { id: 'projects', in: 8.5, out: 11.26, html: '16 projects · 4 ways i 🔗 <em>connect</em>' },
  { id: 'story', in: 11.74, out: 15.78, html: 'every project tells its <em>story</em>' },
  { id: 'chat', in: 16.22, out: 19.24, html: 'ask me <em>anything</em> <hand>(well, almost)</hand>' },
  { id: 'music', in: 19.68, out: 22.62, html: 'my <em>dance-floor</em> playlist · a guestbook for friends' },
  { id: 'moods', in: 23.02, out: 27.2, html: '3 moods · 6 hidden <em>secrets</em> ✨' },
  { id: 'phone', in: 27.96, out: 31.6, html: 'made for your <em>phone</em>, too', at: [1350, 540], size: 1.2 },
]

/** S7 mood label (a small glass tab on the screen's top edge); switches at the middle of each sweep. */
export const MOOD_TAGS = {
  in: 23.12,
  out: 27.22,
  steps: [
    { at: 0, label: 'sunrise', icon: '☀️' },
    { at: 24.02, label: 'sunset', icon: '🌇' },
    { at: 25.16, label: 'night', icon: '🌙' },
    { at: 26.27, label: 'party mode', icon: '🎉' },
  ],
}

/* ── UI accents mixed under the music (promo/.cache/audio/*.wav) ──────── */

/** Output time of capture frame f for a 1× map (n = f + offset). */
// Gains are in dB on top of each file's own level (promo/audio: click −9, pop −7, whoosh −12 dBTP).
// Clicks and pops sit about 3 dB higher against the bed than in the first cut, and the bed itself
// is 2 dB louder (−14 LUFS), so they got +5 dB: they now cut through above 1 kHz, where a phone
// speaker plays them. The whooshes keep their first-cut balance (+2 dB, with the bed): they land
// on the crash at 6.857 s and the swing at 27.43 s, and any louder would push the mix past −1 dBTP.
const at = (offset, f) => (f + offset) / FPS

export const ACCENTS = [
  { file: 'whoosh.wav', at: CUT.S3 - 0.42, gain: 1, why: 'the screen lifts off (whoosh peaks on the S3 downbeat)' },
  { file: 'click.wav', at: at(176, 50), gain: 3, why: 'double-click on Projects (1)' },
  { file: 'click.wav', at: at(176, 53), gain: 1, why: 'double-click on Projects (2)' },
  { file: 'pop.wav', at: at(176, 55), gain: 1, why: 'the Projects window springs open' },
  { file: 'click.wav', at: at(304, 45), gain: 3, why: 'click on the SIKAO tile' },
  { file: 'pop.wav', at: at(304, 47), gain: -1, why: 'the SIKAO window grows out of the tile' },
  { file: 'click.wav', at: 16 + (175 - 168) / FPS, gain: 3, why: 'tap "what\'s your superpower?"' },
  { file: 'pop.wav', at: 16 + (210 - 168) / FPS, gain: -1, why: 'reply bubble "to connect 🔗"' },
  { file: 'pop.wav', at: 543 / FPS + (258 - 255) / FPS, gain: -2, why: 'reply bubble "with my passion…"' },
  { file: 'click.wav', at: at(550, 44), gain: 3, why: 'play on the record player' },
  { file: 'pop.wav', at: at(438, 207), gain: 1, why: 'the note lands on the wall' },
  { file: 'whoosh.wav', at: CUT.S8 - 0.42, gain: 0, why: 'desktop slides away, the phone swings in' },
  { file: 'click.wav', at: 823 / FPS + (49 - 21) / FPS, gain: 2, why: 'tap Projects in the phone dock (28.37 s)' },
  { file: 'click.wav', at: 909 / FPS + (149 - 135) / FPS, gain: 2, why: 'tap SIKAO on the phone (30.77 s)' },
]

/* ── for the README / the report ────────────────────────────────────── */

export const SCENES = [
  { id: 'S1', from: 0, to: CUT.S2, what: 'sunrise boot, full frame', src: 's1-boot 0.00–2.57 s (1×, fine dither against banding), blur-dissolve into S2 on the downbeat' },
  { id: 'S2', from: CUT.S2, to: CUT.S3, what: 'hello: welcome card, slow push-in that eases out (the dock leaves the frame by 3.2 s)', src: 's2-hello 0.00–4.77 s (1×)' },
  { id: 'S3', from: CUT.S3, to: CUT.S4, what: 'screen lifts off; push in on the Projects icon for the double-click (7.53 s); the window zooms out of it → bento grid, tilt hover', src: 's3-projects 0.83–5.73 s (1×)' },
  { id: 'S4', from: CUT.S4, to: CUT.S5, what: 'SIKAO: tile → window (fills the screen from 12.9 s) → stats count-up → Nepal photo', src: 's4-story 1.17–3.27, 4.60–6.43, 10.77–12.37 s (1×, scroll-dissolves)' },
  { id: 'S5', from: CUT.S5, to: CUT.S6, what: 'chat with Nina: tap → typing dots → two replies, handing off on the next typing dots (glass wipe in)', src: 's5-chat 5.40–9.97 s (1×, 3× through the first typing dots)' },
  { id: 'S6', from: CUT.S6, to: CUT.S7, what: 'record player + guestbook wall, two taped cards that lean in with the build', src: 's6-music 0.97–4.53 s; s6-guestbook 4.70–8.27 s (1×; re-shot without the demo "sample" chips)' },
  { id: 'S7', from: CUT.S7, to: CUT.S8, what: 'sunrise → sunset → night sweeps on the beats, konami party; the whole desktop stays in frame while the screen dollies in', src: 's7-mood-sunrise 0.00–1.43 s, s7-mood-sunset 0.93–2.53 s, s7-party 0.13–3.03 s (1×)' },
  { id: 'S8', from: CUT.S8, to: CUT.S9, what: 'phone swings in and lands; tap Projects (28.37 s) → Projects sheet → SIKAO sheet', src: 's8-phone 0.57–6.33 s (1×, 3× through the grid scroll)' },
  { id: 'S9', from: CUT.S9, to: CUT.END, what: 'end card: sun rises, NinaOS, URL, "come say hi ✨"; complete at 34.6 s and held to the last frame', src: 'drawn live (NinaLogo geometry)' },
]
