import { LayoutGroup, motion, MotionConfig } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { getPlace, placeCountries, places, placeStats } from '../../content/places'
import type { Place } from '../../content/types'
import { CountUp } from '../../components/CountUp'
import { playSound } from '../../os/sound'
import { useWindows } from '../../os/store'
import type { AppProps } from '../../os/types'
import { useFinePointer, useMedia } from '../../os/useMedia'
import '../welcome/stickers.css'
import { Flag } from './Flag'
import { exclaim, inCountry } from './mapData'
import { Postcard } from './Postcard'
import { WorldMap, type CamInfo, type MapApi } from './WorldMap'
import './mapapp.css'

/*
 * Map: every place Nina has been, on a dreamy pastel world map. Country chips
 * highlight (and fly to) a country's places, pins say hello in the local
 * language and open a postcard. Pins are real buttons in a roving-focus group
 * (arrow keys move between them), so the map works without a mouse too.
 *
 * Params: { place: id } opens that postcard (the desktop widget's pins send
 * it), { country: code } starts filtered to that country.
 */

type Card = { id: string; from: HTMLElement | null }

const placeParam = (params: Record<string, unknown>) =>
  typeof params.place === 'string' && getPlace(params.place) ? params.place : null
const countryParam = (params: Record<string, unknown>) =>
  typeof params.country === 'string' && placeCountries.some((c) => c.code === params.country) ? params.country : null

/** homes first, then the rest in content order */
const homesFirst = (list: Place[]) => [...list.filter((p) => p.kind === 'home'), ...list.filter((p) => p.kind !== 'home')]

