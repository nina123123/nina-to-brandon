import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { Place } from '../../content/types'
import { mixPalette, mixRGB, nightness, parseColor, readPalette, type RGB } from '../../fx/wallpaper/palette'
import { useFinePointer, useReducedMotion } from '../../os/useMedia'
import { AIR, GLOBE_ARCS, lonDelta, PIN_VECS, rotate, viewMatrix, type Pose, type Vec3 } from './globeGeo'
import { createGlobeRenderer, type GlobeArcState, type GlobeColors, type GlobeRenderer } from './globeGL'
import { PINS, pinIndex, pinLabel } from './mapData'
import { PinArt, Tip } from './PinParts'
import { spreadPoints, type Point } from './projection'
import './deskglobe.css'

/*
 * The desktop's travel globe: a see-through glass marble that slowly turns on
 * the wallpaper, with Nina's pins and flight arcs on it.
 *
 * The sphere, land and arcs are WebGL (globeGL.ts) on one canvas at full DPR;
 * the pins are real <button>s on top (WorldMap's pin look and hello tooltip,
 * from PinParts + map.css: the root is a `.wm`), moved every frame straight
 * in the DOM. React only renders when the hot pin, the roving pin or the
 * intro phase change.
 *
 * Motion: one slow turn every 140 s, starting a little west of the homes (so
 * Europe's stars sit on the visible edge and their flights land on them).
 * Pointing at the globe (or keyboard focus on a pin) eases the spin to a stop;
 * dragging (from the disc or a pin) spins it, with a little glide (and tips
 * it, which settles back once nothing's pointed at); a pin that gets keyboard
 * focus (or focus while it's round the back) turns to the front. The loop caps at 30 fps (60 while you
 * drag) and sleeps whenever nothing moves (a home's hello included: only a
 * star's flight has dots flowing), while `paused` (windows over it: only a
 * turn to a focused pin, a drag or a mood's crossfade finishes) and while the
 * tab is hidden. With reduced motion it's a still globe in that same rest pose
 * (a drag moves it and it stays where it's left; focus jumps; moods still
 * crossfade, like the wallpaper's).
 *
 * Pins round the back stay in the accessibility tree (a screen reader's list
 * doesn't change as it turns), just invisible and out of the pointer's way;
 * near the edge they fade and stop taking the pointer. Where crowded pins' hit
 * areas overlap, a click or a tap (and the mouse's hello) goes to the pin whose
 * middle is nearest the pointer (where it was pressed), i.e. the star you see
 * under it. The "my homes ♥"
 * doodle points at the hearts while they face you.
 *
 * If WebGL is missing or fails (or a lost context doesn't come back), it calls
 * onFail and DeskMap shows the flat ghost map instead.
 */

/** seconds per turn: a slow drift you notice rather than watch */
const TURN = 140
/** degrees per second (≈ 2.6), eastwards like the real Earth */
const SPIN = -360 / TURN
/** the view looks down from this latitude, so the north (all of Nina's places) leans in */
const TILT = 24
/** between the two homes, Qingdao and Busan */
const HOME_LON = (() => {
  const homes = PINS.filter((p) => p.home).map((p) => p.place.lon)
  return homes.length ? homes.reduce((a, b) => a + b, 0) / homes.length : 120
})()
/** where the globe rests (and starts turning from): a little west of the homes, so Europe's
    stars sit on the visible edge rather than just past it, where their 17 flights would hook
    over the limb */
const REST_LON = HOME_LON - 22
const ARC_DRAW = 1.5 // s per arc in the intro
const FADE_MS = 900 // mood crossfade
/** a pin is on the far side below this depth (view z): invisible, out of the pointer's way */
const BACK_Z = 0.02
/** …and this close to the edge it's too faint to aim at: it lets the pointer through to the globe */
const LIMB_Z = 0.08
/** crowded pins are nudged at least this far apart (px): a fine pointer's hit size */
const SPREAD = 17
/** …and on touch, far enough that each star's own middle is its own 40px target, not a neighbour's */
const SPREAD_TOUCH = 22
/** a pin coming round the edge makes room for itself gradually, over this much depth past LIMB_Z */
const SPREAD_FADE = 0.15
/** the hearts, west → east ("my homes ♥" points at one of them: fitDoodle) */
const HOMES = PINS.flatMap((p, i) => (p.home ? [i] : [])).sort((a, b) => PINS[a].place.lon - PINS[b].place.lon)
/** The doodle's shape (map.css .wm--widget .wm-doodle__*, px from its origin; mirrored: x flips): the
    arrow's tip, its tail (from the tip) and where the words start, turned −6° */
const DOODLE_TIP = { x: 17, y: 12 }
const DOODLE_TAIL = { x: 13.4, y: 11.6 }
const DOODLE_WORDS = { x: 33, y: 17, turn: -6 }
/** …and how it may move to keep clear of the pins, in order of preference: swung about its tip (degrees,
    clockwise: the words go lower or higher, the arrow still points at the heart's middle; below Busan
    up to 30°, then the least swing whichever way round), and its tip a little further from the heart
    (px past its edge) */
const DOODLE_TURNS = [[0], [15, -15], [30, -25], [45]]
const DOODLE_GAPS = [1.5, 6]
/** the doodle shows while both hearts face you at least this much (view z), fading in up to 0.6 */
const DOODLE_Z = 0.3
/** …and which way round, in order of preference: [mirrored across, mirrored up] */
const DOODLE_SIDES: readonly (readonly [boolean, boolean])[] = [
  [false, false],
  [false, true],
  [true, false],
  [true, true],
]
/** pins whose flight has dots flowing along it while they say hello (not the homes: the loop can sleep) */
const FLOWS = new Set(GLOBE_ARCS.filter((a) => !a.link).map((a) => a.id))

type Props = {
  paused: boolean
  /** Accessible name of the group of pins */
  label: string
  /** null: open the map as it is; a place: open its postcard. `sound`: nobody clicked yet (keyboard) */
  onOpen: (place: Place | null, sound: boolean) => void
  /** No WebGL (or it broke for good): show the flat map instead */
  onFail: () => void
}

type Phase = 'wait' | 'play' | 'done'

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function glFlag(name: 'force' | 'off') {
  try {
    return new URLSearchParams(location.search).get('gl') === name
  } catch {
    return false
  }
}

