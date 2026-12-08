import { useSettings } from './settings'

/*
 * UI sounds, synthesized with WebAudio (no audio files).
 *
 * - Everything is soft and quiet (master gain ≈ 0.12) with real envelopes,
 *   so nothing clicks or pops at the start/end of a note.
 * - The AudioContext is created lazily. Browsers only let it start inside a
 *   user gesture, so the shell calls unlockAudio() from the sound toggle and
 *   the fx layer calls it on pointer/key gestures while sound is on.
 * - Before the page's first user activation nothing touches WebAudio at all
 *   (sounds asked for then, like the boot chord or a hover, are skipped), so
 *   Chrome never logs "The AudioContext was not allowed to start".
 * - playSound() is a no-op while useSettings.sound is false and never throws.
 */

export type SoundName =
  | 'click'
  | 'hover'
  | 'open'
  | 'close'
  | 'minimize'
  | 'maximize'
  | 'boot'
  | 'message'
  | 'send'
  | 'pop'
  | 'secret'
  | 'error'
  // Hoops
  | 'shoot'
  | 'swish'
  | 'bucket'
  | 'rim'
  | 'thud'
  | 'tick'
  | 'go'
  | 'buzzer'
  | 'fire'
  | 'miss'
  | 'cheer'
  | 'levelup'
  // Flags
  | 'right'
  | 'wrong'

const MASTER_GAIN = 0.12

type AudioCtor = typeof AudioContext

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null

function getCtor(): AudioCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

function ensureContext(): AudioContext | null {
  if (ctx) return ctx
  const Ctor = getCtor()
  if (!Ctor) return null
  try {
    // Safari 16.4+: 'ambient' respects the silent switch and doesn't pause music that's already playing
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = 'ambient'
    ctx = new Ctor({ latencyHint: 'interactive' })
    // a gentle bus: master gain → soft compressor → speakers
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.knee.value = 24
    comp.ratio.value = 3
    comp.attack.value = 0.004
    comp.release.value = 0.2
    master = ctx.createGain()
    master.gain.value = MASTER_GAIN
    master.connect(comp)
    comp.connect(ctx.destination)
  } catch {
    ctx = null
    master = null
  }
  return ctx
}

function getNoise(c: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer
  const len = Math.floor(c.sampleRate * 1.2)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  // pinkish noise (softer than white noise)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.99765 * b0 + white * 0.099046
    b1 = 0.963 * b1 + white * 0.2965386
    b2 = 0.57 * b2 + white * 1.0526913
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18
  }
  noiseBuffer = buf
  return buf
}

/* ── building blocks ──────────────────────────────────────────── */

type ToneOpts = {
  freq: number
  /** glide to this frequency */
  to?: number
  /** seconds for the glide (defaults to the note length) */
  glide?: number
  type?: OscillatorType
  /** start offset in seconds from now */
  at?: number
  attack?: number
  /** total note length in seconds (attack + decay) */
  dur: number
  gain?: number
  detune?: number
  /** optional lowpass cutoff */
  lp?: number
  /** route through this node instead of master */
  out?: AudioNode
}

function tone(c: AudioContext, o: ToneOpts) {
  const t0 = c.currentTime + (o.at ?? 0)
  const attack = o.attack ?? 0.006
  const peak = o.gain ?? 0.5
  const osc = c.createOscillator()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.freq, t0)
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + (o.glide ?? o.dur))
  if (o.detune) osc.detune.value = o.detune
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur)
  let head: AudioNode = osc
  if (o.lp) {
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = o.lp
    f.Q.value = 0.4
    osc.connect(f)
    head = f
  }
  head.connect(g)
  g.connect(o.out ?? master!)
  osc.start(t0)
  osc.stop(t0 + o.dur + 0.05)
}

type NoiseOpts = {
  at?: number
  dur: number
  gain?: number
  attack?: number
  /** bandpass sweep from → to (Hz) */
  from: number
  to: number
  q?: number
}

function whoosh(c: AudioContext, o: NoiseOpts) {
  const t0 = c.currentTime + (o.at ?? 0)
  const src = c.createBufferSource()
  src.buffer = getNoise(c)
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = o.q ?? 1.2
  bp.frequency.setValueAtTime(o.from, t0)
  bp.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur)
  const g = c.createGain()
  const peak = o.gain ?? 0.6
  const attack = o.attack ?? o.dur * 0.35
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur)
  src.connect(bp)
  bp.connect(g)
  g.connect(master!)
  src.start(t0, Math.random() * 0.4)
  src.stop(t0 + o.dur + 0.05)
}

