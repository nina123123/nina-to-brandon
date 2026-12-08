import { DOCK_H, MENUBAR_H } from '../../os/store'
import type { Rect } from '../../os/types'
import { ARCADE_FROM, GLOBE_AIR, mapWidgetPlan } from './deskSlots'
import { clamp } from './hooks'

/*
 * Where Nina's arcade (both games, playable right on the desktop) goes beside
 * the globe: in the strip the globe leaves on the right (from ARCADE_FROM wide),
 * halfway down; where that's too tight, standing on the dock's edge left of the
 * Trash, then the other corners. On a short screen a small card that opens the
 * games takes its place. Its box stays clear of the globe's disc (and the arcs
 * over its limb) or the flat map, the icons, the dock and the menu bar, at the
 * biggest scale that fits; where nothing fits it's left out (the games are in
 * the dock too).
 */

/**
 * A widget's full-size box at x, y, scaled about its anchor (`origin`, a CSS transform-origin);
 * seen: where it really shows
 */
export type Slot = { x: number; y: number; scale: number; origin: string; seen: Rect }
export type Decor = {
  arcade: Slot | null
  /** the arcade's small card, only where the arcade doesn't fit */
  mini: Slot | null
}

export type DeskFrame = {
  vw: number
  vh: number
  /** right edge (px) of the icon columns on the left */
  iconsLeft: number
  /** left edge (px) of the icons on the right (Trash), or the viewport width */
  iconsRight: number
  /** false once the globe can't run and the flat map takes its place */
  globe: boolean
}

/** Full-size boxes (keep in sync with each widget's CSS) */
export const ARCADE = { w: 272, h: 392 }
export const MINI = { w: 248, h: 100 }

const GAP = 22
/** Air over the dock, and under the menu bar */
const DOCK_AIR = 10
const TOP_AIR = 18
/** Below this the arcade gets too small to play: try elsewhere, or leave it out */
const MIN_SCALE = 0.8
/** …and on a tall screen it may grow, up to 1.3 (never below 1 on that account) */
const maxScale = (vh: number) => clamp(vh / 790, 1, 1.3)
const STEP = 8
const STEP_S = 0.05

/** The spots round the globe. Each slides away from its edge (8px steps) to find room */
type Spot = 'middle-right' | 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left'
/** The anchor each spot scales the widget about (CSS transform-origin) */
const ORIGIN: Record<Spot, string> = {
  'middle-right': '100% 50%',
  'bottom-right': '100% 100%',
  'top-right': '100% 0',
  'bottom-left': '0 100%',
  'top-left': '0 0',
}

const touches = (a: Rect, b: Rect, pad: number) =>
  a.x < b.x + b.width + pad && a.x + a.width + pad > b.x && a.y < b.y + b.height + pad && a.y + a.height + pad > b.y

/** The biggest scale from `start` down to MIN_SCALE whose box `at(scale)` is clear, in whole steps (adding up 0.05s drifts) */
function biggest(start: number, at: (scale: number) => Rect, clear: (r: Rect) => boolean): { scale: number; seen: Rect } | null {
  for (let k = 0; start - k * STEP_S > MIN_SCALE - STEP_S; k++) {
    const scale = Math.max(MIN_SCALE, start - k * STEP_S)
    const seen = at(scale)
    if (clear(seen)) return { scale, seen }
  }
  return null
}

export function planDecor({ vw, vh, iconsLeft, iconsRight, globe }: DeskFrame): Decor {
  const decor: Decor = { arcade: null, mini: null }
  // narrower, the globe has the whole middle to itself (mapWidgetPlan keeps no strip for the arcade)
  if (vw < ARCADE_FROM) return decor
  const map = mapWidgetPlan(vw, vh, iconsLeft, iconsRight, globe)
  const disc = map?.kind === 'globe' ? { cx: map.rect.x + map.rect.width / 2, cy: map.rect.y + map.rect.height / 2, r: map.rect.width / (2 * GLOBE_AIR) } : null
  const left = iconsLeft + GAP
  const right = Math.min(iconsRight, vw) - GAP
  const top = MENUBAR_H + TOP_AIR
  const bottom = vh - DOCK_H - DOCK_AIR
  const most = maxScale(vh)

  const clear = (r: Rect) => {
    if (r.x < left || r.x + r.width > right || r.y < top || r.y + r.height > bottom) return false
    if (disc) {
      const nx = clamp(disc.cx, r.x, r.x + r.width)
      const ny = clamp(disc.cy, r.y, r.y + r.height)
      return Math.hypot(nx - disc.cx, ny - disc.cy) >= disc.r + Math.max(16, disc.r * 0.1)
    }
    return !map || !touches(r, map.rect, 12)
  }

  /** The first of these spots where a w × h widget fits, sliding away from the spot's edge, at the biggest scale that fits there */
  const place = (size: { w: number; h: number }, spots: Spot[]): Slot | null => {
    for (const spot of spots) {
      const fromRight = spot.endsWith('right')
      const y = (h: number) => (spot.startsWith('top') ? top : spot.startsWith('bottom') ? bottom - h : (top + bottom - h) / 2)
      for (let d = 0; ; d += STEP) {
        const x0 = fromRight ? right - d : left + d
        // slide at most to the middle of the screen
        if (fromRight ? x0 - size.w * MIN_SCALE < Math.max(left, vw / 2) : x0 + size.w * MIN_SCALE > Math.min(right, vw / 2)) break
        const fit = biggest(
          most,
          (s) => {
            const w = size.w * s
            const h = size.h * s
            return { x: fromRight ? x0 - w : x0, y: y(h), width: w, height: h }
          },
          clear,
        )
        if (!fit) continue
        // the full-size box, placed so that scaling it about its anchor lands on `seen`
        const s = fit.seen
        return {
          x: fromRight ? s.x + s.width - size.w : s.x,
          y: s.y + (s.height - size.h) * (spot.startsWith('top') ? 0 : spot.startsWith('bottom') ? 1 : 0.5),
          scale: fit.scale,
          origin: ORIGIN[spot],
          seen: s,
        }
      }
    }
    return null
  }

  decor.arcade = place(ARCADE, ['middle-right', 'bottom-right', 'bottom-left', 'top-right', 'top-left'])
  if (!decor.arcade) decor.mini = place(MINI, ['middle-right', 'bottom-right', 'top-right', 'bottom-left', 'top-left'])
  return decor
}
