/*
 * NinaOS promo compositor. window.renderFrame(t) paints the exact frame at time t
 * (seconds) and resolves once the page is ready to be screenshotted.
 *
 * All motion comes from t through promo/compose/plan.js: no CSS animations or
 * transitions, no timers, and seeded randomness. Capture frames are JPEGs that
 * promo/render.mjs extracts to promo/.cache/compose/frames/<clip>/<frame>.jpg.
 */
import { CAPTIONS, CAPTION_Y, CLIPS, CUT, FPS, FRAMES, MOOD_TAGS, W, H, clamp, ease, frameState, lerp, prog } from './plan.js'

const $ = (sel) => document.querySelector(sel)
const FRAME_URL = (clip, f) => `../.cache/compose/frames/${CLIPS[clip].name}/${f}.jpg`

/* ── seeded randomness ─────────────────────────────────────────────── */

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k)
const rgba = (c, a = 1) => `rgba(${c[0].toFixed(1)},${c[1].toFixed(1)},${c[2].toFixed(1)},${a.toFixed(3)})`
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

/* ── capture frames ────────────────────────────────────────────────── */

const bitmaps = new Map()

async function loadFrame(clip, f) {
  const key = `${clip}/${f}`
  if (bitmaps.has(key)) return bitmaps.get(key)
  const p = (async () => {
    const res = await fetch(FRAME_URL(clip, f))
    if (!res.ok) throw new Error(`missing capture frame ${key} (${res.status}); run promo/render.mjs to extract it`)
    return createImageBitmap(await res.blob())
  })()
  bitmaps.set(key, p)
  return p
}

function evict(keep) {
  for (const [key, p] of bitmaps) {
    if (keep.has(key)) continue
    bitmaps.delete(key)
    p.then((bm) => bm.close()).catch(() => {})
  }
}

/* ── sky ───────────────────────────────────────────────────────────── */

const SKY = {
  sunrise: [
    { c: '#e3d6ff', a: 0.95, r: 640, x: 260, y: 160, ax: 70, ay: 40, f: 0.11, ph: 0.2 },
    { c: '#ffd3c0', a: 0.9, r: 600, x: 1620, y: 250, ax: 60, ay: 50, f: 0.09, ph: 1.7 },
    { c: '#fff0b5', a: 0.9, r: 720, x: 1060, y: 1040, ax: 80, ay: 30, f: 0.08, ph: 3.1 },
    { c: '#ff9c8a', a: 0.42, r: 420, x: 1500, y: 860, ax: 90, ay: 60, f: 0.13, ph: 4.4 },
    { c: '#cfe2ff', a: 0.7, r: 460, x: 1780, y: -40, ax: 50, ay: 40, f: 0.1, ph: 5.2 },
    { c: '#ffc9dc', a: 0.55, r: 380, x: 130, y: 900, ax: 60, ay: 50, f: 0.12, ph: 2.5 },
  ],
  sunset: [
    { c: '#ffc6dc', a: 0.95, r: 640, x: 240, y: 140, ax: 70, ay: 40, f: 0.11, ph: 0.2 },
    { c: '#ffb398', a: 0.85, r: 620, x: 1640, y: 280, ax: 60, ay: 50, f: 0.09, ph: 1.7 },
    { c: '#ffe08a', a: 0.85, r: 720, x: 1000, y: 1050, ax: 80, ay: 30, f: 0.08, ph: 3.1 },
    { c: '#ff6b5b', a: 0.38, r: 440, x: 1480, y: 860, ax: 90, ay: 60, f: 0.13, ph: 4.4 },
    { c: '#cbb8ff', a: 0.6, r: 460, x: 1780, y: -20, ax: 50, ay: 40, f: 0.1, ph: 5.2 },
    { c: '#ff9fb8', a: 0.5, r: 400, x: 120, y: 920, ax: 60, ay: 50, f: 0.12, ph: 2.5 },
  ],
  night: [
    { c: '#4a2770', a: 0.85, r: 660, x: 260, y: 180, ax: 70, ay: 40, f: 0.11, ph: 0.2 },
    { c: '#23346e', a: 0.85, r: 620, x: 1640, y: 240, ax: 60, ay: 50, f: 0.09, ph: 1.7 },
    { c: '#5a2a5e', a: 0.8, r: 720, x: 1000, y: 1080, ax: 80, ay: 30, f: 0.08, ph: 3.1 },
    { c: '#ff7d6e', a: 0.22, r: 420, x: 1500, y: 860, ax: 90, ay: 60, f: 0.13, ph: 4.4 },
    { c: '#8b6fe8', a: 0.32, r: 460, x: 1760, y: -20, ax: 50, ay: 40, f: 0.1, ph: 5.2 },
    { c: '#3a2466', a: 0.7, r: 400, x: 140, y: 920, ax: 60, ay: 50, f: 0.12, ph: 2.5 },
  ],
}
// party: the night sky with glowing blobs whose hue turns like the site's party wallpaper
const PARTY = [
  { h: 160, s: 70, l: 52, a: 0.55, r: 560, x: 230, y: 230, ax: 90, ay: 60, f: 0.21, ph: 0.4 },
  { h: 280, s: 75, l: 62, a: 0.5, r: 600, x: 1690, y: 300, ax: 80, ay: 70, f: 0.18, ph: 1.9 },
  { h: 20, s: 90, l: 64, a: 0.45, r: 620, x: 980, y: 1060, ax: 110, ay: 40, f: 0.16, ph: 3.3 },
  { h: 200, s: 85, l: 60, a: 0.45, r: 460, x: 1500, y: 900, ax: 90, ay: 60, f: 0.24, ph: 4.6 },
  { h: 330, s: 80, l: 66, a: 0.42, r: 420, x: 120, y: 860, ax: 70, ay: 60, f: 0.2, ph: 2.2 },
]

