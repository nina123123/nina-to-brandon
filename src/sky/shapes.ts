import { STAR_SHARE, type Shape } from './engine'

/*
 * What the particles build in each chapter. A shape is a list of positions,
 * colours and sizes, one per particle; the engine does the flying between them.
 * Everything here is drawn once, from a seeded random number generator, so the
 * sky is the same sky on every visit.
 */

export type ShapeId = 'dust' | 'rings' | 'reel' | 'frame' | 'motes' | 'orbits' | 'halo' | 'record' | 'court' | 'orb' | 'quiet' | 'sea'

type RGB = [number, number, number]

/** mulberry32: a small seeded random number generator */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TAU = Math.PI * 2
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const dim = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]

const WHITE: RGB = [1, 1, 1]
const ICE: RGB = [0.72, 0.84, 1]
const GOLD: RGB = [1, 0.78, 0.34]
const AMBER: RGB = [1, 0.62, 0.3]
const CORAL: RGB = [1, 0.5, 0.44]
const LAVENDER: RGB = [0.72, 0.64, 1]
const PINK: RGB = [1, 0.56, 0.74]
const SKY: RGB = [0.42, 0.72, 1]
const DEEP: RGB = [0.22, 0.4, 0.95]

type Put = (x: number, y: number, z: number, c: RGB, size: number, spin?: number, wave?: number) => void
type Draw = (put: Put, n: number, r: () => number, gauss: () => number) => void
type Motion = Pick<Shape, 'tilt' | 'spin' | 'wave' | 'breath'>

const STILL: Motion = { tilt: [0, 0], spin: 0, wave: 0, breath: 0 }

/** Loose dust across the whole sky, for the particles a shape has no place for. */
const scatter = (put: Put, n: number, r: () => number, bright = 1) => {
  for (let i = 0; i < n; i++) {
    const warm = r()
    const c = warm > 0.9 ? GOLD : warm > 0.78 ? PINK : warm > 0.4 ? ICE : WHITE
    put((r() - 0.5) * 9, (r() - 0.5) * 3.6, -2.6 + r() * 3.6, dim(c, (0.35 + r() * 0.5) * bright), 0.7 + r() * r() * 1.5)
  }
}

