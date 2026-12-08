import { lazy, Suspense, useEffect, useMemo } from 'react'
import { useSettings } from '../../os/settings'
import { mapWidgetPlan, useCovered, useNoGlobe } from './deskSlots'
import { useDeskShown } from './intro'
import { Quiet } from './Quiet'

/*
 * Slot for the travel globe in the empty middle of the desktop, between the
 * icon columns and Nina's arcade on the right, halfway between the menu bar
 * and the dock. This file is tiny on purpose: it only works out where the globe
 * fits and loads the widget itself (apps/map/DeskMap, with the world's shapes
 * and the WebGL globe) lazily, after boot.
 *
 * The globe is round and has no title line (it's part of the wallpaper), so
 * its slot is just a square box, centred. Where a good globe doesn't fit (a
 * short, wide window), or when it can't run (no WebGL: DeskMap says so through
 * onNoGlobe), the slot takes the flat ghost map's wide shape instead.
 *
 * The widget pauses its animation while a window covers much of it. It's set
 * up right after boot, out of sight, and fades in with the rest of the desktop
 * once the welcome card has had its moment (intro.ts).
 */

const DeskMap = lazy(() => import('../../apps/map/DeskMap'))
const warm = () => import('../../apps/map/DeskMap')

type Props = {
  vw: number
  vh: number
  /** right edge (px) of the icon columns on the left */
  iconsLeft: number
  /** left edge (px) of icons on the right half (Trash), or the viewport width */
  iconsRight: number
}

export function MapWidget({ vw, vh, iconsLeft, iconsRight }: Props) {
  const booted = useSettings((s) => s.booted)
  const shown = useDeskShown()
  const noGlobe = useNoGlobe((s) => s.noGlobe)
  const plan = useMemo(() => mapWidgetPlan(vw, vh, iconsLeft, iconsRight, !noGlobe), [vw, vh, iconsLeft, iconsRight, noGlobe])
  const rect = plan?.rect ?? null
  const covered = useCovered(rect)

  // fetch the widget's code while the boot screen plays, so it's ready when the desktop appears
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600))
    const cancel = window.cancelIdleCallback ?? window.clearTimeout
    const handle = idle(() => void warm().catch(() => {}))
    return () => cancel(handle)
  }, [])

  if (!plan || !booted) return null
  const { x, y, width, height } = plan.rect
  return (
    <div className="dmap-slot" data-intro={!shown || undefined} style={{ left: x, top: y, width, height }}>
      <Quiet>
        <Suspense fallback={null}>
          <DeskMap paused={covered || !shown} kind={plan.kind} onNoGlobe={() => useNoGlobe.setState({ noGlobe: true })} />
        </Suspense>
      </Quiet>
    </div>
  )
}