/** The wallpaper's palette + the map's arc tokens (read off the .wm root, per mood) */
function readColors(root: HTMLElement): GlobeColors {
  const pal = readPalette(document.documentElement)
  const cs = getComputedStyle(root)
  const tok = (name: string, fallback: RGB): RGB => parseColor(cs.getPropertyValue(name)) ?? fallback
  return { pal, night: nightness(pal), arcA: tok('--wm-arc-a', pal.d), arcB: tok('--wm-arc-b', pal.e), link: tok('--wm-heart-b', pal.d) }
}

function mixColors(a: GlobeColors, b: GlobeColors, t: number): GlobeColors {
  const pal = mixPalette(a.pal, b.pal, t)
  return { pal, night: nightness(pal), arcA: mixRGB(a.arcA, b.arcA, t), arcB: mixRGB(a.arcB, b.arcB, t), link: mixRGB(a.link, b.link, t) }
}

const rgbsOf = (c: GlobeColors) => [c.pal.a, c.pal.b, c.pal.c, c.pal.d, c.pal.e, c.arcA, c.arcB, c.link]
/** (an <html> class change, like a window drag starting, isn't a new mood) */
function sameColors(a: GlobeColors, b: GlobeColors) {
  const y = rgbsOf(b)
  return rgbsOf(a).every((x, i) => Math.abs(x[0] - y[i][0]) + Math.abs(x[1] - y[i][1]) + Math.abs(x[2] - y[i][2]) < 1e-3)
}

/** Writes an inline style only when it changes (every write restyles the element) */
function setStyle(el: HTMLElement, prop: 'opacity' | 'transform', value: string) {
  if (el.style[prop] !== value) el.style[prop] = value
}

/** Pins sorted west → east: the left / right arrow keys walk around the globe */
const BY_LON = PINS.map((_, i) => i).sort((a, b) => PINS[a].place.lon - PINS[b].place.lon || PINS[b].place.lat - PINS[a].place.lat)

/** The pin (index) you can see whose middle is nearest (x, y), viewport px, or `own` (DeskGlobe's nearestPin) */
function nearestOf(els: readonly (HTMLElement | null)[], x: number, y: number, own: number) {
  let best = own
  let bestD = Infinity
  els.forEach((el, i) => {
    if (!el || el.dataset.side !== 'front') return
    const r = el.getBoundingClientRect()
    const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y)
    if (d < bestD) {
      bestD = d
      best = i
    }
  })
  return best
}

/** Everything the frame loop reads and writes: lives in a ref, so a frame never renders React */
function makeLive() {
  return {
    pose: { lon: REST_LON, tilt: TILT } as Pose,
    spin: SPIN,
    /** glide after a flick (deg/s) */
    vel: 0,
    /** a turn to bring a focused pin to the front (start −1: on the next frame) */
    tween: null as { from: number; to: number; start: number; dur: number } | null,
    drag: null as { id: number; x0: number; y0: number; lon0: number; tilt0: number; moved: boolean; lx: number; lt: number; v: number } | null,
    suppressClick: false,
    /** where the last press came down (viewport px) and the pin nearest it then (−1: none): see clickedPin */
    press: null as { x: number; y: number; k: number } | null,
    hover: false,
    hoverK: 0,
    focusIn: false,
    hot: null as string | null,
    /** the hello's size, measured when it changes (not every frame) */
    tipW: 0,
    tipH: 0,
    phase: 'wait' as Phase,
    introAt: 0,
    reduced: false,
    paused: false,
    hidden: false,
    rove: 0,
    /** pins' true spots in root px, z = depth (> 0 faces the viewer) */
    screen: PINS.map(() => ({ x: 0, y: 0, z: 1 })),
    /** where the pins are drawn (crowded ones nudged apart): the hello points here */
    shown: PINS.map(() => ({ x: 0, y: 0 })),
    /** each pin's nudge last frame: the next frame's spread starts from it, so it carries on smoothly */
    nudge: PINS.map(() => ({ x: 0, y: 0 })),
    /** a mouse or trackpad (the pins' spread is wider on touch) */
    fine: true,
    /** the marks' radii (deskglobe.css --pin-star / --pin-heart, bigger on touch): pins stay on the disc */
    starR: 0,
    heartR: 0,
    /** the doodle's words' size (measured once the font is in) and where it goes (null: nowhere fits) */
    wordsW: 90,
    wordsH: 16,
    /** the disc's radius (px), for the doodle's spacing */
    discR: 280,
    doodle: null as DoodleSpot | null,
    /** the doodle's depth fade and spot, as last written */
    doodleK: '',
    doodleAt: '',
    /** set by the mount effect: draw now and wake the loop if anything moves */
    wake: () => {},
    /** set by the mount effect: build the continents now if they're still waiting */
    landNow: () => {},
  }
}

type Live = ReturnType<typeof makeLive>
/** where the doodle's arrow tip goes (root px); the doodle is mirrored across (`flip`: it points at the
    western heart from the left) and / or up (`up`: from above), swung `turn`° about its tip, its tip
    `gap` px off the heart's edge */
type DoodleSpot = { x: number; y: number; flip: boolean; up: boolean; turn: number; gap: number }

/**
 * Finds a spot for "my homes ♥". Its arrow's tip on a heart's edge, pointing at its middle: preferably
 * the eastern heart (Busan) from the lower right, with the words out in the open sea; mirrored (from
 * above, or onto the western heart from the left) where Japan's or China's pins are in the way or the
 * box has no room. The tip is clear of the other pins (12px on a full-size globe: Jeju sits just past
 * Busan), the arrow and the words clear of every pin you can see, all of it inside the box. Keeps the
 * last spot while it still fits (no hopping about as the globe turns); null when nothing fits.
 */
