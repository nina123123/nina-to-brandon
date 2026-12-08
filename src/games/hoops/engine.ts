/*
 * Hoops: an arcade shootout, drawn on a canvas. No React in here: the cabinet
 * (Cabinet.tsx) runs the clock (step), paints (draw) and passes input in.
 *
 * The ball flies in real 3D (meters, gravity, a rim you can rattle, a backboard
 * to bank off, a cloth net it pushes through). The court is drawn with a soft,
 * made-up perspective (proj): a real camera can't show a big ball at the bottom
 * of an upright phone AND a big hoop you look into from above, so the floor line
 * A(z) is bent until it does. The stands, the floor boards and the ball's shadow
 * are painted to match it.
 *
 * Rules: shoot until you've missed three times. A basket is 2, a swish (no rim,
 * no board) is 3. Three in a row and you're on fire: every basket counts double
 * until you miss. Every few baskets a new level starts (and gives a lost ball
 * back): the hoop starts to slide, then faster, then zigzags, then bobs too.
 * Balls already in the air when the last miss lands still count.
 */

export const W = 360
export const H = 480

/** misses and you're out */
export const MISSES = 3

/**
 * A level starts at this many baskets (and gives back a ball, if one's gone); the hoop slides `amp` m
 * either side, there and back every `period` s, `zig` of it a quicker wiggle, and bobs `bob` m.
 * A shot flies for about a second, so the hoop has to stay slow enough to lead (tuned with a bot that
 * leads by the hoop's speed: a steady player reaches level 3–4).
 */
export type Level = { at: number; name: string; amp: number; period: number; zig: number; bob: number }
export const LEVELS: Level[] = [
  { at: 0, name: 'warm-up', amp: 0, period: 8, zig: 0, bob: 0 },
  { at: 4, name: 'on the move', amp: 0.3, period: 8, zig: 0, bob: 0 },
  { at: 10, name: 'faster!', amp: 0.45, period: 6, zig: 0, bob: 0 },
  { at: 18, name: 'zigzag', amp: 0.55, period: 5.2, zig: 0.25, bob: 0 },
  { at: 28, name: 'bouncy', amp: 0.6, period: 4.6, zig: 0.32, bob: 0.1 },
  { at: 40, name: 'legend', amp: 0.68, period: 4, zig: 0.42, bob: 0.15 },
]

/** gravity, m/s²: brisk on purpose, so a shot takes about a second */
const G = 14
const RIM_Y = 3.05
const RIM_Z = 4.2
const RIM_R = 0.26
const BALL_R = 0.115
const BOARD_Z = RIM_Z + RIM_R + 0.15
const BOARD_HALF = 0.78
/** the backboard's bottom and top edges, relative to the rim */
const BOARD_LOW = -0.13
const BOARD_HIGH = 0.87
/** where the floor meets the stands on screen */
const FLOOR_TOP = 336
/** where the ball waits in your hands */
const START = { x: 0, y: 1.1, z: 0.3 }
/** every shot peaks this high (m): its depth and side come from the swipe */
const APEX = 3.95
/** seconds until the next ball is in your hands */
const RELOAD = 0.38
/** a swipe this long (canvas px, upwards) is a perfect-power shot */
const IDEAL_SWIPE = 150
/** a little slack around perfect power (as a fraction), then 3 m of depth per unit of power */
const POWER_SLACK = 0.07
const POWER_GAIN = 3
/** the net: rings of knots from the rim down, staggered into diamonds */
const NET_COLS = 12
const NET_ROWS = 5
const NET_DEPTH = 0.46

/* ── the made-up perspective ─────────────────────────────────────── */

const F = 853
const Z0 = 2.968
const CX = W / 2
/** the floor's screen height at depth z: through (0.3, 707) and (4.2, 538), steep at the rim so you look into it */
const A0 = { z: 0.3, y: 707, m: -25 }
const A1 = { z: 4.2, y: 538, m: -93 }

function floorY(z: number) {
  if (z <= A0.z) return A0.y + A0.m * (z - A0.z)
  if (z >= A1.z) return A1.y + A1.m * (z - A1.z)
  const d = A1.z - A0.z
  const t = (z - A0.z) / d
  const t2 = t * t
  const t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * A0.y + (t3 - 2 * t2 + t) * d * A0.m + (-2 * t3 + 3 * t2) * A1.y + (t3 - t2) * d * A1.m
}

/** World (m) → canvas: x, y and the scale there (px per m) */
/** There and back at an even speed, easing round at the ends (a softened triangle wave, -1…1): easier to lead than a sine */
function glide(ph: number) {
  return Math.asin(0.96 * Math.sin(ph)) / Math.asin(0.96)
}

export function proj(x: number, y: number, z: number) {
  const s = F / (z + Z0)
  return { x: CX + x * s, y: floorY(z) - y * s, s }
}

/** Where the painted floor is under a ball at depth z (the real floor is off screen: see proj) */
function shadowY(z: number) {
  const t = clamp((z - START.z) / (RIM_Z + 0.5 - START.z), 0, 1)
  return H - 14 - (H - 14 - (FLOOR_TOP + 10)) * Math.pow(t, 0.7)
}

/* ── types ───────────────────────────────────────────────────────── */

export type Mood = 'sunrise' | 'sunset' | 'night'
/** 'final': the last miss is in, the balls still in the air land; then 'over' */
export type Phase = 'ready' | 'countdown' | 'play' | 'final' | 'over'
export type HoopSound = 'shoot' | 'swish' | 'bucket' | 'rim' | 'thud' | 'tick' | 'go' | 'buzzer' | 'fire' | 'miss' | 'cheer' | 'levelup'
export type HoopEvent =
  | { type: 'count'; n: number }
  | { type: 'score'; points: number; total: number; swish: boolean; bank: boolean; fire: boolean; streak: number }
  | { type: 'miss'; left: number; fireOut: boolean }
  | { type: 'fire' }
  | { type: 'level'; n: number; name: string; bonus: boolean }
  | { type: 'final' }
  | { type: 'end'; score: number; shots: number; makes: number; swishes: number; bestStreak: number; level: number }

type Vec = { x: number; y: number; z: number }
type Ball = {
  p: Vec
  v: Vec
  age: number
  /** touched the rim (so not a swish) */
  rim: boolean
  /** touched the board */
  board: boolean
  scored: boolean
  resolved: boolean
  /** seconds since it was resolved (it fades out a moment later) */
  after: number
  /** backspin: the seams turn around the ball's side-to-side axis */
  angle: number
  spin: number
  /** a little tilt of that axis, different for every ball */
  tilt: number
  fire: boolean
}
type Pop = { text: string; x: number; y: number; t: number; color: string; size: number; life: number }
type Bit = { x: number; y: number; vx: number; vy: number; t: number; life: number; color: string; r: number; spin: number; a: number; kind: 'dot' | 'paper' | 'flame' }
type Knot = { x: number; y: number; z: number; px: number; py: number; pz: number; ox: number; oy: number; oz: number }
type Fan = { x: number; y: number; s: number; shirt: string; skin: string; hair: string; ph: number; jump: number; delay: number; arms: number; sign: number }

type Palette = {
  wall: [string, string]
  stands: [string, string]
  floor: [string, string, string]
  plank: string
  line: string
  paint: string
  board: string
  boardEdge: string
  boardHit: string
  square: string
  rim: [string, string]
  net: string
  pole: string
  glow: string
  ink: string
  pop: string
  sparks: string[]
  shirts: string[]
  marquee: [string, string]
  bulb: string
  led: string
  ledOff: string
  shadow: string
}