const skyLayers = {}
const blobEls = { sunrise: [], sunset: [], night: [], party: [] }
const stars = []

function blobGradient(c, a) {
  const rgb = typeof c === 'string' ? hex(c) : c
  return `radial-gradient(circle at 50% 50%, ${rgba(rgb, a)} 0%, ${rgba(rgb, a * 0.62)} 32%, ${rgba(rgb, a * 0.22)} 54%, ${rgba(rgb, 0)} 70%)`
}

function hsl(h, s, l) {
  s /= 100
  l /= 100
  const k = (n) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [255 * f(0), 255 * f(8), 255 * f(4)]
}

function buildSky() {
  for (const el of document.querySelectorAll('.sky')) skyLayers[el.dataset.mood] = el
  for (const mood of ['sunrise', 'sunset', 'night']) {
    for (const b of SKY[mood]) {
      const el = document.createElement('div')
      el.className = 'blob'
      el.style.width = el.style.height = `${b.r * 2}px`
      el.style.background = blobGradient(b.c, b.a)
      skyLayers[mood].appendChild(el)
      blobEls[mood].push({ el, b })
    }
  }
  for (const b of PARTY) {
    const el = document.createElement('div')
    el.className = 'blob'
    el.style.width = el.style.height = `${b.r * 2}px`
    skyLayers.party.appendChild(el)
    blobEls.party.push({ el, b })
  }
  const r = rng(41)
  for (let i = 0; i < 70; i++) {
    const el = document.createElement('div')
    el.className = 'star'
    const s = 1.2 + r() * 2.2
    el.style.width = el.style.height = `${s}px`
    el.style.left = `${r() * W}px`
    el.style.top = `${r() * H * 0.9}px`
    skyLayers.night.appendChild(el)
    stars.push({ el, f: 0.8 + r() * 2.4, ph: r() * 6.28, base: 0.35 + r() * 0.5 })
  }
}