/** A short feedback echo, for sparkly things. Returns the input node. */
function echo(c: AudioContext, time = 0.11, feedback = 0.32, wet = 0.4): AudioNode {
  const input = c.createGain()
  const delay = c.createDelay(1)
  delay.delayTime.value = time
  const fb = c.createGain()
  fb.gain.value = feedback
  const wetGain = c.createGain()
  wetGain.gain.value = wet
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 5200
  input.connect(master!)
  input.connect(delay)
  delay.connect(lp)
  lp.connect(fb)
  fb.connect(delay)
  lp.connect(wetGain)
  wetGain.connect(master!)
  // let the tail ring out, then cut the feedback loop so nodes can be collected
  setTimeout(() => {
    try {
      fb.disconnect()
      input.disconnect()
    } catch {
      /* ignore */
    }
  }, 2200)
  return input
}

const NOTE = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12)
// handy notes
const C5 = NOTE(3)
const E5 = NOTE(7)
const G5 = NOTE(10)
const A5 = NOTE(12)
const B5 = NOTE(14)

/* ── the sounds ───────────────────────────────────────────────── */

const SOUNDS: Record<SoundName, (c: AudioContext) => void> = {
  click(c) {
    tone(c, { freq: 2300, to: 1500, dur: 0.045, gain: 0.32, attack: 0.002 })
    tone(c, { freq: 4600, dur: 0.02, gain: 0.06, attack: 0.001 })
  },
  hover(c) {
    tone(c, { freq: 1650, dur: 0.035, gain: 0.07, attack: 0.004 })
  },
  open(c) {
    tone(c, { freq: E5, dur: 0.26, gain: 0.34, type: 'triangle', lp: 3200 })
    tone(c, { freq: B5, at: 0.075, dur: 0.38, gain: 0.3, type: 'triangle', lp: 3600 })
    tone(c, { freq: B5 * 2, at: 0.075, dur: 0.22, gain: 0.05 })
  },
  close(c) {
    tone(c, { freq: B5, dur: 0.22, gain: 0.26, type: 'triangle', lp: 3200 })
    tone(c, { freq: E5, at: 0.07, dur: 0.32, gain: 0.26, type: 'triangle', lp: 2400 })
  },
  minimize(c) {
    whoosh(c, { dur: 0.32, from: 2600, to: 380, gain: 0.55, q: 1.6 })
    tone(c, { freq: 660, to: 330, dur: 0.24, gain: 0.08, attack: 0.03 })
  },
  maximize(c) {
    tone(c, { freq: 330, to: 880, glide: 0.2, dur: 0.3, gain: 0.22, attack: 0.08, type: 'triangle', lp: 2400 })
    tone(c, { freq: 495, to: 1320, glide: 0.2, dur: 0.3, gain: 0.1, attack: 0.08 })
    whoosh(c, { dur: 0.26, from: 500, to: 2600, gain: 0.25, q: 0.9 })
  },
  boot(c) {
    // warm Cmaj9 pad: detuned saws through a slowly opening lowpass
    const t0 = c.currentTime
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 0.6
    lp.frequency.setValueAtTime(380, t0)
    lp.frequency.exponentialRampToValueAtTime(1800, t0 + 1.1)
    lp.frequency.exponentialRampToValueAtTime(700, t0 + 2.6)
    const bus = c.createGain()
    bus.gain.setValueAtTime(0.0001, t0)
    bus.gain.exponentialRampToValueAtTime(0.5, t0 + 0.7)
    bus.gain.setValueAtTime(0.5, t0 + 1.2)
    bus.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8)
    lp.connect(bus)
    bus.connect(master!)
    const chord = [NOTE(-21), NOTE(-14), NOTE(-9), NOTE(-5), NOTE(-2), NOTE(5)] // C3 G3 C4 E4 G4 D5 (Cadd9 voicing)
    chord.forEach((f, i) => {
      for (const d of [-7, 7]) {
        const o = c.createOscillator()
        o.type = i < 2 ? 'triangle' : 'sawtooth'
        o.frequency.value = f
        o.detune.value = d
        const g = c.createGain()
        g.gain.value = i < 2 ? 0.16 : 0.07
        o.connect(g)
        g.connect(lp)
        o.start(t0 + i * 0.05)
        o.stop(t0 + 2.9)
      }
    })
    // a little sparkle on top
    tone(c, { freq: NOTE(17), at: 0.55, dur: 1.2, gain: 0.05, attack: 0.25 })
  },
  message(c) {
    tone(c, { freq: 520, to: 980, glide: 0.06, dur: 0.12, gain: 0.3, attack: 0.004 })
    tone(c, { freq: 760, to: 1320, glide: 0.06, at: 0.085, dur: 0.14, gain: 0.24, attack: 0.004 })
  },
  send(c) {
    whoosh(c, { dur: 0.3, from: 450, to: 3600, gain: 0.45, q: 1.1, attack: 0.16 })
    tone(c, { freq: 480, to: 1250, glide: 0.2, dur: 0.24, gain: 0.12, attack: 0.05 })
  },
  pop(c) {
    tone(c, { freq: 260, to: 620, glide: 0.07, dur: 0.16, gain: 0.42, attack: 0.003 })
    tone(c, { freq: 1240, dur: 0.05, gain: 0.05, attack: 0.002 })
  },
  secret(c) {
    const out = echo(c)
    // C major pentatonic, rising
    const notes = [C5, NOTE(5), E5, G5, A5, C5 * 2, NOTE(17)]
    notes.forEach((f, i) => {
      tone(c, { freq: f, at: i * 0.065, dur: 0.42, gain: 0.2, type: 'triangle', out })
      tone(c, { freq: f * 2, at: i * 0.065, dur: 0.18, gain: 0.05, out })
    })
  },
  error(c) {
    tone(c, { freq: 200, to: 140, dur: 0.22, gain: 0.5, attack: 0.004, lp: 700 })
    tone(c, { freq: 180, to: 125, at: 0.12, dur: 0.24, gain: 0.32, attack: 0.004, lp: 600 })
  },

  /* Hoops (src/games/hoops) */
  shoot(c) {
    whoosh(c, { dur: 0.2, from: 700, to: 2400, gain: 0.3, q: 1.2, attack: 0.07 })
  },
  swish(c) {
    // the net, then a bright little chime
    whoosh(c, { dur: 0.28, from: 5200, to: 2200, gain: 0.45, q: 0.8, attack: 0.03 })
    const out = echo(c, 0.09, 0.25, 0.3)
    tone(c, { freq: E5, at: 0.05, dur: 0.3, gain: 0.17, type: 'triangle', out })
    tone(c, { freq: B5, at: 0.12, dur: 0.38, gain: 0.15, type: 'triangle', out })
  },
  bucket(c) {
    whoosh(c, { dur: 0.22, from: 3800, to: 1800, gain: 0.3, q: 0.8, attack: 0.03 })
    tone(c, { freq: C5, at: 0.04, dur: 0.26, gain: 0.15, type: 'triangle' })
    tone(c, { freq: G5, at: 0.1, dur: 0.3, gain: 0.13, type: 'triangle' })
  },
  rim(c) {
    // a soft metallic clank
    tone(c, { freq: 520, to: 470, dur: 0.15, gain: 0.22, type: 'square', lp: 1700, attack: 0.002 })
    tone(c, { freq: 1430, dur: 0.3, gain: 0.07, attack: 0.002 })
    tone(c, { freq: 2210, dur: 0.2, gain: 0.035, attack: 0.002 })
  },
  thud(c) {
    // the backboard
    tone(c, { freq: 150, to: 90, dur: 0.14, gain: 0.45, attack: 0.003, lp: 600 })
    whoosh(c, { dur: 0.08, from: 900, to: 300, gain: 0.25, q: 0.7, attack: 0.005 })
  },
  tick(c) {
    tone(c, { freq: 880, dur: 0.09, gain: 0.22, type: 'triangle', attack: 0.003 })
  },
  go(c) {
    tone(c, { freq: 1320, dur: 0.22, gain: 0.24, type: 'triangle' })
    tone(c, { freq: 1760, at: 0.06, dur: 0.24, gain: 0.1 })
  },
  buzzer(c) {
    tone(c, { freq: 196, dur: 0.7, gain: 0.26, type: 'sawtooth', lp: 1100, attack: 0.01 })
    tone(c, { freq: 233, dur: 0.7, gain: 0.14, type: 'sawtooth', lp: 900, attack: 0.01 })
  },
  fire(c) {
    whoosh(c, { dur: 0.45, from: 300, to: 3000, gain: 0.4, q: 0.9, attack: 0.18 })
    ;[C5, E5, G5, C5 * 2].forEach((f, i) => tone(c, { freq: f, at: 0.08 + i * 0.05, dur: 0.22, gain: 0.12, type: 'triangle' }))
  },
  miss(c) {
    // a deflated little "aww" from the crowd
    tone(c, { freq: 392, to: 247, dur: 0.42, gain: 0.2, type: 'triangle', lp: 1200, attack: 0.02 })
    whoosh(c, { dur: 0.5, from: 900, to: 380, gain: 0.16, q: 0.6, attack: 0.12 })
  },
  cheer(c) {
    // the crowd roars: a swell of filtered noise
    whoosh(c, { dur: 0.9, from: 700, to: 1600, gain: 0.32, q: 0.45, attack: 0.25 })
    whoosh(c, { at: 0.05, dur: 0.8, from: 1900, to: 2600, gain: 0.14, q: 0.7, attack: 0.3 })
  },
  levelup(c) {
    // a little arcade fanfare
    const out = echo(c, 0.1, 0.28, 0.35)
    ;[C5, E5, G5, C5 * 2, E5 * 2].forEach((f, i) =>
      tone(c, { freq: f, at: i * 0.07, dur: 0.3, gain: 0.15, type: 'square', lp: 2600, out }),
    )
    tone(c, { freq: G5 * 2, at: 0.36, dur: 0.5, gain: 0.12, type: 'triangle', out })
  },

  /* Flags (src/games/flags) */
  right(c) {
    // a bright little two-note "yes"
    tone(c, { freq: G5, dur: 0.12, gain: 0.2, type: 'triangle', attack: 0.004 })
    tone(c, { freq: C5 * 2, at: 0.07, dur: 0.24, gain: 0.18, type: 'triangle', attack: 0.004 })
  },
  wrong(c) {
    // a soft, falling "nope" (nothing harsh: it happens a lot)
    tone(c, { freq: 330, to: 262, dur: 0.16, gain: 0.26, type: 'triangle', lp: 1400, attack: 0.004 })
    tone(c, { freq: 262, to: 196, at: 0.1, dur: 0.24, gain: 0.22, type: 'triangle', lp: 1100, attack: 0.004 })
  },
}

