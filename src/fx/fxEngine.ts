/*
 * One shared full-viewport <canvas> at z-index var(--z-fx) for every particle
 * effect in NinaOS: cursor sparkles, click bursts, confetti and hearts.
 *
 * - Imperative and framework-free: effects call spawn*() from event handlers,
 *   so React never re-renders per frame.
 * - The rAF loop only runs while particles are alive, then clears and sleeps.
 * - Glowy shapes are pre-rendered once into small sprite canvases and drawn
 *   with drawImage, which is far cheaper than shadowBlur.
 * - Components acquire() on mount and release() on unmount; the canvas is
 *   removed (and the loop stopped) when nobody needs it.
 */

export type Kind = 'star' | 'dot' | 'heart' | 'confetti' | 'ring' | 'halo'

export type Particle = {
  kind: Kind
  x: number
  y: number
  /** px / ms */
  vx: number
  vy: number
  /** px / ms² (positive = falls) */
  gravity: number
  /** velocity multiplier per 16ms (1 = no drag) */
  drag: number
  /** ms */
  life: number
  age: number
  /** wait this long (ms) before appearing */
  delay: number
  /** px (diameter, or ring end radius) */
  size: number
  rot: number
  /** rad / ms */
  vrot: number
  color: string
  alpha: number
  /** horizontal sway amplitude (px) and speed (rad/ms), for hearts and confetti */
  sway: number
  swaySpeed: number
  phase: number
  /** confetti: 0 rect, 1 circle, 2 ribbon */
  shape: number
  /** ring: start radius */
  r0: number
  /** ring stroke width */
  width: number
  /** fade/size curve: 'twinkle' grows then shrinks, 'fade' just fades, 'float' fades at the end */
  curve: 'twinkle' | 'fade' | 'float' | 'pop'
}

const MAX_PARTICLES = 700

/* ── palette ───────────────────────────────────────────────────── */

export const PASTELS = ['#bba6ff', '#ffb08f', '#ffd96a', '#ff8475', '#ffb3d1', '#7fd8b2', '#b5d6ff', '#9c82f0']
export const BURST = ['#ff6b5b', '#ff8475', '#ffb08f', '#ffd96a', '#bba6ff', '#ffb3d1']
export const HEARTS = ['#ff8fb8', '#ff8475', '#ffb3d1', '#bba6ff', '#ff6b5b', '#ffb08f']

export function pick<T>(arr: readonly T[]): T {
  return arr[(Math.random() * arr.length) | 0]
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a)

export function rainbow(): string {
  return `hsl(${Math.round(Math.random() * 360)} 92% 66%)`
}

/* ── sprites ───────────────────────────────────────────────────── */

const SPRITE = 64
const sprites = new Map<string, HTMLCanvasElement>()

function makeCanvas(size: number) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  return c
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number) {
  const k = R * 0.16
  ctx.beginPath()
  ctx.moveTo(cx, cy - R)
  ctx.quadraticCurveTo(cx + k, cy - k, cx + R, cy)
  ctx.quadraticCurveTo(cx + k, cy + k, cx, cy + R)
  ctx.quadraticCurveTo(cx - k, cy + k, cx - R, cy)
  ctx.quadraticCurveTo(cx - k, cy - k, cx, cy - R)
  ctx.closePath()
}

function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  // s = half width
  ctx.beginPath()
  ctx.moveTo(cx, cy + s * 0.95)
  ctx.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 0.95, cy - s * 0.95, cx, cy - s * 0.42)
  ctx.bezierCurveTo(cx + s * 0.95, cy - s * 0.95, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.95)
  ctx.closePath()
}

