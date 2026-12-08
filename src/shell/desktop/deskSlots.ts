import { create } from 'zustand'
import { VIEW_H, VIEW_W } from '../../apps/map/projection'
import { DOCK_H, MENUBAR_H, useWindows } from '../../os/store'
import type { Rect } from '../../os/types'
import { maximizedRect } from './hooks'

/*
 * Where the desktop's wallpaper widgets go: the travel globe (MapWidget) in the
 * free middle, which Nina's arcade beside it (deskDecor.ts) keeps clear of.
 */

const GAP = 28
/** the same air under the menu bar and over the dock, so the globe sits halfway between them */
const EDGE = 18
/** From this wide the globe keeps a strip on the right free for Nina's arcade (deskDecor.ts); the arcade also tucks in beside the round disc */
export const ARCADE_FROM = 1100
const ARCADE_RESERVE = 336

/** The globe's disc (px). Its box is AIR × bigger, for the arcs flying above it (keep in sync with apps/map/globeGeo's AIR) */
const GLOBE_MIN = 300
const GLOBE_MAX = 760
export const GLOBE_AIR = 1.19

/** The flat map: the world's aspect ratio, between these widths */
const MIN_W = 460
const MAX_W = 1100
const ASPECT = VIEW_W / VIEW_H

type MapKind = 'globe' | 'flat'

/** Centres a box of this size in the free middle of the desktop */
function place(a: { left: number; top: number; w: number; h: number }, width: number, height: number): Rect {
  return {
    x: Math.round(a.left + (a.w - width) / 2),
    y: Math.round(a.top + (a.h - height) / 2),
    width: Math.round(width),
    height: Math.round(height),
  }
}

/** Where the widget goes (the globe if a good one fits, else the flat map), or null when neither does */
export function mapWidgetPlan(vw: number, vh: number, iconsLeft: number, iconsRight: number, globe: boolean): { rect: Rect; kind: MapKind } | null {
  const left = iconsLeft + GAP
  const right = Math.min(iconsRight, vw >= ARCADE_FROM ? vw - ARCADE_RESERVE : vw) - GAP
  const top = MENUBAR_H + EDGE
  const area = { left, top, w: right - left, h: vh - DOCK_H - EDGE - top }
  const box = Math.min(area.h, area.w, GLOBE_MAX * GLOBE_AIR)
  // under ~300px the East Asian pins would crowd into a blur: a wide flat map reads better
  if (globe && box / GLOBE_AIR >= GLOBE_MIN) return { rect: place(area, box, box), kind: 'globe' }
  const width = Math.min(area.w, MAX_W, area.h * ASPECT)
  if (width < MIN_W) return null
  return { rect: place(area, width, width / ASPECT), kind: 'flat' }
}

/** True while an open window lies over a good part of `rect` */
export function useCovered(rect: Rect | null) {
  return useWindows((s) => {
    if (!rect) return false
    const area = rect.width * rect.height
    return s.windows.some((w) => {
      if (w.minimized) return false
      const r = w.maximized ? maximizedRect() : w
      const ix = Math.min(r.x + r.width, rect.x + rect.width) - Math.max(r.x, rect.x)
      const iy = Math.min(r.y + r.height, rect.y + rect.height) - Math.max(r.y, rect.y)
      return ix > 0 && iy > 0 && ix * iy > area * 0.35
    })
  })
}

/** Set once the globe can't run here (no WebGL, see DeskMap's onNoGlobe): the flat map takes its place, and the decor round it keeps clear of that */
export const useNoGlobe = create<{ noGlobe: boolean }>()(() => ({ noGlobe: false }))