function placeBlob({ el, b }, t) {
  const x = b.x + b.ax * Math.sin(t * b.f * 2 * Math.PI * 0.35 + b.ph) - b.r
  const y = b.y + b.ay * Math.cos(t * b.f * 2 * Math.PI * 0.3 + b.ph * 1.3) - b.r
  const s = 1 + 0.06 * Math.sin(t * b.f * 1.7 + b.ph)
  el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(4)})`
}

function renderSky(t, sky) {
  skyLayers.sunset.style.opacity = sky.sunset.toFixed(4)
  skyLayers.night.style.opacity = sky.night.toFixed(4)
  skyLayers.party.style.opacity = sky.party.toFixed(4)
  skyLayers.sunset.style.display = sky.sunset > 0.001 ? '' : 'none'
  skyLayers.night.style.display = sky.night > 0.001 ? '' : 'none'
  skyLayers.party.style.display = sky.party > 0.001 ? '' : 'none'
  for (const m of ['sunrise', 'sunset', 'night']) if (m === 'sunrise' || sky[m] > 0.001) for (const b of blobEls[m]) placeBlob(b, t)
  if (sky.night > 0.001) {
    for (const s of stars) s.el.style.opacity = (s.base * (0.55 + 0.45 * Math.sin(t * s.f + s.ph))).toFixed(3)
  }
  if (sky.party > 0.001) {
    for (const p of blobEls.party) {
      placeBlob(p, t)
      p.el.style.background = blobGradient(hsl((p.b.h + (t - 26.27) * 90) % 360, p.b.s, p.b.l), p.b.a)
    }
  }
}

/* ── confetti that spills out from behind the screen on the party beat ─ */

const CONFETTI_COLORS = ['#ff6b5b', '#ffd96a', '#7fd8b2', '#9c82f0', '#ff8fb8', '#5fb6ff', '#ffb08f'].map(hex)
const PARTY_T = 26.27
const pieces = []
;(() => {
  const r = rng(7)
  for (let i = 0; i < 150; i++) {
    // launched from the screen's edges, outward and up
    const side = r()
    let x, y, vx, vy
    if (side < 0.5) {
      x = 192 + r() * 1536
      y = 50 + r() * 30
      vx = (x - 960) * (0.4 + r() * 0.6) + (r() - 0.5) * 300
      vy = -(650 + r() * 700)
    } else {
      const left = side < 0.75
      x = left ? 200 + r() * 20 : 1720 - r() * 20
      y = 120 + r() * 600
      vx = (left ? -1 : 1) * (350 + r() * 650)
      vy = -(300 + r() * 650)
    }
    pieces.push({
      x,
      y,
      vx,
      vy,
      delay: r() * 0.18,
      w: 9 + r() * 9,
      h: 5 + r() * 6,
      shape: r() < 0.62 ? 'rect' : r() < 0.6 ? 'dot' : 'star',
      color: CONFETTI_COLORS[Math.floor(r() * CONFETTI_COLORS.length)],
      rot: r() * 6.28,
      vr: (r() - 0.5) * 14,
      flip: 2 + r() * 6,
      sway: 18 + r() * 40,
      swayF: 1.5 + r() * 2.5,
    })
  }
})()

function star4(ctx, s) {
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const rr = i % 2 ? s * 0.38 : s
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
}

function renderConfetti(t, alphaAll) {
  const cv = $('#confetti')
  const ctx = cv.getContext('2d')
  ctx.clearRect(0, 0, W, H)
  const dt0 = t - PARTY_T
  if (dt0 < 0 || dt0 > 3.2 || alphaAll <= 0) {
    cv.style.display = 'none'
    return
  }
  cv.style.display = ''
  const g = 1700
  const drag = 1.6
  for (const p of pieces) {
    const tt = dt0 - p.delay
    if (tt <= 0) continue
    // velocity with linear drag: v(t) = v0 e^{-kt} + terminal (1 - e^{-kt})
    const e = Math.exp(-drag * tt)
    const term = g / drag
    const x = p.x + (p.vx / drag) * (1 - e) + p.sway * Math.sin(tt * p.swayF * 2 + p.rot)
    const y = p.y + ((p.vy - term) / drag) * (1 - e) + term * tt
    if (y > H + 40) continue
    const fade = 1 - clamp((tt - 2.2) / 0.8)
    ctx.save()
    ctx.globalAlpha = fade * alphaAll * clamp(tt / 0.08)
    ctx.translate(x, y)
    ctx.rotate(p.rot + p.vr * tt)
    ctx.fillStyle = rgba(p.color, 1)
    if (p.shape === 'rect') {
      ctx.scale(1, Math.cos(tt * p.flip))
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
    } else if (p.shape === 'dot') {
      ctx.beginPath()
      ctx.arc(0, 0, p.h * 0.75, 0, Math.PI * 2)
      ctx.fill()
    } else {
      star4(ctx, p.w * 0.7)
      ctx.fill()
    }
    ctx.restore()
  }
}

/* ── views ─────────────────────────────────────────────────────────── */

const viewEls = new Map()
const TAPES = {
  music: [{ left: 222, top: -17, width: 156, rot: -4, color: 'rgba(201,184,255,0.9)' }],
  guest: [
    { left: 808, top: -12, width: 140, rot: 32, color: 'rgba(255,196,170,0.92)' },
    { left: -38, top: 377, width: 120, rot: 34, color: 'rgba(174,234,208,0.92)' },
  ],
}

function createView(v) {
  let el
  if (v.kind === 'phone') {
    el = document.createElement('div')
    el.className = 'phone'
    el.innerHTML = `
      <span class="phone__btn" style="left:-23px;top:174px;height:66px"></span>
      <span class="phone__btn" style="left:-23px;top:264px;height:106px"></span>
      <span class="phone__btn" style="left:-23px;top:386px;height:106px"></span>
      <span class="phone__btn" style="right:-23px;top:290px;height:150px"></span>
      <div class="phone__body"></div>
      <div class="phone__bezel"></div>
      <div class="phone__screen"><canvas></canvas></div>
      <div class="phone__glare"></div>`
  } else {
    el = document.createElement('div')
    el.className = `view view--${v.kind}`
    el.innerHTML = `<div class="view__clip"><canvas></canvas><div class="view__rim"></div></div>`
    for (const tp of TAPES[v.id] || []) {
      const t = document.createElement('div')
      t.className = 'tape'
      Object.assign(t.style, { left: `${tp.left}px`, top: `${tp.top}px`, width: `${tp.width}px`, transform: `rotate(${tp.rot}deg)`, backgroundColor: tp.color })
      el.appendChild(t)
    }
  }
  ;(v.kind === 'full' ? $('#top') : $('#views')).appendChild(el)
  const rec = { el, canvas: el.querySelector('canvas'), clip: el.querySelector('.view__clip') }
  viewEls.set(v.id, rec)
  return rec
}

const cover = (w, h, clip) => Math.max(w / CLIPS[clip].w, h / CLIPS[clip].h)

function srcRect(L, w, h) {
  const c = CLIPS[L.clip]
  const s = cover(w, h, L.clip) * L.cam.z
  const sw = w / s
  const sh = h / s
  const sx = sw >= c.w ? (c.w - sw) / 2 : clamp(L.cam.cx - sw / 2, 0, c.w - sw)
  const sy = sh >= c.h ? (c.h - sh) / 2 : clamp(L.cam.cy - sh / 2, 0, c.h - sh)
  return { sx, sy, sw, sh, s }
}

/** Draw a layer's capture frame through its camera; blur over-scans so edges stay opaque. */
function drawPlain(ctx, w, h, L, bm, alpha, blur) {
  const c = CLIPS[L.clip]
  const r = srcRect(L, w, h)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (blur > 0.15) {
    ctx.filter = `blur(${blur.toFixed(2)}px)`
    const ex = (blur * 2.5) / r.s
    const sx0 = Math.max(0, r.sx - ex)
    const sy0 = Math.max(0, r.sy - ex)
    const sx1 = Math.min(c.w, r.sx + r.sw + ex)
    const sy1 = Math.min(c.h, r.sy + r.sh + ex)
    ctx.drawImage(bm, sx0, sy0, sx1 - sx0, sy1 - sy0, (sx0 - r.sx) * r.s, (sy0 - r.sy) * r.s, (sx1 - sx0) * r.s, (sy1 - sy0) * r.s)
  } else {
    ctx.drawImage(bm, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h)
  }
  ctx.restore()
}

let off = null
function offscreen(w, h) {
  if (!off) off = document.createElement('canvas')
  if (off.width !== w || off.height !== h) {
    off.width = w
    off.height = h
  }
  return off
}

/** Region left of a line through (x0, h/2) leaning by angle (tan). */
function leftOf(ctx, x0, h, tan) {
  ctx.beginPath()
  ctx.moveTo(-40, -40)
  ctx.lineTo(x0 + (-40 - h / 2) * tan, -40)
  ctx.lineTo(x0 + (h + 40 - h / 2) * tan, h + 40)
  ctx.lineTo(-40, h + 40)
  ctx.closePath()
}

/** Mood change: the new take is revealed behind a soft, glowing diagonal edge. */
function drawSweep(ctx, w, h, L, bm, wp) {
  const th = (wp.angle * Math.PI) / 180
  const tan = Math.tan(th)
  const f = wp.feather
  const margin = (h / 2) * Math.abs(tan) + f
  const xe = lerp(-margin, w + margin, wp.p)
  const nx = Math.cos(th)
  const ny = -Math.sin(th)
  const cy = h / 2
  const o = offscreen(w, h).getContext('2d')
  o.globalCompositeOperation = 'source-over'
  o.clearRect(0, 0, w, h)
  drawPlain(o, w, h, L, bm, 1, 0)
  const g = o.createLinearGradient(xe - (nx * f) / 2, cy - (ny * f) / 2, xe + (nx * f) / 2, cy + (ny * f) / 2)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  o.globalCompositeOperation = 'destination-in'
  o.fillStyle = g
  o.fillRect(0, 0, w, h)
  o.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.globalAlpha = L.alpha
  ctx.drawImage(off, 0, 0)
  // the light along the edge
  const gw = f * 0.75
  const gg = ctx.createLinearGradient(xe - nx * gw, cy - ny * gw, xe + nx * gw, cy + ny * gw)
  gg.addColorStop(0, rgba(wp.glow, 0))
  gg.addColorStop(0.5, rgba(wp.glow, wp.glowA ?? 0.62))
  gg.addColorStop(0.56, rgba([255, 255, 255], 0.55))
  gg.addColorStop(1, rgba(wp.glow, 0))
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = Math.sin(Math.PI * clamp(wp.p * 1.08))
  ctx.fillStyle = gg
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/** Scene change: a frosted-glass pane slides across and leaves the new scene behind it. */
function drawGlass(ctx, w, h, L, bm, wp) {
  const th = (wp.angle * Math.PI) / 180
  const tan = Math.tan(th)
  const band = wp.band
  const margin = (h / 2) * Math.abs(tan) + band + 60
  const xe = lerp(-60, w + margin, wp.p) // leading edge of the pane
  const xb = xe - band // trailing edge
  // behind the pane: the new scene, sharp
  ctx.save()
  leftOf(ctx, xb, h, tan)
  ctx.clip()
  drawPlain(ctx, w, h, L, bm, 1, 0)
  ctx.restore()
  // the pane: frosted new scene + milky tint + sheen
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(xb + (-40 - h / 2) * tan, -40)
  ctx.lineTo(xe + (-40 - h / 2) * tan, -40)
  ctx.lineTo(xe + (h + 40 - h / 2) * tan, h + 40)
  ctx.lineTo(xb + (h + 40 - h / 2) * tan, h + 40)
  ctx.closePath()
  ctx.clip()
  drawPlain(ctx, w, h, L, bm, 1, 18)
  const nx = Math.cos(th)
  const ny = -Math.sin(th)
  const cy = h / 2
  const xm = (xb + xe) / 2
  const sheen = ctx.createLinearGradient(xb - nx * 4, cy - ny * 4, xe + nx * 4, cy + ny * 4)
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)')
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.32)')
  sheen.addColorStop(0.92, 'rgba(255,250,252,0.5)')
  sheen.addColorStop(1, 'rgba(255,255,255,0.7)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
  // edges: a bright lip on the leading edge, a faint one behind, a soft shadow ahead
  ctx.save()
  const line = (x, width, color) => {
    ctx.beginPath()
    ctx.moveTo(x + (-40 - h / 2) * tan, -40)
    ctx.lineTo(x + (h + 40 - h / 2) * tan, h + 40)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  const sh = ctx.createLinearGradient(xe, cy, xe + nx * 46, cy + ny * 46)
  sh.addColorStop(0, 'rgba(59,37,89,0.14)')
  sh.addColorStop(1, 'rgba(59,37,89,0)')
  ctx.fillStyle = sh
  ctx.beginPath()
  ctx.moveTo(xe + (-40 - h / 2) * tan, -40)
  ctx.lineTo(xe + 46 + (-40 - h / 2) * tan, -40)
  ctx.lineTo(xe + 46 + (h + 40 - h / 2) * tan, h + 40)
  ctx.lineTo(xe + (h + 40 - h / 2) * tan, h + 40)
  ctx.closePath()
  ctx.fill()
  line(xe, 3, 'rgba(255,255,255,0.92)')
  line(xb, 1.5, 'rgba(255,255,255,0.55)')
  line(xm, 1, 'rgba(255,255,255,0.18)')
  ctx.restore()
}

/**
 * The boot's dawn sky is a smooth dark gradient that bands in 8 bits. Add a fine, per-frame
 * seeded triangular dither (about ±3 levels) to the boot frames only, so the steps break up
 * and survive the encode as gentle grain instead of contour lines.
 */
function dither(ctx, w, h, n, amount) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  const r = rng(0x5eed + n * 7919)
  for (let i = 0; i < d.length; i += 4) {
    const v = (r() + r() - 1) * amount
    d[i] += v
    d[i + 1] += v
    d[i + 2] += v
  }
  ctx.putImageData(img, 0, 0)
}

function paintView(rec, v, frames, n) {
  const w = Math.max(2, Math.round(v.rect.w))
  const h = Math.max(2, Math.round(v.rect.h))
  const cv = rec.canvas
  if (cv.width !== w || cv.height !== h) {
    cv.width = w
    cv.height = h
  }
  cv.style.width = `${w}px`
  cv.style.height = `${h}px`
  const ctx = cv.getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, w, h)
  for (const L of v.layers) {
    const bm = frames.get(`${L.clip}/${L.frame}`)
    if (!bm || L.alpha <= 0.001) continue
    if (L.wipe?.kind === 'sweep') drawSweep(ctx, w, h, L, bm, L.wipe)
    else if (L.wipe?.kind === 'glass') drawGlass(ctx, w, h, L, bm, L.wipe)
    else drawPlain(ctx, w, h, L, bm, L.alpha, L.blur)
  }
  const boot = v.layers.find((L) => L.clip === 'boot')
  if (boot) dither(ctx, w, h, n, 3 * boot.alpha)
}

function transformOf(tf) {
  const still = Math.abs(tf.tx) < 0.01 && Math.abs(tf.ty) < 0.01 && Math.abs(tf.s - 1) < 1e-5 && Math.abs(tf.rx) < 0.001 && Math.abs(tf.ry) < 0.001 && Math.abs(tf.rz) < 0.001
  if (still) return 'none'
  return `perspective(2400px) translate3d(${tf.tx.toFixed(2)}px, ${tf.ty.toFixed(2)}px, 0) rotateX(${tf.rx.toFixed(3)}deg) rotateY(${tf.ry.toFixed(3)}deg) rotateZ(${tf.rz.toFixed(3)}deg) scale(${tf.s.toFixed(5)})`
}

function renderViews(st, frames) {
  const live = new Set()
  const dark = st.sky.dark
  st.views.forEach((v, i) => {
    live.add(v.id)
    const rec = viewEls.get(v.id) || createView(v)
    const el = rec.el
    el.style.display = ''
    el.style.zIndex = String(i + 1)
    el.style.left = `${v.rect.x.toFixed(2)}px`
    el.style.top = `${v.rect.y.toFixed(2)}px`
    el.style.width = `${Math.round(v.rect.w)}px`
    el.style.height = `${Math.round(v.rect.h)}px`
    el.style.opacity = v.opacity.toFixed(4)
    el.style.filter = v.blur > 0.15 ? `blur(${v.blur.toFixed(2)}px)` : 'none'
    el.style.transform = transformOf(v.tf)
    if (rec.clip) {
      rec.clip.style.borderRadius = `${v.radius.toFixed(2)}px`
      const sa = v.shadow
      const shadowCol = mix([59, 37, 89], [8, 4, 20], dark)
      rec.clip.style.boxShadow =
        sa > 0.001
          ? `0 2px 6px ${rgba(shadowCol, 0.1 * sa)}, 0 34px 90px -26px ${rgba(shadowCol, (0.5 + 0.2 * dark) * sa)}, 0 14px 34px -18px ${rgba(shadowCol, 0.3 * sa)}`
          : 'none'
      rec.clip.style.setProperty('--rim', (lerp(0.62, 0.2, dark) * clamp(sa * 1.5)).toFixed(3))
    }
    paintView(rec, v, frames, st.n)
  })
  for (const [id, rec] of viewEls) if (!live.has(id)) rec.el.style.display = 'none'
}

/* ── captions ──────────────────────────────────────────────────────── */

const PILL_H = 86
const PAD = 44
const capEls = []
let pillEl

const EMOJI = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*)/u

function wordHTML(word) {
  return word
    .split(EMOJI)
    .map((part, i) => (i % 2 ? `<span class="emoji">${part}</span>` : part))
    .join('')
}

/** "<em>a b</em>, c <hand>d</hand>" → word spans that animate one by one (space = gap before it). */
function wordsOf(html) {
  const out = []
  const re = /<(em|hand)>(.*?)<\/\1>|([^<\s]+)/g
  let m
  while ((m = re.exec(html))) {
    const space = m.index > 0 && /\s/.test(html[m.index - 1])
    if (m[3]) out.push({ cls: m[3] === '·' ? 'sep' : '', text: m[3], space })
    else m[2].split(/\s+/).forEach((w, i) => out.push({ cls: m[1], text: w, space: i > 0 || space }))
  }
  return out
}

function buildCaptions() {
  const host = $('#caption')
  pillEl = document.createElement('div')
  pillEl.className = 'cap-pill'
  host.appendChild(pillEl)
  for (const c of CAPTIONS) {
    const line = document.createElement('div')
    line.className = 'cap-line'
    line.style.setProperty('--k', String(c.size || 1))
    const words = wordsOf(c.html)
    line.innerHTML = words
      .map((w) => {
        const inner = wordHTML(w.text)
        const gap = w.space ? '<span class="sp"> </span>' : ''
        if (w.cls === 'em') return `${gap}<em class="w">${inner}</em>`
        if (w.cls === 'hand') return `${gap}<span class="w hand">${inner}</span>`
        if (w.cls === 'sep') return `${gap}<span class="w" style="opacity:.42">${inner}</span>`
        return `${gap}<span class="w">${inner}</span>`
      })
      .join('')
    pillEl.appendChild(line)
    capEls.push({ c, line, words: [...line.querySelectorAll('.w')], width: 0 })
  }
}

function measureCaptions() {
  for (const ce of capEls) ce.width = Math.ceil(ce.line.getBoundingClientRect().width)
}

const WORD_IN = 0.5
const WORD_GAP = 0.05

function renderCaption(t, sky) {
  // 1. the pill: unfolds from a circle, morphs between back-to-back captions, folds away
  let pillW = 0
  let pillA = 0
  let pillS = 1
  let pillAt = [960, CAPTION_Y]
  let pillK = 1
  const visible = []
  capEls.forEach((ce, i) => {
    const { c } = ce
    const next = CAPTIONS[i + 1]
    const nextMorph = Boolean(next?.morph) && Math.abs(next.in - c.out) < 0.05
    const enterEnd = c.in + 0.62
    const exitEnd = c.out + (nextMorph ? 0.3 : 0.36)
    const on = t >= c.in && t < exitEnd
    ce.line.style.display = on ? '' : 'none'
    if (!on) return
    visible.push(ce)
    if (nextMorph && t >= c.out) return // the next caption owns the pill now
    const k = c.size || 1
    let w = ce.width + PAD * 2 * k
    const prev = capEls[i - 1]
    if (c.morph && prev) w = lerp(prev.width + PAD * 2, w, ease.inOut(prog(t, c.in, c.in + 0.5)))
    else w = lerp(PILL_H * k, w, ease.spring(prog(t, c.in, enterEnd), 0.8, 7.0))
    pillA = c.morph ? 1 : ease.smooth(prog(t, c.in, c.in + 0.18))
    pillS = c.morph ? 1 : lerp(0.82, 1, ease.spring(prog(t, c.in, enterEnd), 0.7, 7.4))
    if (!nextMorph && t >= c.out) {
      w = lerp(w, PILL_H * k, ease.in(prog(t, c.out + 0.06, exitEnd)))
      pillA = 1 - ease.smooth(prog(t, c.out + 0.12, exitEnd))
      pillS = lerp(1, 0.9, ease.in(prog(t, c.out, exitEnd)))
    }
    pillW = w
    pillAt = c.at || [960, CAPTION_Y]
    pillK = k
  })
  pillEl.style.display = visible.length ? '' : 'none'
  if (!visible.length) return

  // 2. the words: rise in one by one out of a blur, drift up and out
  for (const ce of visible) {
    const { c } = ce
    ce.words.forEach((el, j) => {
      const a = ease.out(prog(t, c.in + 0.1 + j * WORD_GAP, c.in + 0.1 + j * WORD_GAP + WORD_IN))
      const b = ease.in(prog(t, c.out - 0.08 + j * 0.018, c.out - 0.08 + j * 0.018 + 0.26))
      const y = 24 * (1 - a) - 12 * b
      const blur = 9 * (1 - a) + 7 * b
      el.style.opacity = (a * (1 - b)).toFixed(3)
      el.style.transform = `translateY(${y.toFixed(2)}px)`
      el.style.filter = blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : 'none'
    })
    ce.line.style.left = `${((pillW - ce.width) / 2).toFixed(2)}px`
  }
  pillEl.style.width = `${pillW.toFixed(2)}px`
  pillEl.style.left = `${(pillAt[0] - pillW / 2).toFixed(2)}px`
  pillEl.style.top = `${pillAt[1] - (PILL_H * pillK) / 2}px`
  pillEl.style.height = `${PILL_H * pillK}px`
  pillEl.style.opacity = pillA.toFixed(4)
  pillEl.style.transform = Math.abs(pillS - 1) > 1e-4 ? `scale(${pillS.toFixed(4)})` : 'none'
  glassTheme(pillEl, sky.dark, 0.72)
}

/** Glass follows the mood: milky white by day, plum glass at night. The ink flips at the
    midpoint (a straight blend would pass through grey-on-grey). */
function glassTheme(el, d, alpha) {
  const ink = ease.smooth(prog(d, 0.44, 0.56))
  el.style.background = rgba(mix([255, 255, 255], [40, 27, 66], d), lerp(alpha, 0.64, d))
  el.style.setProperty('--rim-a', lerp(0.92, 0.2, d).toFixed(3))
  el.style.setProperty('--shadow-a', lerp(0.42, 0.7, d).toFixed(3))
  el.style.setProperty('--cap-ink', rgba(mix(hex('#3b2559'), hex('#f6f0ff'), ink)))
  el.style.setProperty('--cap-accent', rgba(mix(hex('#ee5444'), hex('#ff9488'), ink)))
  el.style.color = rgba(mix(hex('#3b2559'), hex('#f6f0ff'), ink))
}

/* ── S7 mood tab ───────────────────────────────────────────────────── */

const mood = { labels: [] }
function buildMoodTag() {
  mood.el = $('#moodtag')
  for (const st of MOOD_TAGS.steps) {
    const el = document.createElement('div')
    el.className = 'mt-label'
    el.innerHTML = `<span class="emoji">${st.icon}</span><span>${st.label}</span>`
    mood.el.appendChild(el)
    mood.labels.push({ el, st })
  }
}
function measureMoodTag() {
  for (const l of mood.labels) l.w = Math.ceil(l.el.getBoundingClientRect().width)
}

function renderMoodTag(t, sky) {
  const { in: a, out: b } = MOOD_TAGS
  const on = t >= a && t < b + 0.3
  mood.el.style.display = on ? '' : 'none'
  if (!on) return
  const k = ease.spring(prog(t, a, a + 0.6), 0.75, 7.2)
  const gone = ease.in(prog(t, b, b + 0.3))
  let w = 0
  mood.labels.forEach((l, i) => {
    const next = mood.labels[i + 1]
    const inK = i === 0 ? 1 : ease.out(prog(t, l.st.at - 0.06, l.st.at + 0.26))
    const outK = next ? ease.in(prog(t, next.st.at - 0.1, next.st.at + 0.12)) : 0
    const op = inK * (1 - outK)
    l.el.style.opacity = op.toFixed(3)
    l.el.style.transform = `translateY(${(26 * (1 - inK) - 26 * outK).toFixed(2)}px)`
    l.el.style.display = op > 0.001 ? '' : 'none'
    if (t >= l.st.at - 0.06 || i === 0) w = i === 0 ? l.w : lerp(mood.labels[i - 1].w, l.w, ease.inOut(prog(t, l.st.at - 0.06, l.st.at + 0.26)))
  })
  for (const l of mood.labels) l.el.style.left = `${((w - l.w) / 2).toFixed(2)}px`
  mood.el.style.width = `${w.toFixed(2)}px`
  mood.el.style.left = `${(960 - w / 2).toFixed(2)}px`
  mood.el.style.top = `${42 - 24}px`
  mood.el.style.opacity = (ease.smooth(prog(t, a, a + 0.2)) * (1 - gone)).toFixed(3)
  mood.el.style.transform = `scale(${(lerp(0.7, 1, k) * (1 - 0.15 * gone)).toFixed(4)})`
  glassTheme(mood.el, sky.dark, 0.78)
}

/* ── end card ──────────────────────────────────────────────────────── */

const ec = {}
function buildEndcard() {
  ec.root = $('#endcard')
  ec.glow = $('.ec-glow')
  ec.sun = $('.ec-sun')
  ec.logoGlow = $('.ec-logo-glow')
  ec.rays = [...document.querySelectorAll('.ec-rays line')]
  ec.h1 = $('.ec-h1')
  ec.h2 = $('.ec-h2')
  ec.chars = [...document.querySelectorAll('.ec-ch')]
  ec.url = $('.ec-url')
  ec.hi = $('.ec-hi')
  ec.under = $('.ec-underline')
  ec.underPath = $('.ec-underline-path')
  // centre the handwriting under the URL pill, nudged right like a note stuck on
  ec.hi.style.left = `${Math.round(960 - ec.hi.getBoundingClientRect().width / 2 + 70)}px`
  ec.twinkles = []
  const spots = [
    { x: 742, y: 242, s: 0.9, at: 33.143 },
    { x: 1196, y: 198, s: 0.7, at: 33.3 },
    { x: 1486, y: 480, s: 1.0, at: 33.714 },
    { x: 452, y: 548, s: 0.75, at: 33.848 },
    { x: 1440, y: 850, s: 0.8, at: 33.978 },
  ]
  for (const sp of spots) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    el.setAttribute('viewBox', '-1 -1 2 2')
    el.setAttribute('class', 'twinkle')
    el.innerHTML = '<path d="M0,-1 C0.12,-0.12 0.12,-0.12 1,0 C0.12,0.12 0.12,0.12 0,1 C-0.12,0.12 -0.12,0.12 -1,0 C-0.12,-0.12 -0.12,-0.12 0,-1Z" fill="#ffd96a"/>'
    el.style.left = `${sp.x}px`
    el.style.top = `${sp.y}px`
    ec.root.appendChild(el)
    ec.twinkles.push({ el, ...sp })
  }
  ec.h1Len = ec.h1.getTotalLength()
  ec.h2Len = ec.h2.getTotalLength()
  ec.underLen = ec.underPath.getTotalLength()
}

const WORD_INK = hex('#3b2559')
const OS_INK = hex('#ff6b5b')
const WAVE_NINA = hex('#ff6b5b')
const WAVE_OS = hex('#9c82f0')

function renderEndcard(t) {
  const T0 = CUT.S9
  const show = t >= T0 - 0.3
  ec.root.style.display = show ? '' : 'none'
  if (!show) return
  // the sun rises out of the horizon, rays follow, glow blooms
  const rise = ease.spring(prog(t, T0 - 0.12, T0 + 1.05), 0.82, 6.6)
  ec.sun.setAttribute('transform', `translate(0 ${(10.5 * (1 - rise)).toFixed(4)})`)
  const glowK = ease.smooth(prog(t, T0, T0 + 1.2))
  ec.logoGlow.setAttribute('opacity', (glowK * (0.9 + 0.1 * Math.sin(t * 2.2))).toFixed(3))
  ec.glow.style.opacity = (0.85 * glowK).toFixed(3)
  ec.rays.forEach((ray, i) => {
    const order = [2, 1, 3, 0, 4][i] // middle ray first
    const k = ease.spring(prog(t, T0 + 0.42 + order * 0.07, T0 + 0.95 + order * 0.07), 0.6, 7.6)
    const a = ease.smooth(prog(t, T0 + 0.42 + order * 0.07, T0 + 0.6 + order * 0.07))
    ray.setAttribute('transform', `translate(16 21) scale(${(0.55 + 0.45 * k).toFixed(4)}) translate(-16 -21)`)
    ray.setAttribute('opacity', a.toFixed(3))
  })
  // horizon lines draw out from the middle
  const hk = ease.out(prog(t, T0 - 0.2, T0 + 0.45))
  ec.h1.setAttribute('stroke-dasharray', `${(ec.h1Len * hk).toFixed(3)} ${ec.h1Len * 2}`)
  ec.h1.setAttribute('stroke-dashoffset', `${(-(ec.h1Len * (1 - hk)) / 2).toFixed(3)}`)
  const hk2 = ease.out(prog(t, T0 + 0.05, T0 + 0.6))
  ec.h2.setAttribute('stroke-dasharray', `${(ec.h2Len * hk2).toFixed(3)} ${ec.h2Len * 2}`)
  ec.h2.setAttribute('stroke-dashoffset', `${(-(ec.h2Len * (1 - hk2)) / 2).toFixed(3)}`)
  ec.h1.setAttribute('opacity', hk > 0.001 ? '1' : '0')
  ec.h2.setAttribute('opacity', hk2 > 0.001 ? '0.5' : '0')

  // NinaOS floats in letter by letter (the boot's own entrance), then the coral shimmer
  // rolls across it on the wordmark bell (33.143 s, beat 3 of the last bar)
  const W0 = 32.6
  ec.chars.forEach((ch, i) => {
    const k = ease.out(prog(t, W0 + i * 0.065, W0 + i * 0.065 + 0.62))
    const os = i >= 4
    const wave = prog(t, 33.143 + i * 0.09, 33.143 + i * 0.09 + 0.56)
    const wv = Math.sin(Math.PI * wave)
    const base = os ? OS_INK : WORD_INK
    const col = mix(base, os ? WAVE_OS : WAVE_NINA, wv)
    ch.style.color = rgba(col)
    ch.style.opacity = k.toFixed(3)
    ch.style.transform = `translateY(${(0.34 * 168 * (1 - k) - 7 * wv).toFixed(2)}px)`
    ch.style.filter = k < 0.999 ? `blur(${(10 * (1 - k)).toFixed(2)}px)` : 'none'
    ch.style.textShadow = wv > 0.01 ? `0 0 ${(22 * wv).toFixed(1)}px rgba(255,255,255,${(0.9 * wv).toFixed(3)}), 0 0 ${(40 * wv).toFixed(1)}px rgba(255,107,91,${(0.35 * wv).toFixed(3)})` : 'none'
  })

  // the URL pill
  const u = ease.spring(prog(t, 33.15, 33.85), 0.74, 7.2)
  const ua = ease.smooth(prog(t, 33.15, 33.37))
  ec.url.style.opacity = ua.toFixed(3)
  ec.url.style.transform = `translate(-50%, ${(26 * (1 - u)).toFixed(2)}px) scale(${(0.9 + 0.1 * u).toFixed(4)})`

  // "come say hi ✨", handwritten on, on the twinkle (beat 4, 33.714 s); the whole card is
  // complete at 34.6 s and holds to the last frame
  const hw = ease.out(prog(t, 33.71, 34.35))
  ec.hi.style.clipPath = `inset(-20px ${(100 - 100 * hw).toFixed(2)}% -20px -20px)`
  ec.hi.style.opacity = hw > 0 ? '1' : '0'
  ec.hi.style.transform = `rotate(-4deg) translateY(${(10 * (1 - ease.out(prog(t, 33.71, 34.16)))).toFixed(2)}px)`
  const ul = ease.inOut(prog(t, 34.2, 34.6))
  ec.underPath.setAttribute('stroke-dasharray', `${(ec.underLen * ul).toFixed(2)} ${ec.underLen * 2}`)
  ec.under.style.opacity = ul > 0 ? '0.85' : '0'

  // the soft fade: as the music rings out, the card settles into a little more light (the
  // last frame still shows the whole card, URL included)
  $('#veil').style.opacity = (0.13 * ease.inOutSine(prog(t, 35.3, 36))).toFixed(4)

  for (const tw of ec.twinkles) {
    const k = prog(t, tw.at - 0.05, tw.at + 0.9)
    const s = tw.s * Math.sin(Math.PI * k) * (k > 0 && k < 1 ? 1 : 0)
    tw.el.style.opacity = s > 0 ? '1' : '0'
    tw.el.style.transform = `scale(${s.toFixed(4)}) rotate(${(k * 90).toFixed(2)}deg)`
  }
}

/* ── flash on the drop ─────────────────────────────────────────────── */

function renderFlash(t) {
  const k = t >= CUT.S7 ? 1 - ease.out(prog(t, CUT.S7, CUT.S7 + 0.42)) : 0
  $('#flash').style.opacity = (0.5 * k).toFixed(4)
}

/* ── frame entry point ─────────────────────────────────────────────── */

const ready = (async () => {
  await Promise.all([
    document.fonts.load('600 46px Fraunces'),
    document.fonts.load('italic 560 46px Fraunces'),
    document.fonts.load('600 168px Fraunces'),
    document.fonts.load('italic 560 168px Fraunces'),
    document.fonts.load('700 48px Caveat'),
    document.fonts.load('500 31px "DM Mono"'),
    document.fonts.load('600 16px "DM Sans"'),
  ])
  await document.fonts.ready
  buildSky()
  buildCaptions()
  buildMoodTag()
  buildEndcard()
  measureCaptions()
  measureMoodTag()
})()

window.renderFrame = async (t) => {
  await ready
  const n = Math.round(t * FPS)
  const st = frameState(n)
  const keys = new Set()
  const jobs = []
  for (const v of st.views)
    for (const L of v.layers) {
      const key = `${L.clip}/${L.frame}`
      if (keys.has(key)) continue
      keys.add(key)
      jobs.push(loadFrame(L.clip, L.frame).then((bm) => [key, bm]))
    }
  const frames = new Map(await Promise.all(jobs))
  evict(keys)
  renderSky(st.t, st.sky)
  renderConfetti(st.t, 1 - ease.smooth(prog(st.t, 27.55, 28.0)))
  renderViews(st, frames)
  renderCaption(st.t, st.sky)
  renderMoodTag(st.t, st.sky)
  renderEndcard(st.t)
  renderFlash(st.t)
  return { n, views: st.views.length }
}

window.compose = { FRAMES, FPS, W, H, ready }
