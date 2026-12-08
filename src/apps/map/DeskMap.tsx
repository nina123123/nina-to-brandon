import { useId, useRef, useState, type MouseEvent } from 'react'
import type { Place } from '../../content/types'
import { preloadApp } from '../../os/preload'
import { rectOf } from '../../os/anchors'
import { playSound } from '../../os/sound'
import { useWindows } from '../../os/store'
import { DeskGlobe } from './DeskGlobe'
import { WorldMap } from './WorldMap'
import './deskmap.css'

/*
 * The desktop's centerpiece: Nina's travel globe, floating straight on the
 * wallpaper in the empty middle of the desktop, on its own (no card, no title
 * line: a see-through glass globe slowly turning, with her pins and arcs, as if
 * it were part of the wallpaper). It lives on the desktop layer, so windows
 * slide over it. Hovering a pin says hello; a click on the globe opens the Map
 * app, a pin opens it on that place's postcard. Around the globe is plain
 * wallpaper (pointer-events: none), so clicks there reach the desktop.
 *
 * Its name is a visually hidden heading, and the keyboard's way into the app
 * (without a postcard) is an "open map" button that stays out of sight until
 * it has keyboard focus, then shows as a small pill above the globe's disc (or
 * at the bottom of the flat map). It comes before the pins in the tab order,
 * but Tab skips it until the map is first uncovered (see `revealed`).
 *
 * `kind` is MapWidget's call: the globe (DeskGlobe, WebGL) when one fits, else
 * the flat ghost map (WorldMap variant="widget"), which is also what shows when
 * the globe can't run: it reports that through onNoGlobe and MapWidget gives
 * the slot the flat map's shape.
 *
 * Lazy-loaded after boot by shell/desktop/MapWidget, which sizes and places it.
 */

type Props = {
  paused: boolean
  kind: 'globe' | 'flat'
  onNoGlobe: () => void
}

export default function DeskMap({ paused, kind, onNoGlobe }: Props) {
  const rootRef = useRef<HTMLElement>(null)
  const titleId = useId()
  // Usually a window (the welcome card) lies over the map when the desktop
  // appears. Until it's first uncovered the map stays quiet (softened, no pins
  // or arcs); closing that window becomes the reveal: the globe brightens, the
  // pins pop in and the arcs fly out from home.
  const [revealed, setRevealed] = useState(!paused)
  if (!revealed && !paused) setRevealed(true)

  // `sound` is off where ClickBurst already clicked (a pointerdown on a button)
  const openMap = (params?: Record<string, unknown>, sound = true) => {
    if (sound) playSound('click')
    // no params = just bring the map up as it was; params steer it (a place's postcard)
    useWindows.getState().open('map', { origin: rectOf(rootRef.current) ?? undefined, params })
  }

  // a click on the flat map's land (not on a pin) opens the map
  // (the globe handles its own clicks: a drag that spins it isn't one)
  const onClick = (e: MouseEvent<HTMLElement>) => {
    if ((e.target as Element).closest('button, a, .dglobe')) return
    openMap()
  }

  return (
    <section
      ref={rootRef}
      className={`dmap dmap--${kind}`}
      data-quiet={!revealed || undefined}
      aria-labelledby={titleId}
      data-cursor-label="open map"
      onClick={onClick}
      onPointerEnter={() => preloadApp('map')}
      onFocus={() => preloadApp('map')}
    >
      <h2 id={titleId} className="sr-only">
        places i&rsquo;ve connected with
      </h2>
      <button type="button" className="dmap__open" onClick={(e) => openMap(undefined, e.detail === 0)}>
        open map
        <span aria-hidden="true" className="dmap__open-arrow">
          ↗
        </span>
      </button>

      <div className="dmap__map">
        {kind === 'globe' ? (
          <DeskGlobe
            label="Places on Nina's globe. Arrow keys move between them and turn the globe, Enter opens the map on that place's postcard."
            paused={paused}
            onOpen={(place, sound) => openMap(place ? { place: place.id } : undefined, sound)}
            onFail={onNoGlobe}
          />
        ) : (
          <WorldMap
            variant="widget"
            label="Places on Nina's map. Arrow keys move between them, Enter opens the map on that place's postcard."
            paused={paused}
            onOpen={(place: Place, _pin, keyboard) => openMap({ place: place.id }, keyboard)}
          />
        )}
      </div>
    </section>
  )
}
