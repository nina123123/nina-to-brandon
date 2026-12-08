import { motion } from 'motion/react'
import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { getProject } from '../../content/projects'
import { localLangOf } from '../../content/places'
import type { Place, Project } from '../../content/types'
import { CoverArt } from '../../components/CoverArt'
import { LangText } from '../../components/LangText'
import { useBackDismiss } from '../../lib/useBackDismiss'
import { playSound } from '../../os/sound'
import { useReducedMotion } from '../../os/useMedia'
import { openProject } from '../projects/shared'
import { Flag } from './Flag'
import { colorsOf, exclaim, flagsOf } from './mapData'
import './postcard.css'

/*
 * A postcard from one place on the map: a "greetings from" picture side (her
 * photo when the content has one, else a dreamy generated scene), a stamp with
 * the flag, a wavy "nina was here" postmark, the hello in the local language,
 * and chips for the projects that happened there. Nina's own note goes on the
 * ruled lines once she writes one; until then a handwritten "wish you were
 * here" fills them, so the card always looks finished.
 *
 * Rendered inside the Map app over its content (the app makes the rest inert).
 * Esc, the × or a click outside closes it; focus goes back to `returnTo`.
 */

type Props = {
  place: Place
  onClose: () => void
  isMobile: boolean
  /** element to focus again on close (the pin or phone card that opened it) */
  returnTo?: HTMLElement | null
}

function Postmark({ place }: { place: Place }) {
  const pathId = `${useId().replace(/[^a-zA-Z0-9_-]/g, '')}-ring`
  const home = place.kind === 'home'
  const ring = `${home ? 'WHERE IT ALL BEGAN' : 'NINA WAS HERE'} ✦ ${place.country.toUpperCase()} ✦ `
  return (
    <svg className="pc-mark" viewBox="0 0 170 100" aria-hidden="true" focusable="false">
      <defs>
        <path id={pathId} d="M50 50m-33 0a33 33 0 1 1 66 0a33 33 0 1 1-66 0" />
      </defs>
      {/* wavy cancellation lines run off the ring, across the stamp */}
      <g className="pc-mark__waves">
        {[30, 41, 52, 63, 74].map((y, i) => (
          <path key={y} d={`M98 ${y}q7-${i % 2 ? 5 : 6} 14 0t14 0 14 0 14 0 14 0`} />
        ))}
      </g>
      <circle cx="50" cy="50" r="44" className="pc-mark__ring" />
      <circle cx="50" cy="50" r="24" className="pc-mark__ring pc-mark__ring--in" />
      <text className="pc-mark__text">
        <textPath href={`#${pathId}`} textLength="205" lengthAdjust="spacingAndGlyphs">
          {ring}
        </textPath>
      </text>
      <text x="50" y="58" textAnchor="middle" className="pc-mark__mid">
        {home ? '♥' : '✦'}
      </text>
    </svg>
  )
}

function Stamp({ place }: { place: Place }) {
  const [c1, c2] = colorsOf(place)
  return (
    <span className="pc-stamp" aria-hidden="true">
      <span className="pc-stamp__art" style={{ '--c1': c1, '--c2': c2 } as CSSProperties}>
        <span className="pc-stamp__emoji">{place.emoji ?? '✦'}</span>
        <span className="pc-stamp__flags">
          {flagsOf(place).map((c) => (
            <Flag key={c} code={c} size={11} />
          ))}
        </span>
        <span className="pc-stamp__value">{place.kind === 'home' ? '♥' : '✦'}</span>
      </span>
    </span>
  )
}

