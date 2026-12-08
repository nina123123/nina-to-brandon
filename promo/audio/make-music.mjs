#!/usr/bin/env node
/*
 * NinaOS promo: "sunrise" music bed + UI sound accents.
 *
 * An original piece, synthesized sample by sample in plain JS. No samples,
 * no npm deps. Same palette as the site's own UI sounds (src/os/sound.ts):
 * key of C, a warm detuned Cmaj9 pad, soft plucks, bells and airy noise.
 *
 *   node promo/audio/make-music.mjs
 *
 * Writes 48 kHz / stereo / 16-bit PCM WAVs to promo/.cache/audio/:
 *   music.wav   36.0 s bed, normalized to -14 LUFS integrated, true peak <= -1.5 dBTP
 *               (mixed for phone speakers: the sub is shelved down, the bass carries its pitch
 *               in harmonics at 100-350 Hz)
 *   click.wav   soft tick          (port of the site's `click`)
 *   pop.wav     bubbly pop         (port of the site's `pop`)
 *   whoosh.wav  soft airy transition (peak at WHOOSH_PEAK s, place it that much before a cut)
 *   chime.wav   sparkly pentatonic chime (the site's `secret`, with bells)
 *   beats.json  tempo map: beats, downbeats, sections, suggested cut times, hit points
 *
 * Tempo: 105 BPM in 4/4, first downbeat at 0.000 s. One bar = 16/7 s (2.2857 s).
 * Every scene starts on a downbeat except S6, which starts on beat 3 of bar 8 (19.429 s) so the
 * music + guestbook scene gets 1.5 bars (see SECTIONS); 36.0 s = 15.75 bars = 63 beats.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const OUT = join(ROOT, 'promo', '.cache', 'audio')

/* ── constants ─────────────────────────────────────────────────── */

const SR = 48000
const BPM = 105
const BEAT = 60 / BPM // 0.5714 s
const BAR = 4 * BEAT // 2.2857 s
const S16 = BEAT / 4
const S8 = BEAT / 2
const DUR = 36.0
const N = Math.round(DUR * SR)
const TARGET_LUFS = -14 // social / phone playback level (render.mjs keeps the final mix <= -1 dBTP)
const TP_CEIL_DB = -1.5 // limiter ceiling on the 4x-oversampled (true) peak
const FADE_FROM = 34.8 // master fade-out start (once the end card is complete); silent at DUR
const WHOOSH_PEAK = 0.42

const TAU = Math.PI * 2
const mtof = (m) => 440 * 2 ** ((m - 69) / 12)
const undb = (d) => 10 ** (d / 20)
const dbOf = (x) => 20 * Math.log10(Math.max(x, 1e-12))
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
/** time of a bar (+ beats) */
const at = (bar, beat = 0) => bar * BAR + beat * BEAT
/** time of a 16th step inside a bar */
const st16 = (bar, step) => bar * BAR + step * S16

/** deterministic PRNG (mulberry32) so every render is identical */
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const human = rng(0x7a11)
const seedOf = (t, salt = 0) => (Math.round(t * 1000) * 7919 + salt * 104729 + 17) >>> 0

/* ── buffers & small DSP pieces ────────────────────────────────── */

class Stem {
  constructor(n, wow = null) {
    this.n = n
    this.L = new Float32Array(n)
    this.R = new Float32Array(n)
    this.wow = wow
  }
}

/** equal-power pan, p in [-1, 1] */
function panGains(p) {
  const a = ((clamp(p, -1, 1) + 1) * Math.PI) / 4
  return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2]
}

const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * u))

/** attack (raised cosine) → sustain → release (raised cosine) */
function envAR(t, gate, attack, release) {
  if (t < 0) return 0
  let e = t < attack ? smooth(t / attack) : 1
  if (t > gate) e *= 1 - smooth((t - gate) / release)
  return e
}

/** PolyBLEP residual for band-limited saws */
function blep(t, dt) {
  if (t < dt) {
    t /= dt
    return t + t - t * t - 1
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt
    return t * t + t + t + 1
  }
  return 0
}

/** Zavalishin TPT state-variable filter (stable under fast modulation) */
class SVF {
  constructor(fc = 1000, q = 0.707) {
    this.s1 = 0
    this.s2 = 0
    this.lp = 0
    this.bp = 0
    this.hp = 0
    this.set(fc, q)
  }
  set(fc, q) {
    this.g = Math.tan((Math.PI * clamp(fc, 10, SR * 0.45)) / SR)
    this.k = 1 / q
    this.a1 = 1 / (1 + this.g * (this.g + this.k))
  }
  tick(x) {
    const g = this.g
    const hp = (x - (this.k + g) * this.s1 - this.s2) * this.a1
    const v1 = g * hp
    const bp = v1 + this.s1
    this.s1 = bp + v1
    const v2 = g * bp
    const lp = v2 + this.s2
    this.s2 = lp + v2
    this.hp = hp
    this.bp = bp
    this.lp = lp
    return lp
  }
}

/** RBJ biquad, transposed direct form II */
class Biquad {
  constructor(type, f, q = Math.SQRT1_2, gainDb = 0) {
    const w = (TAU * f) / SR
    const cw = Math.cos(w)
    const sw = Math.sin(w)
    const al = sw / (2 * q)
    const A = 10 ** (gainDb / 40)
    let b0, b1, b2, a0, a1, a2
    if (type === 'lp') {
      b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al
    } else if (type === 'hp') {
      b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al
    } else if (type === 'bp') {
      b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al
    } else if (type === 'peak') {
      b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A
    } else if (type === 'lowshelf' || type === 'highshelf') {
      const s = type === 'lowshelf' ? 1 : -1
      const sq = 2 * Math.sqrt(A) * al
      b0 = A * (A + 1 - s * (A - 1) * cw + sq)
      b1 = s * 2 * A * (A - 1 - s * (A + 1) * cw)
      b2 = A * (A + 1 - s * (A - 1) * cw - sq)
      a0 = A + 1 + s * (A - 1) * cw + sq
      a1 = -s * 2 * (A - 1 + s * (A + 1) * cw)
      a2 = A + 1 + s * (A - 1) * cw - sq
    } else throw new Error(type)
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0
    this.z1 = 0
    this.z2 = 0
  }
  tick(x) {
    const y = this.b0 * x + this.z1
    this.z1 = this.b1 * x - this.a1 * y + this.z2
    this.z2 = this.b2 * x - this.a2 * y
    return y
  }
}

function filterInPlace(arr, ...filters) {
  for (let i = 0; i < arr.length; i++) {
    let x = arr[i]
    for (const f of filters) x = f.tick(x)
    arr[i] = x
  }
}
function filterStem(stem, make) {
  filterInPlace(stem.L, ...make())
  filterInPlace(stem.R, ...make())
}

/** piecewise-exponential automation curve from [t, value] keyframes */
function curve(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1]
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1]
        const [t1, v1] = keys[i]
        const u = (t - t0) / (t1 - t0)
        return v0 * (v1 / v0) ** u
      }
    }
    return keys[keys.length - 1][1]
  }
}

/** linear-in-dB automation curve from [t, dB] keyframes, returns a linear gain */
function dbCurve(keys) {
  return (t) => {
    if (t <= keys[0][0]) return undb(keys[0][1])
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, d0] = keys[i - 1]
        const [t1, d1] = keys[i]
        return undb(d0 + (d1 - d0) * smooth((t - t0) / (t1 - t0)))
      }
    }
    return undb(keys[keys.length - 1][1])
  }
}

/* ── instruments ───────────────────────────────────────────────── */

/** warm detuned saw stack (4 voices spread across the field) + a soft triangle body */
function padNote(stem, midi, t0, t1, o = {}) {
  const { amp = 0.05, attack = 0.3, release = 0.8, spread = 0.8, seed = 1 } = o
  const r = rng(seed)
  const det = [-12, -5, 5, 12]
  const f0 = mtof(midi)
  const gate = t1 - t0
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t1 + release) * SR))
  const W = stem.wow
  for (let v = 0; v < det.length; v++) {
    const f = f0 * 2 ** (det[v] / 1200)
    let ph = r()
    const [gl, gr] = panGains(spread * ((v / (det.length - 1)) * 2 - 1) * (0.8 + 0.2 * r()))
    for (let i = i0; i < i1; i++) {
      const t = i / SR - t0
      const e = envAR(t, gate, attack, release) * amp
      if (e === 0) continue
      const dt = (f * (W ? W[i] : 1)) / SR
      ph += dt
      if (ph >= 1) ph -= 1
      const s = (2 * ph - 1 - blep(ph, dt)) * e
      stem.L[i] += s * gl
      stem.R[i] += s * gr
    }
  }
  // triangle body, centred, one octave of warmth under the saws
  let ph = r()
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    const e = envAR(t, gate, attack, release) * amp * 0.9
    if (e === 0) continue
    ph += (f0 * (W ? W[i] : 1)) / SR
    if (ph >= 1) ph -= 1
    const s = (ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph) * e
    stem.L[i] += s
    stem.R[i] += s
  }
}