const PALETTES: Record<Mood, Palette> = {
  sunrise: {
    wall: ['#e9dcfb', '#f7d9cf'],
    stands: ['#d9c6ee', '#c9b0e2'],
    floor: ['#f2c79b', '#e7aa76', '#d68f5c'],
    plank: 'rgba(122,62,24,0.16)',
    line: 'rgba(255,255,255,0.88)',
    paint: 'rgba(255,107,91,0.22)',
    board: 'rgba(255,255,255,0.62)',
    boardEdge: '#3b2559',
    boardHit: 'rgba(255,255,255,0.95)',
    square: '#ff6b5b',
    rim: ['#ff7a3c', '#c2410c'],
    net: 'rgba(255,255,255,0.96)',
    pole: '#a996c4',
    glow: 'rgba(255,217,106,0.6)',
    ink: '#3b2559',
    pop: '#c93a2c',
    sparks: ['#ff8475', '#ffd96a', '#bba6ff', '#7fd8b2', '#b5d6ff', '#ffb3d1'],
    shirts: ['#ff8475', '#ffd96a', '#bba6ff', '#7fd8b2', '#b5d6ff', '#ffb3d1', '#ffffff', '#ff6b5b'],
    marquee: ['#3b2559', '#5b3a86'],
    bulb: '#ffe9a6',
    led: '#ffcf5a',
    ledOff: 'rgba(59,37,89,0.85)',
    shadow: 'rgba(90,40,10,0.32)',
  },
  sunset: {
    wall: ['#ffd0e2', '#ffbfa3'],
    stands: ['#f0b7c9', '#e39db4'],
    floor: ['#f0bb8e', '#e09a66', '#c97d4b'],
    plank: 'rgba(120,52,20,0.17)',
    line: 'rgba(255,255,255,0.86)',
    paint: 'rgba(201,58,44,0.22)',
    board: 'rgba(255,250,247,0.6)',
    boardEdge: '#45213f',
    boardHit: 'rgba(255,255,255,0.95)',
    square: '#ee5444',
    rim: ['#ff6a2b', '#b13a0d'],
    net: 'rgba(255,255,255,0.95)',
    pole: '#c99ab2',
    glow: 'rgba(255,224,138,0.65)',
    ink: '#45213f',
    pop: '#a32a1f',
    sparks: ['#ff6b5b', '#ffe08a', '#cbb8ff', '#7fd8b2', '#ffc6dc', '#ffb398'],
    shirts: ['#ff6b5b', '#ffe08a', '#cbb8ff', '#7fd8b2', '#ffc6dc', '#ffb398', '#ffffff', '#ee5444'],
    marquee: ['#45213f', '#6b2f5c'],
    bulb: '#fff0b8',
    led: '#ffd36b',
    ledOff: 'rgba(69,33,63,0.85)',
    shadow: 'rgba(90,30,10,0.32)',
  },
  night: {
    wall: ['#21163f', '#2d1d55'],
    stands: ['#2a1d4a', '#22173d'],
    floor: ['#4a3570', '#3a2a5c', '#2c2048'],
    plank: 'rgba(0,0,0,0.22)',
    line: 'rgba(214,200,255,0.6)',
    paint: 'rgba(255,132,117,0.2)',
    board: 'rgba(246,240,255,0.18)',
    boardEdge: '#d6c8ff',
    boardHit: 'rgba(246,240,255,0.5)',
    square: '#ff8475',
    rim: ['#ff8a4c', '#c2410c'],
    net: 'rgba(246,240,255,0.9)',
    pole: '#5e4782',
    glow: 'rgba(255,132,117,0.55)',
    ink: '#f6f0ff',
    pop: '#ffb4a9',
    sparks: ['#ff8475', '#ffd96a', '#d6c8ff', '#a2edcc', '#bcdaff', '#ffb3d1'],
    shirts: ['#7a5bb5', '#ff8475', '#5f8fd0', '#58b894', '#c27bb0', '#d6a64a', '#9d8ac8', '#e0dbef'],
    marquee: ['#120b26', '#2a1a52'],
    bulb: '#ffe9a6',
    led: '#ff9a6b',
    ledOff: 'rgba(10,6,22,0.9)',
    shadow: 'rgba(0,0,0,0.45)',
  },
}

const SKINS = ['#f6d3b8', '#e8b892', '#c98f63', '#a46a43', '#7a4a2c', '#f1c7a3']
const HAIRS = ['#2b1d16', '#4a2f1d', '#1d1a24', '#7a4b2a', '#c99a55', '#3a2a40']

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const FONT = '"DM Sans Variable", ui-sans-serif, system-ui, sans-serif'

/** How deep a shot of this power lands (m), with a little slack around perfect */
function depthFor(power: number) {
  const e = power - 1
  return RIM_Z + Math.sign(e) * Math.max(0, Math.abs(e) - POWER_SLACK) * POWER_GAIN
}

/** The ball's seams on a unit sphere (x across, y up, z towards you): two great circles and two curved ones */
const SEAMS: Vec[][] = (() => {
  const n = 40
  const ring = (f: (t: number) => Vec) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * Math.PI * 2))
  const k = 0.62
  const r = Math.sqrt(1 - k * k)
  return [
    ring((t) => ({ x: 0, y: Math.cos(t), z: Math.sin(t) })),
    ring((t) => ({ x: Math.cos(t), y: 0, z: Math.sin(t) })),
    ring((t) => ({ x: Math.cos(t) * r, y: k, z: Math.sin(t) * r })),
    ring((t) => ({ x: Math.cos(t) * r, y: -k, z: Math.sin(t) * r })),
  ]
})()

/** A small tile of pebbled leather, laid over the ball (made once, in the browser) */
let grain: HTMLCanvasElement | null = null
function grainTile(): HTMLCanvasElement | null {
  if (grain || typeof document === 'undefined') return grain
  const c = document.createElement('canvas')
  c.width = c.height = 48
  const g = c.getContext('2d')
  if (!g) return null
  for (let i = 0; i < 260; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(80,30,5,0.18)' : 'rgba(255,220,180,0.14)'
    g.beginPath()
    g.arc(Math.random() * 48, Math.random() * 48, 0.6 + Math.random() * 0.9, 0, Math.PI * 2)
    g.fill()
  }
  grain = c
  return c
}

export type HoopsOptions = {
  mood: Mood
  /** reduced motion: no confetti, flames, shakes or jumping crowd (the ball and the hoop still move: it's the game) */
  reduced: boolean
  emit: (e: HoopEvent) => void
  sound: (s: HoopSound) => void
}

export class Hoops {
  phase: Phase = 'ready'
  score = 0
  streak = 0
  bestStreak = 0
  shots = 0
  makes = 0
  swishes = 0
  misses = 0
  /** index into LEVELS */
  level = 0

  private opts: HoopsOptions
  private t = 0
  private countdown = 0
  private balls: Ball[] = []
  private reload = 0
  private hoopX = 0
  private rimY = RIM_Y
  private hoopPhase = 0
  private motion = { amp: 0, period: 8, zig: 0, bob: 0 }
  private drag: { x0: number; y0: number; x: number; y: number } | null = null
  private keyboard = false
  private aimX = 0
  private power = 1
  private held = new Set<string>()
  private pops: Pop[] = []
  private bits: Bit[] = []
  private knots: Knot[] = []
  private fans: Fan[] = []
  private wobble = 0
  private flash = 0
  private shake = 0
  private cheer = 0
  private glowT = 0
  private finalT = 0
  private clock = 0
  private ticker = { text: '', t: 0 }
  private stars: { x: number; y: number; r: number; tw: number }[] = []

  constructor(opts: HoopsOptions) {
    this.opts = opts
    for (let i = 0; i < 22; i++) this.stars.push({ x: Math.random() * W, y: Math.random() * 230, r: 0.6 + Math.random() * 1.2, tw: Math.random() * 6 })
    this.makeNet()
    this.makeCrowd()
  }

  setMood(mood: Mood) {
    this.opts.mood = mood
    this.makeCrowd()
  }

  setReduced(reduced: boolean) {
    this.opts.reduced = reduced
  }

  /** On fire: three baskets in a row, until a miss (and only while the round is on) */
  get onFire() {
    return this.phase === 'play' && this.streak >= 3
  }

  /** balls left before the round ends */
  get lives() {
    return Math.max(0, MISSES - this.misses)
  }

  get levelName() {
    return LEVELS[this.level].name
  }

  /** A fresh round: 3, 2, 1, go */
  start() {
    this.phase = 'countdown'
    this.countdown = 2.4
    this.t = 0
    this.score = 0
    this.streak = 0
    this.bestStreak = 0
    this.shots = 0
    this.makes = 0
    this.swishes = 0
    this.misses = 0
    this.level = 0
    this.balls = []
    this.reload = 0
    this.hoopX = 0
    this.rimY = RIM_Y
    this.hoopPhase = 0
    this.motion = { amp: 0, period: 8, zig: 0, bob: 0 }
    this.drag = null
    this.held.clear()
    this.aimX = 0
    this.power = 1
    this.pops = []
    this.bits = []
    this.finalT = 0
    this.makeNet()
    this.say('shoot hoops!')
    this.opts.emit({ type: 'count', n: 3 })
    this.opts.sound('tick')
  }

