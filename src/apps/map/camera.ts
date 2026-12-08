import { VIEW_H, VIEW_W, type Point } from './projection'

/*
 * The map camera: what part of the world (viewBox units) a map of `size`
 * pixels shows. `x, y` is the world point at the centre of the map and `s`
 * the scale in px per unit. Pure functions; WorldMap keeps the live camera
 * in a ref and applies it straight to the DOM (no React render per frame).
 */

export type Cam = { x: number; y: number; s: number }
export type Size = { w: number; h: number }
export type Insets = { top: number; right: number; bottom: number; left: number }

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Scale at which the whole world fits */
export const containScale = ({ w, h }: Size) => Math.min(w / VIEW_W, h / VIEW_H)

/**
 * Closest zoom: about 180 units (~16° of longitude) across the map's longer
 * side, where the simplified coastlines still look good.
 */
export const maxScale = (size: Size) => Math.max(containScale(size) * 1.5, Math.max(size.w, size.h, 1) / 180)

/**
 * Keep the scale in range and the world in view. Along an axis where the
 * world is smaller than the map it sits centred in the area left free by
 * `insets` (e.g. above the phone's row of place cards).
 */
export function clampCam(c: Cam, size: Size, insets: Insets = NO_INSETS): Cam {
  const s = clamp(c.s, containScale(size), maxScale(size))
  const hw = size.w / (2 * s)
  const hh = size.h / (2 * s)
  const ox = (insets.left - insets.right) / 2
  const oy = (insets.top - insets.bottom) / 2
  // keep the world inside the map even after the shift
  const sx = VIEW_W / 2 - clamp(ox / s, -(hw - VIEW_W / 2), hw - VIEW_W / 2)
  const sy = VIEW_H / 2 - clamp(oy / s, -(hh - VIEW_H / 2), hh - VIEW_H / 2)
  return {
    s,
    x: VIEW_W <= hw * 2 ? sx : clamp(c.x, hw, VIEW_W - hw),
    y: VIEW_H <= hh * 2 ? sy : clamp(c.y, hh, VIEW_H - hh),
  }
}

/** world → screen (px from the map's top-left) */
export const toScreen = (p: Point, c: Cam, size: Size): Point => ({
  x: (p.x - c.x) * c.s + size.w / 2,
  y: (p.y - c.y) * c.s + size.h / 2,
})

/** screen → world */
export const toWorld = (p: Point, c: Cam, size: Size): Point => ({
  x: (p.x - size.w / 2) / c.s + c.x,
  y: (p.y - size.h / 2) / c.s + c.y,
})

/** Zoom by `factor`, keeping the world point under `at` (screen px) where it is */
export function zoomAround(c: Cam, factor: number, at: Point, size: Size, insets: Insets = NO_INSETS): Cam {
  const w = toWorld(at, c, size)
  const s = clamp(c.s * factor, containScale(size), maxScale(size))
  return clampCam({ s, x: w.x - (at.x - size.w / 2) / s, y: w.y - (at.y - size.h / 2) / s }, size, insets)
}

/**
 * A camera that frames `points` inside the map minus `insets` (px kept free
 * for overlaid controls), with `pad` (a fraction of their extent) around
 * them and at least `minUnits` of world across the narrower axis.
 */
export function fitCam(
  points: Point[],
  size: Size,
  { pad = 0.22, minUnits = 240, insets = NO_INSETS }: { pad?: number; minUnits?: number; insets?: Insets } = {},
): Cam {
  if (!points.length) return clampCam({ x: VIEW_W / 2, y: VIEW_H / 2, s: 0 }, size, insets)
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys)
  const iw = Math.max(40, size.w - insets.left - insets.right)
  const ih = Math.max(40, size.h - insets.top - insets.bottom)
  const bw = (x1 - x0) * (1 + 2 * pad)
  const bh = (y1 - y0) * (1 + 2 * pad)
  const s = Math.min(bw > 0 ? iw / bw : Infinity, bh > 0 ? ih / bh : Infinity, Math.min(iw, ih) / minUnits)
  // the frame's centre sits at the centre of the free area, not of the whole map
  const ox = (insets.left - insets.right) / 2
  const oy = (insets.top - insets.bottom) / 2
  return clampCam({ s, x: (x0 + x1) / 2 - ox / s, y: (y0 + y1) / 2 - oy / s }, size, insets)
}

/** In-between camera for a flight from a to b (zoom interpolates in log space, so it feels even) */
export function lerpCam(a: Cam, b: Cam, t: number): Cam {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * t),
  }
}

export const sameCam = (a: Cam, b: Cam) =>
  Math.abs(a.x - b.x) < 0.05 && Math.abs(a.y - b.y) < 0.05 && Math.abs(a.s - b.s) / b.s < 1e-4
