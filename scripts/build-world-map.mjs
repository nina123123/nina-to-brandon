#!/usr/bin/env node
/*
 * Builds src/apps/map/world.ts: the pastel world map's land, borders and the
 * outlines of the countries Nina has visited, as compact SVG path strings that
 * are already projected into the map's viewBox.
 *
 *   node scripts/build-world-map.mjs      (Node 22.18+, which can import projection.ts)
 *
 * Tune the detail with SIMPLIFY_PX2=0.45 and MIN_RING_PX2=1 (see below); the
 * defaults keep world.ts around 65 KB (≈ 25 KB gzipped).
 *
 * Source: Natural Earth 1:50m admin-0 countries, via the world-atlas TopoJSON
 * (public domain). Only this script uses world-atlas and topojson-client (dev
 * dependencies); the site ships the generated paths, never the raw data.
 *
 * How it works:
 *  1. decode the TopoJSON arcs to lon/lat;
 *  2. simplify every ARC once (Visvalingam–Whyatt, measured in projected
 *     viewBox units), so land, borders and countries share identical edges and
 *     a country tint lines up with the coast underneath it;
 *  3. cut each ring at the map's edge meridian (CENTER_LON ± 180°) and crop
 *     the poles (Antarctica goes), then project with ../src/apps/map/projection.ts,
 *     the very same code that places the pins at runtime;
 *  4. write the paths in whole viewBox units (VIEW_W is 4000, so a unit is
 *     0.4px on a 1600px-wide map), with relative commands.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as topojson from 'topojson-client'
import {
  CENTER_LON,
  NORTH_LAT,
  PROJECTION_KEY,
  SOUTH_LAT,
  VIEW_H,
  VIEW_W,
  projectRelative,
} from '../src/apps/map/projection.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(root, 'src/apps/map/world.ts')

/** viewBox units per screen pixel when the map is drawn 1600px wide */
const PX = VIEW_W / 1600
/** Visvalingam threshold: drop wiggles smaller than this many px² on a 1600px-wide map */
const SIMPLIFY_AREA = Number(process.env.SIMPLIFY_PX2 ?? 0.45) * PX * PX
/** Drop islands smaller than this many px² on a 1600px-wide map (1 px² ≈ 470 km²) */
const MIN_RING_AREA = Number(process.env.MIN_RING_PX2 ?? 1) * PX * PX
/** Countries Nina has places in, plus Germany for the border pin: [alpha-2, ISO 3166-1 numeric id] */
const COUNTRIES = [
  ['CN', 156],
  ['KR', 410],
  ['JP', 392],
  ['NP', 524],
  ['FR', 250],
  ['GB', 826],
  ['NO', 578],
  ['US', 840],
  ['IT', 380],
  ['ID', 360],
  ['MA', 504],
  ['TR', 792],
  ['AM', 51],
  ['QA', 634],
  ['AU', 36],
  ['NZ', 554],
  ['DE', 276],
]
/** Keep only the polygons of a country whose first point passes, e.g. France without its overseas departments */
const KEEP_PARTS = {
  FR: ([lon, lat]) => lon > -10 && lat > 40,
}

const topology = JSON.parse(readFileSync(resolve(root, 'node_modules/world-atlas/countries-50m.json'), 'utf8'))

// ── 1. decode quantized, delta-encoded arcs to absolute lon/lat ─────────
{
  const { scale, translate } = topology.transform
  topology.arcs = topology.arcs.map((arc) => {
    let x = 0
    let y = 0
    return arc.map(([dx, dy]) => {
      x += dx
      y += dy
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]]
    })
  })
  delete topology.transform
}

/**
 * world-atlas is "stitched": a ring may hop from 179.9° to -179.9° (Russia,
 * Fiji…). This makes a lon/lat run continuous instead, so it may go past ±180.
 */
function unwrap(points) {
  const out = []
  let shift = 0
  for (const [lon, lat] of points) {
    const last = out[out.length - 1]
    if (last) {
      const d = lon + shift - last[0]
      if (d > 180) shift -= 360
      else if (d < -180) shift += 360
    }
    out.push([lon + shift, lat])
  }
  return out
}

// ── 2. simplify each arc once (Visvalingam–Whyatt with a min-heap) ──────
const toView = ([lon, lat]) => projectRelative(lat, lon - CENTER_LON)

function triArea(a, b, c) {
  return Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2
}