  /** Let go of a swipe that's halfway (the round is pausing) */
  cancel() {
    this.drag = null
    this.held.clear()
  }

  /* ── the clock ─────────────────────────────────────────────────── */

  step(dt: number) {
    this.clock += dt
    this.effects(dt)

    if (this.phase === 'countdown') {
      const before = Math.ceil(this.countdown / 0.8)
      this.countdown -= dt
      const after = Math.ceil(this.countdown / 0.8)
      if (this.countdown <= 0) {
        this.phase = 'play'
        this.opts.emit({ type: 'count', n: 0 })
        this.opts.sound('go')
      } else if (after !== before) {
        this.opts.emit({ type: 'count', n: after })
        this.opts.sound('tick')
      }
    } else if (this.phase === 'play') {
      this.t += dt
      this.reload = Math.max(0, this.reload - dt)
      this.steer(dt)
    } else if (this.phase === 'final') {
      this.finalT += dt
      if ((this.balls.every((b) => b.resolved) && this.finalT > 1.2) || this.finalT > 4) {
        this.phase = 'over'
        for (const b of this.balls) b.resolved = true
        this.opts.emit({
          type: 'end',
          score: this.score,
          shots: this.shots,
          makes: this.makes,
          swishes: this.swishes,
          bestStreak: this.bestStreak,
          level: this.level + 1,
        })
      }
    }

    if (this.phase === 'play' || this.phase === 'final') this.moveHoop(dt)
    for (const b of this.balls) this.fly(b, dt)
    this.balls = this.balls.filter((b) => !(b.resolved && b.after > 1.1))
    this.netStep(dt)
  }

  /** The hoop: still at first, then sliding, faster, zigzagging and bobbing as the levels go up (eased, never jumping) */
  private moveHoop(dt: number) {
    const L = LEVELS[this.level]
    const m = this.motion
    const k = Math.min(1, dt * 1.2)
    m.amp += (L.amp - m.amp) * k
    m.period += (L.period - m.period) * k
    m.zig += (L.zig - m.zig) * k
    m.bob += (L.bob - m.bob) * k
    this.hoopPhase += ((Math.PI * 2) / m.period) * dt
    const ph = this.hoopPhase
    this.hoopX = clamp(m.amp * ((1 - m.zig) * glide(ph) + m.zig * glide(2.37 * ph + 0.8)), -0.74, 0.74)
    this.rimY = RIM_Y + m.bob * Math.sin(ph * 0.83 + 1.3)
  }

  /** Arrow keys held: aim and power drift smoothly */
  private steer(dt: number) {
    if (this.held.has('ArrowLeft')) this.aimX -= 0.7 * dt
    if (this.held.has('ArrowRight')) this.aimX += 0.7 * dt
    if (this.held.has('ArrowUp')) this.power += 0.45 * dt
    if (this.held.has('ArrowDown')) this.power -= 0.45 * dt
    this.aimX = clamp(this.aimX, -1.3, 1.3)
    this.power = clamp(this.power, 0.5, 1.6)
  }

  private effects(dt: number) {
    for (const p of this.pops) p.t += dt
    this.pops = this.pops.filter((p) => p.t < p.life)
    for (const s of this.bits) {
      s.t += dt
      if (s.kind === 'flame') {
        s.vy -= 40 * dt
        s.vx *= 0.96
      } else if (s.kind === 'paper') {
        s.vy += 260 * dt
        s.vx *= 0.985
        s.vy = Math.min(s.vy, 150)
        s.a += s.spin * dt
      } else s.vy += 520 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
    }
    this.bits = this.bits.filter((s) => s.t < s.life)
    this.wobble = Math.max(0, this.wobble - dt * 3)
    this.flash = Math.max(0, this.flash - dt * 4)
    this.shake = Math.max(0, this.shake - dt * 9)
    this.cheer = Math.max(0, this.cheer - dt * 0.7)
    this.glowT = Math.max(0, this.glowT - dt)
    this.ticker.t += dt
    for (const f of this.fans) {
      if (f.jump > 0) f.jump = Math.max(0, f.jump - dt * 1.8)
    }
  }

  /* ── the net: knots on springs, pinned to the rim ───────────────── */

  private knotRest(r: number, c: number) {
    const a = (c / NET_COLS) * Math.PI * 2 + (r % 2 ? Math.PI / NET_COLS : 0)
    const rad = RIM_R * (1 - 0.4 * (r / (NET_ROWS - 1)))
    return { x: Math.cos(a) * rad, y: -NET_DEPTH * (r / (NET_ROWS - 1)), z: Math.sin(a) * rad }
  }

  private makeNet() {
    this.knots = []
    for (let r = 0; r < NET_ROWS; r++) {
      for (let c = 0; c < NET_COLS; c++) {
        const o = this.knotRest(r, c)
        const x = this.hoopX + o.x
        const y = this.rimY + o.y
        const z = RIM_Z + o.z
        this.knots.push({ x, y, z, px: x, py: y, pz: z, ox: o.x, oy: o.y, oz: o.z })
      }
    }
  }

  private knot(r: number, c: number) {
    return this.knots[r * NET_COLS + (((c % NET_COLS) + NET_COLS) % NET_COLS)]
  }

  /** The two knots below this one (the diamonds) */
  private below(r: number, c: number): [Knot, Knot] {
    return r % 2 ? [this.knot(r + 1, c), this.knot(r + 1, c + 1)] : [this.knot(r + 1, c), this.knot(r + 1, c - 1)]
  }

  private netStep(dt: number) {
    const damp = 0.9
    for (let i = 0; i < this.knots.length; i++) {
      const k = this.knots[i]
      if (i < NET_COLS) {
        // the top ring is tied to the rim
        k.x = k.px = this.hoopX + k.ox
        k.y = k.py = this.rimY + k.oy
        k.z = k.pz = RIM_Z + k.oz
        continue
      }
      const vx = (k.x - k.px) * damp
      const vy = (k.y - k.py) * damp
      const vz = (k.z - k.pz) * damp
      k.px = k.x
      k.py = k.y
      k.pz = k.z
      // springs back to its place in the net, and hangs a little
      const tx = this.hoopX + k.ox
      const ty = this.rimY + k.oy
      const tz = RIM_Z + k.oz
      const pull = Math.min(1, dt * 26)
      k.x += vx + (tx - k.x) * pull
      k.y += vy + (ty - k.y) * pull - 2 * dt * dt
      k.z += vz + (tz - k.z) * pull
      // a ball pushes the net out of its way
      for (const b of this.balls) {
        const dx = k.x - b.p.x
        const dy = k.y - b.p.y
        const dz = k.z - b.p.z
        const d = Math.hypot(dx, dy, dz)
        const min = BALL_R + 0.015
        if (d < min && d > 1e-6) {
          k.x = b.p.x + (dx / d) * min
          k.y = b.p.y + (dy / d) * min
          k.z = b.p.z + (dz / d) * min
        }
      }
    }
  }

  /* ── the crowd ─────────────────────────────────────────────────── */

  private makeCrowd() {
    const pal = PALETTES[this.opts.mood]
    this.fans = []
    const rows = [
      { y: 262, s: 0.72, n: 15 },
      { y: 288, s: 0.84, n: 13 },
      { y: 316, s: 0.98, n: 11 },
    ]
    for (const row of rows) {
      const step = (W + 30) / row.n
      for (let i = 0; i < row.n; i++) {
        this.fans.push({
          x: -15 + step * (i + 0.5) + (Math.random() - 0.5) * step * 0.35,
          y: row.y + (Math.random() - 0.5) * 3,
          s: row.s * (0.92 + Math.random() * 0.16),
          shirt: pal.shirts[Math.floor(Math.random() * pal.shirts.length)],
          skin: SKINS[Math.floor(Math.random() * SKINS.length)],
          hair: HAIRS[Math.floor(Math.random() * HAIRS.length)],
          ph: Math.random() * Math.PI * 2,
          jump: 0,
          delay: Math.random() * 0.25,
          arms: Math.random(),
          sign: Math.random() < 0.08 ? 1 : 0,
        })
      }
    }
  }

