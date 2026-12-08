import { create } from 'zustand'
import { loadStats, markMissing, toCount, useStats, isLive } from './stats'
import { isConfigured, rpc, SupabaseError } from './supabase'

/*
 * The like button's state: one like per browser, and the site's total (stats.ts).
 *
 * To count each browser once without knowing anything about anyone, the browser
 * makes up a random id the first time it likes the site and keeps it here, with
 * whether it likes the site and whether the database knows (localStorage).
 * Pressing the button again takes the like back. Not connected (or not set up
 * yet): the like is only remembered in this browser, and no number shows. Such a
 * like is never sent later by itself: once the counter is live, the heart starts
 * empty again, so the one request nobody pressed a button for stays the one that
 * fetches the numbers.
 */

const KEY = 'ninaos-like-v1'

type Saved = {
  visitor?: string
  liked: boolean
  /** the database has this like (or this unlike) */
  synced: boolean
}

/** Where it's kept when storage is blocked (private mode): this visit only, but one id, so likes don't pile up */
let memory: Saved = { liked: false, synced: false }

function load(): Saved {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw === null) return memory
    const v: unknown = JSON.parse(raw)
    if (v && typeof v === 'object') {
      const s = v as Record<string, unknown>
      const visitor = typeof s.visitor === 'string' && UUID.test(s.visitor) ? s.visitor : undefined
      return { visitor, liked: s.liked === true, synced: s.synced === true }
    }
  } catch {
    /* private mode / blocked storage */
  }
  return memory
}

function save(s: Saved) {
  memory = s
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* kept in memory for this visit */
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** A random v4 uuid (crypto.randomUUID needs a secure context; this works anywhere crypto does) */
function newVisitor(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

type LikeState = {
  liked: boolean
  /** a like (or unlike) is on its way to the database */
  busy: boolean
  /** why the last press didn't go through (empty when it did) */
  note: string
}

/** A filled heart: once the counter is meant to be live, only a like the database has; before that, this browser's own */
const shown = (s: Saved) => (isConfigured() ? s.liked && s.synced : s.liked)

export const useLike = create<LikeState>()(() => ({ liked: shown(load()), busy: false, note: '' }))

const shift = (by: number) => {
  const { likes } = useStats.getState()
  if (likes !== null) useStats.setState({ likes: Math.max(0, likes + by) })
}

let started = false

/** After the boot screen (once per visit): fetch the numbers (stats.ts). */
export async function initLikes(): Promise<void> {
  if (started) return
  started = true
  await loadStats()
  // connected, but the counter isn't set up yet: the heart shows this browser's own like after all
  if (!isLive() && !useLike.getState().busy) useLike.setState({ liked: load().liked })
}

/** Like the site, or take the like back. Shows right away; undone if the database says no. */
export async function toggleLike(): Promise<void> {
  if (useLike.getState().busy) return
  const saved = load()
  const want = !useLike.getState().liked
  if (!isLive()) {
    // not connected: this browser's like only
    save({ ...saved, liked: want, synced: false })
    useLike.setState({ liked: want, note: '' })
    return
  }

  // one id per browser, kept before it's sent, so a retry (or another tab) reuses it
  const visitor = saved.visitor ?? newVisitor()
  save({ visitor, liked: want, synced: false })
  useLike.setState({ liked: want, busy: true, note: '' })
  shift(want ? 1 : -1)
  try {
    const total = toCount(await rpc('ninaos_like', { p_visitor: visitor, p_like: want }))
    save({ visitor, liked: want, synced: true })
    useLike.setState({ busy: false })
    if (total !== null) useStats.setState((s) => ({ likes: total, likesAt: s.likesAt + 1 }))
    // the numbers didn't load earlier: now that the database answers, fetch the high score too
    if (useStats.getState().status === 'error') void loadStats()
  } catch (err) {
    if (markMissing(err)) {
      // not set up yet: the like stays in this browser
      useLike.setState({ busy: false })
      return
    }
    const busyDb = err instanceof SupabaseError && err.status === 429
    save({ visitor, liked: !want, synced: saved.synced })
    useLike.setState({
      liked: !want,
      busy: false,
      note: busyDb ? 'so much love right now! try again in a minute' : "that didn't go through. try again?",
    })
    shift(want ? -1 : 1)
  }
}
