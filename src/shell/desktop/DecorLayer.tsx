import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useWindows } from '../../os/store'
import type { Rect } from '../../os/types'
import { ARCADE, MINI, planDecor, type Slot } from './deskDecor'
import { useNoGlobe } from './deskSlots'
import { maximizedRect } from './hooks'
import { useDeskShown } from './intro'
import { Quiet } from './Quiet'

/*
 * Nina's arcade beside the globe: Hoops and Flags, playable right there (on a
 * short screen, a small card that opens them). deskDecor.ts works out where it
 * goes (or that it's left out); this lays out its slot and loads it lazily
 * once the desktop is in (after the welcome card's moment, intro.ts). It's
 * painted under the icons and every window. It first shows once no window
 * touches its spot (so the welcome card doesn't open over a half-hidden one),
 * and the games hold still while a window is in front (see DeskArcade).
 */

const DeskArcade = lazy(() => import('./DeskArcade'))
const DeskArcadeMini = lazy(() => import('./DeskArcadeMini'))
const warm = () => Promise.all([import('./DeskArcade'), import('./DeskArcadeMini')])

/** Slots that have shown this visit: a resize that drops and brings one back doesn't wait again */
const revealed = new Set<string>()

/** True while any open window overlaps `rect` at all */
function useTouched(rect: Rect) {
  return useWindows((s) =>
    s.windows.some((w) => {
      if (w.minimized) return false
      const r = w.maximized ? maximizedRect() : w
      return r.x < rect.x + rect.width && r.x + r.width > rect.x && r.y < rect.y + rect.height && r.y + r.height > rect.y
    }),
  )
}

/** The widget's slot: its full-size box, scaled about its anchor */
function DecorSlot({ slot, w, h, className, children }: { slot: Slot; w: number; h: number; className: string; children: ReactNode }) {
  const touched = useTouched(slot.seen)
  // shown before this visit: back after a resize, it doesn't play its entrance again
  const [again] = useState(() => revealed.has(className))
  const [shown, setShown] = useState(again)
  if (!shown && !touched) setShown(true)
  useEffect(() => {
    if (shown) revealed.add(className)
  }, [shown, className])

  if (!shown) return null
  return (
    <div
      className={`decor-slot ${className}`}
      data-again={again || undefined}
      style={{
        left: slot.x,
        top: slot.y,
        width: w,
        height: h,
        transformOrigin: slot.origin,
        transform: slot.scale !== 1 ? `scale(${slot.scale.toFixed(3)})` : undefined,
      }}
    >
      <Quiet>
        <Suspense fallback={null}>{children}</Suspense>
      </Quiet>
    </div>
  )
}

type Props = {
  vw: number
  vh: number
  /** right edge (px) of the icon columns on the left */
  iconsLeft: number
  /** left edge (px) of the icons on the right (Trash), or the viewport width */
  iconsRight: number
}

export function DecorLayer({ vw, vh, iconsLeft, iconsRight }: Props) {
  const shown = useDeskShown()
  const globe = !useNoGlobe((s) => s.noGlobe)
  const decor = useMemo(() => planDecor({ vw, vh, iconsLeft, iconsRight, globe }), [vw, vh, iconsLeft, iconsRight, globe])

  // fetch its code while the boot screen plays, so it's ready the moment its spot is clear
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600))
    const cancel = window.cancelIdleCallback ?? window.clearTimeout
    const handle = idle(() => void warm().catch(() => {}))
    return () => cancel(handle)
  }, [])

  if (!shown) return null
  if (decor.arcade)
    return (
      <DecorSlot key="darcade-slot" slot={decor.arcade} {...ARCADE} className="darcade-slot">
        <DeskArcade />
      </DecorSlot>
    )
  if (decor.mini)
    return (
      <DecorSlot key="darcade-mini-slot" slot={decor.mini} {...MINI} className="darcade-mini-slot">
        <DeskArcadeMini />
      </DecorSlot>
    )
  return null
}