  /** The crowd goes up: `amount` 0…1 of them jump */
  private roar(amount: number) {
    this.cheer = Math.min(1, this.cheer + amount)
    for (const f of this.fans) if (Math.random() < amount) f.jump = 1 + f.delay
  }

  /* ── a ball in flight ──────────────────────────────────────────── */

  private fly(b: Ball, dt: number) {
    b.age += dt
    if (b.resolved) b.after += dt
    const prev = { ...b.p }
    b.v.y -= G * dt
    b.p.x += b.v.x * dt
    b.p.y += b.v.y * dt
    b.p.z += b.v.z * dt
    b.angle += b.spin * dt

    // the backboard (its front face, moving with the hoop)
    if (
      b.v.z > 0 &&
      b.p.z + BALL_R > BOARD_Z &&
      prev.z + BALL_R <= BOARD_Z + 0.02 &&
      Math.abs(b.p.x - this.hoopX) < BOARD_HALF + BALL_R * 0.5 &&
      b.p.y > this.rimY + BOARD_LOW - BALL_R * 0.5 &&
      b.p.y < this.rimY + BOARD_HIGH + BALL_R * 0.5
    ) {
      b.p.z = BOARD_Z - BALL_R
      b.v.z *= -0.62
      b.v.x *= 0.85
      b.v.y *= 0.92
      b.spin *= -0.6
      if (!b.resolved) {
        b.board = true
        this.flash = 1
        this.shake = Math.max(this.shake, 0.5)
        this.opts.sound('thud')
      }
    }

    this.rim(b)

    // through the hoop: the ball's centre comes down through the rim's circle
    if (!b.resolved && prev.y > this.rimY && b.p.y <= this.rimY && b.v.y < 0) {
      const k = (prev.y - this.rimY) / (prev.y - b.p.y)
      const dx = prev.x + (b.p.x - prev.x) * k - this.hoopX
      const dz = prev.z + (b.p.z - prev.z) * k - RIM_Z
      if (Math.hypot(dx, dz) < RIM_R) this.basket(b)
    }
    // the net slows a made basket down, so it drops under the hoop
    if (b.scored && b.p.y > this.rimY - 0.6) {
      const damp = Math.pow(0.03, dt)
      b.v.x *= damp
      b.v.z *= damp
      if (b.v.y < -2.5) b.v.y = -2.5
    }

    if (b.p.y < BALL_R) {
      b.p.y = BALL_R
      if (b.v.y < 0) b.v.y *= -0.5
      b.v.x *= 0.8
      b.v.z *= 0.8
    }

    // below the rim on the way down (it can't come back up through it), or flying for too long: a miss
    if (!b.resolved && ((b.p.y < this.rimY - 0.3 && b.v.y < 0) || b.age > 3.5)) this.miss(b)

    // on fire: it leaves flames behind
    if (b.fire && !b.resolved && !this.opts.reduced) {
      const c = proj(b.p.x, b.p.y, b.p.z)
      const r = BALL_R * c.s
      for (let i = 0; i < 2; i++) {
        this.bits.push({
          x: c.x + (Math.random() - 0.5) * r * 1.2,
          y: c.y + (Math.random() - 0.5) * r * 1.2,
          vx: (Math.random() - 0.5) * 30,
          vy: 20 + Math.random() * 40,
          t: 0,
          life: 0.32 + Math.random() * 0.2,
          color: Math.random() < 0.5 ? '#ffb02e' : '#ff5a2b',
          r: r * (0.45 + Math.random() * 0.35),
          spin: 0,
          a: 0,
          kind: 'flame',
        })
      }
    }
  }

  /** The rim is a ring (a circle with no thickness): push the ball out along the nearest point and bounce */
  private rim(b: Ball) {
    const dx = b.p.x - this.hoopX
    const dz = b.p.z - RIM_Z
    const hd = Math.hypot(dx, dz)
    if (hd < 1e-6) return
    const qx = this.hoopX + (dx / hd) * RIM_R
    const qz = RIM_Z + (dz / hd) * RIM_R
    const ex = b.p.x - qx
    const ey = b.p.y - this.rimY
    const ez = b.p.z - qz
    const dist = Math.hypot(ex, ey, ez)
    if (dist >= BALL_R || dist < 1e-6) return
    const nx = ex / dist
    const ny = ey / dist
    const nz = ez / dist
    b.p.x = qx + nx * BALL_R
    b.p.y = this.rimY + ny * BALL_R
    b.p.z = qz + nz * BALL_R
    const vn = b.v.x * nx + b.v.y * ny + b.v.z * nz
    if (vn < 0) {
      // bounce off the ring, losing a little speed along it too
      const e = 0.55
      const tx = b.v.x - vn * nx
      const ty = b.v.y - vn * ny
      const tz = b.v.z - vn * nz
      b.v.x = tx * 0.86 - e * vn * nx
      b.v.y = ty * 0.86 - e * vn * ny
      b.v.z = tz * 0.86 - e * vn * nz
      b.spin = -b.spin * 0.7 + nx * 6
      if (!b.resolved && -vn > 0.5) {
        this.wobble = Math.min(1, this.wobble + -vn / 5)
        this.shake = Math.max(this.shake, Math.min(0.8, -vn / 6))
        this.opts.sound('rim')
      }
    }
    if (!b.resolved) b.rim = true
  }

  private basket(b: Ball) {
    b.scored = true
    b.resolved = true
    // after the last miss a ball still in the air counts, but nothing new starts: no fire, no new level
    const live = this.phase === 'play'
    const swish = !b.rim && !b.board
    const bank = b.board && !b.rim
    const fire = this.onFire
    const points = (swish ? 3 : 2) * (fire ? 2 : 1)
    this.streak++
    this.bestStreak = Math.max(this.bestStreak, this.streak)
    this.makes++
    if (swish) this.swishes++
    this.score += points

    const rim = proj(this.hoopX, this.rimY, RIM_Z)
    this.pop(`+${points}`, rim.x, rim.y - 30, swish ? 34 : 28)
    if (swish) this.pop('swish!', rim.x, rim.y - 64, 20)
    else if (bank) this.pop('bank!', rim.x, rim.y - 64, 18)
    if (!this.opts.reduced) {
      this.burst(rim.x, rim.y + 8, swish ? 22 : 10)
      if (swish) this.shake = Math.max(this.shake, 0.35)
    }
    this.glowT = 0.6
    this.roar(swish ? 0.75 : 0.4)
    // after the last miss the ticker keeps saying "game over"
    if (live) this.say(swish ? 'swish!' : bank ? 'off the glass!' : 'bucket!')

    this.opts.sound(swish ? 'swish' : 'bucket')
    if (swish) this.opts.sound('cheer')
    this.opts.emit({ type: 'score', points, total: this.score, swish, bank, fire, streak: this.streak })
    if (live && this.streak === 3) {
      this.opts.emit({ type: 'fire' })
      this.opts.sound('fire')
      this.pop('on fire! ×2', rim.x, rim.y - 96, 22)
      this.say('on fire! ×2')
      this.roar(1)
    }
    // the next level
    const next = LEVELS[this.level + 1]
    if (live && next && this.makes >= next.at) {
      this.level++
      // a ball back for every new level
      const bonus = this.misses > 0
      if (bonus) this.misses--
      this.opts.emit({ type: 'level', n: this.level + 1, name: next.name, bonus })
      this.opts.sound('levelup')
      this.pops.push({ text: `level ${this.level + 1}`, x: W / 2, y: H * 0.46, t: 0, size: 44, color: PALETTES[this.opts.mood].pop, life: 1.6 })
      this.pops.push({ text: next.name, x: W / 2, y: H * 0.46 + 40, t: 0, size: 22, color: PALETTES[this.opts.mood].ink, life: 1.6 })
      if (bonus) this.pops.push({ text: '+1 ball', x: W / 2, y: H * 0.46 + 72, t: 0, size: 18, color: PALETTES[this.opts.mood].pop, life: 1.6 })
      this.say(`level ${this.level + 1}: ${next.name}`)
      if (!this.opts.reduced) this.confetti(46)
      this.roar(1)
    }
  }