/** soft synth pluck: saw + octave sine through an enveloped lowpass */
function pluckNote(stem, midi, t0, o = {}) {
  const { amp = 0.2, decay = 0.3, bright = 0.6, pan = 0, len = 1.0 } = o
  const f = mtof(midi)
  const [gl, gr] = panGains(pan)
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + len) * SR))
  const flt = new SVF(2000, 0.9)
  const W = stem.wow
  let ph = 0
  let ph2 = 0.25
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    if ((i - i0) % 16 === 0) flt.set(240 + f * 0.9 + bright * 5200 * Math.exp(-t / 0.07), 0.85)
    const dt = (f * (W ? W[i] : 1)) / SR
    ph += dt
    if (ph >= 1) ph -= 1
    ph2 += 2 * dt
    if (ph2 >= 1) ph2 -= 1
    const x = (2 * ph - 1 - blep(ph, dt)) * 0.7 + Math.sin(TAU * ph2) * 0.3
    const y = flt.tick(x)
    const a = t < 0.002 ? t / 0.002 : Math.exp(-(t - 0.002) / decay)
    const tail = t > len - 0.06 ? Math.max(0, (len - t) / 0.06) : 1
    const s = y * a * tail * amp
    stem.L[i] += s * gl
    stem.R[i] += s * gr
  }
}

/**
 * round bass whose pitch also lives in its 2nd-4th harmonics (≈90-330 Hz), so it still reads
 * on phone speakers that can't play the fundamental (44-82 Hz); the master shelves the sub down
 */
function bassNote(stem, midi, t0, gate, o = {}) {
  const { amp = 0.3, attack = 0.006, release = 0.08 } = o
  const f = mtof(midi)
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + gate + release) * SR))
  let ph = 0
  const drive = 1.4
  const norm = 1 / Math.tanh(drive)
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    ph += f / SR
    if (ph >= 1) ph -= 1
    const p = TAU * ph
    const x = Math.sin(p) + 0.45 * Math.sin(2 * p) + 0.28 * Math.sin(3 * p) + 0.14 * Math.sin(4 * p)
    const y = Math.tanh(drive * x * 0.8) * norm
    const s = y * envAR(t, gate, attack, release) * amp
    stem.L[i] += s
    stem.R[i] += s
  }
}

/** gentle kick: pitch-swept sine, soft click, light saturation */
function kick(stem, t0, amp = 1) {
  const len = 0.5
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + len) * SR))
  const r = rng(seedOf(t0, 1))
  let ph = 0
  let nz = 0
  const norm = 1 / Math.tanh(1.5)
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    const f = 48 + 100 * Math.exp(-t / 0.03) + 180 * Math.exp(-t / 0.004)
    ph += f / SR
    // body + a short octave "knock" (so the kick still has a shape on a phone speaker)
    const body = (Math.sin(TAU * ph) + 0.18 * Math.sin(2 * TAU * ph) * Math.exp(-t / 0.06)) * (t < 0.001 ? t / 0.001 : 1) * Math.exp(-t / 0.2) * (t > 0.38 ? 1 - smooth((t - 0.38) / 0.12) : 1)
    nz += 0.35 * (r() * 2 - 1 - nz)
    const click = nz * Math.exp(-t / 0.0025) * 0.27
    const s = Math.tanh(1.5 * (body + click)) * norm * amp
    stem.L[i] += s
    stem.R[i] += s
  }
}

/** soft clap (three micro-bursts + short tail), or a lighter snap */
function clap(stem, t0, amp = 1, o = {}) {
  const { pan = 0, snap = false } = o
  const len = snap ? 0.18 : 0.36
  const [gl, gr] = panGains(pan)
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + len) * SR))
  const r = rng(seedOf(t0, snap ? 3 : 2))
  const bp = new SVF(snap ? 2300 : 1600, 1.1)
  const hp = new SVF(5200, 0.7)
  const bursts = snap ? [0] : [0, 0.0085, 0.017]
  const tailAt = snap ? 0.004 : 0.024
  const tailDec = snap ? 0.035 : 0.07
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    const n = r() * 2 - 1
    bp.tick(n)
    hp.tick(n)
    let e = 0
    for (const b of bursts) if (t >= b) e = Math.max(e, Math.exp(-(t - b) / 0.0035))
    if (t >= tailAt) e = Math.max(e, 0.75 * Math.exp(-(t - tailAt) / tailDec))
    const body = snap ? 0 : Math.sin(TAU * 196 * t) * Math.exp(-t / 0.035) * 0.25
    const end = t > len - 0.03 ? Math.max(0, (len - t) / 0.03) : 1
    const s = ((bp.bp * 1.4 + hp.hp * 0.35) * e + body) * amp * end
    stem.L[i] += s * gl
    stem.R[i] += s * gr
  }
}

/** shaker: high-passed noise with a soft swell-in */
function shaker(stem, t0, amp = 1, pan = 0) {
  const len = 0.12
  const [gl, gr] = panGains(pan)
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + len) * SR))
  const r = rng(seedOf(t0, 4))
  const hp = new SVF(6500, 0.7)
  const lp = new SVF(13000, 0.6)
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    hp.tick(r() * 2 - 1)
    const y = lp.tick(hp.hp)
    const e = t < 0.012 ? smooth(t / 0.012) : Math.exp(-(t - 0.012) / 0.03)
    const end = t > len - 0.02 ? Math.max(0, (len - t) / 0.02) : 1
    const s = y * e * end * amp
    stem.L[i] += s * gl
    stem.R[i] += s * gr
  }
}

/** open hat: bright noise + a hint of metal */
function hat(stem, t0, amp = 1, pan = 0, decay = 0.13) {
  const len = decay * 4
  const [gl, gr] = panGains(pan)
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + len) * SR))
  const r = rng(seedOf(t0, 5))
  const hp = new SVF(8200, 0.8)
  const metal = [317, 455, 581, 773, 1051, 1307].map((f) => f * 5.1)
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    let m = 0
    for (const f of metal) m += Math.sin(TAU * f * t) > 0 ? 1 : -1
    hp.tick((r() * 2 - 1) * 0.8 + m * 0.06)
    const e = (t < 0.0015 ? t / 0.0015 : 1) * Math.exp(-t / decay)
    const end = t > len - 0.03 ? Math.max(0, (len - t) / 0.03) : 1
    const s = hp.hp * e * end * amp
    stem.L[i] += s * gl
    stem.R[i] += s * gr
  }
}

/** soft, slightly lo-fi crash (decorrelated L/R noise for width) */
function crash(stem, t0, amp = 1, len = 2.6) {
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + len) * SR))
  const rl = rng(seedOf(t0, 6))
  const rr = rng(seedOf(t0, 7))
  const hl = new SVF(4200, 0.7)
  const hr = new SVF(4200, 0.7)
  const ll = new SVF(10500, 0.6)
  const lr = new SVF(10500, 0.6)
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    hl.tick(rl() * 2 - 1)
    hr.tick(rr() * 2 - 1)
    const e = (t < 0.004 ? smooth(t / 0.004) : 1) * (0.25 * Math.exp(-t / 0.08) + 0.75 * Math.exp(-t / 0.75))
    const end = t > len - 0.3 ? 1 - smooth((t - (len - 0.3)) / 0.3) : 1
    stem.L[i] += ll.tick(hl.hp) * e * end * amp
    stem.R[i] += lr.tick(hr.hp) * e * end * amp
  }
}

/** bell / chime: glockenspiel-ish partials plus a beating twin for shimmer */
const BELL_PARTIALS = [
  [1, 1, 1],
  [1.0013, 0.45, 0.85],
  [2.0, 0.28, 0.55],
  [2.76, 0.24, 0.36],
  [4.07, 0.1, 0.22],
  [5.43, 0.06, 0.15],
  [8.93, 0.025, 0.08],
]
function bell(stem, midi, t0, o = {}) {
  const { amp = 0.2, decay = 1.4, pan = 0, bright = 1 } = o
  const f = mtof(midi)
  const [gl, gr] = panGains(pan)
  const len = Math.min(decay * 4.5, 7)
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + len) * SR))
  const parts = BELL_PARTIALS.filter(([ratio]) => f * ratio < 15000).map(([ratio, a, d], k) => [
    TAU * f * ratio,
    k > 2 ? a * bright : a,
    1 / (decay * d),
  ])
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    let s = 0
    for (const [w, a, k] of parts) s += Math.sin(w * t) * a * Math.exp(-t * k)
    const e = (t < 0.0015 ? t / 0.0015 : 1) * (t > len - 0.08 ? Math.max(0, (len - t) / 0.08) : 1)
    s *= e * amp
    stem.L[i] += s * gl
    stem.R[i] += s * gr
  }
}