function fitDoodle(L: Live, w: number, h: number): DoodleSpot | null {
  // a little less than 12px on a small globe, where the whole cluster is tighter (but never touching)
  const clear = Math.min(12, (12 * L.discR) / 280)
  const tryAt = (flip: boolean, up: boolean, turn: number, gap: number): DoodleSpot | null => {
    const s = flip ? -1 : 1
    const t = up ? -1 : 1
    const heart = HOMES[flip ? 0 : HOMES.length - 1]
    const a = (s * t * turn * Math.PI) / 180
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    // doodle px (from the tip, as drawn unmirrored) → px from the tip as placed
    const turned = (lx: number, ly: number) => ({ x: s * lx * ca - t * ly * sa, y: s * lx * sa + t * ly * ca })
    const lead = turned(DOODLE_TAIL.x, DOODLE_TAIL.y)
    const len = Math.hypot(lead.x, lead.y)
    const H = L.shown[heart]
    const reach = L.heartR + gap
    const tip = { x: H.x + (lead.x / len) * reach, y: H.y + (lead.y / len) * reach }
    const tail = { x: tip.x + lead.x, y: tip.y + lead.y }
    const mid = turned(DOODLE_WORDS.x - DOODLE_TIP.x + L.wordsW / 2, DOODLE_WORDS.y - DOODLE_TIP.y + L.wordsH / 2)
    const c = { x: tip.x + mid.x, y: tip.y + mid.y }
    const wa = (s * t * (DOODLE_WORDS.turn + turn) * Math.PI) / 180
    const wc = Math.cos(wa)
    const ws = Math.sin(wa)
    const hw = L.wordsW / 2
    const hh = L.wordsH / 2
    const inBox = (p: Point) => p.x > 4 && p.x < w - 4 && p.y > 4 && p.y < h - 4
    if (!inBox(tip) || !inBox(tail)) return null
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (!inBox({ x: c.x + u * hw * wc - v * hh * ws, y: c.y + u * hw * ws + v * hh * wc })) return null
    for (let i = 0; i < PINS.length; i++) {
      if (L.screen[i].z <= LIMB_Z) continue
      const p = L.shown[i]
      // (the marks are spiky: most of their half-size, and a little air)
      const rad = (PINS[i].home ? L.heartR : L.starR) * 0.8
      if (i !== heart) {
        if (Math.hypot(p.x - tip.x, p.y - tip.y) < Math.max(clear, rad + 3.5)) return null
        // the arrow: a line from tip to tail
        const k = Math.max(0, Math.min(1, ((p.x - tip.x) * lead.x + (p.y - tip.y) * lead.y) / (len * len)))
        if (Math.hypot(p.x - tip.x - lead.x * k, p.y - tip.y - lead.y * k) < rad + 1) return null
      }
      // the words: a turned box
      const dx = p.x - c.x
      const dy = p.y - c.y
      const ox = Math.max(0, Math.abs(dx * wc + dy * ws) - hw)
      const oy = Math.max(0, Math.abs(-dx * ws + dy * wc) - hh)
      if (Math.hypot(ox, oy) < rad + 1.5) return null
    }
    return { x: tip.x, y: tip.y, flip, up, turn, gap }
  }
  const search = (sides: readonly (readonly [boolean, boolean])[], most = DOODLE_TURNS.length) => {
    for (const turns of DOODLE_TURNS.slice(0, most)) {
      for (const [flip, up] of sides) {
        for (const gap of DOODLE_GAPS) {
          for (const turn of turns) {
            const spot = tryAt(flip, up, turn, gap)
            if (spot) return spot
          }
        }
      }
    }
    return null
  }
  // the last spot while it still fits; when it has to move, a small swing on the side it's on before
  // going round to another
  if (L.doodle) {
    const { flip, up, turn, gap } = L.doodle
    const spot = tryAt(flip, up, turn, gap) ?? search([[flip, up]], 2)
    if (spot) return spot
  }
  // (below Busan, out over the sea, is where the flights aren't: worth a bigger swing first)
  return search(DOODLE_SIDES.slice(0, 1), 3) ?? search(DOODLE_SIDES)
}