function withAlpha(hex: string, a: number) {
  if (!hex.startsWith('#')) return hex
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

function sprite(kind: 'star' | 'dot' | 'heart' | 'halo', color: string): HTMLCanvasElement {
  const key = `${kind}:${color}`
  let c = sprites.get(key)
  if (c) return c
  c = makeCanvas(SPRITE)
  const g = c.getContext('2d')!
  const m = SPRITE / 2
  if (kind === 'halo') {
    const grad = g.createRadialGradient(m, m, 0, m, m, m)
    grad.addColorStop(0, withAlpha(color, 0.55))
    grad.addColorStop(0.45, withAlpha(color, 0.22))
    grad.addColorStop(1, withAlpha(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, SPRITE, SPRITE)
  } else if (kind === 'star') {
    // soft colored halo
    const grad = g.createRadialGradient(m, m, 0, m, m, m)
    grad.addColorStop(0, withAlpha(color, 0.6))
    grad.addColorStop(0.3, withAlpha(color, 0.22))
    grad.addColorStop(1, withAlpha(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, SPRITE, SPRITE)
    // the sparkle
    starPath(g, m, m, m * 0.82)
    g.fillStyle = color
    g.fill()
    // bright core
    starPath(g, m, m, m * 0.3)
    g.fillStyle = 'rgba(255,255,255,0.85)'
    g.fill()
  } else if (kind === 'dot') {
    const grad = g.createRadialGradient(m, m, 0, m, m, m)
    grad.addColorStop(0, 'rgba(255,255,255,0.95)')
    grad.addColorStop(0.18, color)
    grad.addColorStop(0.4, withAlpha(color, 0.35))
    grad.addColorStop(1, withAlpha(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, SPRITE, SPRITE)
  } else {
    // heart with a soft glow + glossy highlight
    const grad = g.createRadialGradient(m, m, 0, m, m, m)
    grad.addColorStop(0, withAlpha(color, 0.35))
    grad.addColorStop(1, withAlpha(color, 0))
    g.fillStyle = grad
    g.fillRect(0, 0, SPRITE, SPRITE)
    heartPath(g, m, m + 2, m * 0.62)
    const fill = g.createLinearGradient(0, m * 0.4, 0, m * 1.6)
    fill.addColorStop(0, withAlpha(color, 1))
    fill.addColorStop(1, color)
    g.fillStyle = fill
    g.fill()
    g.beginPath()
    g.ellipse(m - m * 0.26, m - m * 0.12, m * 0.13, m * 0.08, -0.6, 0, Math.PI * 2)
    g.fillStyle = 'rgba(255,255,255,0.75)'
    g.fill()
  }
  sprites.set(key, c)
  return c
}

/* ── engine ────────────────────────────────────────────────────── */

let canvas: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
let dpr = 1
/** The canvas's CSS box (= the clientX/clientY space particles live in). */
let cssW = typeof window !== 'undefined' ? window.innerWidth : 0
let cssH = typeof window !== 'undefined' ? window.innerHeight : 0
let raf = 0
let last = 0
let refs = 0
let dirty = false
let observer: ResizeObserver | null = null
const particles: Particle[] = []

/*
 * Size the bitmap from the canvas's own CSS box. It is `position: fixed;
 * inset: 0` (like `.os`) at 100% of that box, so on phones it tracks the
 * visible viewport, not the large 100vh one, and taps land exactly under the
 * finger. (A canvas is a replaced element: without an explicit 100% it would
 * size itself to its bitmap and ignore `inset`.)
 */
function resize() {
  if (!canvas) return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  cssW = canvas.clientWidth || window.innerWidth
  cssH = canvas.clientHeight || window.innerHeight
  // (re)assigning width/height clears the bitmap, so only when it changes
  const w = Math.round(cssW * dpr)
  const h = Math.round(cssH * dpr)
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
}

function mount() {
  if (canvas || typeof document === 'undefined') return
  canvas = document.createElement('canvas')
  canvas.className = 'fx-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    display: 'block',
    pointerEvents: 'none',
    zIndex: 'var(--z-fx)',
  } satisfies Partial<CSSStyleDeclaration>)
  ctx = canvas.getContext('2d')
  document.body.appendChild(canvas)
  resize()
  window.addEventListener('resize', resize)
  window.visualViewport?.addEventListener('resize', resize)
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(resize)
    observer.observe(canvas)
  }
}

function unmount() {
  cancelAnimationFrame(raf)
  raf = 0
  particles.length = 0
  window.removeEventListener('resize', resize)
  window.visualViewport?.removeEventListener('resize', resize)
  observer?.disconnect()
  observer = null
  canvas?.remove()
  canvas = null
  ctx = null
}

/** Register a user of the shared canvas. Returns a release function. */
export function acquire(): () => void {
  refs++
  mount()
  let released = false
  return () => {
    if (released) return
    released = true
    refs = Math.max(0, refs - 1)
    if (refs === 0) unmount()
  }
}

const DEFAULTS: Particle = {
  kind: 'star',
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  gravity: 0,
  drag: 1,
  life: 800,
  age: 0,
  delay: 0,
  size: 8,
  rot: 0,
  vrot: 0,
  color: '#ff8475',
  alpha: 1,
  sway: 0,
  swaySpeed: 0,
  phase: 0,
  shape: 0,
  r0: 0,
  width: 2,
  curve: 'twinkle',
}

/** Add a particle. Missing fields fall back to sensible defaults. */
export function spawn(p: Partial<Particle>) {
  if (!canvas) return
  if (particles.length >= MAX_PARTICLES) particles.splice(0, particles.length - MAX_PARTICLES + 1)
  particles.push({ ...DEFAULTS, phase: Math.random() * Math.PI * 2, ...p })
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
}

export function particleCount() {
  return particles.length
}

function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3)
}

