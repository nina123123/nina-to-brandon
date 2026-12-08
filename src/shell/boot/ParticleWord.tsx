import { useEffect, useRef } from 'react'

/*
 * The boot's particle gathering: a few thousand pastel specks start scattered
 * all over the screen, swirl in and gather into the "NinaOS" wordmark, taking
 * on its colours as they land. Then they melt away while the real letters
 * (BootScreen's .boot__ch) fade in on exactly the same spot, so the hand-over
 * is seamless.
 *
 * The shape comes from the wordmark itself: each letter is drawn, in its own
 * font and colour, onto an offscreen canvas at its place on screen, and the
 * drawn pixels become the specks' destinations. The letters must sit at their
 * final place while this measures (no transform), which BootScreen sees to.
 *
 * One 2D canvas, one requestAnimationFrame loop, stopped on unmount.
 */

type Props = {
  /** The wordmark (.boot__word): its .boot__shine letters give the shape and colours */
  wordRef: React.RefObject<HTMLElement | null>
  /** ms before the specks start moving */
  delay: number
  /** ms for the gathering (each speck takes most of it, with a little stagger) */
  duration: number
  /** called once the specks are (nearly) in place: time to show the real letters */
  onAssembled: () => void
}

type Speck = {
  sx: number
  sy: number
  /** the curve's bend: a point off to the side, so specks swirl in rather than fly straight */
  cx: number
  cy: number
  tx: number
  ty: number
  /** 0–1: when within the gathering this speck sets off */
  start: number
  r0: number
  r1: number
  from: [number, number, number]
  to: [number, number, number]
  /** ambient specks have no place in the word: they drift towards it and fade */
  drift: boolean
}

const PASTELS: [number, number, number][] = [
  [255, 132, 117], // coral
  [255, 217, 106], // butter
  [201, 184, 255], // lavender
  [127, 216, 178], // mint
  [255, 179, 209], // pink
  [255, 255, 255],
]

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3.2)
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t)

function rgbOf(css: string): [number, number, number] {
  const m = css.match(/\d+(\.\d+)?/g)
  return m && m.length >= 3 ? [Number(m[0]), Number(m[1]), Number(m[2])] : [59, 37, 89]
}

/** Where every letter's pixels are, sampled every `step` px, with that letter's colour */
function sampleWord(word: HTMLElement, step: number) {
  const letters = Array.from(word.querySelectorAll<HTMLElement>('.boot__shine'))
  const box = word.getBoundingClientRect()
  const pad = 12
  const w = Math.ceil(box.width + pad * 2)
  const h = Math.ceil(box.height + pad * 2)
  const off = document.createElement('canvas')
  off.width = w
  off.height = h
  const ctx = off.getContext('2d', { willReadFrequently: true })
  if (!ctx || !letters.length) return []
  const points: { x: number; y: number; color: [number, number, number] }[] = []
  for (const el of letters) {
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    const size = parseFloat(cs.fontSize)
    ctx.clearRect(0, 0, w, h)
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#000'
    const m = ctx.measureText(el.textContent ?? '')
    const ascent = m.fontBoundingBoxAscent || size * 0.8
    const descent = m.fontBoundingBoxDescent || size * 0.2
    // line-height is 1 here: the glyph box sits centred in the line
    const baseline = r.top - box.top + pad + (r.height - (ascent + descent)) / 2 + ascent
    ctx.fillText(el.textContent ?? '', r.left - box.left + pad, baseline)
    const data = ctx.getImageData(0, 0, w, h).data
    const color = rgbOf(cs.color)
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 140) points.push({ x: box.left - pad + x, y: box.top - pad + y, color })
      }
    }
  }
  return points
}