/** glassy electric piano (2-op FM) with a slow tremolo-pan */
function epNote(stem, midi, t0, gate, o = {}) {
  const { amp = 0.2, pan = 0, release = 0.35 } = o
  const f = mtof(midi)
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil((t0 + gate + release) * SR))
  const tine = 4 * f < 12000
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    const I = 1.3 * Math.exp(-t / 0.25) + 0.3
    let s = Math.sin(TAU * f * t + I * Math.sin(TAU * f * t))
    if (tine) s += 0.14 * Math.sin(TAU * 4 * f * t) * Math.exp(-t / 0.04)
    s *= envAR(t, gate, 0.004, release) * Math.exp(-t / 1.8) * amp
    const p = pan + 0.28 * Math.sin(TAU * 3.1 * (t0 + t))
    const [gl, gr] = panGains(p)
    stem.L[i] += s * gl
    stem.R[i] += s * gr
  }
}

/**
 * band-passed noise sweep (risers, swells, air). Decorrelated L/R for width.
 * shape: 'rise' (builds, ends with a short cut), 'air' (swells in and out), 'reverse' (reverse-cymbal swell)
 */
function sweep(stem, t0, t1, o = {}) {
  const { f0 = 400, f1 = 4000, q = 1.2, amp = 0.3, shape = 'rise', pinkish = true } = o
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil(t1 * SR))
  const rl = rng(seedOf(t0, 8))
  const rr = rng(seedOf(t0, 9))
  const fl = new SVF(f0, q)
  const fr = new SVF(f0, q)
  let pl = 0
  let pr = 0
  const D = t1 - t0
  for (let i = i0; i < i1; i++) {
    const t = i / SR - t0
    if (t < 0) continue
    // clamp: a negative base with a fractional exponent (u ** 2.2) is NaN, and one NaN
    // poisons every IIR filter, reverb and limiter after it (the whole mix goes silent)
    const u = clamp(t / D, 0, 1)
    if ((i - i0) % 32 === 0) {
      const fc = f0 * (f1 / f0) ** u
      fl.set(fc, q)
      fr.set(fc, q)
    }
    let nl = rl() * 2 - 1
    let nr = rr() * 2 - 1
    if (pinkish) {
      pl = 0.9 * pl + 0.1 * nl
      pr = 0.9 * pr + 0.1 * nr
      nl = pl * 2.5 + nl * 0.3
      nr = pr * 2.5 + nr * 0.3
    }
    fl.tick(nl)
    fr.tick(nr)
    let e
    if (shape === 'rise') e = u ** 2.2 * (u > 0.985 ? Math.max(0, (1 - u) / 0.015) : 1)
    else if (shape === 'reverse') e = u ** 3 * (u > 0.99 ? Math.max(0, (1 - u) / 0.01) : 1)
    else e = Math.max(0, Math.sin(Math.PI * u)) ** 1.6
    stem.L[i] += fl.bp * e * amp
    stem.R[i] += fr.bp * e * amp
  }
}

/** a little vinyl crackle (the site's record player) */
function crackle(stem, t0, t1, amp = 0.05, rate = 22) {
  const i0 = Math.max(0, Math.floor(t0 * SR))
  const i1 = Math.min(stem.n, Math.ceil(t1 * SR))
  const r = rng(seedOf(t0, 10))
  let cl = 0
  let cr = 0
  const D = t1 - t0
  for (let i = i0; i < i1; i++) {
    const u = (i / SR - t0) / D
    const e = smooth(u / 0.15) * (1 - smooth((u - 0.85) / 0.15))
    if (r() < rate / SR) {
      const a = (0.3 + 0.7 * r() ** 3) * (r() < 0.5 ? -1 : 1)
      if (r() < 0.5) cl += a
      else cr += a
    }
    cl *= 0.55
    cr *= 0.55
    const hiss = (r() * 2 - 1) * 0.012
    stem.L[i] += (cl + hiss) * amp * e
    stem.R[i] += (cr + hiss) * amp * e
  }
}

/* ── effects ───────────────────────────────────────────────────── */

/** Freeverb (8 combs + 4 allpasses per side), tuned for 48 kHz, with pre-delay */
function freeverb(inL, inR, o = {}) {
  const { room = 0.86, damp = 0.3, width = 1, predelay = 0.022 } = o
  const n = inL.length
  const sc = SR / 44100
  const combT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((x) => Math.round(x * sc))
  const apT = [556, 441, 341, 225].map((x) => Math.round(x * sc))
  const spread = Math.round(23 * sc)
  const mk = (len) => ({ buf: new Float64Array(len), i: 0, store: 0 })
  const cL = combT.map(mk)
  const cR = combT.map((t) => mk(t + spread))
  const aL = apT.map(mk)
  const aR = apT.map((t) => mk(t + spread))
  const pd = Math.round(predelay * SR)
  const outL = new Float32Array(n)
  const outR = new Float32Array(n)
  const d1 = damp
  const d2 = 1 - damp
  const comb = (c, x) => {
    const y = c.buf[c.i]
    c.store = y * d2 + c.store * d1
    c.buf[c.i] = x + c.store * room
    if (++c.i >= c.buf.length) c.i = 0
    return y
  }
  const allp = (a, x) => {
    const b = a.buf[a.i]
    a.buf[a.i] = x + b * 0.5
    if (++a.i >= a.buf.length) a.i = 0
    return b - x
  }
  const w1 = width / 2 + 0.5
  const w2 = (1 - width) / 2
  for (let i = 0; i < n; i++) {
    const j = i - pd
    const x = j >= 0 ? (inL[j] + inR[j]) * 0.015 + 1e-20 : 1e-20
    let l = 0
    let r = 0
    for (let k = 0; k < 8; k++) {
      l += comb(cL[k], x)
      r += comb(cR[k], x)
    }
    for (let k = 0; k < 4; k++) {
      l = allp(aL[k], l)
      r = allp(aR[k], r)
    }
    outL[i] = l * w1 + r * w2
    outR[i] = r * w1 + l * w2
  }
  return [outL, outR]
}

/** ping-pong delay with filtered feedback */
function pingpong(inL, inR, o = {}) {
  const { time = 0.75 * BEAT, fb = 0.36, lpHz = 4200, hpHz = 300 } = o
  const n = inL.length
  const D = Math.round(time * SR)
  const bL = new Float64Array(D)
  const bR = new Float64Array(D)
  const outL = new Float32Array(n)
  const outR = new Float32Array(n)
  const lp = new SVF(lpHz, 0.6)
  const hp = new SVF(hpHz, 0.6)
  let idx = 0
  for (let i = 0; i < n; i++) {
    const dl = bL[idx]
    const dr = bR[idx]
    lp.tick(dr * fb)
    hp.tick(lp.lp)
    bL[idx] = (inL[i] + inR[i]) * 0.5 + hp.hp
    bR[idx] = dl
    outL[i] = dl
    outR[i] = dr
    if (++idx >= D) idx = 0
  }
  return [outL, outR]
}

/* ── metering (ITU-R BS.1770-4 / EBU R128) ─────────────────────── */

function kWeighted(x) {
  // the standard 48 kHz K-weighting pre-filter + RLB high-pass
  const y = new Float64Array(x.length)
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0
  let c1 = 0, c2 = 0, d1 = 0, d2 = 0
  for (let i = 0; i < x.length; i++) {
    const s = x[i]
    const v = 1.53512485958697 * s - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2
    a2 = a1; a1 = s; b2 = b1; b1 = v
    const w = v - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2
    c2 = c1; c1 = v; d2 = d1; d1 = w
    y[i] = w
  }
  return y
}

/** block mean-squares of K-weighted audio (400 ms blocks, 100 ms hop) */
function loudBlocks(L, R, i0 = 0, i1 = L.length) {
  const kL = kWeighted(L.subarray(i0, i1))
  const kR = kWeighted(R.subarray(i0, i1))
  const size = Math.round(0.4 * SR)
  const hop = Math.round(0.1 * SR)
  const z = []
  for (let s = 0; s + size <= kL.length; s += hop) {
    let acc = 0
    for (let i = s; i < s + size; i++) acc += kL[i] * kL[i] + kR[i] * kR[i]
    z.push(acc / size)
  }
  return z
}
const zToL = (z) => -0.691 + 10 * Math.log10(Math.max(z, 1e-30))

function integratedLUFS(L, R, i0, i1) {
  const z = loudBlocks(L, R, i0, i1).filter((v) => zToL(v) > -70)
  if (!z.length) return -Infinity
  const rel = zToL(z.reduce((a, b) => a + b, 0) / z.length) - 10
  const g = z.filter((v) => zToL(v) > rel)
  return zToL(g.reduce((a, b) => a + b, 0) / g.length)
}
function maxMomentary(L, R) {
  return Math.max(...loudBlocks(L, R).map(zToL))
}