export function Postcard({ place, onClose, isMobile, returnTo }: Props) {
  const reduced = useReducedMotion()
  const close = useBackDismiss(onClose)
  const cardRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const home = place.kind === 'home'
  const greet = place.greetings
  const projects = (place.relatedProjects ?? []).map(getProject).filter((p): p is Project => !!p)
  const localLang = localLangOf(place)

  // focus the card (screen readers announce "Qingdao, dialog") whenever a new place opens
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true })
  }, [place.id])

  // …and hand focus back on close, once the app's `inert` has lifted: to the pin or
  // row that opened it, else (opened from the desktop card or a link) to this
  // place's pin or row in the app, else the window itself. Never to <body>.
  const back = useRef({ el: returnTo, id: place.id })
  useEffect(() => {
    back.current = { el: returnTo, id: place.id }
  }, [returnTo, place.id])
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    const app = cardRef.current?.closest<HTMLElement>('[data-window-id], .msheet__panel')
    return () => {
      alive.current = false
      const { el, id } = back.current
      requestAnimationFrame(() => {
        // StrictMode's rehearsal unmount: the card is mounted again, and so has the focus
        if (alive.current) return
        if (el?.isConnected && !el.closest('[inert]')) {
          el.focus({ preventScroll: true })
          return
        }
        const sel = `[data-place="${CSS.escape(id)}"]`
        const mine = app?.querySelector<HTMLElement>(`.wm-pin${sel}, .mapp-card${sel}`)
        ;(mine ?? app)?.focus({ preventScroll: true })
      })
    }
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab') return
    const nodes = cardRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]')
    if (!nodes?.length) return
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === cardRef.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const note = place.note?.trim()
  const tilt = isMobile ? -0.6 : -1.6

  return (
    <div className={`pc-layer${isMobile ? ' pc-layer--sheet' : ''}`}>
      <motion.button
        type="button"
        className="pc-scrim"
        tabIndex={-1}
        aria-hidden="true"
        onClick={close}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        ref={cardRef}
        key={place.id}
        className={`pc${home ? ' pc--home' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        initial={
          reduced
            ? { opacity: 0 }
            : isMobile
              ? { opacity: 0, y: 80, rotate: tilt }
              : { opacity: 0, y: 26, scale: 0.9, rotate: tilt - 6 }
        }
        animate={{ opacity: 1, y: 0, scale: 1, rotate: tilt }}
        transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 300, damping: 24 }}
      >
        <div className="pc__paper">
          <div className="pc__front">
            <CoverArt
              className="pc__pic"
              colors={colorsOf(place)}
              emoji={place.emoji}
              src={place.photo}
              focus={place.photoFocus}
              alt={place.photo ? (place.photoAlt ?? '') : ''}
              seed={place.id}
              variant="emoji"
              sizes={place.photo ? (isMobile ? '100vw' : '260px') : undefined}
            />
            <p className="pc__hi" aria-hidden="true">
              <span className="pc__hi-small hand">greetings from</span>
              <span className="pc__hi-big">{place.name}</span>
            </p>
          </div>

          <div className="pc__back">
            <div className="pc__post" aria-hidden="true">
              <Stamp place={place} />
              <Postmark place={place} />
            </div>

            <p className="pc__kicker">
              {flagsOf(place).map((c) => (
                <Flag key={c} code={c} size={12} />
              ))}
              <span>{place.country}</span>
              {home ? <span className="pc__home">home ♥</span> : null}
            </p>
            <h2 id={titleId} className="pc__city">
              {place.name}
            </h2>
            {place.local ? (
              <p className="pc__local" lang={localLang}>
                {place.local}
              </p>
            ) : null}

            <p className="pc__hello">
              {/* dir="auto": a right-to-left hello (Arabic) keeps its "!" at its own end */}
              {greet.map((g) => (
                <span key={g.lang} lang={g.lang} dir="auto">
                  {exclaim(g.text, g.lang)}
                </span>
              ))}
            </p>
            <p className="pc__say">
              {greet
                .map((g) => `${g.romanized ? `“${g.romanized}” · ` : ''}hello in ${g.language}`)
                .join(' · ')}
            </p>

            <div className={`pc__msg${note ? '' : ' pc__msg--hello'}`}>
              {note ? (
                <p className="pc__note hand">
                  <LangText text={note} />
                </p>
              ) : (
                <p className="pc__note hand" aria-hidden="true">
                  wish you were here {home ? '♥' : '✨'}
                </p>
              )}
            </div>

            {projects.length ? (
              <div className="pc__made">
                <p className="pc__made-head">what happened here</p>
                <ul className="pc__chips" role="list">
                  {projects.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="pc__chip"
                        data-cursor-label="open"
                        onClick={(e) => {
                          playSound('click')
                          openProject(p, e.currentTarget)
                        }}
                      >
                        <CoverArt className="pc__chip-art" colors={p.colors} emoji={p.emoji} src={p.cover} seed={p.id} sizes="26px" />
                        <span className="pc__chip-name">{p.title}</span>
                        <span className="pc__chip-go" aria-hidden="true">
                          ↗
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="pc__foot">
              <span className="pc__coords" aria-hidden="true">
                par avion ✈
              </span>
              <span className="pc__from hand" aria-hidden="true">
                from: nina ♥
              </span>
            </p>
          </div>
        </div>

        <button type="button" className="pc__close" aria-label="Close postcard" onClick={close}>
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
          </svg>
        </button>
      </motion.div>
    </div>
  )
}