export function ParticleWord({ wordRef, delay, duration, onAssembled }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const doneRef = useRef(onAssembled)

  useEffect(() => {
    doneRef.current = onAssembled
  }, [onAssembled])

  useEffect(() => {
    const canvas = canvasRef.current
    const word = wordRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !word || !ctx) {
      doneRef.current()
      return
    }

    let raf = 0
    let cancelled = false
    let told = false
    const tell = () => {
      if (told) return
      told = true
      doneRef.current()
    }

    const vw = window.innerWidth
    const vh = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(vw * dpr)
    canvas.height = Math.round(vh * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineCap = 'round'

    const build = () => {
      const fontPx = parseFloat(getComputedStyle(word).fontSize) || 80
      const small = vw < 700
      const step = Math.max(2, Math.round(fontPx / (small ? 19 : 27)))
      let points = sampleWord(word, step)
      const cap = small ? 2000 : 4200
      if (points.length > cap) {
        // keep an even spread: drop random points until it fits
        points = points.sort(() => Math.random() - 0.5).slice(0, cap)
      }
      const box = word.getBoundingClientRect()
      const mx = box.left + box.width / 2
      const my = box.top + box.height / 2
      const reach = Math.hypot(vw, vh) * 0.62
      const specks: Speck[] = points.map((p) => {
        // start anywhere on a wide ring round the word, some from beyond the screen's edge
        const a = Math.random() * Math.PI * 2
        const d = reach * (0.35 + Math.random() * 0.75)
        const sx = mx + Math.cos(a) * d
        const sy = my + Math.sin(a) * d * 0.8
        // bend the path sideways (all the same way round, so the whole cloud swirls)
        const bx = (sx + p.x) / 2
        const by = (sy + p.y) / 2
        const nx = -(p.y - sy)
        const ny = p.x - sx
        const swirl = 0.28 + Math.random() * 0.22
        return {
          sx,
          sy,
          cx: bx + nx * swirl,
          cy: by + ny * swirl,
          tx: p.x,
          ty: p.y,
          start: Math.pow(Math.random(), 1.6) * 0.32,
          r0: 1.2 + Math.random() * 2.4,
          r1: step * 0.55,
          from: PASTELS[Math.floor(Math.random() * PASTELS.length)],
          to: p.color,
          drift: false,
        }
      })
      // ambient dust: drifts in with the rest, then scatters as a soft glow
      const dust = Math.round(specks.length * 0.2)
      for (let i = 0; i < dust; i++) {
        const a = Math.random() * Math.PI * 2
        const d = reach * (0.3 + Math.random() * 0.8)
        const tx = mx + (Math.random() - 0.5) * box.width * 1.3
        const ty = my + (Math.random() - 0.5) * box.height * 1.8
        const sx = mx + Math.cos(a) * d
        const sy = my + Math.sin(a) * d
        specks.push({
          sx,
          sy,
          cx: (sx + tx) / 2 - (ty - sy) * 0.3,
          cy: (sy + ty) / 2 + (tx - sx) * 0.3,
          tx,
          ty,
          start: Math.random() * 0.3,
          r0: 1 + Math.random() * 2.4,
          r1: 0.6,
          from: PASTELS[Math.floor(Math.random() * PASTELS.length)],
          to: PASTELS[Math.floor(Math.random() * PASTELS.length)],
          drift: true,
        })
      }
      return specks
    }

    const run = (specks: Speck[]) => {
      const t0 = performance.now() + delay
      const fly = 0.68 // each speck's own trip, as a share of the whole gathering
      const fadeFrom = duration * 0.96
      const fadeFor = 420
      const frame = (now: number) => {
        if (cancelled) return
        const ms = now - t0
        ctx.clearRect(0, 0, vw, vh)
        if (ms >= duration * 0.9) tell()
        const g = clamp01(ms / duration)
        const fade = ms < fadeFrom ? 1 : clamp01(1 - (ms - fadeFrom) / fadeFor)
        if (fade <= 0) return
        for (const s of specks) {
          const local = clamp01((g - s.start) / fly)
          const e = easeOut(local)
          const u = 1 - e
          const x = u * u * s.sx + 2 * u * e * s.cx + e * e * s.tx
          const y = u * u * s.sy + 2 * u * e * s.cy + e * e * s.ty
          const r = s.r0 + (s.r1 - s.r0) * e
          // bright pastels in flight; the letter's own colour only in the last stretch
          const k = s.drift ? e : clamp01((e - 0.85) / 0.15)
          const c0 = s.from
          const c1 = s.to
          const red = c0[0] + (c1[0] - c0[0]) * k
          const green = c0[1] + (c1[1] - c0[1]) * k
          const blue = c0[2] + (c1[2] - c0[2]) * k
          // fade in from nothing as they set off; dust fades back out once it arrives
          let alpha = clamp01(ms / 180) * fade
          if (s.drift) alpha *= 0.85 * (1 - clamp01((local - 0.6) / 0.4))
          if (alpha <= 0.01) continue
          const color = `rgb(${red | 0} ${green | 0} ${blue | 0})`
          const flying = local > 0 && local < 0.9
          if (flying) {
            // a comet tail: back along the curve to where it was a moment ago
            const pe = easeOut(clamp01(local - 0.07))
            const pu = 1 - pe
            const px = pu * pu * s.sx + 2 * pu * pe * s.cx + pe * pe * s.tx
            const py = pu * pu * s.sy + 2 * pu * pe * s.cy + pe * pe * s.ty
            ctx.globalAlpha = alpha * 0.45 * (1 - local)
            ctx.strokeStyle = color
            ctx.lineWidth = r * 1.4
            ctx.beginPath()
            ctx.moveTo(px, py)
            ctx.lineTo(x, y)
            ctx.stroke()
            // and a soft glow round the head
            ctx.globalAlpha = alpha * 0.16 * (1 - local)
            ctx.fillStyle = color
            ctx.beginPath()
            ctx.arc(x, y, r * 3.6, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.globalAlpha = alpha
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
        raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    }

    // the wordmark's fonts first (they're usually there already), but never wait long
    const fonts = Promise.all([
      document.fonts?.load('600 80px "Fraunces Variable"'),
      document.fonts?.load('italic 560 80px "Fraunces Variable"'),
    ]).catch(() => {})
    const timeout = new Promise((r) => setTimeout(r, 450))
    void Promise.race([fonts, timeout]).then(() => {
      if (cancelled) return
      const specks = build()
      if (!specks.length) {
        tell()
        return
      }
      run(specks)
    })

    // a resize mid-way would leave the specks gathering in the wrong place: just show the word
    const onResize = () => {
      cancelled = true
      cancelAnimationFrame(raf)
      ctx.clearRect(0, 0, vw, vh)
      tell()
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <canvas ref={canvasRef} className="boot__particles" aria-hidden="true" />
}
