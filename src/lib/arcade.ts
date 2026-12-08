import { create } from 'zustand'
import { nameProblem, readName } from './names'
import { isLive, markMissing, useStats, type Game } from './stats'
import { rpc, supabaseFetch, supabaseHeaders, SupabaseError } from './supabase'

export type { Game }

/*
 * The arcade leaderboards: one per game (Hoops, Flags), each a top 10 under
 * the names players give (names.ts has what a name may be).
 *
 * Connected: the world's top 10 lives in the database (supabase/likes-arcade-
 * likes-arcade.sql). When a round starts, the site asks the database for a round id;
 * the score goes back with that id when the player posts it under their
 * name. So a score can only follow a round that really ran, once, and the
 * database also checks the round lasted long enough and the score is possible.
 * Casual-arcade checks: the game itself runs in the browser.
 *
 * Not connected (or not set up yet): the board is this device's own best
 * rounds, kept in localStorage. Nothing is sent anywhere.
 */

const OTHER: Record<Game, Game> = { hoops: 'flags', flags: 'hoops' }

export type Entry = { id: string; name: string; score: number; at: string }

/** Keep only well-formed rows (never trust the network) */
function toEntry(v: unknown): Entry | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Record<string, unknown>
  const score = typeof r.score === 'number' && Number.isInteger(r.score) ? r.score : NaN
  const name = readName(r.name)
  if (typeof r.id !== 'string' || !name || !(score >= 0)) return null
  // (the database says created_at; this device's own board keeps `at`)
  const at = typeof r.created_at === 'string' ? r.created_at : typeof r.at === 'string' ? r.at : ''
  return { id: r.id, name, score, at }
}

const byScore = (a: Entry, b: Entry) => b.score - a.score || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)

/* ── this device ───────────────────────────────────────────────────── */

/** Each game's own corner of localStorage: 'ninaos-hoops-v1', 'ninaos-flags-v1' */
const localKey = (game: Game) => `ninaos-${game}-v1`
const LOCAL_TOP = 10

type Local = { best: number; name: string; runs: Entry[] }

function loadLocal(game: Game): Local {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(localKey(game)) ?? 'null')
    if (v && typeof v === 'object') {
      const l = v as Record<string, unknown>
      const runs = Array.isArray(l.runs) ? l.runs.map(toEntry).filter((e): e is Entry => e !== null) : []
      return {
        best: typeof l.best === 'number' && l.best >= 0 ? Math.floor(l.best) : 0,
        // (before names, the board took arcade initials: kept under `initials`)
        name: readName(l.name) ?? readName(l.initials) ?? '',
        runs: runs.sort(byScore).slice(0, LOCAL_TOP),
      }
    }
  } catch {
    /* private mode / blocked storage */
  }
  return { best: 0, name: '', runs: [] }
}

function saveLocal(game: Game, l: Local) {
  try {
    window.localStorage.setItem(localKey(game), JSON.stringify(l))
  } catch {
    /* scores just won't be remembered */
  }
}

/** This device's personal best in each game (kept in either mode) */
export const useLocalBest = create<Record<Game, number>>()(() => ({ hoops: loadLocal('hoops').best, flags: loadLocal('flags').best }))

/** The name this device used last (to fill in the field): in this game, else in the other one */
export const lastName = (game: Game) => loadLocal(game).name || loadLocal(OTHER[game]).name

/** A round just ended: remember the personal best. True when it's a new one. */
export function noteRound(game: Game, score: number): boolean {
  const l = loadLocal(game)
  if (score <= l.best) return false
  saveLocal(game, { ...l, best: score })
  useLocalBest.setState({ [game]: score })
  return true
}

let localSeq = 0

/** Not connected: put the round on this device's board */
function keepLocal(game: Game, name: string, score: number): Posted {
  const l = loadLocal(game)
  const entry: Entry = { id: `local-${Date.now()}-${localSeq++}`, name, score, at: new Date().toISOString() }
  const all = [...l.runs, entry].sort(byScore)
  const top = all.slice(0, LOCAL_TOP)
  saveLocal(game, { ...l, name, runs: top })
  return { id: entry.id, rank: all.indexOf(entry) + 1, top }
}

/* ── the boards ────────────────────────────────────────────────────── */

export type BoardState = {
  /** the top 10, best first (null until loaded) */
  top: Entry[] | null
  status: 'idle' | 'loading' | 'ready' | 'error'
  /** true: the world's board · false: this device's */
  world: boolean
}

const fresh = (): BoardState => ({ top: null, status: 'idle', world: isLive() })
const useBoards = create<Record<Game, BoardState>>()(() => ({ hoops: fresh(), flags: fresh() }))

/** Read a game's board: `useBoard('flags', (b) => b.top)` */
export const useBoard = <T>(game: Game, pick: (b: BoardState) => T): T => useBoards((s) => pick(s[game]))

