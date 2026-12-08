/*
 * The map's projection: Equal Earth (Šavrič, Patterson & Jenny, 2018), an
 * equal-area projection with soft rounded sides, written out by hand so it
 * costs a few hundred bytes instead of a mapping library.
 *
 * ONE source of truth: the pins are projected here at runtime, and the land
 * shapes in ./world.ts were pre-projected by scripts/build-world-map.mjs,
 * which imports THIS file. So a pin and the coast under it always agree.
 * The desktop globe runs the same forward projection in its shader (globeGL.ts
 * builds it from EQUAL_EARTH below) to sample world.ts.
 *
 * ⚠️ After changing any constant below, run `node scripts/build-world-map.mjs`
 * so world.ts moves with the pins (world.ts records the PROJECTION_KEY it was
 * built for; compare them with `world.BUILT_FOR === PROJECTION_KEY`).
 *
 * Units: everything is in viewBox units, `0 0 VIEW_W VIEW_H`, y pointing down.
 */

export type Point = { x: number; y: number }

/** Meridian at the centre of the map. 10°E balances Nina's spread: Europe in
 * the middle, California and Japan equally far from the left and right edges,
 * which split the Pacific at 170°W (only a sliver of Chukotka and a few tiny
 * islands are cut). Routes home → California cross that edge (see routePath). */
export const CENTER_LON = 10
/** Northern edge (keeps all of Greenland and the Arctic islands) */
export const NORTH_LAT = 84
/** Southern edge: Antarctica is cropped, Cape Horn (−56°) still fits */
export const SOUTH_LAT = -57
/** Width of the viewBox; the height follows from the projection. It is large
 * so world.ts can store whole numbers: 1 unit is 0.4px on a 1600px-wide map. */
export const VIEW_W = 4000

const A1 = 1.340264
const A2 = -0.081106
const A3 = 0.000893
const A4 = 0.003796
const M = Math.sqrt(3) / 2
const RAD = Math.PI / 180

/** Equal Earth in its own units: λ, φ in radians → x east, y north. */
function equalEarth(lambda: number, phi: number): [number, number] {
  const theta = Math.asin(M * Math.sin(phi))
  const t2 = theta * theta
  const t6 = t2 * t2 * t2
  const x = (lambda * Math.cos(theta)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)))
  const y = theta * (A1 + A2 * t2 + t6 * (A3 + A4 * t2))
  return [x, y]
}

const HALF_W = equalEarth(Math.PI, 0)[0]
const TOP = equalEarth(0, NORTH_LAT * RAD)[1]
const BOTTOM = equalEarth(0, SOUTH_LAT * RAD)[1]
const K = VIEW_W / (2 * HALF_W)

/** Height of the viewBox (≈ 1739 for VIEW_W 4000) */
export const VIEW_H = Math.round((TOP - BOTTOM) * K)

/**
 * The raw projection's coefficients and frame, for the desktop globe: it runs
 * this same projection on the GPU to find the land under each pixel
 * (globeGL.ts writes these into its shader, so the two can't drift).
 * viewBox x = (x + HALF_W)·K, y = (TOP − y)·K, x and y in Equal Earth units.
 */
export const EQUAL_EARTH = { A1, A2, A3, A4, M, HALF_W, TOP, K } as const
export const VIEWBOX = `0 0 ${VIEW_W} ${VIEW_H}`
/** Identifies the projection settings; world.ts stores the key it was built for */
export const PROJECTION_KEY = `equal-earth/c${CENTER_LON}/n${NORTH_LAT}/s${SOUTH_LAT}/w${VIEW_W}`

/** Longitude relative to the centre meridian, wrapped into [-180, 180) */
export function relativeLon(lon: number): number {
  return ((((lon - CENTER_LON + 180) % 360) + 360) % 360) - 180
}

/**
 * Projects a longitude that is ALREADY relative to CENTER_LON, without
 * wrapping. Values beyond ±180 keep going off the map edge, which is what the
 * world-map generator needs while it simplifies and cuts shapes.
 */