function frame(now: number) {
  raf = 0
  if (!ctx || !canvas) return
  // clamp dt so a background tab doesn't teleport particles
  const dt = Math.min(48, now - last)
  last = now
  const night = document.documentElement.dataset.mood === 'night'

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.globalCompositeOperation = night ? 'lighter' : 'source-over'

  const h = cssH
  let w = 0
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]
    if (p.delay > 0) {
      p.delay -= dt
      particles[w++] = p
      continue
    }
    p.age += dt
    if (p.age >= p.life) continue
    const t = p.age / p.life

    // physics
    const dragK = p.drag === 1 ? 1 : Math.pow(p.drag, dt / 16.67)
    p.vx *= dragK
    p.vy = p.vy * dragK + p.gravity * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.rot += p.vrot * dt
    if (p.kind === 'confetti' && p.y > h + 40) continue
    if (p.kind === 'heart' && p.y < -60) continue
    particles[w++] = p

    // curves
    let a = p.alpha
    let s = 1
    if (p.curve === 'twinkle') {
      const u = (t - 0.15) / 0.85
      s = t < 0.15 ? easeOut(t / 0.15) : 1 - u * u * 0.9
      a *= t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45
    } else if (p.curve === 'pop') {
      s = t < 0.12 ? 0.4 + 0.6 * easeOut(t / 0.12) : 1 - (t - 0.12) * 0.7
      a *= t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45
    } else if (p.curve === 'float') {
      s = t < 0.1 ? easeOut(t / 0.1) : 1
      a *= t < 0.7 ? Math.min(1, t / 0.06) : 1 - (t - 0.7) / 0.3
    } else {
      a *= 1 - t
    }
    if (a <= 0.005 || s <= 0.01) continue
    if (night && p.kind !== 'confetti') a = Math.min(1, a * 1.15)

    const sx = p.sway ? Math.sin(p.phase + p.age * p.swaySpeed) * p.sway : 0
    const x = (p.x + sx) * dpr
    const y = p.y * dpr
    ctx.globalAlpha = a

    switch (p.kind) {
      case 'ring': {
        const r = (p.r0 + (p.size - p.r0) * easeOut(t)) * dpr
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.beginPath()
        ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2)
        ctx.strokeStyle = p.color
        ctx.lineWidth = Math.max(0.6, p.width * (1 - t * 0.7)) * dpr
        ctx.stroke()
        break
      }
      case 'confetti': {
        const flip = Math.cos(p.phase + p.age * 0.012)
        const cos = Math.cos(p.rot) * dpr
        const sin = Math.sin(p.rot) * dpr
        ctx.setTransform(cos, sin, -sin * flip, cos * flip, x, y)
        ctx.fillStyle = p.color
        const z = p.size
        if (p.shape === 1) {
          ctx.beginPath()
          ctx.arc(0, 0, z * 0.42, 0, Math.PI * 2)
          ctx.fill()
        } else if (p.shape === 2) {
          ctx.fillRect(-z * 0.18, -z * 0.9, z * 0.36, z * 1.8)
        } else {
          ctx.fillRect(-z * 0.5, -z * 0.32, z, z * 0.64)
        }
        break
      }
      default: {
        const img = sprite(p.kind as 'star' | 'dot' | 'heart' | 'halo', p.color)
        const size = p.size * s * dpr
        const cos = Math.cos(p.rot) * size
        const sin = Math.sin(p.rot) * size
        ctx.setTransform(cos, sin, -sin, cos, x, y)
        // sprites have padding for the glow: draw the sprite a bit bigger than the shape
        ctx.drawImage(img, -0.9, -0.9, 1.8, 1.8)
      }
    }
  }
  particles.length = w
  ctx.globalAlpha = 1
  ctx.setTransform(1, 0, 0, 1, 0, 0)

  if (particles.length) {
    dirty = true
    raf = requestAnimationFrame(frame)
  } else if (dirty) {
    dirty = false
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }
}