const DRAW: Record<ShapeId, { motion: Motion; draw: Draw }> = {
  /* the door's sky, and the fireworks': nothing but dust */
  dust: {
    motion: STILL,
    draw: (put, n, r) => scatter(put, n, r, 1),
  },
  quiet: {
    motion: STILL,
    draw: (put, n, r) => scatter(put, n, r, 0.55),
  },

  /* Connect: two rings through each other, a link of a chain */
  rings: {
    motion: { tilt: [0.32, -0.2], spin: 0.14, wave: 0, breath: 0.35 },
    draw: (put, n, r, gauss) => {
      const ring = Math.floor(n * 0.36)
      const R = 0.74
      const c = 0.4
      for (let k = 0; k < 2; k++) {
        const base = k === 0 ? CORAL : LAVENDER
        for (let i = 0; i < ring; i++) {
          const a = r() * TAU
          const hot = r()
          const thick = hot > 0.82 ? 0.012 : 0.05
          const dx = gauss() * thick
          const dy = gauss() * thick
          const dz = gauss() * thick
          const col = mix(base, WHITE, hot > 0.82 ? 0.7 : r() * 0.35)
          const size = hot > 0.97 ? 3.4 : 1 + r() * 1.3
          if (k === 0) put(-c + Math.cos(a) * R + dx, Math.sin(a) * R + dy, dz, dim(col, 0.9), size, 1)
          else put(c + Math.cos(a) * R + dx, dy, Math.sin(a) * R + dz, dim(col, 0.9), size, 1)
        }
      }
      // a loose shell of sparks around the link
      for (let i = ring * 2; i < n; i++) {
        const u = r() * 2 - 1
        const a = r() * TAU
        const rad = 1.25 + Math.abs(gauss()) * 0.7
        const s = Math.sqrt(1 - u * u)
        put(Math.cos(a) * s * rad, u * rad * 0.8, Math.sin(a) * s * rad, dim(mix(ICE, GOLD, r() * 0.5), 0.5 + r() * 0.4), 0.8 + r() * 1.2, 0.4)
      }
    },
  },

  /* Explore: the dust in a projector's beam, running the length of the film */
  reel: {
    motion: { tilt: [0, -0.04], spin: 0, wave: 0, breath: 0 },
    draw: (put, n, r, gauss) => {
      const beam = Math.floor(n * 0.7)
      for (let i = 0; i < beam; i++) {
        const x = (r() - 0.5) * 8.4
        const edge = r() > 0.5 ? 1 : -1
        const onEdge = r() > 0.45
        const y = onEdge ? edge * (0.74 + Math.abs(gauss()) * 0.16) : gauss() * 0.5
        const col = mix(AMBER, WHITE, r() * 0.7)
        put(x, y, gauss() * 0.45, dim(col, onEdge ? 0.75 : 0.4), onEdge ? 0.9 + r() * 1.3 : 0.7 + r())
      }
      scatter(put, n - beam, r, 0.8)
    },
  },

  /* Build: a frame of loose pixels around the monitor */
  frame: {
    motion: STILL,
    draw: (put, n, r, gauss) => {
      const edge = Math.floor(n * 0.82)
      const hw = 1.02
      const hh = 0.9
      for (let i = 0; i < edge; i++) {
        // a point on the rectangle's outline, pushed outwards by a falling-off distance
        const per = r() * (hw + hh) * 4
        let x: number
        let y: number
        let nx = 0
        let ny = 0
        if (per < hw * 2) {
          x = per - hw
          y = hh
          ny = 1
        } else if (per < hw * 2 + hh * 2) {
          x = hw
          y = hh - (per - hw * 2)
          nx = 1
        } else if (per < hw * 4 + hh * 2) {
          x = hw - (per - hw * 2 - hh * 2)
          y = -hh
          ny = -1
        } else {
          x = -hw
          y = -hh + (per - hw * 4 - hh * 2)
          nx = -1
        }
        const out = Math.abs(gauss()) * 0.16 - 0.03
        const along = gauss() * 0.02
        const far = Math.min(1, Math.abs(out) / 0.3)
        put(x + nx * out + ny * along, y + ny * out + nx * along, gauss() * 0.2, dim(mix(WHITE, ICE, r()), 0.85 - far * 0.45), 0.8 + r() * 1.5)
      }
      scatter(put, n - edge, r, 0.7)
    },
  },

  /* Lead: candle-warm motes rising over the shelf */
  motes: {
    motion: STILL,
    draw: (put, n, r, gauss) => {
      const warm = Math.floor(n * 0.6)
      for (let i = 0; i < warm; i++) {
        const h = Math.pow(r(), 1.6)
        const spread = 0.5 + h * 1.5
        put(gauss() * spread, -0.55 + h * 2.1, gauss() * 0.6, dim(mix(GOLD, AMBER, r()), 0.75 - h * 0.4), 0.8 + r() * 1.6 * (1 - h * 0.5))
      }
      scatter(put, n - warm, r, 0.7)
    },
  },

  /* Keep: orbits, the things she keeps coming back to */
  orbits: {
    motion: { tilt: [1.16, 0.14], spin: 0.16, wave: 0, breath: 0 },
    draw: (put, n, r, gauss) => {
      const radii = [0.62, 0.98, 1.36, 1.74]
      const tints: RGB[] = [GOLD, PINK, ICE, LAVENDER]
      const per = Math.floor((n * 0.84) / radii.length)
      radii.forEach((R, k) => {
        const speed = 1.8 / (0.7 + k * 0.55)
        const bead = r() * TAU
        for (let i = 0; i < per; i++) {
          const inBead = r() > 0.74
          const a = inBead ? bead + gauss() * 0.11 : r() * TAU
          const rad = R + gauss() * (inBead ? 0.03 : 0.008)
          const col = inBead ? mix(tints[k], WHITE, 0.45) : dim(mix(tints[k], WHITE, 0.25), 0.55)
          put(Math.cos(a) * rad, gauss() * (inBead ? 0.03 : 0.006), Math.sin(a) * rad, col, inBead ? 1.2 + r() * 2.2 : 0.9 + r() * 0.7, speed)
        }
      })
      scatter(put, n - per * radii.length, r, 0.7)
    },
  },

  /* Go: the air around the globe */
  halo: {
    motion: { tilt: [0.3, 0.2], spin: 0.05, wave: 0, breath: 0 },
    draw: (put, n, r, gauss) => {
      const shell = Math.floor(n * 0.62)
      for (let i = 0; i < shell; i++) {
        const u = r() * 2 - 1
        const a = r() * TAU
        const s = Math.sqrt(1 - u * u)
        const rad = 1.03 + Math.abs(gauss()) * 0.42
        const far = Math.min(1, (rad - 1.03) / 0.9)
        put(Math.cos(a) * s * rad, u * rad, Math.sin(a) * s * rad, dim(mix(SKY, LAVENDER, r()), 0.7 - far * 0.45), 0.8 + r() * 1.2, 1)
      }
      scatter(put, n - shell, r, 0.75)
    },
  },

  /* Listen: a record and its arm, built out of light */
  record: {
    motion: { tilt: [1.02, -0.1], spin: 0.4, wave: 0, breath: 0 },
    draw: (put, n, r, gauss) => {
      const grooves = Math.floor(n * 0.6)
      for (let i = 0; i < grooves; i++) {
        // grooves: rings, a little uneven, thinner towards the label
        const band = Math.floor(r() * 46)
        const rad = 0.3 + (band / 46) * 0.7 + gauss() * 0.0035
        const a = r() * TAU
        const sheen = 0.45 + 0.4 * Math.pow(Math.abs(Math.cos(a * 2 + band * 0.07)), 3)
        put(Math.cos(a) * rad, 0, Math.sin(a) * rad, dim(mix(ICE, WHITE, r() * 0.6), sheen * 0.8), 0.8 + r() * 0.9, 1)
      }
      const label = Math.floor(n * 0.12)
      for (let i = 0; i < label; i++) {
        const rad = Math.sqrt(r()) * 0.24
        const rim = r() > 0.7
        const a = r() * TAU
        const rr = rim ? 0.245 + gauss() * 0.004 : rad
        put(Math.cos(a) * rr, 0.004, Math.sin(a) * rr, dim(mix(GOLD, AMBER, r()), rim ? 1 : 0.6), rim ? 1.3 : 0.8 + r() * 0.9, 1)
      }
      // the songs: bright beads set into the grooves
      const beads = Math.floor(n * 0.03)
      for (let i = 0; i < beads; i++) {
        const song = Math.floor(r() * 4)
        const a = (song / 4) * TAU + 0.5 + gauss() * 0.07
        const rad = 0.5 + song * 0.11 + gauss() * 0.012
        put(Math.cos(a) * rad, 0.01, Math.sin(a) * rad, mix(SKY, WHITE, 0.55), 2 + r() * 2.2, 1)
      }
      const rim = Math.floor(n * 0.02)
      for (let i = 0; i < rim; i++) {
        const k = Math.floor(r() * 14)
        const a = (k / 14) * TAU + gauss() * 0.012
        put(Math.cos(a) * 0.985, 0.01, Math.sin(a) * 0.985, mix(GOLD, WHITE, 0.3), 2.2 + r() * 1.6, 1)
      }
      // the arm: a straight line from its pivot to the needle, which doesn't turn with the record
      const arm = Math.floor(n * 0.05)
      for (let i = 0; i < arm; i++) {
        const t = r()
        const head = t > 0.94
        put(1.3 - t * 0.5 + gauss() * (head ? 0.02 : 0.004), 0.1 - t * 0.07, -0.86 + t * 1.02 + gauss() * (head ? 0.03 : 0.004), head ? GOLD : dim(WHITE, 0.8), head ? 2 : 1, 0)
      }
      scatter(put, n - grooves - label - beads - rim - arm, r, 0.5)
    },
  },

  /* Play: a hoop and its net, and a ball on its way */
  court: {
    motion: { tilt: [0.2, 0], spin: 0, wave: 0, breath: 0 },
    draw: (put, n, r, gauss) => {
      const rim = Math.floor(n * 0.16)
      const y0 = 0.98
      for (let i = 0; i < rim; i++) {
        const a = r() * TAU
        const rad = 0.34 + gauss() * 0.008
        put(Math.cos(a) * rad, y0 + gauss() * 0.006, Math.sin(a) * rad, mix(AMBER, CORAL, r()), 1.1 + r() * 1.4)
      }
      const net = Math.floor(n * 0.2)
      for (let i = 0; i < net; i++) {
        const strand = Math.floor(r() * 14)
        const t = r()
        const dir = strand % 2 ? 1 : -1
        const a = (strand / 14) * TAU + dir * t * 0.9
        const rad = 0.34 - t * 0.13
        put(Math.cos(a) * rad, y0 - t * 0.4, Math.sin(a) * rad, dim(WHITE, 0.75 - t * 0.3), 0.9 + r() * 0.6)
      }
      // the shot: a dotted arc dropping into the hoop
      const arc = Math.floor(n * 0.07)
      for (let i = 0; i < arc; i++) {
        const t = r()
        const x = -2.2 + t * 2.2
        const y = y0 + 0.12 + Math.sin(t * Math.PI) * 0.5 - (1 - t) * 0.95
        put(x + gauss() * 0.006, y + gauss() * 0.006, 0, dim(GOLD, 0.35 + t * 0.5), 0.8 + t * 0.9)
      }
      scatter(put, n - rim - net - arc, r, 0.75)
    },
  },

  /* Ask: an orb that listens */
  orb: {
    motion: { tilt: [0.25, 0.3], spin: 0.22, wave: 0, breath: 1 },
    draw: (put, n, r, gauss) => {
      const shell = Math.floor(n * 0.78)
      const R = 0.46
      const y0 = 0.5
      for (let i = 0; i < shell; i++) {
        // spread evenly over a sphere, in a few thin layers
        const u = 1 - (2 * (i + 0.5)) / shell
        const a = i * 2.399963
        const s = Math.sqrt(1 - u * u)
        const layer = r()
        const rad = R * (layer > 0.8 ? 0.62 + r() * 0.3 : 1 + gauss() * 0.012)
        const col = mix(mix(LAVENDER, CORAL, (u + 1) / 2), WHITE, layer > 0.8 ? 0.6 : r() * 0.3)
        put(Math.cos(a) * s * rad, y0 + u * rad, Math.sin(a) * s * rad, dim(col, layer > 0.8 ? 0.6 : 0.85), 0.9 + r() * 1.2, 1)
      }
      scatter(put, n - shell, r, 0.6)
    },
  },

  /* the last page: water */
  sea: {
    motion: { tilt: [0.1, 0], spin: 0, wave: 0.07, breath: 0 },
    draw: (put, n, r, gauss) => {
      const water = Math.floor(n * 0.9)
      for (let i = 0; i < water; i++) {
        const depth = Math.pow(r(), 0.7)
        const z = 2.2 - depth * 6.4
        const x = (r() - 0.5) * (5.5 + depth * 8)
        // a path of light on the water, under where the last words stand
        const path = Math.exp(-(x * x) / (0.05 + depth * 0.5))
        const lit = r() < path * 0.55
        const col = lit ? mix(GOLD, WHITE, r() * 0.5) : mix(DEEP, SKY, Math.pow(r(), 2.2))
        put(x, -0.86 + gauss() * 0.004, z, dim(col, lit ? 1 : 0.7 + r() * 0.5), lit ? 1.3 + r() * 1.8 : 1 + r() * 1.3, 0, 1)
      }
      scatter(put, n - water, r, 0.5)
    },
  },
}