  private miss(b: Ball) {
    b.resolved = true
    const fireOut = this.streak >= 3
    this.streak = 0
    if (this.phase !== 'play') return
    this.misses++
    this.opts.sound('miss')
    const left = this.lives
    this.opts.emit({ type: 'miss', left, fireOut })
    const c = proj(b.p.x, Math.max(b.p.y, 1.6), b.p.z)
    if (left > 0) {
      this.pop(left === 1 ? 'last ball!' : 'miss', clamp(c.x, 60, W - 60), clamp(c.y, 120, 300), left === 1 ? 22 : 18)
      this.say(left === 1 ? 'last ball!' : `${left} balls left`)
    } else {
      this.phase = 'final'
      this.finalT = 0
      this.drag = null
      // the fire's out: balls still in the air fly on without their flames
      for (const ball of this.balls) ball.fire = false
      this.say('game over')
      this.opts.emit({ type: 'final' })
      this.opts.sound('buzzer')
    }
  }

  private say(text: string) {
    this.ticker = { text, t: 0 }
  }

  private pop(text: string, x: number, y: number, size: number) {
    this.pops.push({ text, x, y, t: 0, size, color: PALETTES[this.opts.mood].pop, life: 1 })
  }

  private burst(x: number, y: number, n: number) {
    const colors = PALETTES[this.opts.mood].sparks
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3
      const v = 120 + Math.random() * 170
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: Math.random() * 0.15, life: 1.1, color: colors[i % colors.length], r: 2 + Math.random() * 2.6, spin: 0, a: 0, kind: 'dot' })
    }
  }

  /** Paper confetti from the top, for a new level */
  private confetti(n: number) {
    const colors = PALETTES[this.opts.mood].sparks
    for (let i = 0; i < n; i++) {
      this.bits.push({
        x: Math.random() * W,
        y: -10 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 60,
        vy: 40 + Math.random() * 60,
        t: 0,
        life: 2.4,
        color: colors[i % colors.length],
        r: 3 + Math.random() * 3,
        spin: (Math.random() - 0.5) * 14,
        a: Math.random() * 6,
        kind: 'paper',
      })
    }
  }

  /* ── shooting ──────────────────────────────────────────────────── */

  /** True when a ball is in your hands and the round is on */
  get ready() {
    return this.phase === 'play' && this.reload <= 0
  }

  /** Throw so the ball comes down through rim height at (x, depth z) */
  private shoot(xt: number, zt: number) {
    if (!this.ready) return
    const vy = Math.sqrt(2 * G * (APEX - START.y))
    const time = vy / G + Math.sqrt((2 * (APEX - RIM_Y)) / G)
    this.balls.push({
      p: { ...START },
      v: { x: (xt - START.x) / time, y: vy, z: (zt - START.z) / time },
      age: 0,
      rim: false,
      board: false,
      scored: false,
      resolved: false,
      after: 0,
      angle: Math.random() * 6,
      spin: -9 - Math.random() * 3,
      tilt: (Math.random() - 0.5) * 0.7,
      fire: this.onFire,
    })
    this.shots++
    this.reload = RELOAD
    this.opts.sound('shoot')
  }

  /** A swipe from (x0, y0) to (x1, y1), canvas px: its length is the power, its direction (drawn from the ball) the aim */
  private swipe(x0: number, y0: number, x1: number, y1: number) {
    const up = y0 - y1
    if (up < 16 || up < Math.abs(x1 - x0) * 0.4) return
    const zt = depthFor(clamp(up / IDEAL_SWIPE, 0.3, 2))
    const ball = proj(START.x, START.y, START.z)
    const rim = proj(0, RIM_Y, zt)
    const sx = ball.x + ((x1 - x0) / up) * (ball.y - rim.y)
    this.shoot((sx - CX) / rim.s, zt)
  }

  /** Pointer input, canvas px */
  pointer(kind: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) {
    if (kind === 'down') {
      this.keyboard = false
      this.drag = { x0: x, y0: y, x, y }
      return
    }
    if (!this.drag) return
    if (kind === 'move') {
      this.drag.x = x
      this.drag.y = y
    } else if (kind === 'up') {
      const d = this.drag
      this.drag = null
      this.swipe(d.x0, d.y0, x, y)
    } else this.drag = null
  }

  /** Keyboard input: arrows aim (← →) and set the power (↑ ↓), Space or Enter shoots. True when it was ours. */
  key(key: string, down: boolean): boolean {
    const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
    if (arrows.includes(key)) {
      if (down) {
        if (!this.keyboard) {
          this.keyboard = true
          this.aimX = this.hoopX
        }
        this.held.add(key)
        // a tap nudges, a hold drifts (steer)
        if (key === 'ArrowLeft') this.aimX -= 0.04
        if (key === 'ArrowRight') this.aimX += 0.04
        if (key === 'ArrowUp') this.power += 0.02
        if (key === 'ArrowDown') this.power -= 0.02
      } else this.held.delete(key)
      return true
    }
    if (key === ' ' || key === 'Enter') {
      if (down) {
        if (!this.keyboard) {
          this.keyboard = true
          this.aimX = this.hoopX
        }
        this.shoot(this.aimX, depthFor(this.power))
      }
      return true
    }
    return false
  }

  /* ── painting ──────────────────────────────────────────────────── */

  draw(ctx: CanvasRenderingContext2D) {
    const pal = PALETTES[this.opts.mood]
    ctx.save()
    if (this.shake > 0 && !this.opts.reduced) {
      const a = this.shake * 3.2
      ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a)
    }
    this.room(ctx, pal)
    this.crowd(ctx, pal)
    this.barrier(ctx, pal)
    this.floor(ctx, pal)

    for (const b of this.balls) this.shadow(ctx, pal, b.p, 1)
    if (this.handsFull) this.shadow(ctx, pal, START, 1)

    const inHoop = (b: Ball) => Math.hypot(b.p.x - this.hoopX, b.p.z - RIM_Z) < RIM_R + 0.02 && b.p.y < this.rimY + BALL_R && b.p.y > this.rimY - 0.7
    // past the board's face (wide of it or over the top): behind the glass
    const past = this.balls.filter((b) => b.p.z > BOARD_Z)
    const behind = this.balls.filter((b) => !inHoop(b) && b.p.z > RIM_Z && b.p.z <= BOARD_Z)
    const inside = this.balls.filter(inHoop)
    const front = this.balls.filter((b) => !inHoop(b) && b.p.z <= RIM_Z)

    const wob = this.opts.reduced ? 0 : this.wobble * Math.sin(this.clock * 70) * 2.2
    for (const b of past) this.ball(ctx, b)
    this.board(ctx, pal)
    // the sign hangs in front of the board's arms
    this.marquee(ctx, pal)
    this.ring(ctx, pal, 'back', wob)
    for (const b of behind) this.ball(ctx, b)
    this.net(ctx, pal, 'back')
    for (const b of inside) this.ball(ctx, b)
    this.net(ctx, pal, 'front')
    this.ring(ctx, pal, 'front', wob)
    if ((this.onFire || this.glowT > 0) && !this.opts.reduced) {
      const hoop = proj(this.hoopX, this.rimY, RIM_Z)
      ctx.save()
      ctx.globalAlpha = this.onFire ? 0.45 + 0.25 * Math.sin(this.clock * 9) : this.glowT
      ctx.strokeStyle = this.onFire ? 'rgba(255,140,50,0.75)' : pal.glow
      ctx.lineWidth = 9
      ctx.beginPath()
      ctx.ellipse(hoop.x, hoop.y + wob, RIM_R * hoop.s + 4, RIM_R * hoop.s * 0.36 + 4, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    this.flames(ctx)
    for (const b of front) this.ball(ctx, b)

    // the next ball, in your hands
    if (this.handsFull) {
      const grow = this.phase === 'play' ? clamp(1 - this.reload / (RELOAD * 0.6), 0, 1) : 1
      const bob = this.opts.reduced ? 0 : Math.sin(this.clock * 3) * 0.02
      this.drawBall(ctx, { x: START.x, y: START.y + bob - (1 - grow) * 0.35, z: START.z }, this.clock * 0.6, 0, grow, this.onFire && this.phase === 'play', 0.75 + 0.25 * grow)
    }

    this.aim(ctx, pal)
    for (const s of this.bits) {
      if (s.kind === 'flame') continue
      ctx.globalAlpha = clamp(1 - s.t / s.life, 0, 1)
      ctx.fillStyle = s.color
      if (s.kind === 'paper') {
        ctx.save()
        ctx.translate(s.x, s.y)
        ctx.rotate(s.a)
        ctx.fillRect(-s.r, -s.r * 0.45, s.r * 2, s.r * 0.9 * Math.abs(Math.cos(s.a * 1.7)) + 0.6)
        ctx.restore()
      } else {
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
    for (const p of this.pops) {
      const k = p.t / p.life
      ctx.globalAlpha = clamp(1.6 - k * 1.6, 0, 1)
      const grow = p.t < 0.12 ? 0.7 + (p.t / 0.12) * 0.3 : 1
      ctx.font = `800 ${p.size * grow}px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 5
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'
      const y = p.y - (p.life > 1.2 ? 0 : k * 34)
      ctx.strokeText(p.text, p.x, y)
      ctx.fillStyle = p.color
      ctx.fillText(p.text, p.x, y)
    }
    ctx.globalAlpha = 1

    // the last ball: the edges glow a little
    if (this.phase === 'play' && this.lives === 1 && !this.opts.reduced) {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.72)
      g.addColorStop(0, 'rgba(255,90,70,0)')
      g.addColorStop(1, `rgba(255,90,70,${0.16 + 0.08 * Math.sin(this.clock * 5)})`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    }

    if (this.phase === 'countdown') {
      const n = Math.ceil(this.countdown / 0.8)
      const f = 1 - (this.countdown % 0.8) / 0.8
      this.banner(ctx, pal, String(n), 92, 0.9 + (this.opts.reduced ? 0.1 : f * 0.25), 1 - f * 0.5)
    } else if (this.phase === 'play' && this.t < 0.6) {
      this.banner(ctx, pal, 'go!', 76, 1, 1 - this.t / 0.6)
    } else if (this.phase === 'final') {
      this.banner(ctx, pal, 'game over', 50, 1, Math.min(1, this.finalT * 3))
    }
    ctx.restore()
  }

  /** a ball waits in your hands */
  private get handsFull() {
    return this.phase === 'ready' || this.phase === 'countdown' || (this.phase === 'play' && this.reload < RELOAD * 0.6)
  }

  private banner(ctx: CanvasRenderingContext2D, pal: Palette, text: string, size: number, scale: number, alpha: number) {
    ctx.save()
    ctx.globalAlpha = clamp(alpha, 0, 1)
    ctx.translate(W / 2, H * 0.47)
    ctx.scale(scale, scale)
    ctx.font = `800 ${size}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 8
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.strokeText(text, 0, 0)
    ctx.fillStyle = pal.pop
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }

  /** The back wall: soft arena lights (stars at night) */
  private room(ctx: CanvasRenderingContext2D, pal: Palette) {
    const wall = ctx.createLinearGradient(0, 0, 0, 260)
    wall.addColorStop(0, pal.wall[0])
    wall.addColorStop(1, pal.wall[1])
    ctx.fillStyle = wall
    ctx.fillRect(-10, -10, W + 20, 280)
    if (this.opts.mood === 'night') {
      for (const s of this.stars) {
        ctx.globalAlpha = 0.3 + 0.35 * (this.opts.reduced ? 1 : Math.sin(this.clock * 1.4 + s.tw) * 0.5 + 0.5)
        ctx.fillStyle = '#f6f0ff'
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
    // two spotlights from the roof, brighter when the crowd goes up
    for (const side of [-1, 1]) {
      const x = CX + side * 150
      const g = ctx.createLinearGradient(x, 0, CX + side * 40, 300)
      const a = (this.opts.mood === 'night' ? 0.16 : 0.22) + this.cheer * 0.18
      g.addColorStop(0, `rgba(255,255,255,${a})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x - 18, -6)
      ctx.lineTo(x + 18, -6)
      ctx.lineTo(CX + side * 40 + 80, 300)
      ctx.lineTo(CX + side * 40 - 80, 300)
      ctx.closePath()
      ctx.fill()
    }
  }

  /** The stands behind the hoop: three rows of fans who jump when you score */
  private crowd(ctx: CanvasRenderingContext2D, pal: Palette) {
    const st = ctx.createLinearGradient(0, 240, 0, FLOOR_TOP)
    st.addColorStop(0, pal.stands[0])
    st.addColorStop(1, pal.stands[1])
    ctx.fillStyle = st
    ctx.fillRect(-10, 244, W + 20, FLOOR_TOP - 240)
    // the steps
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'
    ctx.lineWidth = 1
    for (const y of [270, 297, 326]) {
      ctx.beginPath()
      ctx.moveTo(-10, y)
      ctx.lineTo(W + 10, y)
      ctx.stroke()
    }
    const still = this.opts.reduced
    ctx.globalAlpha = this.opts.mood === 'night' ? 0.72 : 0.82
    for (const f of this.fans) {
      const idle = still ? 0 : Math.sin(this.clock * 2.2 + f.ph) * 0.8
      const hop = still ? 0 : Math.max(0, Math.sin(Math.min(1, Math.max(0, 1 + f.delay - f.jump)) * Math.PI)) * 9 * f.s
      const x = f.x
      const y = f.y - hop + idle
      const s = f.s
      // body
      ctx.fillStyle = f.shirt
      ctx.beginPath()
      ctx.roundRect(x - 7 * s, y - 2 * s, 14 * s, 16 * s, 6 * s)
      ctx.fill()
      // arms up when cheering
      if (hop > 1 || this.cheer > 0.5) {
        ctx.strokeStyle = f.skin
        ctx.lineWidth = 2.6 * s
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(x - 6 * s, y + 1 * s)
        ctx.lineTo(x - 10 * s, y - 11 * s - f.arms * 3 * s)
        ctx.moveTo(x + 6 * s, y + 1 * s)
        ctx.lineTo(x + 10 * s, y - 11 * s - (1 - f.arms) * 3 * s)
        ctx.stroke()
      }
      // head and hair
      ctx.fillStyle = f.skin
      ctx.beginPath()
      ctx.arc(x, y - 7 * s, 5.2 * s, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = f.hair
      ctx.beginPath()
      ctx.arc(x, y - 8.6 * s, 5.3 * s, Math.PI * 1.05, Math.PI * 1.95)
      ctx.fill()
      // a few hold up a little sign
      if (f.sign && (hop > 1 || this.cheer > 0.3)) {
        ctx.fillStyle = '#fff'
        ctx.fillRect(x - 9 * s, y - 24 * s, 18 * s, 10 * s)
        ctx.fillStyle = pal.square
        ctx.font = `800 ${7 * s}px ${FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('♥', x, y - 19 * s)
      }
    }
    ctx.globalAlpha = 1
  }

  /** The padded barrier in front of the stands, with an LED ticker that shouts what just happened */
  private barrier(ctx: CanvasRenderingContext2D, pal: Palette) {
    const y0 = 318
    const h = FLOOR_TOP - y0
    ctx.fillStyle = pal.ledOff
    ctx.fillRect(-10, y0, W + 20, h)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, y0, W, h)
    ctx.clip()
    const base = this.ticker.text ? this.ticker.text.toUpperCase() : "NINA'S ARCADE"
    const text = `${base}  ★  `
    ctx.font = `800 11px ${FONT}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    const tw = ctx.measureText(text).width
    const speed = 46
    const off = this.opts.reduced ? 0 : (this.clock * speed) % tw
    const blink = this.ticker.t < 1.2 && !this.opts.reduced ? 0.65 + 0.35 * Math.sin(this.ticker.t * 24) : 1
    ctx.globalAlpha = blink
    ctx.fillStyle = this.onFire ? '#ff9a3c' : pal.led
    for (let x = -off; x < W; x += tw) ctx.fillText(text, x, y0 + h / 2 + 0.5)
    ctx.globalAlpha = 1
    ctx.restore()
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fillRect(-10, y0, W + 20, 1.5)
  }

  /** The court: wooden boards running towards the hoop, the paint and a glossy shine */
  private floor(ctx: CanvasRenderingContext2D, pal: Palette) {
    const g = ctx.createLinearGradient(0, FLOOR_TOP, 0, H)
    g.addColorStop(0, pal.floor[0])
    g.addColorStop(0.55, pal.floor[1])
    g.addColorStop(1, pal.floor[2])
    ctx.fillStyle = g
    ctx.fillRect(-10, FLOOR_TOP, W + 20, H - FLOOR_TOP + 10)
    const vy = proj(0, RIM_Y, RIM_Z).y
    const k = (FLOOR_TOP - vy) / (H - vy)
    const toTop = (x: number) => CX + (x - CX) * k
    // the boards
    ctx.strokeStyle = pal.plank
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = CX - 420; x <= CX + 420; x += 26) {
      ctx.moveTo(x, H + 10)
      ctx.lineTo(toTop(x), FLOOR_TOP)
    }
    // and their ends, staggered
    for (let i = 0; i < 26; i++) {
      const t = ((i * 37) % 26) / 26
      const y = FLOOR_TOP + (H - FLOOR_TOP) * t
      const kk = (y - vy) / (H - vy)
      const x = CX + (((i * 53) % 32) - 16) * 26 * kk
      ctx.moveTo(x, y)
      ctx.lineTo(x + 26 * kk, y)
    }
    ctx.stroke()
    // the paint
    ctx.fillStyle = pal.paint
    ctx.beginPath()
    ctx.moveTo(CX - 100, H + 10)
    ctx.lineTo(toTop(CX - 100), FLOOR_TOP)
    ctx.lineTo(toTop(CX + 100), FLOOR_TOP)
    ctx.lineTo(CX + 100, H + 10)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = pal.line
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(CX - 100, H + 10)
    ctx.lineTo(toTop(CX - 100), FLOOR_TOP)
    ctx.moveTo(CX + 100, H + 10)
    ctx.lineTo(toTop(CX + 100), FLOOR_TOP)
    ctx.stroke()
    // the free-throw line and its circle, where you stand
    const line = FLOOR_TOP + (H - FLOOR_TOP) * 0.52
    const kl = (line - vy) / (H - vy)
    ctx.beginPath()
    ctx.moveTo(CX - 100 * kl, line)
    ctx.lineTo(CX + 100 * kl, line)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(CX, line, 100 * kl, 20 * kl, 0, Math.PI, Math.PI * 2)
    ctx.stroke()
    // a glossy shine down the middle
    const shine = ctx.createLinearGradient(CX - 120, 0, CX + 120, 0)
    shine.addColorStop(0, 'rgba(255,255,255,0)')
    shine.addColorStop(0.5, `rgba(255,255,255,${this.opts.mood === 'night' ? 0.08 : 0.16})`)
    shine.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = shine
    ctx.fillRect(CX - 120, FLOOR_TOP, 240, H - FLOOR_TOP + 10)
  }

  /** The arcade sign up top, its bulbs chasing round (all lit and orange when you're on fire) */
  private marquee(ctx: CanvasRenderingContext2D, pal: Palette) {
    const w = 132
    const h = 34
    const x = CX - w / 2
    const y = 6
    const g = ctx.createLinearGradient(0, y, 0, y + h)
    g.addColorStop(0, pal.marquee[1])
    g.addColorStop(1, pal.marquee[0])
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 10)
    ctx.fill()
    ctx.font = `800 17px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = this.onFire ? '#ffb347' : '#fff'
    ctx.fillText(this.onFire ? 'ON FIRE' : 'HOOPS', CX, y + h / 2 + 1)
    const n = 22
    const chase = this.opts.reduced ? 0 : Math.floor(this.clock * (this.onFire ? 18 : 7))
    for (let i = 0; i < n; i++) {
      const u = i / n
      // round the sign's edge
      const per = 2 * (w + h)
      let d = u * per
      let bx: number
      let by: number
      if (d < w) [bx, by] = [x + d, y]
      else if ((d -= w) < h) [bx, by] = [x + w, y + d]
      else if ((d -= h) < w) [bx, by] = [x + w - d, y + h]
      else [bx, by] = [x, y + h - (d - w)]
      const lit = this.onFire || this.glowT > 0 || (i + chase) % 3 === 0
      ctx.fillStyle = lit ? (this.onFire ? '#ffb347' : pal.bulb) : 'rgba(255,255,255,0.25)'
      ctx.beginPath()
      ctx.arc(bx, by, lit ? 2.4 : 1.8, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  /** A soft shadow on the painted floor under the ball (smaller and fainter the higher it flies) */
  private shadow(ctx: CanvasRenderingContext2D, pal: Palette, p: Vec, alpha: number) {
    const c = proj(p.x, p.y, p.z)
    const y = shadowY(p.z)
    const lift = clamp((p.y - BALL_R) / 3.5, 0, 1)
    const r = BALL_R * c.s * (1.1 - lift * 0.45)
    ctx.save()
    ctx.globalAlpha = alpha * (0.85 - lift * 0.6)
    ctx.fillStyle = pal.shadow
    ctx.beginPath()
    ctx.ellipse(c.x, y, r, r * 0.3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  private board(ctx: CanvasRenderingContext2D, pal: Palette) {
    const x = this.hoopX
    const top = this.rimY + BOARD_HIGH
    const low = this.rimY + BOARD_LOW
    // its arm up to the roof
    const strut = proj(x, top, BOARD_Z + 0.1)
    ctx.strokeStyle = pal.pole
    ctx.lineCap = 'round'
    ctx.lineWidth = 5
    ctx.beginPath()
    for (const side of [-0.42, 0.42]) {
      ctx.moveTo(strut.x + side * strut.s, strut.y + 2)
      ctx.lineTo(strut.x + side * strut.s * 0.75, -6)
    }
    ctx.stroke()

    const tl = proj(x - BOARD_HALF, top, BOARD_Z)
    const br = proj(x + BOARD_HALF, low, BOARD_Z)
    const bw = br.x - tl.x
    const bh = br.y - tl.y
    // the glass, with a couple of reflections
    ctx.fillStyle = this.flash > 0 ? pal.boardHit : pal.board
    ctx.strokeStyle = pal.boardEdge
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(tl.x, tl.y, bw, bh, 6)
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.beginPath()
    ctx.moveTo(tl.x + bw * 0.08, tl.y)
    ctx.lineTo(tl.x + bw * 0.24, tl.y)
    ctx.lineTo(tl.x + bw * 0.06, br.y)
    ctx.lineTo(tl.x - bw * 0.1, br.y)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(tl.x + bw * 0.3, tl.y)
    ctx.lineTo(tl.x + bw * 0.34, tl.y)
    ctx.lineTo(tl.x + bw * 0.16, br.y)
    ctx.lineTo(tl.x + bw * 0.12, br.y)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    // its edge (the path again: the reflections replaced it)
    ctx.beginPath()
    ctx.roundRect(tl.x, tl.y, bw, bh, 6)
    ctx.stroke()
    if (this.flash > 0) {
      ctx.globalAlpha = this.flash * 0.5
      ctx.strokeStyle = pal.glow
      ctx.lineWidth = 7
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    // the padding along its bottom edge
    ctx.fillStyle = pal.boardEdge
    ctx.fillRect(tl.x + 2, br.y - 3, bw - 4, 4)
    // the shooter's square
    const sq0 = proj(x - 0.3, this.rimY + 0.48, BOARD_Z)
    const sq1 = proj(x + 0.3, this.rimY + 0.06, BOARD_Z)
    ctx.strokeStyle = pal.square
    ctx.lineWidth = 3
    ctx.strokeRect(sq0.x, sq0.y, sq1.x - sq0.x, sq1.y - sq0.y)
  }

  /** Half the rim (the far half, drawn before the balls inside the hoop, or the near one): a metal tube */
  private ring(ctx: CanvasRenderingContext2D, pal: Palette, half: 'back' | 'front', wob: number) {
    const from = half === 'back' ? 0 : Math.PI
    const c = proj(this.hoopX, this.rimY, RIM_Z)
    const path = () => {
      ctx.beginPath()
      for (let i = 0; i <= 28; i++) {
        const a = from + (i / 28) * Math.PI
        const p = proj(this.hoopX + Math.cos(a) * RIM_R, this.rimY, RIM_Z + Math.sin(a) * RIM_R)
        if (i) ctx.lineTo(p.x, p.y + wob)
        else ctx.moveTo(p.x, p.y + wob)
      }
    }
    ctx.lineCap = 'round'
    const t = Math.max(3.2, 0.05 * c.s)
    path()
    ctx.strokeStyle = pal.rim[1]
    ctx.lineWidth = t + 1.6
    ctx.stroke()
    path()
    ctx.strokeStyle = pal.rim[0]
    ctx.lineWidth = t
    ctx.stroke()
    if (half === 'front') {
      // a shine along the top of the tube
      ctx.save()
      ctx.translate(0, -t * 0.28)
      path()
      ctx.strokeStyle = 'rgba(255,230,200,0.7)'
      ctx.lineWidth = t * 0.28
      ctx.stroke()
      ctx.restore()
    } else {
      // the bracket holding the rim to the board
      const a = proj(this.hoopX, this.rimY, RIM_Z + RIM_R)
      const b = proj(this.hoopX, this.rimY + 0.02, BOARD_Z)
      ctx.strokeStyle = pal.rim[1]
      ctx.lineWidth = Math.max(3, 0.04 * c.s)
      ctx.beginPath()
      ctx.moveTo(a.x, a.y + wob)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }
  }

  /** Half the net (far or near): the diamond mesh between the knots, as the cloth hangs right now */
  private net(ctx: CanvasRenderingContext2D, pal: Palette, half: 'back' | 'front') {
    ctx.strokeStyle = pal.net
    ctx.lineWidth = 1.3
    ctx.lineCap = 'round'
    ctx.beginPath()
    const pt = (k: Knot) => proj(k.x, k.y, k.z)
    for (let r = 0; r < NET_ROWS - 1; r++) {
      for (let c = 0; c < NET_COLS; c++) {
        const a = this.knot(r, c)
        for (const b of this.below(r, c)) {
          const back = (a.z + b.z) / 2 > RIM_Z
          if ((half === 'back') !== back) continue
          const p = pt(a)
          const q = pt(b)
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(q.x, q.y)
        }
      }
    }
    // the bottom ring
    for (let c = 0; c < NET_COLS; c++) {
      const a = this.knot(NET_ROWS - 1, c)
      const b = this.knot(NET_ROWS - 1, c + 1)
      const back = (a.z + b.z) / 2 > RIM_Z
      if ((half === 'back') !== back) continue
      const p = pt(a)
      const q = pt(b)
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(q.x, q.y)
    }
    ctx.stroke()
  }

  /** Fire behind the balls when you're on fire */
  private flames(ctx: CanvasRenderingContext2D) {
    if (!this.bits.some((s) => s.kind === 'flame')) return
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const s of this.bits) {
      if (s.kind !== 'flame') continue
      const k = s.t / s.life
      ctx.globalAlpha = clamp(0.55 * (1 - k), 0, 1)
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r * (1 - k * 0.6), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private ball(ctx: CanvasRenderingContext2D, b: Ball) {
    const alpha = b.resolved ? 1 - clamp((b.after - 0.8) / 0.3, 0, 1) : 1
    this.drawBall(ctx, b.p, b.angle, b.tilt, 1, b.fire, alpha)
  }

  /** A real-looking ball: pebbled orange leather, black seams turning in 3D, shaded round */
  private drawBall(ctx: CanvasRenderingContext2D, p: Vec, angle: number, tilt: number, scale: number, fire: boolean, alpha: number) {
    const c = proj(p.x, p.y, p.z)
    const r = BALL_R * c.s * scale
    if (r < 0.5 || alpha <= 0) return
    ctx.save()
    ctx.globalAlpha = alpha
    if (fire && !this.opts.reduced) {
      ctx.shadowColor = '#ff7a1a'
      ctx.shadowBlur = r * 1.1
    }
    const g = ctx.createRadialGradient(c.x - r * 0.3, c.y - r * 0.35, r * 0.1, c.x, c.y, r)
    g.addColorStop(0, '#ff9d55')
    g.addColorStop(0.55, '#f0732a')
    g.addColorStop(1, '#c2531c')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.clip()
    // the pebbled leather
    const tile = grainTile()
    if (tile && r > 6) {
      const pat = ctx.createPattern(tile, 'repeat')
      if (pat) {
        ctx.save()
        ctx.translate(c.x, c.y)
        ctx.scale(r / 26, r / 26)
        ctx.rotate(angle * 0.15)
        ctx.fillStyle = pat
        ctx.fillRect(-60, -60, 120, 120)
        ctx.restore()
      }
    }
    // the seams: turned by the backspin (round the side-to-side axis) and the ball's own tilt
    const ca = Math.cos(angle)
    const sa = Math.sin(angle)
    const ct = Math.cos(tilt)
    const stl = Math.sin(tilt)
    ctx.strokeStyle = 'rgba(52,22,8,0.9)'
    ctx.lineWidth = Math.max(0.9, r * 0.075)
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (const seam of SEAMS) {
      let drawing = false
      for (const v of seam) {
        const y1 = v.y * ca - v.z * sa
        const z1 = v.y * sa + v.z * ca
        const x2 = v.x * ct - y1 * stl
        const y2 = v.x * stl + y1 * ct
        if (z1 < -0.05) {
          drawing = false
          continue
        }
        const sx = c.x + x2 * r
        const sy = c.y - y2 * r
        if (drawing) ctx.lineTo(sx, sy)
        else ctx.moveTo(sx, sy)
        drawing = true
      }
    }
    ctx.stroke()
    // round shading and a highlight
    const shade = ctx.createRadialGradient(c.x - r * 0.25, c.y - r * 0.3, r * 0.2, c.x, c.y, r * 1.02)
    shade.addColorStop(0, 'rgba(0,0,0,0)')
    shade.addColorStop(0.7, 'rgba(60,20,0,0.08)')
    shade.addColorStop(1, 'rgba(60,20,0,0.42)')
    ctx.fillStyle = shade
    ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = alpha * 0.4
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.ellipse(c.x - r * 0.36, c.y - r * 0.42, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /** While aiming: dots from the ball along the swipe (longer = more power), or the keyboard's target */
  private aim(ctx: CanvasRenderingContext2D, pal: Palette) {
    if (this.phase !== 'play' && this.phase !== 'countdown') return
    const ball = proj(START.x, START.y, START.z)
    if (this.drag) {
      const dx = this.drag.x - this.drag.x0
      const up = this.drag.y0 - this.drag.y
      if (up < 8) return
      const len = Math.hypot(dx, up)
      const power = clamp(up / IDEAL_SWIPE, 0, 2)
      const ux = dx / len
      const uy = -up / len
      const n = Math.round(clamp(power, 0, 1.8) * 9)
      for (let i = 1; i <= n; i++) {
        const d = BALL_R * ball.s + i * 13
        const strong = i > 9 * (1 + POWER_SLACK)
        ctx.globalAlpha = 0.9 - i * 0.035
        ctx.fillStyle = strong ? pal.square : pal.ink
        ctx.beginPath()
        ctx.arc(ball.x + ux * d, ball.y + uy * d, i === 9 ? 4.2 : 2.6, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      return
    }
    if (this.keyboard) {
      const zt = depthFor(this.power)
      const t = proj(this.aimX, RIM_Y, zt)
      ctx.strokeStyle = pal.square
      ctx.lineWidth = 2
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.moveTo(ball.x, ball.y - BALL_R * ball.s)
      ctx.lineTo(t.x, t.y)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.ellipse(t.x, t.y, 9, 4, 0, 0, Math.PI * 2)
      ctx.stroke()
      // the power meter beside the ball
      const x = ball.x + BALL_R * ball.s + 16
      const y0 = ball.y + 26
      const h = 64
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.fillRect(x, y0 - h, 7, h)
      const k = (this.power - 0.5) / 1.1
      ctx.fillStyle = Math.abs(this.power - 1) <= POWER_SLACK ? '#7fd8b2' : pal.square
      ctx.fillRect(x, y0 - h * k, 7, h * k)
      ctx.strokeStyle = pal.ink
      ctx.lineWidth = 1.5
      ctx.strokeRect(x, y0 - h, 7, h)
      const ideal = y0 - h * ((1 - 0.5) / 1.1)
      ctx.beginPath()
      ctx.moveTo(x - 3, ideal)
      ctx.lineTo(x + 10, ideal)
      ctx.stroke()
    }
  }
}
