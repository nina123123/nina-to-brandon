import { ARCS, HOME_LINK, PINS, TINTED, type Arc } from './mapData'
import { VIEW_H, VIEW_W } from './projection'
import { COUNTRY_SHAPES, LAND } from './world'

/*
 * The desktop globe's geometry (no React, no WebGL): where things are on the
 * sphere, how the sphere is turned, and the land as a texture.
 *
 * Globe space: a unit sphere, y = north pole, z = (0°, 0°) and x = (0°, 90°E).
 * View space: x right, y up, z towards the viewer; the globe is drawn with an
 * orthographic camera, so a view-space point p lands at centre + R·(p.x, −p.y)
 * on screen (CSS px, y down) and is on the visible side while p.z > 0.
 *
 * The land isn't re-projected: the shader runs the map's Equal Earth
 * projection (projection.ts's EQUAL_EARTH) per pixel and samples the very same
 * pre-projected shapes the flat map draws (world.ts), rasterised once into a
 * texture here.
 */

export type Vec3 = [number, number, number]

const RAD = Math.PI / 180

/** lat/lon in degrees → unit vector in globe space */
function toVec(lat: number, lon: number): Vec3 {
  const c = Math.cos(lat * RAD)
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)]
}

/** How the globe is turned: `lon` faces the viewer, and the view looks down from `tilt`° north */
export type Pose = { lon: number; tilt: number }

/**
 * Rotation globe → view as a row-major 3×3 (rotate by −lon around the pole,
 * then tip the north towards the viewer by `tilt`). Its transpose turns view
 * vectors back into globe space: upload it to GLSL as-is (column-major) and
 * the shader gets exactly that inverse.
 */
export function viewMatrix({ lon, tilt }: Pose, out = new Float32Array(9)): Float32Array {
  const sa = Math.sin(-lon * RAD)
  const ca = Math.cos(-lon * RAD)
  const sb = Math.sin(tilt * RAD)
  const cb = Math.cos(tilt * RAD)
  out[0] = ca
  out[1] = 0
  out[2] = sa
  out[3] = sb * sa
  out[4] = cb
  out[5] = -sb * ca
  out[6] = -cb * sa
  out[7] = sb
  out[8] = cb * ca
  return out
}

/** Globe-space point → view space (m from viewMatrix) */
export function rotate(m: Float32Array, x: number, y: number, z: number, out: Vec3): Vec3 {
  out[0] = m[0] * x + m[1] * y + m[2] * z
  out[1] = m[3] * x + m[4] * y + m[5] * z
  out[2] = m[6] * x + m[7] * y + m[8] * z
  return out
}

/** Shortest signed turn (degrees) from longitude a to b */
export const lonDelta = (a: number, b: number) => ((((b - a + 180) % 360) + 360) % 360) - 180

/* ── pins & arcs on the sphere ────────────────────────────────────── */

/** Every pin as a globe-space unit vector (same order as PINS) */
export const PIN_VECS: Vec3[] = PINS.map((pin) => toVec(pin.place.lat, pin.place.lon))

type GlobeArc = {
  id: string
  /** id of the home it flies from */
  from: string
  /** the dotted home ↔ home thread */
  link: boolean
  /** samples along the great circle, xyz per point in globe space (on the unit sphere) */
  pts: Float32Array
  /** how high each sample flies above the surface (globe radii): highest mid-route */
  lift: Float32Array
  /** 0 → 1 along the route at each sample */
  t: Float32Array
  /** flight order in the reveal (longest first, like the flat map) */
  order: number
}

/**
 * A great circle from a to b, with a bow off the surface (highest mid-route,
 * longer flights fly higher), like an airline's route map. The bow is kept
 * apart from the track: the renderer lowers it where a route goes over the
 * horizon, so a flight to the far side hugs the globe instead of looping off
 * into space.
 */
function lifted(a: Vec3, b: Vec3, height: number): Pick<GlobeArc, 'pts' | 'lift' | 't'> {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
  const omega = Math.acos(dot)
  const sin = Math.sin(omega)
  const steps = Math.round(Math.min(56, Math.max(10, omega / RAD / 2.2)))
  const pts = new Float32Array((steps + 1) * 3)
  const lift = new Float32Array(steps + 1)
  const t = new Float32Array(steps + 1)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const k1 = sin < 1e-6 ? 1 - u : Math.sin((1 - u) * omega) / sin
    const k2 = sin < 1e-6 ? u : Math.sin(u * omega) / sin
    const x = k1 * a[0] + k2 * b[0]
    const y = k1 * a[1] + k2 * b[1]
    const z = k1 * a[2] + k2 * b[2]
    const len = Math.hypot(x, y, z) || 1
    pts[i * 3] = x / len
    pts[i * 3 + 1] = y / len
    pts[i * 3 + 2] = z / len
    lift[i] = height * Math.sin(Math.PI * u)
    t[i] = u
  }
  return { pts, lift, t }
}

/** The highest an arc gets (in globe radii) */
const MAX_LIFT = 0.15

/**
 * The globe's square box is AIR × its disc (radius 1), so arcs flying above the
 * limb and their glow fit; the aura fades out before its edge. Keep in sync
 * with GLOBE_AIR in shell/desktop/deskSlots.ts.
 */
export const AIR = 1 + MAX_LIFT + 0.04

/** How high a route bows (in globe radii): short hops a little, long hauls up to MAX_LIFT */
const liftFor = (a: Vec3, b: Vec3) => {
  const omega = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])))
  return Math.min(MAX_LIFT, 0.03 + omega * 0.09)
}

function globeArc(arc: Arc, order: number, link = false): GlobeArc {
  const a = toVec(arc.from.lat, arc.from.lon)
  const b = toVec(arc.place.lat, arc.place.lon)
  return { id: arc.id, from: arc.from.id, link, order, ...lifted(a, b, link ? 0.07 : liftFor(a, b)) }
}

/** Nina's flights (one per visited place, from the nearer home) and, first, the 🔗 between her homes */
export const GLOBE_ARCS: GlobeArc[] = [
  ...(HOME_LINK ? [globeArc(HOME_LINK, 0, true)] : []),
  ...ARCS.map((arc, i) => globeArc(arc, i)),
]

/* ── land texture ─────────────────────────────────────────────────── */

const isShape = (c: string): c is keyof typeof COUNTRY_SHAPES => c in COUNTRY_SHAPES

/**
 * Rasterises world.ts into one power-of-two canvas (WebGL 1 needs that for
 * mipmaps), packed into a single grey channel: ocean 0, land ½, the countries
 * Nina has places in 1 (globeGL.ts unpacks it). Opaque, so it uploads as a
 * one-byte-per-texel texture without premultiplied-alpha surprises. The Equal
 * Earth viewBox is stretched to fill it (the shader samples in viewBox fractions).
 */
export function rasterizeLand(width: number): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width / 2
  const g = canvas.getContext('2d', { alpha: false })
  if (!g) return null
  g.fillStyle = '#000'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0)
  g.fillStyle = '#808080'
  g.fill(new Path2D(LAND))
  g.fillStyle = '#fff'
  for (const c of TINTED) if (isShape(c)) g.fill(new Path2D(COUNTRY_SHAPES[c]))
  return canvas
}