function visvalingam(points, threshold) {
  const n = points.length
  if (n <= 3) return points
  const p = unwrap(points).map(toView)
  const prev = Array.from({ length: n }, (_, i) => i - 1)
  const next = Array.from({ length: n }, (_, i) => i + 1)
  const area = new Float64Array(n).fill(Infinity)
  const removed = new Uint8Array(n)
  // binary heap of [area, index]; stale entries are skipped on pop
  const heap = []
  const push = (item) => {
    heap.push(item)
    let i = heap.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (heap[parent][0] <= heap[i][0]) break
      ;[heap[parent], heap[i]] = [heap[i], heap[parent]]
      i = parent
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i], heap[m]]
        i = m
      }
    }
    return top
  }
  for (let i = 1; i < n - 1; i++) {
    area[i] = triArea(p[i - 1], p[i], p[i + 1])
    push([area[i], i])
  }
  let floor = 0
  while (heap.length) {
    const [a, i] = pop()
    if (removed[i] || a !== area[i]) continue
    // a point's effective area is at least that of the points removed before it
    floor = Math.max(floor, a)
    if (floor >= threshold) break
    removed[i] = 1
    const l = prev[i]
    const r = next[i]
    next[l] = r
    prev[r] = l
    for (const j of [l, r]) {
      if (j <= 0 || j >= n - 1) continue
      area[j] = Math.max(triArea(p[prev[j]], p[j], p[next[j]]), floor)
      push([area[j], j])
    }
  }
  return points.filter((_, i) => !removed[i])
}

const rawPoints = topology.arcs.reduce((n, a) => n + a.length, 0)
topology.arcs = topology.arcs.map((arc) => visvalingam(arc, SIMPLIFY_AREA))
const keptPoints = topology.arcs.reduce((n, a) => n + a.length, 0)

// ── 3. cut at the edge meridian, crop the poles, project ────────────────
// Work in [lon relative to CENTER_LON, lat] degrees; the map shows -180…180.

/** Sutherland–Hodgman: clip a ring against one half-plane */
function clipRing(ring, inside, cross) {
  const out = []
  for (let i = 0; i < ring.length; i++) {
    const cur = ring[i]
    const prev = ring[(i + ring.length - 1) % ring.length]
    const curIn = inside(cur)
    const prevIn = inside(prev)
    if (curIn) {
      if (!prevIn) out.push(cross(prev, cur))
      out.push(cur)
    } else if (prevIn) out.push(cross(prev, cur))
  }
  return out
}

const atLon = (lon) => (a, b) => [lon, a[1] + ((b[1] - a[1]) * (lon - a[0])) / (b[0] - a[0])]
const atLat = (lat) => (a, b) => [a[0] + ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]), lat]

function cropPoles(ring) {
  let r = clipRing(ring, (p) => p[1] >= SOUTH_LAT, atLat(SOUTH_LAT))
  if (r.length) r = clipRing(r, (p) => p[1] <= NORTH_LAT, atLat(NORTH_LAT))
  return r
}

/** Points that run along the map edge are densified so they follow its curve */
function followEdge(ring) {
  const out = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    out.push(a)
    if (Math.abs(a[0]) === 180 && a[0] === b[0]) {
      const steps = Math.floor(Math.abs(b[1] - a[1]))
      for (let s = 1; s < steps; s++) out.push([a[0], a[1] + ((b[1] - a[1]) * s) / steps])
    }
  }
  return out
}

/** One lon/lat ring → the projected pieces of it that land on the map */
function cutRing(ring) {
  const rel = unwrap(ring.slice(0, -1)).map(([lon, lat]) => [lon - CENTER_LON, lat])
  let lo = Infinity
  let hi = -Infinity
  for (const [x] of rel) {
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
  }
  const out = []
  // each 360° window of the unwrapped ring is one copy of the map
  for (let k = Math.floor((lo + 180) / 360); k <= Math.floor((hi + 180) / 360); k++) {
    const left = -180 + 360 * k
    const right = 180 + 360 * k
    let piece = clipRing(rel, (p) => p[0] >= left, atLon(left))
    if (piece.length) piece = clipRing(piece, (p) => p[0] <= right, atLon(right))
    piece = cropPoles(piece.map(([x, y]) => [x - 360 * k, y]))
    if (piece.length >= 3) out.push(followEdge(piece).map(([x, y]) => projectRelative(y, x)))
  }
  return out
}

const ringArea = (pts) => {
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    s += a.x * b.y - b.x * a.y
  }
  return s / 2
}

// ── 4. compact path encoding: whole viewBox units, relative after the first point ─
const q = Math.round
function join(nums) {
  let out = ''
  for (const n of nums) out += out && n >= 0 ? ` ${n}` : `${n}`
  return out
}