export function projectRelative(lat: number, relLon: number): Point {
  const [x, y] = equalEarth(relLon * RAD, lat * RAD)
  return { x: (x + HALF_W) * K, y: (TOP - y) * K }
}

/** lat/lon in degrees → map position in viewBox units */
export function project(lat: number, lon: number): Point {
  return projectRelative(lat, relativeLon(lon))
}

/** "x y" in whole viewBox units (1 unit is 0.4px on a 1600px-wide map) */
const pt = (p: Point) => `${Math.round(p.x)} ${Math.round(p.y)}`

function polyline(points: Point[]): string {
  return points.map((p, i) => `${i ? 'L' : 'M'}${pt(p)}`).join('')
}

/**
 * The map's rounded outline (the whole globe, flat top and bottom where the
 * poles are cropped). Fill it with the ocean gradient, or use it as a clipPath.
 */
export function outlinePath(step = 2): string {
  const east: Point[] = []
  const west: Point[] = []
  for (let lat = SOUTH_LAT; lat <= NORTH_LAT; lat += step) {
    east.push(projectRelative(lat, 180))
    west.push(projectRelative(lat, -180))
  }
  east.push(projectRelative(NORTH_LAT, 180))
  west.push(projectRelative(NORTH_LAT, -180))
  return `${polyline([...east, ...west.reverse()])}Z`
}

/** Faint latitude / longitude lines every `every` degrees, as one path */
export function graticulePath(every = 30): string {
  const lines: string[] = []
  for (let lon = -180 + every; lon < 180; lon += every) {
    const meridian: Point[] = []
    for (let lat = SOUTH_LAT; lat <= NORTH_LAT; lat += 2) meridian.push(projectRelative(lat, lon))
    meridian.push(projectRelative(NORTH_LAT, lon))
    lines.push(polyline(meridian))
  }
  for (let lat = 0; lat <= NORTH_LAT; lat += every) {
    for (const sign of lat === 0 ? [1] : [1, -1]) {
      const l = lat * sign
      if (l < SOUTH_LAT) continue
      lines.push(polyline([projectRelative(l, -180), projectRelative(l, 180)]))
    }
  }
  return lines.join('')
}

export type LatLon = { lat: number; lon: number }

/**
 * The great-circle route between two places (the way planes fly), as an SVG
 * path in viewBox units. On this map it bows gently towards the pole. A route
 * that is shorter across the Pacific (Qingdao → San Francisco) leaves the map
 * at the right edge and comes back in at the left: two subpaths in one `d`.
 */
export function routePath(a: LatLon, b: LatLon, steps = 64): string {
  const vec = ({ lat, lon }: LatLon) => [
    Math.cos(lat * RAD) * Math.cos(lon * RAD),
    Math.cos(lat * RAD) * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
  ]
  const va = vec(a)
  const vb = vec(b)
  const omega = Math.acos(Math.min(1, Math.max(-1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2])))
  const sin = Math.sin(omega)
  if (sin < 1e-9) return `M${pt(project(a.lat, a.lon))}L${pt(project(b.lat, b.lon))}`
  let d = ''
  let prev: { rel: number; lat: number } | null = null
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const k1 = Math.sin((1 - t) * omega) / sin
    const k2 = Math.sin(t * omega) / sin
    const [x, y, z] = [0, 1, 2].map((j) => k1 * va[j] + k2 * vb[j])
    const lat = Math.atan2(z, Math.hypot(x, y)) / RAD
    const rel = relativeLon(Math.atan2(y, x) / RAD)
    if (!prev) d += `M${pt(projectRelative(lat, rel))}`
    else if (Math.abs(rel - prev.rel) > 180) {
      // crossing the map edge: finish this side at the edge, start again on the other
      const edge = prev.rel > 0 ? 180 : -180
      const past = rel + 2 * edge
      const edgeLat = prev.lat + ((lat - prev.lat) * (edge - prev.rel)) / (past - prev.rel)
      d += `L${pt(projectRelative(edgeLat, edge))}M${pt(projectRelative(edgeLat, -edge))}`
      d += `L${pt(projectRelative(lat, rel))}`
    } else d += `L${pt(projectRelative(lat, rel))}`
    prev = { rel, lat }
  }
  return d
}