function Chip({ active, onPick, children, count, label }: { active: boolean; onPick: () => void; children: ReactNode; count: number; label: string }) {
  return (
    <button type="button" className={`mapp-chip${active ? ' is-active' : ''}`} aria-pressed={active} onClick={onPick}>
      {active ? <motion.span layoutId="mapp-chip-pill" className="mapp-chip__pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
      {children}
      <span className="mapp-chip__count">
        <span className="sr-only">, </span>
        {count}
        <span className="sr-only"> {label}</span>
      </span>
    </button>
  )
}

/** Phone: a swipeable row of place cards floating over the bottom of the map (finger-sized pins) */
function PlaceRack({ focus, onOpen }: { focus: string | null; onOpen: (place: Place, el: HTMLElement) => void }) {
  const list = homesFirst(places.filter((p) => inCountry(p, focus)))
  return (
    <div className="mapp-rack">
      <ul key={focus ?? 'all'} className="mapp-rack__list" role="list" aria-label={focus ? 'Places in this country' : 'All places'}>
        {list.map((p) => {
          const g = p.greetings[0]
          return (
            <li key={p.id}>
              <button
                type="button"
                className={`mapp-card${p.kind === 'home' ? ' mapp-card--home' : ''}`}
                data-place={p.id}
                onClick={(e) => onOpen(p, e.currentTarget)}
              >
                <span className="mapp-card__emoji" aria-hidden="true">
                  {p.emoji ?? '✦'}
                </span>
                <span className="mapp-card__text">
                  <span className="mapp-card__name">
                    {p.name}
                    {p.kind === 'home' ? <span className="mapp-card__heart"> ♥</span> : null}
                  </span>
                  <span className="mapp-card__hello" lang={g.lang} dir="auto">
                    {exclaim(g.text, g.lang)}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function MapApp({ windowId, params, isMobile }: AppProps) {
  const fine = useFinePointer()
  // a phone on its side: every pixel of height goes to the map (no card rack, slimmer chrome)
  const flat = useMedia('(orientation: landscape) and (max-height: 500px)') && isMobile
  const tall = useMedia('(orientation: portrait)')
  const [focus, setFocus] = useState<string | null>(() => countryParam(params))
  const [card, setCard] = useState<Card | null>(() => {
    const id = placeParam(params)
    return id ? { id, from: null } : null
  })
  const [cam, setCam] = useState<CamInfo>({ atMin: true, atMax: false, atHome: true })
  const [said, setSaid] = useState('')
  const api = useRef<MapApi | null>(null)
  // a minimized window is only visibility:hidden, which the map can't notice on its own
  const minimized = useWindows((st) => !!st.windows.find((w) => w.id === windowId)?.minimized)
  const titleId = useId()

  // the chip row scrolls sideways with its scrollbar hidden: let a plain mouse wheel scroll it too
  const chipsRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const el = chipsRef.current
    if (!el || !fine) return
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [fine])

  // opened again from the widget with new params: follow them
  const [seen, setSeen] = useState(params)
  if (seen !== params) {
    setSeen(params)
    const id = placeParam(params)
    const code = countryParam(params)
    if (id) setCard({ id, from: null })
    if (code !== null || !id) setFocus(code)
  }

  const pick = (code: string | null) => {
    if (code === focus) return
    playSound('click')
    setFocus(code)
    const c = placeCountries.find((x) => x.code === code)
    setSaid(c ? `${c.name}: ${c.places.length} ${c.places.length === 1 ? 'place' : 'places'}` : `all ${placeStats.places} places`)
  }

  const openCard = (place: Place, el: HTMLElement) => {
    playSound('pop')
    setCard({ id: place.id, from: el })
  }

  // the window is tiny on first paint while it grows out of its icon: keep the camera fresh
  useEffect(() => {
    api.current?.reset()
  }, [])

  const place = card ? getPlace(card.id) : undefined

  return (
    <MotionConfig reducedMotion="user">
      <div className={`mapp${isMobile ? ' mapp--mobile' : ''}${flat ? ' mapp--flat' : ''}`}>
        <div className="mapp__chrome" inert={!!place}>
          <header className="mapp__head">
            <div className="mapp__intro">
              <h2 id={titleId} className={isMobile ? 'sr-only' : 'mapp__title'}>
                places i&rsquo;ve <mark className="wk-connect">🔗 connected</mark> with
              </h2>
              <p className="mapp__stats">
                <span className="mapp__stat">
                  <CountUp to={placeStats.countries} /> countries
                </span>
                <span className="mapp__dot" aria-hidden="true">
                  ·
                </span>
                <span className="mapp__stat">
                  <CountUp to={placeStats.places} /> places
                </span>
                <span className="mapp__dot" aria-hidden="true">
                  ·
                </span>
                <span className="mapp__stat">
                  <CountUp to={placeStats.homes} /> homes <span aria-hidden="true">♥</span>
                </span>
                <span className="mapp__dot mapp__extra" aria-hidden="true">
                  ·
                </span>
                <span className="mapp__stat mapp__extra">
                  <CountUp to={placeStats.languages} /> ways to say hi
                </span>
              </p>
            </div>
          </header>

          <nav className="mapp-chips" aria-label="Filter by country">
            <LayoutGroup id="mapp-chips">
              <ul ref={chipsRef} className="mapp-chips__list" role="list">
                <li>
                  <Chip active={!focus} onPick={() => pick(null)} count={placeStats.places} label="places">
                    <span className="mapp-chip__spark" aria-hidden="true">
                      ✦
                    </span>
                    <span>all</span>
                  </Chip>
                </li>
                {placeCountries.map((c) => (
                  <li key={c.code}>
                    <Chip active={focus === c.code} onPick={() => pick(c.code)} count={c.places.length} label={c.places.length === 1 ? 'place' : 'places'}>
                      <Flag code={c.code} size={13} />
                      <span>{c.name}</span>
                    </Chip>
                  </li>
                ))}
              </ul>
            </LayoutGroup>
          </nav>

          <div className="mapp__stage">
            <div className="mapp__map">
              <WorldMap
                variant="app"
                label="Places on the map. Arrow keys move between them, Enter opens a postcard, plus and minus zoom."
                focus={focus}
                activeId={card?.id ?? null}
                paused={minimized || !!place}
                onOpen={openCard}
                onCamera={setCam}
                apiRef={api}
                insets={{ top: 26, right: isMobile && !flat ? 26 : 70, bottom: flat ? 26 : isMobile ? 150 : 44, left: 26 }}
              />
              <div className="mapp-ctrl" role="group" aria-label="Zoom">
                <button type="button" className="mapp-ctrl__btn" aria-label="Zoom in" disabled={cam.atMax} onClick={() => api.current?.zoomBy(1.8)}>
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M8 3v10M3 8h10" />
                  </svg>
                </button>
                <button type="button" className="mapp-ctrl__btn" aria-label="Zoom out" disabled={cam.atMin} onClick={() => api.current?.zoomBy(1 / 1.8)}>
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M3 8h10" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="mapp-ctrl__btn"
                  aria-label={focus ? 'Back to this country' : 'Show all places'}
                  disabled={cam.atHome}
                  onClick={() => api.current?.reset()}
                >
                  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" />
                  </svg>
                </button>
              </div>
              {!fine && !flat && cam.atHome && !focus ? (
                <p className="mapp-hint hand" aria-hidden="true">
                  pinch &amp; drag to explore ✨
                </p>
              ) : null}
              {/* a phone frames Europe → Japan first: the USA waits just off the left edge */}
              {isMobile && !flat && tall && cam.atHome && !focus ? (
                <button type="button" className="mapp-usa hand" onClick={() => pick('US')}>
                  <span aria-hidden="true">← </span>usa
                </button>
              ) : null}
              {isMobile && !flat ? <PlaceRack focus={focus} onOpen={openCard} /> : null}
              <p className="mapp-legend" aria-hidden="true">
                <span className="mapp-legend__heart">♥</span> home
                <span className="mapp-legend__star">★</span> been there
                <span className="mapp-legend__hint">· {fine ? 'hover' : 'tap'} a pin to say hi</span>
              </p>
            </div>
          </div>
        </div>

        {place ? <Postcard key="postcard" place={place} isMobile={isMobile} returnTo={card?.from} onClose={() => setCard(null)} /> : null}

        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {said}
        </p>
      </div>
    </MotionConfig>
  )
}
