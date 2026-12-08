import { create } from 'zustand'
import { readName } from './names'
import { rpc, SupabaseError, isConfigured } from './supabase'

/*
 * The live numbers the site shows from the start: how many times it has been
 * liked, and the high score of each arcade game (Hoops, Flags). One small
 * request (ninaos_stats, see supabase/likes-arcade.sql) once per visit,
 * after the boot screen.
 *
 * Not connected (no Supabase env), or the SQL hasn't been run yet (the first
 * request finds no function): nothing more is asked this visit and the numbers
 * stay unknown. The like button then shows no number at all, never a made-up one.
 */

export type Top = { name: string; score: number }

/** The arcade games with a leaderboard (the database knows them by these names) */
export type Game = 'hoops' | 'flags'

type Stats = {
  /** the site's total likes; null = unknown */
  likes: number | null
  /** each game's high score; null = none yet, or unknown while status isn't 'live' */
  hoops: Top | null
  flags: Top | null
  /**
   * off: not connected (or not set up), so likes and scores stay on this device ·
   * idle → loading → live: the numbers came from the database · error: no answer this time
   */
  status: 'off' | 'idle' | 'loading' | 'live' | 'error'
  /** bumps whenever a like's answer sets `likes`, so an older stats answer can't undo it */
  likesAt: number
}

export const useStats = create<Stats>()(() => ({
  likes: null,
  hoops: null,
  flags: null,
  status: isConfigured() ? 'idle' : 'off',
  likesAt: 0,
}))

/** False when likes and scores can only stay on this device (not connected, or not set up yet). */
export const isLive = () => useStats.getState().status !== 'off'

/** The functions aren't there (likes-arcade.sql hasn't been run): stop asking for this visit. */
export function markMissing(err: unknown): boolean {
  if (!(err instanceof SupabaseError && err.missing)) return false
  useStats.setState({ status: 'off', likes: null, hoops: null, flags: null })
  return true
}

/** A count from the database (bigint arrives as a number; a string just in case) */
export function toCount(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.floor(v)
  if (typeof v === 'string' && /^\d{1,15}$/.test(v)) return Number(v)
  return null
}

export function toTop(v: unknown): Top | null {
  if (!v || typeof v !== 'object') return null
  const t = v as Record<string, unknown>
  const score = toCount(t.score)
  const name = readName(t.name)
  if (!name || score === null) return null
  return { name, score }
}

let inflight: Promise<void> | null = null

/** Fetch the numbers: once per visit, again only after an error. */
export function loadStats(): Promise<void> {
  const { status, likesAt } = useStats.getState()
  if (status === 'off' || status === 'live') return Promise.resolve()
  if (inflight) return inflight
  useStats.setState({ status: 'loading' })
  inflight = rpc('ninaos_stats')
    .then((body) => {
      const b = (body && typeof body === 'object' ? body : {}) as { likes?: unknown; hoops?: unknown; flags?: unknown }
      const s = useStats.getState()
      useStats.setState({
        // a like answered while this was on its way knows better
        likes: s.likesAt === likesAt ? toCount(b.likes) : s.likes,
        // …and so does a score posted meanwhile (it only ever raises the top)
        hoops: best(toTop(b.hoops), s.hoops),
        flags: best(toTop(b.flags), s.flags),
        status: 'live',
      })
    })
    .catch((err) => {
      if (!markMissing(err)) useStats.setState({ status: 'error' })
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

const best = (a: Top | null, b: Top | null) => (!a ? b : !b ? a : b.score > a.score ? b : a)