/* ── ready-made effects ────────────────────────────────────────── */

const isSmall = () => typeof window !== 'undefined' && window.innerWidth < 768

/** One tiny 4-point sparkle (cursor trail). */
export function sparkle(x: number, y: number, opts: { vx?: number; vy?: number } = {}) {
  const ang = Math.random() * Math.PI * 2
  const sp = rand(0.006, 0.03)
  spawn({
    kind: Math.random() < 0.82 ? 'star' : 'dot',
    x: x + rand(-4, 4),
    y: y + rand(-4, 4),
    vx: Math.cos(ang) * sp + (opts.vx ?? 0),
    vy: Math.sin(ang) * sp + (opts.vy ?? 0) + 0.008,
    gravity: 0.00002,
    drag: 0.97,
    life: rand(650, 1100),
    size: rand(9, 16),
    rot: Math.random() * Math.PI,
    vrot: rand(-0.004, 0.004),
    color: pick(PASTELS),
    curve: 'twinkle',
  })
}

/** Click / tap burst: stars + a soft ripple ring. */
export function burst(x: number, y: number, opts: { touch?: boolean } = {}) {
  const n = opts.touch ? 7 + ((Math.random() * 2) | 0) : 8 + ((Math.random() * 3) | 0)
  const offset = Math.random() * Math.PI * 2
  for (let i = 0; i < n; i++) {
    const ang = offset + (i / n) * Math.PI * 2 + rand(-0.2, 0.2)
    const dot = i % 3 === 2
    const sp = dot ? rand(0.3, 0.42) : rand(0.38, 0.58)
    spawn({
      kind: dot ? 'dot' : 'star',
      x,
      y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      gravity: 0.00022,
      drag: 0.885,
      life: rand(560, 860),
      size: dot ? rand(7, 10) : rand(11, 17),
      rot: Math.random() * Math.PI,
      vrot: rand(-0.012, 0.012),
      color: pick(BURST),
      curve: 'pop',
    })
  }
  spawn({ kind: 'halo', x, y, life: 460, size: 54, color: '#ffb08f', curve: 'fade', alpha: 0.9 })
  spawn({ kind: 'ring', x, y, r0: 8, size: 42, width: 2.2, life: 620, color: '#ff6b5b', alpha: 0.6, curve: 'fade' })
  spawn({ kind: 'ring', x, y, r0: 6, size: 26, width: 1.5, life: 480, delay: 70, color: '#bba6ff', alpha: 0.7, curve: 'fade' })
}

/** Reduced-motion click feedback: a tiny ring that just fades. */
export function tinyRing(x: number, y: number) {
  spawn({ kind: 'ring', x, y, r0: 17, size: 18, width: 1.8, life: 320, color: '#ff6b5b', alpha: 0.65, curve: 'fade' })
}

const CONFETTI_COLORS = ['#ff6b5b', '#ffd96a', '#7fd8b2', '#9c82f0', '#ff8fb8', '#5fb6ff', '#ffb08f']

