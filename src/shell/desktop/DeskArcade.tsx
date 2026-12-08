import { lazy, Suspense, useId, useState, type KeyboardEvent } from 'react'
import { Cabinet } from '../../apps/hoops/Cabinet'
import { useHeadline, type Game } from '../../lib/arcade'
import { rectOf } from '../../os/anchors'
import { preloadApp } from '../../os/preload'
import { useWindows } from '../../os/store'
import './deskarcade.css'

const FlagGame = lazy(() => import('../../apps/flags/FlagGame').then((m) => ({ default: m.FlagGame })))

/*
 * Nina's arcade on the desktop: a wallpaper widget with both games, playable
 * right there (slot ARCADE in deskDecor.ts, loaded lazily by DecorLayer), one
 * tab each: Hoops (the same cabinet as its app, apps/hoops/Cabinet.tsx) and
 * Flags (apps/flags/FlagGame.tsx). The header's button shows the game's high
 * score (the world's, or this device's best) and opens its app, where the
 * whole board is. The tab picked last is the one showing next visit.
 *
 * A round holds still while its tab is hidden, and while a window is the one
 * in front (like the apps' rounds while their window isn't): clicking the
 * widget (any of the wallpaper) brings the desktop back in front, and so does
 * keyboard focus landing in it.
 */

const GAMES: { id: Game; name: string; icon: string }[] = [
  { id: 'hoops', name: 'Hoops', icon: '🏀' },
  { id: 'flags', name: 'Flags', icon: '🌍' },
]

const TAB_KEY = 'ninaos-arcade-tab'

function savedTab(): Game {
  try {
    return window.localStorage.getItem(TAB_KEY) === 'flags' ? 'flags' : 'hoops'
  } catch {
    return 'hoops'
  }
}

const openGame = (game: Game, from: HTMLElement) => useWindows.getState().open(game, { origin: rectOf(from) ?? undefined })

/** True while a window is the one in front (the visitor has turned to it) */
const useWindowInFront = () => useWindows((s) => s.windows.some((w) => w.id === s.focusedId && !w.minimized))

/** Keyboard focus landing on the arcade puts the windows behind, as clicking the wallpaper does */
const deskInFront = () => {
  if (useWindows.getState().focusedId) useWindows.setState({ focusedId: null })
}

/** The header's high score: it opens the game's app, with the whole board */
function BoardButton({ game, name }: { game: Game; name: string }) {
  const h = useHeadline(game)
  const label =
    h.kind === 'world'
      ? `${name} leaderboard: high score ${h.score} by ${h.name}. Opens ${name}`
      : h.kind === 'mine'
        ? `${name} leaderboard: your best is ${h.score}. Opens ${name}`
        : `${name} leaderboard. Opens ${name}`
  return (
    <button
      type="button"
      className="darcade__board"
      aria-label={label}
      onClick={(e) => openGame(game, e.currentTarget)}
      onPointerEnter={() => preloadApp(game)}
      onFocus={() => preloadApp(game)}
    >
      <span aria-hidden="true">🏆</span>
      <span className="darcade__top" aria-hidden="true">
        {h.kind === 'world' ? (
          <>
            <b>{h.score}</b> {h.name}
          </>
        ) : h.kind === 'mine' ? (
          <>
            best <b>{h.score}</b>
          </>
        ) : (
          'board'
        )}
      </span>
      <span aria-hidden="true">↗</span>
    </button>
  )
}

export default function DeskArcade() {
  const ids = useId()
  const windowInFront = useWindowInFront()
  const [tab, setTab] = useState<Game>(savedTab)
  // a game is set up the first time its tab shows, then kept (a round in it holds still while it's hidden)
  const [opened, setOpened] = useState<Record<Game, boolean>>(() => ({ hoops: tab === 'hoops', flags: tab === 'flags' }))

  const pick = (game: Game, focus = false) => {
    setTab(game)
    setOpened((o) => (o[game] ? o : { ...o, [game]: true }))
    try {
      window.localStorage.setItem(TAB_KEY, game)
    } catch {
      /* it just won't be remembered */
    }
    if (focus) document.getElementById(`${ids}-tab-${game}`)?.focus()
  }

  // the tabs: ← → (and Home / End) move between them
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = GAMES.findIndex((g) => g.id === tab)
    const to =
      e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? GAMES.length - 1 : null
    if (to === null) return
    e.preventDefault()
    pick(GAMES[(to + GAMES.length) % GAMES.length].id, true)
  }

  const current = GAMES.find((g) => g.id === tab) ?? GAMES[0]

  return (
    <section className="darcade" aria-label="Nina’s arcade" onFocus={deskInFront}>
      <div className="darcade__head">
        <div className="darcade__tabs" role="tablist" aria-label="Games" onKeyDown={onTabKey}>
          {GAMES.map((g) => (
            <button
              key={g.id}
              id={`${ids}-tab-${g.id}`}
              type="button"
              role="tab"
              className="darcade__tab"
              aria-selected={tab === g.id}
              aria-controls={`${ids}-panel-${g.id}`}
              tabIndex={tab === g.id ? 0 : -1}
              onClick={() => pick(g.id)}
              // fetch the game while the pointer is on its way
              onPointerEnter={() => {
                if (g.id === 'flags') void import('../../apps/flags/FlagGame')
              }}
            >
              <span aria-hidden="true">{g.icon}</span> {g.name.toLowerCase()}
            </button>
          ))}
        </div>
        <BoardButton key={current.id} game={current.id} name={current.name} />
      </div>
      {GAMES.map((g) => (
        <div
          key={g.id}
          id={`${ids}-panel-${g.id}`}
          role="tabpanel"
          aria-labelledby={`${ids}-tab-${g.id}`}
          className="darcade__panel"
          hidden={tab !== g.id}
        >
          {!opened[g.id] ? null : g.id === 'hoops' ? (
            <Cabinet variant="desk" hold={windowInFront || tab !== 'hoops'} onOpenGame={(from) => openGame('hoops', from)} />
          ) : (
            <Suspense fallback={null}>
              <FlagGame variant="desk" hold={windowInFront || tab !== 'flags'} onOpenGame={(from) => openGame('flags', from)} />
            </Suspense>
          )}
        </div>
      ))}
    </section>
  )
}
