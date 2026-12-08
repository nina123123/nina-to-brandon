import { countryOf, homes, places } from '../content/places'
import type { Place } from '../content/types'
import { project, projectRelative, relativeLon, type LatLon, type Point } from './projection'

/*
 * Everything the map draws, derived once from content/places.ts: where each
 * pin sits (in viewBox units) and, when places.ts marks any home, the flight
 * arc that links it to the nearer one 🔗. Pure data, no React.
 */

export type Pin = {
  place: Place
  /** true position in viewBox units */
  p: Point
  home: boolean
}

export const PINS: Pin[] = places.map((place) => ({
  place,
  p: project(place.lat, place.lon),
  home: place.kind === 'home',
}))

export const pinIndex = new Map(PINS.map((pin, i) => [pin.place.id, i]))

/* ── arcs ─────────────────────────────────────────────────────────── */

const RAD = Math.PI / 180

const vec = ({ lat, lon }: LatLon) => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
]

/** Angle between two places on the globe, in radians */
function gcAngle(a: LatLon, b: LatLon) {
  const va = vec(a)
  const vb = vec(b)
  return Math.acos(Math.min(1, Math.max(-1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2])))
}

/**
 * The great circle a → b (the way planes fly), sampled in viewBox units. A
 * route that is shorter across the Pacific leaves the map at one edge and
 * comes back at the other: then it is two pieces (same maths as routePath).
 */
function greatCircle(a: LatLon, b: LatLon, steps: number): Point[][] {
  const va = vec(a)
  const vb = vec(b)
  const omega = gcAngle(a, b)
  const sin = Math.sin(omega)
  if (sin < 1e-9) return [[project(a.lat, a.lon), project(b.lat, b.lon)]]
  const pieces: Point[][] = [[]]
  let prev: { rel: number; lat: number } | null = null
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const k1 = Math.sin((1 - t) * omega) / sin
    const k2 = Math.sin(t * omega) / sin
    const [x, y, z] = [0, 1, 2].map((j) => k1 * va[j] + k2 * vb[j])
    const lat = Math.atan2(z, Math.hypot(x, y)) / RAD
    const rel = relativeLon(Math.atan2(y, x) / RAD)
    if (prev && Math.abs(rel - prev.rel) > 180) {
      const edge = prev.rel > 0 ? 180 : -180
      const past = rel + 2 * edge
      const edgeLat = prev.lat + ((lat - prev.lat) * (edge - prev.rel)) / (past - prev.rel)
      pieces[pieces.length - 1].push(projectRelative(edgeLat, edge))
      pieces.push([projectRelative(edgeLat, -edge)])
    }
    pieces[pieces.length - 1].push(projectRelative(lat, rel))
    prev = { rel, lat }
  }
  return pieces
}

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

/**
 * Lifts a one-piece route into a gentle bow (planes look happier when they
 * arc), more for short hops, which are nearly straight on their own.
 */
function lift(points: Point[], amount: number, cap: number): Point[] {
  const a = points[0]
  const b = points[points.length - 1]
  const len = dist(a, b) || 1
  let nx = -(b.y - a.y) / len
  let ny = (b.x - a.x) / len
  if (ny > 0 || (ny === 0 && nx > 0)) {
    nx = -nx
    ny = -ny
  }
  const h = Math.min(len * amount, cap)
  const n = points.length - 1
  return points.map((p, i) => {
    const k = Math.sin((Math.PI * i) / n) * h
    return { x: p.x + nx * k, y: p.y + ny * k }
  })
}

const r1 = (n: number) => Math.round(n * 10) / 10

export type ArcPiece = {
  pts: Point[]
  /** cumulative length at each point (viewBox units, from the start of the whole arc) */
  at: number[]
  d: string
  /** where this piece starts / ends along the whole arc (0–1), for its colour */
  f0: number
  f1: number
}

export type Arc = {
  id: string
  /** the visited place (or the second home for the home ↔ home link) */
  place: Place
  /** the home it flies from */
  from: Place
  pieces: ArcPiece[]
  len: number
  /** true when the route crosses the map's edge (the Pacific) */
  wraps: boolean
}

function buildArc(id: string, from: Place, to: Place, amount = 0.24, cap = 70): Arc {
  const angle = gcAngle(from, to)
  const steps = Math.round(Math.min(160, Math.max(24, (angle / RAD) * 1.6)))
  let raw = greatCircle(from, to, steps)
  if (raw.length === 1) raw = [lift(raw[0], amount, cap)]
  let run = 0
  const pieces = raw.map((pts) => {
    const at = pts.map((p, i) => (run += i ? dist(pts[i - 1], p) : 0))
    return { pts, at, d: pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join(''), f0: 0, f1: 0 }
  })
  const len = run || 1
  for (const piece of pieces) {
    piece.f0 = piece.at[0] / len
    piece.f1 = piece.at[piece.at.length - 1] / len
  }
  return { id, place: to, from, pieces, len, wraps: pieces.length > 1 }
}

