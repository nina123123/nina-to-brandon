import { useCallback, useEffect, useRef, type Ref } from 'react'
import { rectOf } from '../../os/anchors'
import { APPS } from '../../os/apps'
import { useSettings } from '../../os/settings'
import { playSound } from '../../os/sound'
import { useWindows } from '../../os/store'
import type { AppId } from '../../os/types'
import { useShellUI } from '../desktop/shellStore'
import { Greeting } from './Greeting'
import { HomeIcon } from './HomeIcon'
import { PlayRow } from './PlayRow'
import { Widgets } from './Widgets'

/*
 * The phone home screen. The first screen is Nina alone (Greeting: photo, name, the two ways in);
 * below it, coming in as they're scrolled to, the arcade (Hoops, Flags) + the like button,
 * widgets, the app grid, a hint and the privacy link. The glass dock stays at the bottom.
 * Rendered inside a "layer" that the sheet stack pushes back (scale + scrim)
 * while an app is open.
 */

const GRID_APPS = APPS.filter((a) => a.home && !a.homeDock)
const DOCK_APPS = APPS.filter((a) => a.home && a.homeDock)

type Props = {
  /** A sheet covers the home screen */
  covered: boolean
  jiggle: boolean
  setJiggle: (on: boolean) => void
  /** The pushable wrapper (receives --lift while a sheet is dragged) */
  wrapRef: Ref<HTMLDivElement>
  scrollRef: Ref<HTMLDivElement>
}

export function HomeScreen({ covered, jiggle, setJiggle, wrapRef, scrollRef }: Props) {
  const booted = useSettings((s) => s.booted)
  const open = useWindows((s) => s.open)
  const openPrivacy = useShellUI((s) => s.openPrivacy)
  const innerRef = useRef<HTMLDivElement>(null)

  const onOpen = useCallback(
    (appId: AppId, art: HTMLElement) => {
      setJiggle(false)
      open(appId, { origin: rectOf(art) ?? undefined })
    },
    [open, setJiggle],
  )

  const onLongPress = useCallback(() => {
    playSound('pop')
    setJiggle(true)
  }, [setJiggle])

  // Below the first screen, things come in as they're scrolled to: data-shown starts their
  // animation (mobile.css) and --d staggers the ones that show up together. Only once NinaOS is
  // up, so nothing plays behind the boot screen; a restart plays it all again.
  useEffect(() => {
    const inner = innerRef.current
    const scroller = inner?.parentElement
    if (!booted || !inner || !scroller) return
    const items = [...inner.querySelectorAll<HTMLElement>('[data-reveal]')]
    const show = (el: HTMLElement, delay: number) => {
      el.style.setProperty('--d', `${delay}ms`)
      el.dataset.shown = 'true'
    }
    if (typeof IntersectionObserver === 'undefined') {
      items.forEach((el) => show(el, 0))
      return
    }
    // the dock covers the scroller's bottom padding: only what clears it has been seen
    const docked = Math.round(parseFloat(getComputedStyle(scroller).paddingBottom) || 0)
    const io = new IntersectionObserver(
      (entries) => {
        let n = 0
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          show(entry.target as HTMLElement, n++ * 90)
          io.unobserve(entry.target)
        }
      },
      { root: scroller, rootMargin: `0px 0px -${docked}px 0px`, threshold: 0.15 },
    )
    items.forEach((el) => io.observe(el))
    return () => {
      io.disconnect()
      items.forEach((el) => delete el.dataset.shown)
    }
  }, [booted])

  return (
    <div
      ref={wrapRef}
      className="mhome-wrap"
      data-pushed={covered ? 'true' : undefined}
      inert={covered}
      aria-hidden={covered || undefined}
    >
      <div
        className="mhome"
        data-mlayer
        data-booted={booted ? 'true' : undefined}
        data-jiggle={jiggle ? 'true' : undefined}
        data-paused={covered ? 'true' : undefined}
      >
        <div ref={scrollRef} className="mhome__scroll">
          <Greeting paused={covered} />
          <div ref={innerRef} className="mhome__inner">
            <PlayRow />
            <Widgets />
            <nav className="mhome__gridnav" aria-label="Apps" data-reveal="icons">
              <ul className="mhome__grid">
                {GRID_APPS.map((app, i) => (
                  <HomeIcon key={app.id} app={app} index={i} variant="grid" onOpen={onOpen} onLongPress={onLongPress} />
                ))}
              </ul>
            </nav>
            <p className="mhome__psst hand" data-reveal="card">
              psst… there are secrets hidden in here <span aria-hidden="true">✨</span>
            </p>
            <p className="mhome__fine" data-reveal="card">
              <button type="button" className="mhome__finebtn" onClick={openPrivacy}>
                <span aria-hidden="true">🔒</span> about &amp; privacy
              </button>
            </p>
          </div>
        </div>

        <div className="mhome__dock">
          <nav className="mhome__dockbar glass" aria-label="Dock">
            <ul className="mhome__dockgrid">
              {DOCK_APPS.map((app, i) => (
                <HomeIcon
                  key={app.id}
                  app={app}
                  index={i + 5}
                  variant="dock"
                  onOpen={onOpen}
                  onLongPress={onLongPress}
                />
              ))}
            </ul>
          </nav>
          <span className="mhome__indicator" aria-hidden="true" />
        </div>
      </div>
      <div className="mhome__scrim" aria-hidden="true" />
    </div>
  )
}
