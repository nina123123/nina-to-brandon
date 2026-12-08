import { create } from 'zustand'
import { chapters, type ChapterId } from '../content/chapters'
import { playSound, unlockAudio } from '../lib/sound'

/*
 * The page's own state: is the door open, which chapter is on screen, which
 * chapters the visitor has touched (their ticks turn gold), and what is open
 * over the page (a project to read, a game, the letter from the mailbox).
 */

export type Gate = 'closed' | 'opening' | 'open'

const GOT_KEY = 'nina-sky-got'

function loadGot(): ChapterId[] {
  try {
    const raw = window.localStorage.getItem(GOT_KEY)
    const ids = raw ? raw.split(',') : []
    return chapters.map((c) => c.id).filter((id) => ids.includes(id))
  } catch {
    return []
  }
}

type Site = {
  gate: Gate
  /** index into chapters of the page on screen */
  active: number
  got: ChapterId[]
  /** the short line that follows the pointer (a book's title, a place's name); '' = none */
  tip: string
  /** every tick is gold: the wish has been made this visit */
  wished: boolean
}

export const useSite = create<Site>()(() => ({
  gate: 'closed',
  active: 0,
  got: loadGot(),
  tip: '',
  wished: false,
}))

/** how long the door takes to swing open and the page to walk through (sky.css: gate-through) */
const SWING_MS = 1750

/** Open the door (once). */
export function openDoor() {
  if (useSite.getState().gate !== 'closed') return
  unlockAudio()
  playSound('open')
  useSite.setState({ gate: 'opening' })
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.setTimeout(() => useSite.setState({ gate: 'open' }), reduced ? 250 : SWING_MS)
}

/** The visitor did something in this chapter: its tick turns gold, for good. */
export function markGot(id: ChapterId) {
  const { got } = useSite.getState()
  if (got.includes(id)) return
  const next = [...got, id]
  useSite.setState({ got: next })
  try {
    window.localStorage.setItem(GOT_KEY, next.join(','))
  } catch {
    /* private mode: gold for this visit only */
  }
}

/* ── the scroller ───────────────────────────────────────────────── */

let scroller: HTMLElement | null = null

export function registerScroller(el: HTMLElement | null) {
  scroller = el
}

export const getScroller = () => scroller

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Scroll to a chapter by its index. */
export function goTo(index: number, instant = false) {
  if (!scroller) return
  const i = Math.max(0, Math.min(chapters.length - 1, index))
  scroller.scrollTo({ top: i * scroller.clientHeight, behavior: instant || reduced() ? 'instant' : 'smooth' })
}

export function goToChapter(id: ChapterId, instant = false) {
  const i = chapters.findIndex((c) => c.id === id)
  if (i >= 0) goTo(i, instant)
}

export const step = (by: number) => goTo(useSite.getState().active + by)

/* ── the tip that follows the pointer ───────────────────────────── */

export const tipAt = { x: 0, y: 0 }

export function showTip(text: string, x?: number, y?: number) {
  if (x !== undefined && y !== undefined) {
    tipAt.x = x
    tipAt.y = y
  }
  if (useSite.getState().tip !== text) useSite.setState({ tip: text })
}

export const hideTip = () => {
  if (useSite.getState().tip) useSite.setState({ tip: '' })
}

/* ── what's open over the page: the address after the # ─────────── */

export type Route =
  | { kind: 'none' }
  | { kind: 'project'; id: string }
  | { kind: 'about' }
  | { kind: 'privacy' }
  | { kind: 'game'; id: 'hoops' | 'flags' }
  | { kind: 'letter' }

export function parseRoute(hash: string): Route {
  const m = /^#\/([a-z]+)(?:\/([a-z0-9-]+))?$/.exec(hash)
  if (!m) return { kind: 'none' }
  if (m[1] === 'project' && m[2]) return { kind: 'project', id: m[2] }
  if (m[1] === 'about') return { kind: 'about' }
  if (m[1] === 'privacy') return { kind: 'privacy' }
  if (m[1] === 'play' && (m[2] === 'hoops' || m[2] === 'flags')) return { kind: 'game', id: m[2] }
  if (m[1] === 'letter') return { kind: 'letter' }
  return { kind: 'none' }
}

export const routeHash = (r: Route) =>
  r.kind === 'project' ? `#/project/${r.id}` : r.kind === 'game' ? `#/play/${r.id}` : r.kind === 'none' ? '' : `#/${r.kind}`

/** how many steps of the browser's history this visit has added by opening things */
let opened = 0

/** Open something over the page. It gets a step in the browser's history, so Back closes it. */
export function openRoute(r: Route) {
  const hash = routeHash(r)
  if (!hash || window.location.hash === hash) return
  opened++
  window.location.hash = hash
}

/** Swap what's open for something else (the next project) without another step of history. */
export function replaceRoute(r: Route) {
  window.history.replaceState(null, '', window.location.pathname + window.location.search + routeHash(r))
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

/** Close whatever is open: Back when this visit opened it, else just drop the address. */
export function closeRoute() {
  if (!window.location.hash) return
  if (opened > 0) {
    opened--
    window.history.back()
    return
  }
  replaceRoute({ kind: 'none' })
}
