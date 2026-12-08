import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { chapters, door, type ChapterId } from '../content/chapters'
import { profile } from '../content/profile'
import { useSettings } from '../lib/settings'
import { playSound } from '../lib/sound'
import { Ask } from './chapters/Ask'
import { Build } from './chapters/Build'
import { Connect } from './chapters/Connect'
import { End } from './chapters/End'
import { Explore } from './chapters/Explore'
import { Keep } from './chapters/Keep'
import { Lead } from './chapters/Lead'
import { Leave } from './chapters/Leave'
import { Listen } from './chapters/Listen'
import { Play } from './chapters/Play'
import { fx } from './stage'
import { goTo, openRoute, registerScroller, step, tipAt, useSite, type Route } from './site'
import './chapters/chapters.css'

/*
 * The page itself: one screen per chapter, snapping as you scroll, with the
 * name at the top, a tick per chapter at the bottom, and the little tip that
 * follows the pointer.
 */

export type ChapterProps = {
  /** this chapter is the one on screen */
  on: boolean
}

/** the globe brings the map of the world with it, so it arrives when its page is near */
const Go = lazy(() => import('./chapters/Go'))

const STAGE: Record<ChapterId, (p: ChapterProps) => ReactNode> = {
  connect: Connect,
  explore: Explore,
  build: Build,
  lead: Lead,
  keep: Keep,
  go: Go,
  listen: Listen,
  play: Play,
  ask: Ask,
  leave: Leave,
  end: End,
}

/** A small link under a chapter's line, to something that opens over the page. */
const MORE: Partial<Record<ChapterId, { label: string; route: Route }>> = {
  connect: { label: 'About me', route: { kind: 'about' } },
}