function encodeRing(points, close) {
  const pts = []
  for (const p of points) {
    const x = q(p.x)
    const y = q(p.y)
    const last = pts[pts.length - 1]
    if (!last || last[0] !== x || last[1] !== y) pts.push([x, y])
  }
  if (close && pts.length > 1) {
    const [fx, fy] = pts[0]
    const [lx, ly] = pts[pts.length - 1]
    if (fx === lx && fy === ly) pts.pop()
  }
  if (pts.length < (close ? 3 : 2)) return ''
  let d = `M${join(pts[0])}`
  const rel = []
  for (let i = 1; i < pts.length; i++) rel.push(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  d += `l${join(rel)}`
  return close ? `${d}z` : d
}

function polygonsToPath(geometry, keep = () => true) {
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : []
  let d = ''
  let rings = 0
  for (const polygon of polygons) {
    if (!keep(polygon[0][0])) continue
    for (const ring of polygon) {
      for (const pts of cutRing(ring)) {
        if (Math.abs(ringArea(pts)) < MIN_RING_AREA) continue
        const s = encodeRing(pts, true)
        if (s) {
          d += s
          rings++
        }
      }
    }
  }
  return { d, rings }
}

/** Border lines: split where they cross the map edge, crop the poles */
function linesToPath(geometry) {
  const wrap = (x) => ((((x + 180) % 360) + 360) % 360) - 180
  let d = ''
  for (const line of geometry.coordinates) {
    let run = []
    const flush = () => {
      const kept = run.filter((p) => p[1] >= SOUTH_LAT && p[1] <= NORTH_LAT)
      if (kept.length >= 2) d += encodeRing(kept.map(([x, y]) => projectRelative(y, x)), false)
      run = []
    }
    for (const [lon, lat] of unwrap(line)) {
      const x = wrap(lon - CENTER_LON)
      const last = run[run.length - 1]
      if (last && Math.abs(x - last[0]) > 180) flush()
      run.push([x, lat])
    }
    flush()
  }
  return d
}

const land = polygonsToPath(topojson.merge(topology, topology.objects.land.geometries))
const borders = linesToPath(topojson.mesh(topology, topology.objects.countries, (a, b) => a !== b))
const countries = {}
for (const [code, id] of COUNTRIES) {
  const g = topology.objects.countries.geometries.find((geo) => Number(geo.id) === id)
  if (!g) throw new Error(`country ${code} (${id}) not found`)
  countries[code] = polygonsToPath(topojson.feature(topology, g).geometry, KEEP_PARTS[code]).d
}

// ── write the module ─────────────────────────────────────────────────────
const order = COUNTRIES.map(([code]) => code)
const src = `/*
 * GENERATED by scripts/build-world-map.mjs. Don't edit by hand: change the
 * script or src/apps/map/projection.ts, then run \`node scripts/build-world-map.mjs\`.
 *
 * Land and borders from Natural Earth 1:50m (public domain) via world-atlas,
 * pre-projected (Equal Earth, see ./projection.ts) into viewBox units and
 * simplified for a ~1600px-wide map. Antarctica is cropped.
 *
 * Every shape shares the same simplified edges, so a country tint sits exactly
 * on the land under it. Paths are meant for fill-rule="nonzero".
 */

/** The projection settings these paths were built for; must equal projection.ts's PROJECTION_KEY */
export const BUILT_FOR = '${PROJECTION_KEY}'

export const VIEW_W = ${VIEW_W}
export const VIEW_H = ${VIEW_H}
export const VIEWBOX = '0 0 ${VIEW_W} ${VIEW_H}'

/** Every landmass and island (one path) */
export const LAND =
  '${land.d}'

/** Land borders between countries (open lines; stroke them, don't fill) */
export const BORDERS =
  '${borders}'

/** ISO 3166-1 alpha-2 codes that have an outline in COUNTRY_SHAPES */
export type CountryCode = ${order.map((c) => `'${c}'`).join(' | ')}

/**
 * Outlines of the countries Nina has places in (+ Germany, for the border pin),
 * for the country filter's tint. France is metropolitan France + Corsica.
 */
export const COUNTRY_SHAPES: Record<CountryCode, string> = {
${order.map((c) => `  ${c}:\n    '${countries[c]}',`).join('\n')}
}
`
writeFileSync(OUT, src)

const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(1)} KB`
console.log(`arcs: ${rawPoints} → ${keptPoints} points (Visvalingam ≥ ${(SIMPLIFY_AREA / PX / PX).toFixed(2)} px² at 1600px)`)
console.log(`land: ${land.rings} rings, ${kb(land.d)} · borders: ${kb(borders)}`)
console.log(`countries: ${order.map((c) => `${c} ${kb(countries[c])}`).join(', ')}`)
console.log(`wrote ${OUT} (${kb(src)}), viewBox 0 0 ${VIEW_W} ${VIEW_H}, ${PROJECTION_KEY}`)