/** Minimum gap between two plays of the same sound (dedupes double triggers). */
const MIN_GAP: Partial<Record<SoundName, number>> = { hover: 80, click: 40, boot: 1500, rim: 70, thud: 70 }
const lastPlayed = new Map<SoundName, number>()

type UserActivation = { hasBeenActive: boolean }
const userActivation: UserActivation | undefined =
  typeof navigator === 'undefined'
    ? undefined
    : (navigator as Navigator & { userActivation?: UserActivation }).userActivation

/** False until the visitor's first click / tap / key on the page (browsers without the API: always true). */
function hasBeenActive(): boolean {
  return !userActivation || userActivation.hasBeenActive
}

function render(name: SoundName, c: AudioContext) {
  try {
    if (!master) return
    SOUNDS[name](c)
  } catch (err) {
    // never throw from a sound (but tell developers)
    if (import.meta.env.DEV) console.warn(`[sound] ${name} failed`, err)
  }
}

/** Play a UI sound. Safe to call anywhere: no-op while sound is off, never throws. */
export function playSound(name: SoundName): void {
  try {
    if (!useSettings.getState().sound) return
    if (!(name in SOUNDS)) return
    // no gesture yet: the context couldn't start anyway, so don't create it (and don't warn)
    if (!hasBeenActive()) return
    const now = performance.now()
    const gap = MIN_GAP[name] ?? 30
    const last = lastPlayed.get(name) ?? -Infinity
    if (now - last < gap) return
    lastPlayed.set(name, now)

    const c = ensureContext()
    if (!c) return
    if (c.state === 'running') {
      render(name, c)
      return
    }
    // Suspended (no gesture yet, or the tab was backgrounded): try to resume and
    // only play if that happens right away, so stale sounds never pile up.
    c.resume()
      .then(() => {
        if (performance.now() - now < 220) render(name, c)
      })
      .catch(() => {})
  } catch {
    /* never throw */
  }
}

/*
 * Sound switched off: suspend the context so it stops rendering silence on the
 * audio thread (battery on phones). playSound()/unlockAudio() resume it when
 * sound comes back on.
 */
if (typeof window !== 'undefined') {
  useSettings.subscribe((s, prev) => {
    // not only when 'running': the toggle's unlockAudio() may have a resume() in flight
    if (prev.sound && !s.sound && ctx && ctx.state !== 'closed') ctx.suspend().catch(() => {})
  })
}

/** Call from a user gesture to allow audio playback. */
export function unlockAudio(): void {
  try {
    // e.g. Escape as the very first key isn't an activation: wait for a real one
    if (!hasBeenActive()) return
    const c = ensureContext()
    if (!c || c.state === 'running') return
    c.resume().catch(() => {})
    // iOS needs a sound to actually start inside the gesture: play one silent sample
    const buf = c.createBuffer(1, 1, c.sampleRate)
    const src = c.createBufferSource()
    src.buffer = buf
    src.connect(c.destination)
    src.start(0)
  } catch {
    /* ignore */
  }
}