/** The random numbers each particle carries for the whole visit (its delay, its twinkle, its drift). */
export function buildSeeds(count: number): Float32Array {
  const r = rng(20061)
  const seeds = new Float32Array(count * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = r()
  return seeds
}

/** Every shape for `count` particles. The stars at the front of each are the same stars. */
export function buildShapes(ids: ShapeId[], count: number): Shape[] {
  const nStars = Math.floor(count * STAR_SHARE)
  const starPos = new Float32Array(nStars * 3)
  const starCol = new Float32Array(nStars * 4)
  {
    const r = rng(7)
    for (let i = 0; i < nStars; i++) {
      starPos[i * 3] = (r() - 0.5) * 11
      starPos[i * 3 + 1] = (r() - 0.5) * 5.2
      starPos[i * 3 + 2] = -3.4 + r() * 3.2
      const tint = r()
      const c: RGB = tint > 0.93 ? GOLD : tint > 0.86 ? PINK : tint > 0.72 ? SKY : tint > 0.4 ? ICE : WHITE
      const big = r()
      const k = 0.3 + r() * 0.55
      starCol[i * 4] = c[0] * k
      starCol[i * 4 + 1] = c[1] * k
      starCol[i * 4 + 2] = c[2] * k
      starCol[i * 4 + 3] = big > 0.985 ? 2.6 + r() * 1.4 : 0.7 + r() * r() * 1.5
    }
  }

  const cache = new Map<ShapeId, Shape>()
  return ids.map((id, order) => {
    const hit = cache.get(id)
    if (hit) return hit
    const { motion, draw } = DRAW[id]
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 4)
    const aux = new Float32Array(count * 2)
    pos.set(starPos)
    col.set(starCol)
    const r = rng(101 + order * 977)
    // Box–Muller, one value at a time
    const gauss = () => Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(TAU * r())
    const n = count - nStars
    // particles are handed out in a shuffled order, so neighbours in the buffer (who share a
    // delay band) aren't neighbours in the shape
    const slots = new Uint32Array(n)
    for (let i = 0; i < n; i++) slots[i] = i
    const shuffle = rng(31)
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(shuffle() * (i + 1))
      const t = slots[i]
      slots[i] = slots[j]
      slots[j] = t
    }
    let k = 0
    const put: Put = (x, y, z, c, size, spin = 0, wave = 0) => {
      if (k >= n) return
      const i = nStars + slots[k++]
      pos[i * 3] = x
      pos[i * 3 + 1] = y
      pos[i * 3 + 2] = z
      col[i * 4] = c[0]
      col[i * 4 + 1] = c[1]
      col[i * 4 + 2] = c[2]
      col[i * 4 + 3] = size
      aux[i * 2] = spin
      aux[i * 2 + 1] = wave
    }
    draw(put, n, r, gauss)
    // anything a shape left over joins the dust
    if (k < n) scatter(put, n - k, r, 0.6)
    const shape: Shape = { pos, col, aux, ...motion }
    cache.set(id, shape)
    return shape
  })
}