export function DeskGlobe({ paused, label, onOpen, onFail }: Props) {
  const fine = useFinePointer()
  const reduced = useReducedMotion()
  const raw = useId()
  const tipId = `dg${raw.replace(/[^a-zA-Z0-9_-]/g, '')}-tip`

  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const discRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const doodleRef = useRef<HTMLDivElement>(null)
  const pinEls = useRef<(HTMLButtonElement | null)[]>([])

  const [ready, setReady] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const [rove, setRove] = useState(() => pinIndex.get(PINS.find((p) => p.home)?.place.id ?? '') ?? 0)
  const [docHidden, setDocHidden] = useState(false)
  const [intro, setIntro] = useState<Phase>('wait')
  const phase: Phase = reduced && ready ? 'done' : intro

  const live = useRef<ReturnType<typeof makeLive> | null>(null)
  /** The loop's state, made on first use (in an effect or a handler, never while rendering) */
  const get = () => (live.current ??= makeLive())
  const failRef = useRef(onFail)

  // the loop reads the latest props and state from here
  useLayoutEffect(() => {
    const L = get()
    failRef.current = onFail
    // just uncovered: the continents must be there for the reveal
    if (L.paused && !paused) L.landNow()
    L.paused = paused
    if (L.hot !== hot) {
      L.hot = hot
      const tip = tipRef.current
      L.tipW = tip?.offsetWidth ?? 0
      L.tipH = tip?.offsetHeight ?? 0
    }
    L.rove = rove
    if (L.fine !== fine || !L.starR) {
      const cs = rootRef.current ? getComputedStyle(rootRef.current) : null
      L.starR = (parseFloat(cs?.getPropertyValue('--pin-star') ?? '') || 13) / 2
      L.heartR = (parseFloat(cs?.getPropertyValue('--pin-heart') ?? '') || 18) / 2
    }
    L.fine = fine
    if (L.phase !== phase) {
      if (phase === 'play') L.introAt = performance.now()
      L.phase = phase
    }
    if (reduced !== L.reduced) {
      L.reduced = reduced
      // a still globe, at rest
      if (reduced) {
        L.vel = 0
        L.spin = 0
        L.tween = null
        L.pose = { lon: REST_LON, tilt: TILT }
      }
    }
    L.wake()
  })

  /* ── the renderer and the frame loop (mounted once) ── */
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    const disc = discRef.current
    if (!canvas || !root || !disc) return
    const L = get()
    if (glFlag('off')) {
      failRef.current()
      return
    }
    let renderer: GlobeRenderer | null = null
    let lostTimer = 0
    let raf = 0
    let last = 0
    let time = 0
    let lost = false
    const m = new Float32Array(9)
    const size = { w: 0, h: 0, side: 0, ox: 0, oy: 0, r: 0, dpr: 0 }
    const arcs = GLOBE_ARCS.map((): GlobeArcState => ({ progress: 0, lit: 0, hot: false, dim: 0 }))
    let colors = readColors(root)
    let fade: { from: GlobeColors; to: GlobeColors; start: number } | null = null

    const colorsAt = (now: number) => {
      if (!fade) return colors
      const t = Math.min(1, (now - fade.start) / FADE_MS)
      const c = mixColors(fade.from, fade.to, easeInOut(t))
      if (t >= 1) {
        colors = fade.to
        fade = null
      }
      return c
    }

    const placeTip = () => {
      const tip = tipRef.current
      const i = L.hot ? pinIndex.get(L.hot) : undefined
      if (!tip || i === undefined) return
      // (where the pin is drawn, not its true spot: crowded ones are nudged apart)
      const p = L.shown[i]
      const tw = L.tipW
      const th = L.tipH
      const lift = PINS[i].home ? 18 : 14
      // (above the pin, unless that would leave the box: the root clips)
      const below = p.y - lift - th < 6
      const x = Math.min(Math.max(p.x - tw / 2, 6), size.w - tw - 6)
      const y = below ? p.y + lift : p.y - lift - th
      tip.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      tip.dataset.side = below ? 'below' : 'above'
      tip.style.setProperty('--tail', `${(p.x - x).toFixed(1)}px`)
    }

    /** Pins: project, fade towards the limb, hide on the far side, nudge crowded ones apart */
    /** the pose, size and gap the pins were last placed for: while the globe holds still they stay put */
    const placedFor: number[] = []
    const placePins = () => {
      const cx = size.ox + size.side / 2
      const cy = size.oy + size.side / 2
      const gap = L.fine ? SPREAD : SPREAD_TOUCH
      const key = [...m, cx, cy, size.r, gap, L.wordsW, L.wordsH]
      if (key.some((k, i) => k !== placedFor[i])) {
        placedFor.splice(0, placedFor.length, ...key)
        const v: Vec3 = [0, 0, 0]
        const front: Point[] = []
        const frontIdx: number[] = []
        const weights: number[] = []
        for (let i = 0; i < PINS.length; i++) {
          const [x, y, z] = PIN_VECS[i]
          rotate(m, x, y, z, v)
          const p = L.screen[i]
          p.x = cx + v[0] * size.r
          p.y = cy - v[1] * size.r
          p.z = v[2]
          const nudge = L.nudge[i]
          // (the faint ones at the edge stay put: nudging them would push them off the disc)
          if (v[2] > LIMB_Z) {
            // starting from last frame's nudge (eased back a little towards the true spot), the
            // spread carries on smoothly instead of flipping a cluster's arrangement from frame to frame
            front.push({ x: p.x + nudge.x * 0.85, y: p.y + nudge.y * 0.85 })
            frontIdx.push(i)
            // and a pin coming round the edge makes room for itself gradually
            weights.push(smoothstep(LIMB_Z, LIMB_Z + SPREAD_FADE, v[2]))
          } else {
            nudge.x = 0
            nudge.y = 0
          }
          L.shown[i].x = p.x
          L.shown[i].y = p.y
        }
        // (Kobe & Osaka, Strasbourg & the border pin, the Yangtze delta): a thread points back to the true spot.
        // A pin that gets pushed out towards the edge is pulled back in along the radius, so a star you can
        // see never hangs off the globe on the wallpaper (no further in than its true spot, though: one
        // that is right at the edge stays where it is), and the spread runs again around it
        const keepOn = (pts: Point[]) =>
          frontIdx.forEach((i, k) => {
            const at = pts[k]
            const p = L.screen[i]
            const ex = at.x - cx
            const ey = at.y - cy
            const ed = Math.hypot(ex, ey)
            const lim = Math.max(size.r - (PINS[i].home ? L.heartR : L.starR) - 2, Math.hypot(p.x - cx, p.y - cy))
            if (ed > lim) {
              at.x = cx + (ex * lim) / ed
              at.y = cy + (ey * lim) / ed
            }
          })
        let spread = spreadPoints(front, gap, weights)
        keepOn(spread)
        for (let pass = 0; pass < 2; pass++) {
          spread = spreadPoints(spread, gap, weights, 10)
          keepOn(spread)
        }
        frontIdx.forEach((i, k) => {
          const at = spread[k]
          const p = L.screen[i]
          L.shown[i].x = at.x
          L.shown[i].y = at.y
          L.nudge[i].x = at.x - p.x
          L.nudge[i].y = at.y - p.y
        })
        // (while the hearts face you: otherwise it's hidden and keeps its last spot)
        if (HOMES.length && HOMES.every((i) => L.screen[i].z > DOODLE_Z)) L.doodle = fitDoodle(L, size.w, size.h)
      }
      // keyboard focus (the ring shows) holds the spin and turns its pin to the front; a click, a tap
      // or a postcard handing focus back doesn't, so that pin goes round the back like the rest
      const active = document.activeElement
      const kbPin = active instanceof HTMLElement && active.matches('.wm-pin:focus-visible') ? active : null
      let roveHidden = false
      for (let i = 0; i < PINS.length; i++) {
        const el = pinEls.current[i]
        if (!el) continue
        const p = L.screen[i]
        // round the back: invisible and out of the pointer's way, but still in the accessibility
        // tree (a keyboard-focused one shows: it's turning to the front)
        const side = el === kbPin || p.z > LIMB_Z ? 'front' : p.z > BACK_Z ? 'limb' : 'back'
        if (el.dataset.side !== side) el.dataset.side = side
        if (side !== 'front' && i === L.rove) roveHidden = true
        if (side === 'back') {
          setStyle(el, 'opacity', '0')
          continue
        }
        const at = L.shown[i]
        setStyle(el, 'transform', `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`)
        setStyle(el, 'opacity', smoothstep(BACK_Z, 0.2, p.z).toFixed(2))
        // smaller towards the edge: the mark only (deskglobe.css), never the button's hit area
        const k = (0.82 + 0.18 * Math.max(0, p.z)).toFixed(2)
        if (el.style.getPropertyValue('--dglobe-k') !== k) el.style.setProperty('--dglobe-k', k)
        const dx = p.x - at.x
        const dy = p.y - at.y
        const d = Math.hypot(dx, dy)
        const tether = el.firstElementChild as HTMLElement | null
        if (tether) setStyle(tether, 'transform', d > 2.5 ? `rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scaleX(${d.toFixed(1)})` : 'scaleX(0)')
      }
      // the one tab stop always stays on a pin you can see clearly: the one nearest the middle
      if (roveHidden) {
        const best = L.screen.reduce((a, p, b) => (p.z > L.screen[a].z ? b : a), 0)
        if (L.screen[best].z > LIMB_Z) {
          L.rove = best
          setRove(best)
        }
      }

      // "my homes ♥" points at the hearts while they face you (fitDoodle), and steps aside for a hello
      const doodle = doodleRef.current
      if (doodle && HOMES.length) {
        let z = 1
        for (const i of HOMES) z = Math.min(z, L.screen[i].z)
        const spot = L.doodle
        if (spot) {
          const s = spot.flip ? -1 : 1
          // (it turns about the arrow's tip: deskglobe.css sets the transform-origin there)
          setStyle(doodle, 'transform', `translate3d(${(spot.x - s * DOODLE_TIP.x).toFixed(1)}px, ${(spot.y - DOODLE_TIP.y).toFixed(1)}px, 0) rotate(${s * (spot.up ? -1 : 1) * spot.turn}deg)`)
          const flip = spot.flip ? 'true' : 'false'
          if (doodle.dataset.flip !== flip) doodle.dataset.flip = flip
          const up = spot.up ? 'true' : 'false'
          if (doodle.dataset.up !== up) doodle.dataset.up = up
          // a new swing or side fades in where it lands (deskglobe.css), rather than jumping across
          const at = `${flip}${up}${spot.turn}/${spot.gap}`
          if (at !== L.doodleAt) {
            if (L.doodleAt) doodle.dataset.hop = doodle.dataset.hop === 'a' ? 'b' : 'a'
            L.doodleAt = at
          }
        }
        const depth = smoothstep(DOODLE_Z, 0.6, z).toFixed(2)
        if (depth !== L.doodleK) {
          doodle.style.setProperty('--dglobe-fade', depth)
          L.doodleK = depth
        }
        // (only gone when the hearts near the edge or turn away, or nowhere around them fits)
        const show = !L.hot && z > DOODLE_Z && spot ? 'true' : 'false'
        if (doodle.dataset.show !== show) doodle.dataset.show = show
      }

      if (L.hot) {
        const i = pinIndex.get(L.hot)
        // its pin went round the back: let the hello go (only that one: with reduced motion a focus
        // jump lands here before the newly focused pin's hello has reached L.hot)
        if (i !== undefined && L.screen[i].z <= BACK_Z && pinEls.current[i] !== kbPin) {
          const gone = L.hot
          setHot((h) => (h === gone ? null : h))
        } else placeTip()
      }
    }

    /** The reveal (arcs fly out from home) and which arcs a hovered pin lights up */
    const updateArcs = (now: number) => {
      const t = L.phase === 'done' ? Infinity : L.phase === 'play' ? (now - L.introAt) / 1000 : -1
      const hotPin = L.hot ? PINS[pinIndex.get(L.hot) ?? -1] : undefined
      GLOBE_ARCS.forEach((arc, k) => {
        const st = arcs[k]
        const delay = arc.link ? 0 : 0.25 + arc.order * 0.07
        st.progress = t === Infinity ? 1 : t < 0 ? 0 : easeInOut(Math.min(1, Math.max(0, (t - delay) / (arc.link ? 0.9 : ARC_DRAW))))
        st.hot = !arc.link && arc.id === L.hot
        // a home lights every flight that leaves it, and the 🔗 to the other home
        const lit = st.hot ? 1 : hotPin?.home && (arc.from === hotPin.place.id || arc.link) ? 0.5 : 0
        st.lit = lit
        st.dim = hotPin && !lit ? 1 : 0
      })
    }

    const draw = (now: number) => {
      if (!renderer || lost || !size.r) return
      viewMatrix(L.pose, m)
      placePins()
      updateArcs(now)
      renderer.draw({ m, cx: size.side / 2, cy: size.side / 2, r: size.r, colors: colorsAt(now), arcs, time, hover: L.hoverK })
    }

    /** After a drag the tilt settles back, once nothing's pointed at (with reduced motion it stays) */
    const tiltSettles = () => !L.reduced && !L.drag?.moved && !L.hover && !L.hot && !L.focusIn && L.pose.tilt !== TILT

    /** Is anything still moving? (if not, the loop sleeps) */
    const moving = () => {
      if (!renderer || lost || L.hidden || !size.r) return false
      // the continents fade in once they're rasterised, even under a window (it's 0.6 s)
      if (renderer.landFading()) return true
      // under a window only a turn to a focused pin, a drag and its glide, or a mood's crossfade carry on
      if (L.paused) return !!L.tween || !!L.drag?.moved || L.vel !== 0 || !!fade
      const want = L.reduced || L.hover || L.focusIn ? 0 : SPIN
      return (
        !!L.drag?.moved ||
        !!L.tween ||
        L.vel !== 0 ||
        L.spin !== want ||
        want !== 0 ||
        tiltSettles() ||
        L.hoverK !== (L.hover ? 1 : 0) ||
        L.phase === 'play' ||
        (!!L.hot && FLOWS.has(L.hot) && !L.reduced) ||
        !!fade
      )
    }

    const step = (dt: number, now: number) => {
      const pose = L.pose
      if (!L.reduced) time += dt
      if (L.tween) {
        if (L.tween.start < 0) L.tween.start = now
        const t = L.reduced ? 1 : Math.min(1, (now - L.tween.start) / L.tween.dur)
        pose.lon = L.tween.from + (L.tween.to - L.tween.from) * easeInOut(t)
        if (t >= 1) L.tween = null
      } else if (!L.drag?.moved) {
        // a pin saying hello stays right under the pointer: no easing out, it stops at once
        if (L.hot) {
          L.spin = 0
          L.vel = 0
        }
        const want = L.reduced || L.hover || L.focusIn ? 0 : SPIN
        // settles quickly under the pointer, picks up again gently
        L.spin += (want - L.spin) * (1 - Math.exp(-dt / (want ? 1.1 : 0.35)))
        if (Math.abs(L.spin - want) < 0.02) L.spin = want
        L.vel *= Math.exp(-dt / 0.45)
        if (Math.abs(L.vel) < 0.3) L.vel = 0
        // (under a window the turn holds: a glide, a crossfade or the continents frosting in draw
        // frames there without setting it going)
        pose.lon += ((L.paused ? 0 : L.spin) + L.vel) * dt
      }
      if (tiltSettles()) {
        pose.tilt += (TILT - pose.tilt) * (1 - Math.exp(-dt / 1.4))
        if (Math.abs(pose.tilt - TILT) < 0.02) pose.tilt = TILT
      }
      pose.lon = ((((pose.lon + 180) % 360) + 360) % 360) - 180
      const hk = L.hover ? 1 : 0
      L.hoverK += (hk - L.hoverK) * Math.min(1, dt / 0.22)
      if (Math.abs(L.hoverK - hk) < 0.003) L.hoverK = hk
    }

    const frame = (now: number) => {
      raf = 0
      // nothing moves any more: draw once as it is (a jump to the rest pose, say, that landed while
      // this frame was on its way) and sleep
      if (!moving() && !L.drag) {
        last = 0
        draw(now)
        return
      }
      const busy = !!L.drag?.moved || !!L.tween || L.vel !== 0
      const interval = 1000 / (busy ? 60 : 30)
      if (last && now - last < interval - 2) {
        raf = requestAnimationFrame(frame)
        return
      }
      const dt = last ? Math.min(0.25, (now - last) / 1000) : 0
      last = now
      step(dt, now)
      draw(now)
      if (moving()) raf = requestAnimationFrame(frame)
      else last = 0
    }

    const start = () => {
      if (raf || !moving()) return
      last = 0
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      cancelAnimationFrame(raf)
      raf = 0
      last = 0
    }
    L.wake = () => {
      if (!renderer || lost) return
      if (!raf) draw(performance.now())
      start()
    }
    L.landNow = () => renderer?.landNow()

    renderer = createGlobeRenderer(canvas, {
      force: glFlag('force'),
      onLost: () => {
        lost = true
        stop()
        // give the browser a moment to bring it back, then settle for the flat map
        lostTimer = window.setTimeout(() => failRef.current(), 4000)
      },
      onRestored: () => {
        window.clearTimeout(lostTimer)
        lost = false
        L.wake()
      },
      onFail: () => failRef.current(),
      onLand: () => L.wake(),
    })
    if (!renderer) {
      failRef.current()
      return
    }

    /** the doodle's words, for fitting it among the pins (again once the handwriting font is in) */
    const measureWords = () => {
      const words = doodleRef.current?.querySelector<HTMLElement>('.wm-doodle__text')
      if (words?.offsetWidth) {
        L.wordsW = words.offsetWidth
        L.wordsH = words.offsetHeight
      }
    }
    void document.fonts?.ready.then(() => {
      if (!renderer) return
      measureWords()
      L.wake()
    })

    const measure = () => {
      // the layout box, never getBoundingClientRect (the widget's entrance plays a scale animation)
      const w = root.clientWidth
      const h = root.clientHeight
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      if (!w || !h || !renderer) return
      if (size.w === w && size.h === h && size.dpr === dpr) return
      const side = Math.min(w, h)
      Object.assign(size, { w, h, side, ox: (w - side) / 2, oy: (h - side) / 2, r: side / 2 / AIR, dpr })
      L.discR = size.r
      measureWords()
      Object.assign(canvas.style, { left: `${size.ox}px`, top: `${size.oy}px`, width: `${side}px`, height: `${side}px` })
      Object.assign(disc.style, {
        left: `${size.ox + side / 2 - size.r}px`,
        top: `${size.oy + side / 2 - size.r}px`,
        width: `${size.r * 2}px`,
        height: `${size.r * 2}px`,
      })
      renderer.resize(side, side, dpr)
      draw(performance.now())
      setReady(true)
      start()
    }
    measure()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(root)

    // moved to a screen with another pixel ratio (no resize): render sharp there
    let dprQuery: MediaQueryList | null = null
    const onDpr = () => {
      measure()
      watchDpr()
    }
    const watchDpr = () => {
      dprQuery?.removeEventListener('change', onDpr)
      dprQuery = typeof window.matchMedia === 'function' ? window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`) : null
      dprQuery?.addEventListener('change', onDpr)
    }
    watchDpr()

    // moods crossfade like the wallpaper's, which does that with reduced motion and under windows too
    // (a fade isn't motion); they just switch while the tab is hidden
    const mo = new MutationObserver(() => {
      const next = readColors(root)
      if (sameColors(next, fade ? fade.to : colors)) return
      if (L.hidden) {
        fade = null
        colors = next
      } else fade = { from: colorsAt(performance.now()), to: next, start: performance.now() }
      L.wake()
    })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mood', 'data-party', 'style', 'class'] })

    const onVis = () => {
      L.hidden = document.visibilityState === 'hidden'
      setDocHidden(L.hidden)
      if (L.hidden) stop()
      else L.wake()
    }
    onVis()
    document.addEventListener('visibilitychange', onVis)

    return () => {
      window.clearTimeout(lostTimer)
      stop()
      ro?.disconnect()
      dprQuery?.removeEventListener('change', onDpr)
      mo.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      L.wake = () => {}
      L.landNow = () => {}
      renderer?.destroy()
      renderer = null
    }
    // mounted once: everything that changes is read from the live state
  }, [])

  /* ── intro: arcs fly out from home once the globe is first really seen ── */
  // (not while paused: under the welcome card it waits, so closing that sets them flying)
  useEffect(() => {
    if (intro !== 'wait' || !ready || docHidden || paused || reduced) return
    const raf = requestAnimationFrame(() => setIntro('play'))
    return () => cancelAnimationFrame(raf)
  }, [intro, ready, docHidden, paused, reduced])
  useEffect(() => {
    if (intro !== 'play') return
    const t = window.setTimeout(() => setIntro('done'), (0.25 + GLOBE_ARCS.length * 0.07 + ARC_DRAW + 0.4) * 1000)
    return () => window.clearTimeout(t)
  }, [intro])

  /** The pin you can see whose middle (as drawn) is nearest the pointer at (x, y), viewport px, or
      `own` (the pin the event came to). Crowded pins' hit areas overlap, and the later one in the DOM
      would win the overlap even over the middle of the star next to it: a click, a tap and the mouse's
      hello all go to the star that's under the pointer instead */
  const nearestPin = (x: number, y: number, own: number) => nearestOf(pinEls.current, x, y, own)

  /* ── pointer: hovering eases the spin to a stop, dragging turns the globe, a click opens the map ── */
  /** A press on the disc or on a pin: it may turn out to be a drag that spins the globe. The pointer
      stays with what was pressed until it's let go, so a pin's release (and its click) can't land on
      a neighbour that the hello raised over it meanwhile; a pin's moves, release and cancel bubble to
      the pins' group, which handles them like the disc's */
  const onGrab = (e: ReactPointerEvent<HTMLElement>) => {
    const L = get()
    if (e.pointerType === 'mouse' && e.button !== 0) return
    L.press = { x: e.clientX, y: e.clientY, k: nearestOf(pinEls.current, e.clientX, e.clientY, -1) }
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    L.tween = null
    L.vel = 0
    L.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lon0: L.pose.lon, tilt0: L.pose.tilt, moved: false, lx: e.clientX, lt: performance.now(), v: 0 }
  }
  const onDiscUp = (e: ReactPointerEvent<HTMLElement>) => {
    const L = get()
    const d = L.drag
    if (!d || d.id !== e.pointerId) return
    L.drag = null
    rootRef.current?.removeAttribute('data-dragging')
    if (!d.moved) return
    // the click that follows a drag isn't one
    L.suppressClick = true
    window.setTimeout(() => (L.suppressClick = false), 0)
    // a little glide after a flick (none with reduced motion); the spin eases back in from rest
    if (!L.reduced && performance.now() - d.lt < 90) L.vel = Math.max(-150, Math.min(150, d.v * 0.7))
    L.spin = 0
    L.wake()
  }
  const onDiscMove = (e: ReactPointerEvent<HTMLElement>) => {
    const L = get()
    const d = L.drag
    if (!d || d.id !== e.pointerId) return
    // the button came up where we didn't hear it (outside the window, an alt-tab): the drag is over
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      onDiscUp(e)
      return
    }
    const dx = e.clientX - d.x0
    const dy = e.clientY - d.y0
    if (!d.moved) {
      if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 4 : 8)) return
      d.moved = true
      // (the hand has it now: not a turn to a pin that a press's focus may have started)
      L.tween = null
      rootRef.current?.setAttribute('data-dragging', 'true')
    }
    // the surface follows the pointer: px at the centre → degrees
    const disc = discRef.current
    const k = 360 / Math.PI / Math.max(1, disc?.offsetWidth ?? 300)
    L.pose.lon = d.lon0 - dx * k
    L.pose.tilt = Math.min(60, Math.max(-12, d.tilt0 + dy * k * 0.6))
    const now = performance.now()
    const dt = Math.max(8, now - d.lt)
    d.v = d.v * 0.35 + ((-(e.clientX - d.lx) * k * 1000) / dt) * 0.65
    d.lx = e.clientX
    d.lt = now
    L.wake()
  }
  const onDiscClick = () => {
    const L = get()
    if (L.suppressClick) {
      L.suppressClick = false
      return
    }
    // the click sound plays now, when it really opens the map (the disc is data-click-sound="self", so
    // ClickBurst doesn't click on pointerdown: a drag that only spins the globe stays quiet)
    onOpen(null, true)
  }

  /** The star a click or a tap opens: the one that was nearest when it was pressed (the one the hello
      showed: it holds while the button's down), so a wobble across to a neighbour on the way up, or
      the globe turning a little under a slow tap, doesn't swap it. (Not a press from some other time:
      then the one nearest the click) */
  const clickedPin = (e: { clientX: number; clientY: number }, own: number) => {
    const L = get()
    const p = L.press
    L.press = null
    if (p && p.k >= 0 && Math.hypot(p.x - e.clientX, p.y - e.clientY) < 10) return p.k
    return nearestPin(e.clientX, e.clientY, own)
  }

  /* ── hover / focus → the hello tooltip; keyboard focus turns the pin to the front ── */
  const leaveTimer = useRef(0)
  const showHot = (id: string) => {
    window.clearTimeout(leaveTimer.current)
    setHot(id)
  }
  const hideHot = (id: string) => {
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => setHot((h) => (h === id ? null : h)), 90)
  }
  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])

  /** the pin the mouse is saying hello to (maybe not the button it's over: see nearestPin) */
  const mouseHot = useRef<string | null>(null)
  const onPinPointer = (e: ReactPointerEvent<HTMLButtonElement>, i: number, enter: boolean) => {
    if (e.pointerType !== 'mouse') return
    // (not while a button's held: a press or a drag keeps the hello, and so which pin is raised, as it was)
    if (e.buttons) return
    const id = PINS[nearestPin(e.clientX, e.clientY, i)].place.id
    if (!enter && id === mouseHot.current) return
    mouseHot.current = id
    showHot(id)
  }

  const turnTo = (i: number) => {
    const L = get()
    const to = L.pose.lon + lonDelta(L.pose.lon, PINS[i].place.lon)
    L.vel = 0
    if (L.reduced) {
      L.tween = null
      L.pose.lon = to
    } else {
      // (it starts on the loop's next frame)
      L.tween = { from: L.pose.lon, to, start: -1, dur: 450 + Math.min(750, Math.abs(to - L.pose.lon) * 5) }
    }
    L.wake()
  }

  /** The arrow keys, Home and End: keyboard focus, so the globe holds still while you look around */
  const focusPin = (i: number) => {
    const el = pinEls.current[i]
    if (!el) return
    const L = get()
    setRove(i)
    L.rove = i
    // it may be round the back (invisible): show it first, it's turning to the front anyway
    el.dataset.side = 'front'
    el.focus({ preventScroll: true })
    L.focusIn = true
    L.wake()
  }

  const onPinsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = pinEls.current.findIndex((el) => el === document.activeElement)
    if (cur < 0) return
    const k = e.key
    const L = get()
    // any key on a pin that was clicked (or handed focus by a postcard) makes it keyboard focus: the
    // browser shows its ring from now on, so it holds the spin and comes to the front, says hello
    // (Tab is leaving it anyway)
    if (!L.focusIn && k !== 'Tab') {
      L.focusIn = true
      showHot(PINS[cur].place.id)
      turnTo(cur)
    }
    // (the ends of the ←/→ walk: the westernmost and the easternmost place)
    if (k === 'Home' || k === 'End') {
      e.preventDefault()
      focusPin(k === 'Home' ? BY_LON[0] : BY_LON[BY_LON.length - 1])
      return
    }
    if (!k.startsWith('Arrow')) return
    e.preventDefault()
    const ring = BY_LON.indexOf(cur)
    const around = (dir: number) => BY_LON[(ring + dir + BY_LON.length) % BY_LON.length]
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      focusPin(around(k === 'ArrowRight' ? 1 : -1))
      return
    }
    // up / down: the nearest place to the north / south (nothing there: stay put)
    const here = PINS[cur].place
    const sign = k === 'ArrowUp' ? 1 : -1
    let best = -1
    let bestScore = Infinity
    for (let j = 0; j < PINS.length; j++) {
      const p = PINS[j].place
      const dLat = (p.lat - here.lat) * sign
      const dLon = Math.abs(lonDelta(here.lon, p.lon)) * Math.cos((here.lat * Math.PI) / 180)
      if (j === cur || dLat <= 0.2 || dLon > 40) continue
      const score = dLat + dLon * 2.2
      if (score < bestScore) {
        bestScore = score
        best = j
      }
    }
    if (best >= 0) focusPin(best)
  }

  const hotPlace = hot ? PINS[pinIndex.get(hot) ?? -1]?.place : undefined
  const delays = useMemo(() => PINS.map((_, i) => ((i * 0.61803) % 1) * 3.2), [])

  return (
    <div
      ref={rootRef}
      className={`wm wm--widget dglobe${fine ? '' : ' wm--touch'}`}
      data-ready={ready}
      data-paused={paused || docHidden}
      data-intro={phase}
      onPointerEnter={() => {
        const L = get()
        L.hover = true
        L.wake()
      }}
      onPointerLeave={() => {
        const L = get()
        L.hover = false
        L.wake()
      }}
    >
      <canvas ref={canvasRef} className="dglobe__canvas" aria-hidden="true" />
      <div ref={doodleRef} className="wm-doodle" aria-hidden="true" data-show="false">
        <svg className="wm-doodle__arrow" viewBox="0 0 40 30" focusable="false">
          <path d="M34 26C26 25 17 19 12 8" />
          <path d="M8.5 13.5 11.6 6.8l6.4 3.4" />
        </svg>
        <span className="wm-doodle__text hand">my homes ♥</span>
      </div>
      <div
        ref={discRef}
        className="dglobe__disc"
        aria-hidden="true"
        data-cursor="drag"
        data-cursor-label="open map"
        data-click-sound="self"
        onPointerDown={onGrab}
        onPointerMove={onDiscMove}
        onPointerUp={onDiscUp}
        onPointerCancel={onDiscUp}
        onLostPointerCapture={onDiscUp}
        onClick={onDiscClick}
      />
      {/* (a drag can start on a pin too: its moves and release come up here. The pins play their click
          sound on the click that opens a postcard, like the disc, so such a drag stays quiet) */}
      <div
        className="wm__pins"
        role="group"
        aria-label={label}
        data-click-sound="self"
        onPointerMove={onDiscMove}
        onPointerUp={onDiscUp}
        onPointerCancel={onDiscUp}
        onLostPointerCapture={onDiscUp}
        onClick={(e) => {
          // a click that came to the group itself (pressed on one pin, let go on its neighbour, if the
          // pointer couldn't stay with the first): the star under the pointer
          if (e.target !== e.currentTarget || e.detail === 0) return
          const L = get()
          if (L.suppressClick) {
            L.suppressClick = false
            return
          }
          const k = clickedPin(e, -1)
          if (k < 0) return
          setHot(null)
          onOpen(PINS[k].place, true)
        }}
        onKeyDown={onPinsKey}
        onFocus={(e) => {
          // only keyboard focus holds the spin: a click, a tap or a closing postcard handing focus
          // back to its pin lets it carry on turning
          const L = get()
          L.focusIn = (e.target as Element).matches(':focus-visible')
          L.wake()
        }}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
          const L = get()
          L.focusIn = false
          L.wake()
        }}
      >
        {PINS.map((pin, i) => {
          const id = pin.place.id
          return (
            <button
              key={id}
              ref={(el) => {
                pinEls.current[i] = el
              }}
              type="button"
              className={`wm-pin wm-pin--${pin.home ? 'home' : 'star'}`}
              tabIndex={i === rove ? 0 : -1}
              aria-label={pinLabel(pin.place)}
              aria-describedby={hot === id ? tipId : undefined}
              data-place={id}
              data-hot={hot === id || undefined}
              style={{ '--d': `${delays[i].toFixed(2)}s`, '--i': i } as CSSProperties}
              onPointerDown={onGrab}
              onPointerEnter={(e) => onPinPointer(e, i, true)}
              onPointerMove={(e) => onPinPointer(e, i, false)}
              onPointerLeave={(e) => hideHot(e.pointerType === 'mouse' ? (mouseHot.current ?? id) : id)}
              onFocus={(e) => {
                const L = get()
                setRove(i)
                L.rove = i
                // keyboard focus says hello and turns it to the front (not a click, a tap or a
                // closing postcard handing focus back, unless that pin has gone round the back)
                const keyboard = e.currentTarget.matches(':focus-visible')
                if (keyboard) showHot(id)
                if (keyboard || L.screen[i].z <= LIMB_Z) turnTo(i)
              }}
              onBlur={() => hideHot(id)}
              onClick={(e) => {
                const L = get()
                // the click that follows a drag that started here isn't one
                if (L.suppressClick) {
                  L.suppressClick = false
                  return
                }
                setHot(null)
                // a click or a tap opens the star under the pointer (its middle nearest it: clickedPin);
                // Enter or Space (detail 0), this one. Either way with the click sound (the group is
                // data-click-sound="self": ClickBurst didn't click on pointerdown)
                const k = e.detail === 0 ? i : clickedPin(e, i)
                onOpen(PINS[k].place, true)
              }}
            >
              <span className="wm-pin__tether" />
              <span className="wm-pin__body">
                <span className="wm-pin__size">
                  <span className="wm-pin__halo" />
                  <PinArt home={pin.home} />
                  {!pin.home ? <span className="wm-pin__glint" /> : null}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <div ref={tipRef} id={tipId} className="wm-tip" role="tooltip" data-show={!!hotPlace} data-home={hotPlace?.kind === 'home' || undefined}>
        {hotPlace ? <Tip place={hotPlace} touch={!fine} /> : null}
      </div>
    </div>
  )
}