/** 4x oversampled peak per sample position (windowed-sinc interpolation) */
const TP_TAPS = 12
const TP_KERNEL = [0.25, 0.5, 0.75].map((frac) => {
  const k = []
  for (let m = -TP_TAPS + 1; m <= TP_TAPS; m++) {
    const x = m - frac
    const sinc = Math.sin(Math.PI * x) / (Math.PI * x)
    const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / (TP_TAPS + 0.5))
    k.push(sinc * w)
  }
  return k
})
function overPeak(x) {
  const n = x.length
  const p = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let m = Math.abs(x[i])
    if (i >= TP_TAPS && i < n - TP_TAPS) {
      for (const k of TP_KERNEL) {
        let y = 0
        for (let j = 0; j < k.length; j++) y += x[i - TP_TAPS + 1 + j] * k[j]
        const a = Math.abs(y)
        if (a > m) m = a
      }
    }
    p[i] = m
  }
  return p
}
function truePeakDb(L, R) {
  let m = 0
  for (const a of [overPeak(L), overPeak(R)]) for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]
  return dbOf(m)
}
function samplePeakDb(L, R) {
  let m = 0
  for (const a of [L, R]) for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]))
  return dbOf(m)
}

/**
 * Transparent look-ahead peak limiter on the oversampled peak (stereo-linked).
 * gain = moving-average(L) of moving-min(2L) of the required gain → never overshoots,
 * then a smooth one-pole release.
 */
function limit(L, R, ceilDb, lookMs = 4, releaseMs = 120) {
  const n = L.length
  const ceil = undb(ceilDb)
  const pL = overPeak(L)
  const pR = overPeak(R)
  const req = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const p = Math.max(pL[i], pR[i])
    req[i] = p > ceil ? ceil / p : 1
  }
  const Lk = Math.max(1, Math.round((lookMs / 1000) * SR))
  // moving min over [i-Lk, i+Lk]
  const mn = new Float64Array(n)
  const dq = []
  let head = 0
  for (let i = 0, j = 0; i < n; i++) {
    while (j < n && j <= i + Lk) {
      while (dq.length > head && req[dq[dq.length - 1]] >= req[j]) dq.pop()
      dq.push(j++)
    }
    while (dq[head] < i - Lk) head++
    mn[i] = req[dq[head]]
  }
  // moving average over [i-h, i+h] (h <= Lk, so it stays under the required gain)
  const h = Math.floor(Lk / 2)
  const pre = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + mn[i]
  const g = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - h)
    const b = Math.min(n - 1, i + h)
    g[i] = (pre[b + 1] - pre[a]) / (b - a + 1)
  }
  // release smoothing
  const rc = 1 - Math.exp(-1 / ((releaseMs / 1000) * SR))
  let gs = 1
  let minG = 1
  for (let i = 0; i < n; i++) {
    gs = Math.min(g[i], gs + (1 - gs) * rc)
    if (gs < minG) minG = gs
    L[i] *= gs
    R[i] *= gs
  }
  return dbOf(minG)
}

/* ── WAV ───────────────────────────────────────────────────────── */

function writeWav(path, L, R, seed = 99) {
  const n = L.length
  const buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n * 4, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(SR, 24)
  buf.writeUInt32LE(SR * 4, 28)
  buf.writeUInt16LE(4, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 4, 40)
  const r = rng(seed)
  let o = 44
  for (let i = 0; i < n; i++) {
    for (const x of [L[i], R[i]]) {
      const d = r() - r() // TPDF dither, ±1 LSB
      const v = Math.round(clamp(x, -1, 1) * 32767 + (x === 0 ? 0 : d))
      buf.writeInt16LE(clamp(v, -32768, 32767), o)
      o += 2
    }
  }
  writeFileSync(path, buf)
}

/* ── the arrangement ───────────────────────────────────────────── */

const SECTIONS = [
  { id: 'S1', name: 'sunrise boot', bars: [0, 1], target: 0.0, music: 'beatless Cmaj9 swell, filter opens like the sunrise; chime run on the wordmark (0.43-0.79 s), shimmer bell at 1.14 s; whoosh into S2' },
  { id: 'S2', name: 'hello', bars: [1, 3], target: 3.0, music: 'groove starts: soft kick on 1 & 3, 8th shaker, 8th pluck arp, sustained sub bass' },
  { id: 'S3', name: 'projects', bars: [3, 5], target: 6.5, music: 'LIFT: soft crash, claps on 2 & 4, bouncy bass, 16th shaker, pad filter opens' },
  { id: 'S4', name: 'stories', bars: [5, 7], target: 11.5, music: 'glassy EP hook enters (soft)' },
  { id: 'S5', name: 'chat', bars: [7, 8.5], target: 16.0, music: 'hook answers (F - Em7), groove steady; the hook resolves on the S6 cut' },
  { id: 'S6', name: 'music + guestbook', bars: [8.5, 10], target: 20.0, music: 'BUILD (1.5 bars, starts on beat 3 of bar 8): four-on-the-floor, driving 8th bass, 16th arp, vinyl crackle, noise riser, snap roll, 8th-note gap before the drop' },
  { id: 'S7', name: 'moods + secrets (party)', bars: [10, 12], target: 23.5, music: 'PEAK: crash + bell hit, four-on-the-floor, open hats, 16th arp, hook + bell doubling, glitter twinkles; confetti glitter run on beat 3 of bar 11' },
  { id: 'S8', name: 'phone', bars: [12, 14], target: 27.5, music: 'step down: no hats, 8th arp, hook answer; drums drop on the last beat + reverse swell' },
  { id: 'S9', name: 'end card', bars: [14, 15.75], target: 32.0, music: 'final Cmaj9 hit + chime run at 32.00, bell at 33.14 (wordmark), twinkle at 33.71 ("come say hi"), ring-out, fade 34.8 -> 36.0' },
]

const CH = {
  Cmaj9: { pad: [48, 55, 59, 62, 64], arp: [60, 67, 71, 74, 76, 74, 71, 67], root: 36 },
  Am9: { pad: [45, 52, 55, 59, 60], arp: [57, 64, 67, 71, 72, 71, 67, 64], root: 33 },
  Fmaj9: { pad: [41, 52, 55, 57, 60], arp: [53, 60, 64, 67, 69, 67, 64, 60], root: 29 },
  G6sus: { pad: [43, 50, 55, 60, 64], arp: [55, 62, 64, 67, 72, 67, 64, 62], root: 31 },
  Em7: { pad: [40, 50, 55, 59, 64], arp: [52, 59, 62, 67, 71, 67, 62, 59], root: 40 },
  Dm9: { pad: [38, 53, 57, 60, 64], arp: [50, 57, 60, 64, 65, 64, 60, 57], root: 38 },
}

/** [startBar, endBar, chord] */
const PROG = [
  [0, 2, 'Cmaj9'],
  [2, 3, 'Am9'],
  [3, 4, 'Fmaj9'],
  [4, 5, 'G6sus'],
  [5, 6, 'Cmaj9'],
  [6, 7, 'Am9'],
  [7, 8, 'Fmaj9'],
  [8, 9, 'Em7'],
  [9, 9.5, 'Dm9'],
  [9.5, 10, 'G6sus'],
  [10, 11, 'Cmaj9'],
  [11, 12, 'Am9'],
  [12, 13, 'Fmaj9'],
  [13, 14, 'G6sus'],
  [14, 15.75, 'Cmaj9'],
]
const chordAt = (barPos) => CH[PROG.find(([a, b]) => barPos >= a && barPos < b)[2]]