/**
 * A stylised flight arc from `a` to `b` (viewBox points): a quadratic curve
 * that bows towards the top of the map by `lift` × the distance between them.
 * It never wraps around the map edge (see routePath for real routes).
 * Returns the path and its control point (handy for placing a little plane).
 */
export function flightArc(a: Point, b: Point, lift = 0.22): { d: string; control: Point } {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  // unit normal, flipped so the arc always bulges upwards
  let nx = -dy / len
  let ny = dx / len
  if (ny > 0) {
    nx = -nx
    ny = -ny
  }
  const control = { x: mx + nx * len * lift, y: my + ny * len * lift }
  return { d: `M${pt(a)}Q${pt(control)} ${pt(b)}`, control }
}

export type ViewRect = { x: number; y: number; width: number; height: number }

/**
 * A view (in viewBox units) with the given aspect ratio (width / height) that
 * frames `points`: their bounding box plus `pad` (a fraction of its size) on
 * every side, at least `minWidth` wide, and kept inside the map. Use it to
 * zoom to one country's places, as the SVG's viewBox or as a transform.
 * The default minWidth (200 units, about 18° of longitude) is about as close
 * as the simplified coastlines still look good.
 */
export function fitView(
  points: Point[],
  aspect: number,
  { pad = 0.3, minWidth = VIEW_W / 20 }: { pad?: number; minWidth?: number } = {},
): ViewRect {
  if (!points.length) return { x: 0, y: 0, width: VIEW_W, height: VIEW_H }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys)
  const wanted = Math.max((x1 - x0) * (1 + 2 * pad), (y1 - y0) * (1 + 2 * pad) * aspect, minWidth)
  const width = Math.min(wanted, VIEW_W, VIEW_H * aspect)
  const height = width / aspect
  const clamp = (v: number, hi: number) => Math.min(Math.max(v, 0), Math.max(hi, 0))
  return {
    x: clamp((x0 + x1) / 2 - width / 2, VIEW_W - width),
    y: clamp((y0 + y1) / 2 - height / 2, VIEW_H - height),
    width,
    height,
  }
}

/**
 * Nudges points apart until no two are closer than `gap` viewBox units,
 * moving each as little as it can (same order in, same order out). At world
 * zoom some of Nina's places nearly overlap (Strasbourg and the border pin are
 * 1 unit apart, Kobe and Osaka 3, Suzhou and Changshu 4), so spread the pins
 * before drawing them small, and draw them at their true spots when zoomed in.
 *
 * `weights` (0…1 per point, optional) scale the gap a pair keeps to the
 * smaller of their two weights: a point that's fading in (the globe's pins
 * coming round the edge) makes room gradually instead of all at once.
 */
export function spreadPoints(points: Point[], gap: number, weights?: readonly number[], rounds = 60): Point[] {
  const out = points.map((p) => ({ x: p.x, y: p.y }))
  for (let round = 0; round < rounds; round++) {
    let moved = false
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const g = weights ? gap * Math.min(weights[i] ?? 1, weights[j] ?? 1) : gap
        let dx = out[j].x - out[i].x
        let dy = out[j].y - out[i].y
        let d = Math.hypot(dx, dy)
        if (d >= g) continue
        if (d < 1e-6) {
          // same spot: split along a fixed direction per pair, so it's stable
          const angle = (i * 7 + j * 13) * 2.399963
          dx = Math.cos(angle)
          dy = Math.sin(angle)
          d = 1
        }
        const push = (g - d) / 2 / d
        out[i].x -= dx * push
        out[i].y -= dy * push
        out[j].x += dx * push
        out[j].y += dy * push
        moved = true
      }
    }
    if (!moved) break
  }
  return out
}