/** The home a place is closest to (as the plane flies) */
export function nearestHome(place: Place): Place {
  let best = homes[0]
  let bestA = Infinity
  for (const h of homes) {
    const a = gcAngle(h, place)
    if (a < bestA) {
      bestA = a
      best = h
    }
  }
  return best
}

/**
 * One arc per visited place, from its nearest home; long routes first so short
 * ones draw on top. None when no place is marked as a home (as here: a flight
 * from home would say where home is).
 */
export const ARCS: Arc[] = homes.length
  ? places
      .filter((p) => p.kind !== 'home')
      .map((p) => buildArc(p.id, nearestHome(p), p))
      .sort((a, b) => b.len - a.len)
  : []

/** The two homes, linked 🔗 (a bigger bow so it reads as its own thing) */
export const HOME_LINK: Arc | null = homes.length >= 2 ? buildArc('home-link', homes[0], homes[1], 0.42, 140) : null

/** Point and direction at distance `s` along an arc (for the little paper plane) */
export function pointAlong(arc: Arc, s: number): { p: Point; angle: number; piece: number; edge: number } {
  const target = Math.min(Math.max(s, 0), arc.len)
  for (let k = 0; k < arc.pieces.length; k++) {
    const { pts, at } = arc.pieces[k]
    const end = at[at.length - 1]
    if (target > end && k < arc.pieces.length - 1) continue
    let i = 1
    while (i < at.length - 1 && at[i] < target) i++
    const span = at[i] - at[i - 1] || 1
    const u = Math.min(1, Math.max(0, (target - at[i - 1]) / span))
    const a = pts[i - 1]
    const b = pts[i]
    // distance to the nearest map-edge cut (so the plane can fade out and back in there)
    const edge = Math.min(k > 0 ? target - at[0] : Infinity, k < arc.pieces.length - 1 ? end - target : Infinity)
    return {
      p: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u },
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      piece: k,
      edge,
    }
  }
  const last = arc.pieces[arc.pieces.length - 1].pts
  return { p: last[last.length - 1], angle: 0, piece: arc.pieces.length - 1, edge: Infinity }
}

/* ── countries ────────────────────────────────────────────────────── */

/** Is this place part of the country chip `code` (a border pin belongs to both sides) */
export const inCountry = (place: Place, code: string | null) => !code || place.countryCodes.includes(code)

/** Points of a country's places (all places when code is null), for zooming to them */
export const pointsOf = (code: string | null) => PINS.filter((pin) => inCountry(pin.place, code)).map((pin) => pin.p)

/**
 * Homes plus every place whose flight from home stays on the map (i.e. not
 * across the Pacific edge): what a tall, narrow map frames first, so Europe to
 * Japan fills a phone instead of the whole world shrinking into a thin band.
 */
export const NEAR_POINTS = PINS.filter((pin) => pin.home || !ARCS.some((a) => a.id === pin.place.id && a.wraps)).map((pin) => pin.p)

/** Country codes that get a soft tint on the map (every country with a place, incl. border-only ones) */
export const TINTED = [...new Set(places.flatMap((p) => p.countryCodes))]

/** Pastel pairs for the generated "greetings from" side of a postcard, per country */
export const COUNTRY_COLORS: Record<string, [string, string]> = {
  CN: ['#ffb4a6', '#ffe39a'],
  KR: ['#bcd5ff', '#ffc4d0'],
  JP: ['#ffd0dc', '#fff0e8'],
  NP: ['#ffb9b2', '#c8cdfb'],
  FR: ['#c6d3ff', '#ffc9c3'],
  GB: ['#c9d2ff', '#ffd2d8'],
  NO: ['#ffc4bd', '#cfe0ff'],
  US: ['#cdd8ff', '#ffd0ca'],
  IT: ['#c4ecd4', '#ffc9c3'],
  ID: ['#ffc4bd', '#fff0e8'],
  MA: ['#ffb3a7', '#a8dcc0'],
  AU: ['#c6d3ff', '#ffe39a'],
  NZ: ['#c9d2ff', '#ffc4cd'],
  DE: ['#ffe39a', '#ffc4bd'],
}

export const colorsOf = (place: Place): [string, string] => COUNTRY_COLORS[countryOf(place)] ?? ['#e6dcff', '#ffd9c7']

/** What a screen reader hears for a pin */
export const pinLabel = (place: Place) => `${place.name}, ${place.country}${place.kind === 'home' ? ', home' : ''}`

/** "36.07°N · 120.38°E" */
export function coordsOf(place: Place) {
  const lat = `${Math.abs(place.lat).toFixed(2)}°${place.lat >= 0 ? 'N' : 'S'}`
  const lon = `${Math.abs(place.lon).toFixed(2)}°${place.lon >= 0 ? 'E' : 'W'}`
  return `${lat} · ${lon}`
}

/** The flags a place shows on its tooltip and postcard: its countries', unless it has none */
export const flagsOf = (place: Place) => (place.noFlag ? [] : place.countryCodes)

/** "你好！" / "Bonjour!" (CJK scripts take the full-width mark) */
export const exclaim = (text: string, lang: string) => `${text}${/^(zh|ja|yue)/.test(lang) ? '！' : '!'}`