function renderMusic() {
  const WOW = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const t = i / SR
    WOW[i] = 1 + 0.001 * Math.sin(TAU * 0.29 * t) + 0.0004 * Math.sin(TAU * 1.31 * t + 1.3)
  }
  const mk = () => new Stem(N, WOW)
  const S = {
    pad: mk(), bass: mk(), kick: mk(), clap: mk(), shaker: mk(), hat: mk(), crash: mk(),
    pluck: mk(), lead: mk(), chime: mk(), fx: mk(),
  }
  const kicks = []
  const K = (t, a) => {
    kick(S.kick, t, a)
    kicks.push(t)
  }
  const jitter = (ms) => (human() * 2 - 1) * (ms / 1000)

  /* pad: one chord per bar, the first one swells in with the sunrise */
  PROG.forEach(([a, b, name], idx) => {
    const ch = CH[name]
    const first = idx === 0
    const last = idx === PROG.length - 1
    const t0 = a * BAR
    const t1 = last ? DUR : b * BAR
    const notes = last ? [...ch.pad, 67, 74] : ch.pad
    notes.forEach((m, k) => {
      padNote(S.pad, m, t0 - (first ? 0 : 0.02), t1, {
        amp: (k >= 5 ? 0.6 : 1) * (m < 46 ? 0.75 : 1) * 0.05,
        attack: first ? 1.05 + k * 0.05 : last ? 0.06 : 0.16,
        release: last ? 1.2 : 0.7,
        seed: 1000 + idx * 31 + k,
      })
    })
  })

  /* bass */
  const bassPat = {
    sustain: [[0, 8, 0]],
    groove: [[0, 3, 0], [3, 1, 0], [4, 2, 0], [6, 1, 12], [7, 1, 0]],
    peak: [[0, 2, 0], [2, 1, 12], [3, 1, 0], [4, 2, 0], [6, 1, 12], [7, 1, 0]],
  }
  const bassBar = (bar, pat, amp) => {
    for (const [s, len, oct] of bassPat[pat]) {
      const ch = chordAt(bar + s / 8)
      bassNote(S.bass, ch.root + oct, bar * BAR + s * S8, len * S8 * (pat === 'sustain' ? 0.98 : 0.86), { amp: amp * (oct ? 0.75 : 1) })
    }
  }
  bassBar(1, 'sustain', 0.22)
  bassBar(2, 'sustain', 0.22)
  for (const b of [3, 4, 5, 6, 7, 12]) bassBar(b, 'groove', 0.3)
  // bar 8: groove for two beats, then driving 8ths into the build
  for (const [s, len, oct] of bassPat.groove.filter(([s]) => s < 4)) bassNote(S.bass, chordAt(8).root + oct, at(8) + s * S8, len * S8 * 0.86, { amp: 0.3 * (oct ? 0.75 : 1) })
  for (let s = 4; s < 8; s++) bassNote(S.bass, chordAt(8).root, at(8) + s * S8, S8 * 0.7, { amp: 0.25 + 0.01 * (s - 4) })
  // bar 13: groove, but leave beat 4 open for the reverse swell
  for (const [s, len, oct] of bassPat.groove.filter(([s]) => s < 6)) bassNote(S.bass, chordAt(13).root + oct, at(13) + s * S8, len * S8 * 0.86, { amp: 0.3 * (oct ? 0.75 : 1) })
  // bar 9 (build): driving 8ths, D then G
  for (let s = 0; s < 8; s++) bassNote(S.bass, chordAt(9 + s / 8).root, at(9) + s * S8, S8 * 0.7, { amp: 0.24 + 0.02 * s })
  bassBar(10, 'peak', 0.32)
  bassBar(11, 'peak', 0.32)
  bassNote(S.bass, 36, at(14), DUR - at(14) - 0.5, { amp: 0.3, release: 1.2 })

  /* drums */
  const shakerBar = (bar, sixteenths, amp = 1, upTo = 16) => {
    for (let s = 0; s < upTo; s += sixteenths ? 1 : 2) {
      const off8 = s % 4 === 2
      const v = off8 ? 0.9 : s % 2 === 0 ? 0.55 : 0.38
      const swing = s % 2 === 1 ? 0.12 * S16 : 0
      shaker(S.shaker, st16(bar, s) + swing + jitter(2), v * amp, (s % 4 === 2 ? 0.18 : -0.12) + jitter(80) * 1)
    }
  }
  // S2: half-time pulse
  for (const b of [1, 2]) {
    K(st16(b, 0), 0.82)
    K(st16(b, 8), 0.7)
    shakerBar(b, false, 0.8)
  }
  clap(S.clap, st16(2, 14), 0.25, { snap: true, pan: -0.2 })
  clap(S.clap, st16(2, 15), 0.35, { snap: true, pan: 0.2 })
  // S3..S5 groove
  for (const b of [3, 4, 5, 6, 7]) {
    K(st16(b, 0), 1)
    K(st16(b, 8), 0.9)
    K(st16(b, 10), 0.62)
    clap(S.clap, st16(b, 4), 0.9)
    clap(S.clap, st16(b, 12), 0.95)
    shakerBar(b, true)
  }
  // bar 8: chat groove for two beats, then the S6 build starts on beat 3 (four on the floor)
  K(st16(8, 0), 1)
  clap(S.clap, st16(8, 4), 0.9)
  clap(S.clap, st16(8, 7), 0.28, { snap: true, pan: 0.2 })
  K(st16(8, 8), 0.84)
  K(st16(8, 12), 0.86)
  clap(S.clap, st16(8, 12), 0.9)
  shakerBar(8, true)
  // S6 build: four on the floor, snap roll, a gap on the last 8th
  for (const s of [0, 4, 8, 12]) K(st16(9, s), 0.85 + s * 0.012)
  clap(S.clap, st16(9, 4), 0.9)
  for (let s = 8; s < 14; s++) clap(S.clap, st16(9, s), 0.3 + 0.1 * (s - 8), { snap: true, pan: s % 2 ? 0.25 : -0.25 })
  shakerBar(9, true, 1.05, 14)
  // build: soft off-beat hats from beat 3 of bar 8, rising (a hint of the party to come)
  for (let k = 0; k < 6; k++) hat(S.hat, at(8, 2) + k * BEAT + S8, 0.3 + 0.07 * k, k % 2 ? 0.2 : -0.2, 0.06)
  // S7 peak
  for (const b of [10, 11]) {
    for (const s of [0, 4, 8, 12]) K(st16(b, s), 1)
    clap(S.clap, st16(b, 4), 1)
    clap(S.clap, st16(b, 12), 1)
    for (const s of [2, 6, 10, 14]) hat(S.hat, st16(b, s), 0.85, s % 4 === 2 ? 0.22 : -0.22)
    shakerBar(b, true, 1.1)
  }
  // S8 step down, drums drop on beat 4 of bar 13
  for (const b of [12, 13]) {
    K(st16(b, 0), 0.95)
    K(st16(b, 8), 0.88)
    if (b === 12) K(st16(b, 10), 0.6)
    clap(S.clap, st16(b, 4), 0.85)
    if (b === 12) clap(S.clap, st16(b, 12), 0.9)
    shakerBar(b, true, 0.95, b === 13 ? 12 : 16)
  }
  // S9: one soft final kick
  K(at(14), 0.85)

  crash(S.crash, at(3), 0.45, 2.4)
  crash(S.crash, at(10), 1.0, 3.0)
  crash(S.crash, at(12), 0.35, 2.0)
  crash(S.crash, at(14), 0.45, 3.6)

  /* pluck arpeggio */
  const P16 = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7, 6, 4, 3, 1]
  const arpBar = (bar, mode, vel, bright, extra = [], [from, to] = [0, 16]) => {
    const steps = (mode === 16 ? [...Array(16).keys()] : [0, 2, 4, 6, 8, 10, 12, 14, ...extra]).filter((s) => s >= from && s < to)
    for (const s of steps) {
      const ch = chordAt(bar + s / 16)
      const note = mode === 16 ? ch.arp[P16[s]] : ch.arp[(s >> 1) % 8]
      const accent = s % 4 === 0 ? 1 : s % 2 === 0 ? 0.8 : 0.62
      const v = (typeof vel === 'function' ? vel(s) : vel) * accent * (0.94 + 0.12 * human())
      const br = typeof bright === 'function' ? bright(s) : bright
      pluckNote(S.pluck, note, st16(bar, s) + jitter(3), {
        amp: 0.2 * v,
        bright: br,
        decay: mode === 16 ? 0.2 : 0.3,
        pan: (s >> 1) % 2 ? 0.28 : -0.28,
        len: mode === 16 ? 0.7 : 0.95,
      })
    }
  }
  arpBar(1, 8, 0.72, 0.42)
  arpBar(2, 8, 0.78, 0.46)
  arpBar(3, 8, 0.86, 0.6, [7, 15])
  arpBar(4, 8, 0.86, 0.62, [7, 15])
  for (const b of [5, 6, 7]) arpBar(b, 8, 0.74, 0.55)
  arpBar(8, 8, 0.74, 0.55, [], [0, 8])
  arpBar(8, 16, (s) => 0.52 + 0.006 * (s - 8), 0.5, [], [8, 16])
  arpBar(9, 16, (s) => 0.55 + 0.03 * s, (s) => 0.5 + 0.025 * s)
  arpBar(10, 16, 0.88, 0.85)
  arpBar(11, 16, 0.86, 0.85)
  arpBar(12, 8, 0.8, 0.6)
  arpBar(13, 8, 0.78, 0.58)
  // the final strum
  ;[60, 64, 67, 71, 74, 76, 79, 84].forEach((m, k) =>
    pluckNote(S.pluck, m, at(14) + k * 0.034, { amp: 0.16 * (1 - k * 0.05), bright: 0.5, decay: 1.1, pan: -0.5 + k * 0.14, len: 3.6 }),
  )

  /* lead hook (glassy EP) — [bar offset, 8th step, length in 8ths, midi] */
  const HOOK_A = [[0, 0, 2, 76], [0, 2, 1, 79], [0, 3, 1, 81], [0, 4, 2, 79], [0, 6, 2, 76], [1, 0, 1, 74], [1, 1, 1, 76], [1, 2, 3, 72], [1, 6, 1, 69], [1, 7, 1, 72]]
  const HOOK_B = [[0, 0, 2, 81], [0, 2, 1, 79], [0, 3, 1, 76], [0, 4, 2, 79], [0, 6, 2, 81], [1, 0, 1, 79], [1, 1, 1, 76], [1, 2, 2, 74], [1, 4, 4, 72]]
  const HOOK_B_EM = [...HOOK_B.slice(0, 5), [1, 0, 1, 79], [1, 1, 1, 76], [1, 2, 2, 74], [1, 4, 4, 76]]
  const playHook = (hook, bar, amp, bellAmp = 0) => {
    for (const [b, s, len, m] of hook) {
      const t = at(bar + b) + s * S8 + jitter(4)
      const accent = s % 2 === 0 ? 1 : 0.85
      epNote(S.lead, m, t, len * S8 * 0.92, { amp: amp * accent })
      if (bellAmp) bell(S.chime, m + 12, t, { amp: bellAmp * accent, decay: 0.9, pan: 0.15, bright: 0.7 })
    }
  }
  playHook(HOOK_A, 5, 0.5)
  playHook(HOOK_B_EM, 7, 0.5)
  playHook(HOOK_A, 10, 0.85, 0.16)
  playHook(HOOK_B, 12, 0.7)

  /* chimes & sparkle */
  // S1: wordmark run (letters float in 70 ms apart), then the shimmer bell
  ;[84, 86, 88, 91, 93, 96].forEach((m, k) => bell(S.chime, m, 0.4286 + k * S16 / 2, { amp: 0.16 + 0.025 * k, decay: 1.2, pan: -0.6 + 0.24 * k }))
  bell(S.chime, 88, at(0, 2), { amp: 0.22, decay: 2.2, pan: -0.15 })
  bell(S.chime, 96, at(0, 2) + 0.012, { amp: 0.16, decay: 2.0, pan: 0.2 })
  const tw = rng(0x7311)
  const TWINKLE = [96, 98, 100, 103, 105]
  for (let k = 0; k < 5; k++) bell(S.chime, TWINKLE[Math.floor(tw() * 5)], 1.3 + k * 0.17 + tw() * 0.05, { amp: 0.05 + 0.03 * tw(), decay: 0.4, pan: tw() * 1.6 - 0.8 })
  // S3 lift: a small bell
  bell(S.chime, 84, at(3), { amp: 0.12, decay: 1.6, pan: 0.3 })
  // S7 peak: bell hit + party glitter
  for (const [m, a, p] of [[84, 0.22, -0.3], [88, 0.16, 0.1], [91, 0.14, 0.35], [96, 0.1, -0.1]]) bell(S.chime, m, at(10), { amp: a, decay: 2, pan: p })
  for (const b of [10, 11]) {
    for (let s = 1; s < 16; s++) {
      if (tw() < 0.3) bell(S.chime, TWINKLE[Math.floor(tw() * 5)], st16(b, s), { amp: 0.04 + 0.05 * tw(), decay: 0.35, pan: tw() * 1.8 - 0.9 })
    }
  }
  // party-mode confetti (bar 11, beat 3): a quick glitter run up the pentatonic
  ;[84, 86, 88, 91, 93, 96, 98, 100].forEach((m, k) => bell(S.chime, m, at(11, 2) + (k * S16) / 2, { amp: 0.06 + 0.008 * k, decay: 0.8, pan: -0.7 + 0.2 * k }))
  // S9 end card: hit + rising run, the wordmark bell, the "come say hi" twinkle (beat 4, 33.714 s,
  // where the handwriting starts, so the whole card is up before the fade)
  bell(S.chime, 84, at(14), { amp: 0.24, decay: 2.6, pan: -0.2 })
  bell(S.chime, 91, at(14), { amp: 0.14, decay: 2.4, pan: 0.25 })
  ;[86, 88, 91, 93, 96, 98, 100].forEach((m, k) => bell(S.chime, m, at(14) + S16 + k * S16 / 2, { amp: 0.09 + 0.015 * k, decay: 1.3, pan: -0.6 + 0.2 * k }))
  bell(S.chime, 88, at(14, 2), { amp: 0.18, decay: 2.2, pan: 0.1 })
  bell(S.chime, 96, at(14, 2) + 0.01, { amp: 0.12, decay: 2.0, pan: -0.2 })
  for (const [m, dt, p] of [[100, 0, 0.4], [103, 0.07, -0.3], [108, 0.14, 0.2]]) bell(S.chime, m, at(14, 3) + dt, { amp: 0.07, decay: 0.8, pan: p })

  /* fx: air, risers, swells, crackle */
  sweep(S.fx, 0.0, 1.6, { f0: 450, f1: 4200, q: 0.9, amp: 0.16, shape: 'air' })
  sweep(S.fx, at(0, 3) - 0.15, at(1), { f0: 1500, f1: 7000, q: 0.8, amp: 0.3, shape: 'reverse' })
  sweep(S.fx, at(2, 2), at(3), { f0: 350, f1: 3800, q: 1.1, amp: 0.26, shape: 'rise' })
  sweep(S.fx, at(8, 2), st16(9, 14), { f0: 260, f1: 7500, q: 1.2, amp: 0.5, shape: 'rise' })
  sweep(S.fx, at(13, 2), at(14), { f0: 1200, f1: 8000, q: 0.8, amp: 0.4, shape: 'reverse' })
  crackle(S.fx, at(8, 2), at(10), 0.12)

  return { S, kicks }
}