function Top() {
  const sound = useSettings((s) => s.sound)
  const toggle = () => {
    useSettings.setState({ sound: !sound })
    if (!sound) window.setTimeout(() => playSound('pop'), 0)
  }
  return (
    <header className="top">
      <button type="button" className="mark" onClick={() => goTo(0)} aria-label={`${profile.name}: back to the first page`}>
        {profile.name}
      </button>
      <button type="button" className="top__btn" onClick={toggle} aria-pressed={sound} aria-label="Sound" title={sound ? 'Sound on' : 'Sound off'}>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 17.5V5.5l10-2v12" />
          <ellipse cx="6.500" cy="17.500" rx="2.500" ry="2" />
          <ellipse cx="16.500" cy="15.500" rx="2.500" ry="2" />
          {!sound && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </header>
  )
}

function Ticks() {
  const active = useSite((s) => s.active)
  const got = useSite((s) => s.got)
  return (
    <nav className="ticks" aria-label="Pages">
      {chapters.map((c, i) => (
        <button
          key={c.id}
          type="button"
          className={`${i === active ? 'on' : ''} ${got.includes(c.id) ? 'got' : ''}`}
          onClick={() => goTo(i)}
          aria-label={c.verb || 'The end'}
          aria-current={i === active ? 'page' : undefined}
        />
      ))}
    </nav>
  )
}

function Tip() {
  const tip = useSite((s) => s.tip)
  const ref = useRef<HTMLDivElement>(null)
  // the last words stay while it fades out
  const [text, setText] = useState('')
  if (tip && tip !== text) setText(tip)

  useEffect(() => {
    const place = () => {
      const el = ref.current
      if (!el) return
      const w = el.offsetWidth
      const x = Math.max(8, Math.min(window.innerWidth - w - 8, tipAt.x + 14))
      const y = tipAt.y > 60 ? tipAt.y - 34 : tipAt.y + 22
      el.style.transform = `translate(${x}px, ${y}px)`
    }
    place()
    if (!tip) return
    const onMove = (e: PointerEvent) => {
      tipAt.x = e.clientX
      tipAt.y = e.clientY
      place()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [tip, text])

  return (
    <div ref={ref} className={`tip ${tip ? 'show' : ''}`} role="status">
      {text}
    </div>
  )
}

/** The up-up-down-down code brings a meteor shower; every tick gold brings a wish. */
function Secrets() {
  const got = useSite((s) => s.got)
  const wished = useSite((s) => s.wished)
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null)

  useEffect(() => {
    const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
    let at = 0
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      at = key === code[at] ? at + 1 : key === code[0] ? 1 : 0
      if (at === code.length) {
        at = 0
        playSound('secret')
        fx()?.shower(26)
        setToast((t) => ({ text: 'You found the meteor shower.', n: (t?.n ?? 0) + 1 }))
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  // the last page doesn't need touching: every other tick gold is the whole sky seen
  const all = chapters.every((c) => c.id === 'end' || got.includes(c.id))
  useEffect(() => {
    if (!all || wished) return
    useSite.setState({ wished: true })
    const t = window.setTimeout(() => {
      playSound('secret')
      fx()?.shower(9)
      setToast((prev) => ({ text: 'Every light is on. Make a wish.', n: (prev?.n ?? 0) + 1 }))
    }, 900)
    return () => window.clearTimeout(t)
  }, [all, wished])

  return toast ? (
    <p key={toast.n} className="toast" role="status">
      {toast.text}
    </p>
  ) : null
}

export function Shell({ covered }: { covered: boolean }) {
  const gate = useSite((s) => s.gate)
  const active = useSite((s) => s.active)
  const ref = useRef<HTMLDivElement>(null)
  /** the chapters that have been near the screen: their stage stays mounted from then on */
  const [seen, setSeen] = useState<number[]>([0, 1])
  const [nudge, setNudge] = useState(false)

  useEffect(() => {
    const el = ref.current
    registerScroller(el)
    if (!el) return
    const onScroll = () => {
      const i = Math.round(el.scrollTop / Math.max(1, el.clientHeight))
      if (i !== useSite.getState().active) useSite.setState({ active: i })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    // a resize keeps the same chapter on screen
    const onResize = () => el.scrollTo({ top: useSite.getState().active * el.clientHeight, behavior: 'instant' })
    window.addEventListener('resize', onResize)
    return () => {
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      registerScroller(null)
    }
  }, [])

  const near = [active - 1, active, active + 1].filter((i) => i >= 0 && i < chapters.length && !seen.includes(i))
  if (near.length) setSeen([...seen, ...near])
  if (active > 0 && nudge) setNudge(false)

  // inside, on the first page: after a moment, say that there is more below
  useEffect(() => {
    if (gate !== 'open') return
    const t = window.setTimeout(() => setNudge(useSite.getState().active === 0), 2600)
    return () => window.clearTimeout(t)
  }, [gate])

  // the arrow keys turn the page (not while typing, and not while something is open over it)
  useEffect(() => {
    if (gate !== 'open' || covered) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el?.closest('input, textarea, select, [contenteditable], [data-keys]')) return
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && !el?.closest('button, a'))) {
        e.preventDefault()
        step(1)
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey && !el?.closest('button, a'))) {
        e.preventDefault()
        step(-1)
      } else if (e.key === 'Home') goTo(0)
      else if (e.key === 'End') goTo(chapters.length - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [gate, covered])

  const inside = gate === 'open'

  return (
    <>
      <Top />
      <main ref={ref} className="scroll" inert={!inside || covered} aria-label={`${profile.name}'s pages`}>
        {chapters.map((c, i) => {
          const Stage = STAGE[c.id]
          const on = inside && i === active
          return (
            <section key={c.id} className={`sec sec--${c.id} ${on ? 'on' : ''}`} aria-label={c.verb || 'The end'} inert={!on}>
              <div className="scrim" />
              {seen.includes(i) && (
                <Suspense fallback={null}>
                  <Stage on={on && !covered} />
                </Suspense>
              )}
              {c.verb && (
                <div className="copy">
                  <h2 className="verb">{c.verb}</h2>
                  <p className="line">{c.line}</p>
                  {MORE[c.id] && (
                    <button type="button" className="more" onClick={() => openRoute(MORE[c.id]!.route)}>
                      {MORE[c.id]!.label} →
                    </button>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </main>
      <Ticks />
      <p className={`hint ${inside && nudge && !covered ? 'show' : ''}`} aria-hidden="true">
        {door.scroll}
      </p>
      <Tip />
      <Secrets />
    </>
  )
}