const setBoard = (game: Game, b: Partial<BoardState>) => useBoards.setState((s) => ({ [game]: { ...s[game], ...b } }))

const showLocal = (game: Game) => setBoard(game, { top: loadLocal(game).runs, status: 'ready', world: false })

/** Load a game's board: the world's when connected (asked when the game opens), else this device's. */
export async function loadBoard(game: Game): Promise<void> {
  if (!isLive()) return showLocal(game)
  if (useBoards.getState()[game].status === 'loading') return
  setBoard(game, { status: 'loading', world: true })
  try {
    const body = await supabaseFetch(
      `arcade_scores_ninaos?select=id,name,score,created_at&game=eq.${game}&order=score.desc,created_at.asc&limit=10`,
      { method: 'GET', headers: supabaseHeaders() },
    )
    if (!Array.isArray(body)) throw new SupabaseError(200, 'odd answer')
    setBoard(game, { top: body.map(toEntry).filter((e): e is Entry => e !== null), status: 'ready', world: true })
  } catch (err) {
    if (markMissing(err)) return showLocal(game)
    setBoard(game, { status: 'error' })
  }
}

/** A round starts: ask the database for its id (null when not connected, offline or busy: that round can't be posted). */
export async function startRound(game: Game): Promise<string | null> {
  if (!isLive()) return null
  try {
    const id = await rpc('ninaos_arcade_start', { p_game: game })
    return typeof id === 'string' && id ? id : null
  } catch (err) {
    markMissing(err)
    return null
  }
}

export type Posted = { id: string; rank: number; top: Entry[] }

/** A friendly reason a score couldn't be posted */
export class PostError extends Error {}

/**
 * Put a round on its game's board under this name: the world's (with the round's id from startRound),
 * or, when not connected, this device's.
 */
export async function postScore(game: Game, run: string | null, name: string, score: number): Promise<Posted> {
  const problem = nameProblem(name)
  if (problem) throw new PostError(problem)
  if (!isLive()) {
    const posted = keepLocal(game, name, score)
    setBoard(game, { top: posted.top, status: 'ready', world: false })
    return posted
  }
  if (!run) throw new PostError("this round couldn't join the world board: the leaderboard didn't answer when it started. play another?")

  let body: unknown
  try {
    body = await rpc('ninaos_arcade_submit', { p_run: run, p_name: name, p_score: score })
  } catch (err) {
    if (markMissing(err)) throw new PostError("the world leaderboard isn't open yet")
    const e = err instanceof SupabaseError ? err : new SupabaseError(0, '')
    if (e.status === 0) throw new PostError("couldn't reach the leaderboard. check your connection?")
    if (e.status === 429) throw new PostError('the leaderboard is extra busy. try again in a minute?')
    if (e.status === 409) throw new PostError('this round is already on the board, or too old. play another!')
    if (e.status === 422) throw new PostError("this round can't go on the board")
    // the database's own reasons for a name it refused are written to be shown
    const why = /^name: (.+)$/.exec(e.message)
    if (why) throw new PostError(why[1])
    throw new PostError(`the leaderboard hiccuped (${e.status}). try again?`)
  }

  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const top = Array.isArray(b.top) ? b.top.map(toEntry).filter((e): e is Entry => e !== null) : []
  const rank = typeof b.rank === 'number' && b.rank >= 1 ? Math.floor(b.rank) : 0
  const id = typeof b.id === 'string' ? b.id : ''
  const l = loadLocal(game)
  saveLocal(game, { ...l, name })
  setBoard(game, { top, status: 'ready', world: true })
  if (top[0]) useStats.setState({ [game]: { name: top[0].name, score: top[0].score } })
  return { id, rank, top }
}

/* ── what the site says about a game from the start ───────────────── */

/** The world's high score, else this device's best, else nothing yet */
export type Headline = { kind: 'world'; name: string; score: number } | { kind: 'mine'; score: number } | { kind: 'none' }

export function useHeadline(game: Game): Headline {
  const top = useStats((s) => (s.status === 'live' ? s[game] : null))
  const best = useLocalBest((s) => s[game])
  if (top) return { kind: 'world', name: top.name, score: top.score }
  if (best > 0) return { kind: 'mine', score: best }
  return { kind: 'none' }
}

/** What each game is called when a launcher names it to a screen reader */
const SPOKEN: Record<Game, string> = { hoops: 'Hoops, Nina’s arcade game', flags: 'Flags, Nina’s flag quiz' }

/** A game launcher's name for screen readers, with the headline */
export const launcherLabel = (game: Game, h: Headline) =>
  h.kind === 'world'
    ? `${SPOKEN[game]}. High score ${h.score} by ${h.name}. Play`
    : h.kind === 'mine'
      ? `${SPOKEN[game]}. Your best is ${h.score}. Play`
      : `${SPOKEN[game]}. Play`