/* ── mix ───────────────────────────────────────────────────────── */

function duckEnvelope(n, times, depth, release = 0.14) {
  const g = new Float32Array(n).fill(1)
  for (const tk of times) {
    const i0 = Math.round(tk * SR)
    const i1 = Math.min(n, i0 + Math.round(0.7 * SR))
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / SR
      const d = depth * (t < 0.006 ? smooth(t / 0.006) : Math.exp(-(t - 0.006) / release))
      if (1 - d < g[i]) g[i] = 1 - d
    }
  }
  return g
}

/** fail loudly on NaN/Infinity: a single bad sample silences everything downstream of an IIR */
function assertFinite(stems) {
  for (const [k, s] of Object.entries(stems)) {
    for (const ch of [s.L, s.R]) {
      const i = ch.findIndex((x) => !Number.isFinite(x))
      if (i >= 0) throw new Error(`stem "${k}" has a non-finite sample at ${(i / SR).toFixed(4)} s`)
    }
  }
}

function mixMusic() {
  const t0 = Date.now()
  const { S, kicks } = renderMusic()
  console.log(`rendered stems in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  assertFinite(S)

  // pad bus: the sunrise filter + low cut
  const padCut = curve([
    [0, 300], [1.1, 1900], [2.1, 1250], [at(1), 1600], [at(3) - 0.05, 1900], [at(3), 2900], [at(5), 2900],
    [at(7), 2700], [at(8, 2), 2500], [st16(9, 14), 6000], [at(10), 4600], [at(12) - 0.05, 4200], [at(12), 3100],
    [at(14) - 0.05, 3300], [at(14), 4000], [DUR, 1400],
  ])
  for (const ch of [S.pad.L, S.pad.R]) {
    const f = new SVF(1000, 0.75)
    for (let i = 0; i < N; i++) {
      if (i % 32 === 0) f.set(padCut(i / SR), 0.75)
      ch[i] = f.tick(ch[i])
    }
  }
  filterStem(S.pad, () => [new Biquad('hp', 105, 0.7)])
  filterStem(S.pluck, () => [new Biquad('hp', 170, 0.7)])
  filterStem(S.lead, () => [new Biquad('hp', 200, 0.7), new Biquad('highshelf', 5000, 0.7, -2)])
  filterStem(S.chime, () => [new Biquad('hp', 400, 0.7)])
  filterStem(S.clap, () => [new Biquad('hp', 160, 0.7)])
  filterStem(S.fx, () => [new Biquad('hp', 180, 0.7)])
  filterStem(S.bass, () => [new Biquad('lp', 900, 0.7), new Biquad('hp', 30, 0.7)])

  // sidechain: everything melodic breathes with the kick (gently)
  const duck = { pad: 0.32, bass: 0.4, pluck: 0.15, lead: 0.08, fx: 0.15 }
  for (const [k, depth] of Object.entries(duck)) {
    const g = duckEnvelope(N, kicks, depth)
    for (let i = 0; i < N; i++) {
      S[k].L[i] *= g[i]
      S[k].R[i] *= g[i]
    }
  }

  // gain staging: each stem to a target integrated loudness (LUFS, pre-master)
  const TARGET = { pad: -22, bass: -24.5, kick: -22.5, clap: -29, shaker: -33, hat: -34, crash: -32, pluck: -24.5, lead: -24, chime: -25, fx: -30 }
  const report = {}
  for (const [k, tgt] of Object.entries(TARGET)) {
    const l = integratedLUFS(S[k].L, S[k].R)
    const g = undb(tgt - l)
    for (let i = 0; i < N; i++) {
      S[k].L[i] *= g
      S[k].R[i] *= g
    }
    report[k] = `${l.toFixed(1)} → ${tgt}`
  }
  console.log('stems (LUFS raw → staged):', report)

  // sends
  const RSEND = { pad: 0.3, bass: 0, kick: 0.02, clap: 0.4, shaker: 0.12, hat: 0.12, crash: 0.25, pluck: 0.35, lead: 0.4, chime: 0.75, fx: 0.3 }
  const DSEND = { pluck: 0.32, lead: 0.3, chime: 0.25 }
  const dryL = new Float32Array(N)
  const dryR = new Float32Array(N)
  const rvL = new Float32Array(N)
  const rvR = new Float32Array(N)
  const dlL = new Float32Array(N)
  const dlR = new Float32Array(N)
  for (const k of Object.keys(TARGET)) {
    const a = S[k]
    const rs = RSEND[k] ?? 0
    const ds = DSEND[k] ?? 0
    for (let i = 0; i < N; i++) {
      dryL[i] += a.L[i]
      dryR[i] += a.R[i]
      rvL[i] += a.L[i] * rs
      rvR[i] += a.R[i] * rs
      dlL[i] += a.L[i] * ds
      dlR[i] += a.R[i] * ds
    }
  }
  const [dL, dR] = pingpong(dlL, dlR, { time: 0.75 * BEAT, fb: 0.36 })
  // delay echoes also feed the reverb a little
  for (let i = 0; i < N; i++) {
    rvL[i] += dL[i] * 0.3
    rvR[i] += dR[i] * 0.3
  }
  const [wL, wR] = freeverb(rvL, rvR, { room: 0.87, damp: 0.32, width: 1, predelay: 0.025 })
  for (const ch of [wL, wR]) filterInPlace(ch, new Biquad('hp', 230, 0.7), new Biquad('lp', 9000, 0.7))
  for (const ch of [dL, dR]) filterInPlace(ch, new Biquad('hp', 300, 0.7))

  const dryLufs = integratedLUFS(dryL, dryR)
  const rvG = undb(dryLufs - 9.5 - integratedLUFS(wL, wR))
  const dlG = undb(dryLufs - 15 - integratedLUFS(dL, dR))

  const L = new Float32Array(N)
  const R = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    L[i] = dryL[i] + wL[i] * rvG + dL[i] * dlG
    R[i] = dryR[i] + wR[i] * rvG + dR[i] * dlG
  }

  // macro dynamics: a slow fader ride so the piece grows (boot -> hello -> lift) and settles on the end card
  const arc = dbCurve([
    [0, -2], [at(0, 3), -2], [at(1), -0.8], [at(3) - 0.15, -0.8], [at(3), 0],
    [st16(9, 15), 0], [at(10), -0.6], [at(12) - 0.1, -0.6], [at(12), 0],
    [at(14) - 0.05, 0], [at(14) + 0.05, -1.0], [at(14) + 1.6, -2.0], [DUR, -2.0],
  ])
  for (let i = 0; i < N; i++) {
    const g = arc(i / SR)
    L[i] *= g
    R[i] *= g
  }

  // master EQ: rumble filter, the sub shelved down 5 dB below ~90 Hz (phone speakers can't
  // play it, and on headphones it was 38 % of the energy), a little less low-mid mud, a touch
  // of presence/air (a bright bed that will mostly be heard on phones), tape-ish top roll-off
  for (const ch of [L, R]) {
    filterInPlace(ch, new Biquad('hp', 30, 0.7), new Biquad('hp', 30, 0.7), new Biquad('lowshelf', 90, 0.7, -5), new Biquad('peak', 300, 0.9, -1.2), new Biquad('peak', 3600, 0.8, 1.5), new Biquad('highshelf', 4800, 0.7, 2.5), new Biquad('lp', 16500, 0.7))
  }
  // keep the very low end mono (below ~120 Hz)
  {
    const lpS = new Biquad('lp', 120, 0.7)
    for (let i = 0; i < N; i++) {
      const m = (L[i] + R[i]) / 2
      const s = (L[i] - R[i]) / 2
      const sLow = lpS.tick(s)
      const s2 = s - sLow * 0.85
      L[i] = m + s2
      R[i] = m - s2
    }
  }
  for (let i = 0; i < N; i++) {
    const t = i / SR
    let g = t < 0.005 ? t / 0.005 : 1
    if (t > FADE_FROM) g *= 1 - smooth((t - FADE_FROM) / (DUR - FADE_FROM))
    L[i] *= g
    R[i] *= g
  }

  // loudness normalize + true-peak limit (iterate so limiting doesn't shift the target)
  const baseL = Float32Array.from(L)
  const baseR = Float32Array.from(R)
  let gain = undb(TARGET_LUFS - integratedLUFS(L, R))
  let lim = 0
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < N; i++) {
      L[i] = baseL[i] * gain
      R[i] = baseR[i] * gain
    }
    lim = limit(L, R, TP_CEIL_DB)
    const l = integratedLUFS(L, R)
    if (Math.abs(l - TARGET_LUFS) < 0.05) break
    gain *= undb(TARGET_LUFS - l)
  }
  // hard silence at the very end
  L[N - 1] = 0
  R[N - 1] = 0
  return { L, R, lim }
}

/* ── UI accents (ports of src/os/sound.ts, rendered offline) ───── */

/**
 * the site's tone(): attack to `gain`, exponential decay to 1e-4 at `dur`.
 * attackShape 'exp' is Web Audio's exponentialRamp (it shoots up in the last fraction of the
 * attack, which reads as a broadband click); 'cos' is a raised-cosine fade-in for softer onsets.
 */
function webTone(stem, o) {
  const { freq, to, glide, type = 'sine', at: start = 0, attack = 0.006, attackShape = 'exp', dur, gain = 0.5, lp, pan = 0 } = o
  const i0 = Math.floor(start * SR)
  const i1 = Math.min(stem.n, Math.ceil((start + dur + 0.01) * SR))
  const flt = lp ? new SVF(lp, 0.6) : null
  const [gl, gr] = panGains(pan)
  let ph = 0
  for (let i = i0; i < i1; i++) {
    const t = i / SR - start
    const g = glide ?? dur
    const f = to ? freq * (to / freq) ** Math.min(1, t / g) : freq
    ph += f / SR
    if (ph >= 1) ph -= 1
    let x = type === 'triangle' ? (ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph) : Math.sin(TAU * ph)
    if (flt) x = flt.tick(x)
    let e
    if (t < 0) e = 0
    else if (t < attack) e = attackShape === 'cos' ? gain * smooth(t / attack) : 1e-4 * (gain / 1e-4) ** (t / attack)
    else if (t < dur) e = gain * (1e-4 / gain) ** ((t - attack) / (dur - attack))
    else e = 0
    stem.L[i] += x * e * gl
    stem.R[i] += x * e * gr
  }
}

function finishAccent(stem, { reverb = 0.0, delay = null, peakDb, name }) {
  let L = stem.L
  let R = stem.R
  if (delay) {
    const [dl, dr] = pingpong(L, R, delay)
    L = L.map((x, i) => x + dl[i] * delay.wet)
    R = R.map((x, i) => x + dr[i] * delay.wet)
  }
  if (reverb > 0) {
    const [wl, wr] = freeverb(L, R, { room: 0.8, damp: 0.35, predelay: 0.012 })
    for (const ch of [wl, wr]) filterInPlace(ch, new Biquad('hp', 300, 0.7))
    L = L.map((x, i) => x + wl[i] * reverb)
    R = R.map((x, i) => x + wr[i] * reverb)
  }
  for (const ch of [L, R]) filterInPlace(ch, new Biquad('hp', 40, 0.7))
  // fade the last 30 ms, normalize the true peak
  const n = L.length
  const fl = Math.round(0.03 * SR)
  for (let i = n - fl; i < n; i++) {
    const g = (n - 1 - i) / fl
    L[i] *= g
    R[i] *= g
  }
  const tp = truePeakDb(L, R)
  const g = undb(peakDb - tp)
  for (let i = 0; i < n; i++) {
    L[i] *= g
    R[i] *= g
  }
  writeWav(join(OUT, `${name}.wav`), L, R, name.length * 31)
  return { name, dur: +(n / SR).toFixed(3), truePeak: +truePeakDb(L, R).toFixed(1), maxMomentaryLUFS: +maxMomentary(L, R).toFixed(1) }
}

function renderAccents() {
  const out = []
  // click: soft tick (site: 2300→1500 Hz blip + 4600 Hz glint), with a breath of room
  {
    const s = new Stem(Math.round(0.3 * SR))
    webTone(s, { freq: 2300, to: 1500, dur: 0.045, gain: 0.32, attack: 0.0015, attackShape: 'cos', at: 0.002 })
    webTone(s, { freq: 4600, dur: 0.02, gain: 0.06, attack: 0.001, attackShape: 'cos', at: 0.002 })
    webTone(s, { freq: 1150, to: 900, dur: 0.03, gain: 0.08, attack: 0.0015, attackShape: 'cos', at: 0.002 })
    out.push(finishAccent(s, { reverb: 0.25, peakDb: -9, name: 'click' }))
  }
  // pop: bubbly, the site's 260→620 Hz glide pitched up about an octave (to ~0.56→1.3 kHz) so it
  // speaks on a phone speaker, with a 2.6 kHz glint, a short 2.8 kHz tick on the onset, a tiny
  // second bubble, and a quiet copy of the original low glide for body on headphones
  {
    const s = new Stem(Math.round(0.45 * SR))
    webTone(s, { freq: 560, to: 1330, glide: 0.06, dur: 0.14, gain: 0.4, attack: 0.003, attackShape: 'cos', at: 0.002 })
    webTone(s, { freq: 260, to: 620, glide: 0.07, dur: 0.12, gain: 0.1, attack: 0.004, attackShape: 'cos', at: 0.002 })
    webTone(s, { freq: 2600, dur: 0.045, gain: 0.07, attack: 0.002, attackShape: 'cos', at: 0.002 })
    webTone(s, { freq: 2800, to: 2400, dur: 0.014, gain: 0.12, attack: 0.001, attackShape: 'cos', at: 0.002 })
    webTone(s, { freq: 1120, to: 2300, glide: 0.045, dur: 0.09, gain: 0.13, attack: 0.003, attackShape: 'cos', at: 0.05, pan: 0.25 })
    out.push(finishAccent(s, { reverb: 0.3, peakDb: -7, name: 'pop' }))
  }
  // whoosh: airy band-passed noise, sweeps up then settles, pans left → right, with a thin
  // layer of high air riding two octaves above (no rumble: 4th-order high-pass at 220 Hz)
  {
    const len = 0.95
    const s = new Stem(Math.round(len * SR))
    const r = rng(0xa11)
    const fl = new SVF(400, 1.1)
    const fr = new SVF(400, 1.1)
    const al = new SVF(1600, 0.9)
    const ar = new SVF(1600, 0.9)
    const hpL = [new Biquad('hp', 220, 0.7), new Biquad('hp', 220, 0.7)]
    const hpR = [new Biquad('hp', 220, 0.7), new Biquad('hp', 220, 0.7)]
    let pl = 0
    let pr = 0
    for (let i = 0; i < s.n; i++) {
      const t = i / SR
      const fc = t < WHOOSH_PEAK ? 380 * (3600 / 380) ** (t / WHOOSH_PEAK) : 3600 * (1300 / 3600) ** ((t - WHOOSH_PEAK) / (len - WHOOSH_PEAK))
      if (i % 32 === 0) {
        fl.set(fc, 1.1)
        fr.set(fc * 1.06, 1.1)
        al.set(Math.min(fc * 2.6, 12000), 0.9)
        ar.set(Math.min(fc * 2.75, 12000), 0.9)
      }
      const wl = r() * 2 - 1
      const wr = r() * 2 - 1
      pl = 0.92 * pl + 0.08 * wl
      pr = 0.92 * pr + 0.08 * wr
      fl.tick(pl * 3 + wl * 0.15)
      fr.tick(pr * 3 + wr * 0.15)
      al.tick(wl)
      ar.tick(wr)
      const e = t < WHOOSH_PEAK ? smooth(t / WHOOSH_PEAK) ** 1.3 : (1 - smooth((t - WHOOSH_PEAK) / (len - WHOOSH_PEAK))) ** 1.6
      const p = -0.7 + 1.4 * smooth(t / len)
      const [gl, gr] = panGains(p)
      let yl = fl.bp + al.bp * 0.22
      let yr = fr.bp + ar.bp * 0.22
      for (const f of hpL) yl = f.tick(yl)
      for (const f of hpR) yr = f.tick(yr)
      s.L[i] = yl * e * gl
      s.R[i] = yr * e * gr
    }
    out.push(finishAccent(s, { reverb: 0.2, peakDb: -12, name: 'whoosh' }))
  }
  // chime: the site's `secret` (rising C-major pentatonic, triangle + octave glint) with bells and an echo
  {
    const s = new Stem(Math.round(3.2 * SR))
    const notes = [72, 74, 76, 79, 81, 84, 89]
    notes.forEach((m, k) => {
      const t = 0.005 + k * 0.065
      const p = -0.5 + (k / (notes.length - 1)) * 1.0
      webTone(s, { freq: mtof(m), at: t, dur: 0.42, gain: 0.2, type: 'triangle', attack: 0.004, attackShape: 'cos', pan: p })
      webTone(s, { freq: mtof(m) * 2, at: t, dur: 0.18, gain: 0.05, attack: 0.004, attackShape: 'cos', pan: p })
      bell(s, m + 12, t, { amp: 0.05, decay: 0.9, pan: p, bright: 0.8 })
    })
    bell(s, 96, 0.005 + 6 * 0.065, { amp: 0.06, decay: 1.4, pan: 0.3 })
    out.push(finishAccent(s, { reverb: 0.35, delay: { time: 0.11, fb: 0.32, wet: 0.4, lpHz: 5200, hpHz: 200 }, peakDb: -8, name: 'chime' }))
  }
  return out
}

/* ── main ──────────────────────────────────────────────────────── */

function beatMap() {
  const r3 = (x) => +x.toFixed(3)
  const beats = []
  for (let k = 0; k * BEAT <= DUR + 1e-9; k++) beats.push(r3(k * BEAT))
  const downbeats = beats.filter((_, k) => k % 4 === 0)
  return {
    bpm: BPM,
    meter: '4/4',
    beat: r3(BEAT),
    bar: r3(BAR),
    duration: DUR,
    firstDownbeat: 0,
    downbeats,
    halfBars: beats.filter((_, k) => k % 2 === 0),
    beats,
    sections: SECTIONS.map((s) => ({
      id: s.id,
      name: s.name,
      start: r3(s.bars[0] * BAR),
      end: r3(Math.min(DUR, s.bars[1] * BAR)),
      targetStart: s.target,
      bars: s.bars[1] - s.bars[0],
      music: s.music,
    })),
    cuts: SECTIONS.map((s) => ({ id: s.id, t: r3(s.bars[0] * BAR), target: s.target, onDownbeat: Number.isInteger(s.bars[0]) })),
    hits: {
      bootChimeRun: [0.429, 0.786],
      bootShimmerBell: r3(at(0, 2)),
      bootWhooshPeak: r3(at(1)),
      liftCrash: r3(at(3)),
      hookIn: r3(at(5)),
      buildStart: r3(at(8, 2)),
      buildGap: [r3(st16(9, 14)), r3(at(10))],
      peakDrop: r3(at(10)),
      suggestedMoodSunset: r3(at(10, 2)),
      suggestedMoodNight: r3(at(11)),
      partyConfettiGlitter: r3(at(11, 2)),
      reverseSwellIntoEndCard: [r3(at(13, 2)), r3(at(14))],
      endCardHit: r3(at(14)),
      endCardWordmarkBell: r3(at(14, 2)),
      endCardTwinkle: r3(at(14, 3)),
      fadeOut: [FADE_FROM, DUR],
    },
    accents: {
      'click.wav': 'transient at 0.002 s',
      'pop.wav': 'transient at 0.002 s',
      'whoosh.wav': `peak at ${WHOOSH_PEAK} s: start it ${WHOOSH_PEAK} s before a cut`,
      'chime.wav': 'first note at 0.005 s, run lasts ~0.45 s, rings ~2.5 s (file is 3.2 s)',
    },
  }
}

mkdirSync(OUT, { recursive: true })
const t0 = Date.now()
const { L, R, lim } = mixMusic()
assertFinite({ master: { L, R } })
writeWav(join(OUT, 'music.wav'), L, R)
const sec = (a, b) => integratedLUFS(L, R, Math.round(a * SR), Math.round(Math.min(b, DUR) * SR)).toFixed(1)
console.log('music.wav', {
  duration: N / SR,
  integratedLUFS: +integratedLUFS(L, R).toFixed(2),
  truePeak_dBTP: +truePeakDb(L, R).toFixed(2),
  samplePeak_dBFS: +samplePeakDb(L, R).toFixed(2),
  limiterMaxGR_dB: +(-lim).toFixed(2),
  sections: Object.fromEntries(SECTIONS.map((s) => [s.id, sec(s.bars[0] * BAR, s.bars[1] * BAR)])),
})
const acc = renderAccents()
console.log('accents', acc)
writeFileSync(join(OUT, 'beats.json'), JSON.stringify(beatMap(), null, 2) + '\n')
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s → ${OUT}`)