/** Party-mode click: rainbow confetti popping out of the pointer. */
export function confettiBurst(x: number, y: number) {
  const n = 16 + ((Math.random() * 6) | 0)
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + rand(-1.6, 1.6)
    const sp = rand(0.3, 0.62)
    spawn({
      kind: 'confetti',
      x,
      y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      gravity: 0.0011,
      drag: 0.93,
      life: rand(900, 1400),
      size: rand(7, 11),
      rot: Math.random() * Math.PI,
      vrot: rand(-0.02, 0.02),
      color: Math.random() < 0.5 ? pick(CONFETTI_COLORS) : rainbow(),
      shape: (Math.random() * 3) | 0,
      curve: 'float',
    })
  }
  spawn({ kind: 'ring', x, y, r0: 4, size: 26, width: 2, life: 480, color: rainbow(), alpha: 0.6, curve: 'fade' })
}

/** Confetti raining from the top of the screen for `ms`. */
export function confettiRain(ms = 3000) {
  const W = cssW
  const total = isSmall() ? 110 : 220
  for (let i = 0; i < total; i++) {
    spawn({
      kind: 'confetti',
      x: Math.random() * W,
      y: rand(-60, -10),
      vx: rand(-0.04, 0.04),
      vy: rand(0.12, 0.3),
      gravity: 0.00012,
      drag: 0.995,
      life: 6000,
      delay: Math.random() * ms * 0.85,
      size: rand(7, 12),
      rot: Math.random() * Math.PI,
      vrot: rand(-0.008, 0.008),
      sway: rand(8, 26),
      swaySpeed: rand(0.002, 0.004),
      color: Math.random() < 0.55 ? pick(CONFETTI_COLORS) : rainbow(),
      shape: (Math.random() * 3) | 0,
      curve: 'float',
    })
  }
}

/** A few pieces of sparkle confetti drifting down (party ambience). */
export function partySprinkle() {
  const W = cssW
  const H = cssH
  const n = isSmall() ? 4 : 7
  for (let i = 0; i < n; i++) {
    spawn({
      kind: 'confetti',
      x: Math.random() * W,
      y: rand(-30, -8),
      vx: rand(-0.03, 0.03),
      vy: rand(0.08, 0.16),
      gravity: 0.00005,
      life: 9000,
      delay: Math.random() * 900,
      size: rand(6, 10),
      rot: Math.random() * Math.PI,
      vrot: rand(-0.006, 0.006),
      sway: rand(10, 22),
      swaySpeed: rand(0.0015, 0.003),
      color: rainbow(),
      shape: (Math.random() * 3) | 0,
      curve: 'float',
    })
  }
  // and a twinkle somewhere on screen
  const x = rand(W * 0.08, W * 0.92)
  const y = rand(H * 0.12, H * 0.85)
  for (let i = 0; i < 3; i++) {
    spawn({
      kind: 'star',
      x: x + rand(-26, 26),
      y: y + rand(-26, 26),
      life: rand(900, 1300),
      delay: i * 140,
      size: rand(10, 18),
      rot: Math.random(),
      vrot: rand(-0.002, 0.002),
      color: pick(PASTELS),
      curve: 'twinkle',
    })
  }
}

/** Hearts floating up from the bottom of the screen. */
export function heartsUp(opts: { reduced?: boolean } = {}) {
  const W = cssW
  const H = cssH
  const n = isSmall() ? 14 : 22
  for (let i = 0; i < n; i++) {
    const size = rand(18, 40)
    if (opts.reduced) {
      // no travel: hearts gently appear and fade in place
      spawn({
        kind: 'heart',
        x: rand(W * 0.06, W * 0.94),
        y: rand(H * 0.62, H * 0.92),
        life: 1600,
        delay: Math.random() * 300,
        size,
        color: pick(HEARTS),
        curve: 'float',
      })
      continue
    }
    spawn({
      kind: 'heart',
      x: rand(W * 0.04, W * 0.96),
      y: H + rand(20, 60),
      vx: rand(-0.01, 0.01),
      vy: -rand(0.16, 0.3),
      gravity: 0,
      life: rand(3200, 4400),
      delay: Math.random() * 1100,
      size,
      rot: rand(-0.35, 0.35),
      vrot: rand(-0.0003, 0.0003),
      sway: rand(10, 26),
      swaySpeed: rand(0.002, 0.0036),
      color: pick(HEARTS),
      curve: 'float',
    })
  }
}
