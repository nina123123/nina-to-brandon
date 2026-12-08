import { useId, type ReactNode } from 'react'
import { loadBoard, useBoard, useLocalBest, type Game } from '../../lib/arcade'
import './arcade.css'

/*
 * A game's leaderboard, beside the game in its window: the world's top 10
 * (this device's while the site isn't connected), best first, under the names
 * players gave (cut short with … in the narrow column, whole on hover).
 * A score just posted is highlighted; the game's rules sit underneath (the
 * children: <li>s) for a quick look mid-round.
 */

type Props = {
  game: Game
  /** the id of a score just posted */
  highlight: string | null
  /** said while the board is empty */
  empty: string
  children: ReactNode
}

export function Board({ game, highlight, empty, children }: Props) {
  const ids = useId()
  const top = useBoard(game, (b) => b.top)
  const status = useBoard(game, (b) => b.status)
  const world = useBoard(game, (b) => b.world)
  const best = useLocalBest((s) => s[game])

  return (
    <section className="hboard" aria-labelledby={`${ids}-title`}>
      <div className="hboard__head">
        <h3 id={`${ids}-title`} className="hboard__title">
          high scores
        </h3>
        <span className="kicker hboard__where">{world ? 'the whole world 🌍' : 'this device'}</span>
      </div>

      {!world ? <p className="hboard__note">the world leaderboard opens soon ✨ for now, scores stay on this device.</p> : null}

      {status === 'loading' && !top ? (
        <p className="hboard__state" role="status">
          loading the board…
        </p>
      ) : null}
      {status === 'error' ? (
        <p className="hboard__state" role="alert">
          couldn’t load the board.{' '}
          <button type="button" className="hboard__retry" onClick={() => void loadBoard(game)}>
            try again
          </button>
        </p>
      ) : null}

      {top && top.length ? (
        <ol className="hboard__list">
          {top.map((e, i) => (
            <li key={e.id} className="hboard__row" data-rank={i < 3 ? i + 1 : undefined} data-mine={e.id === highlight || undefined}>
              <span className="hboard__rank">{i + 1}</span>
              <span className="hboard__name" title={e.name}>
                {e.name}
              </span>
              <span className="hboard__score">
                {e.score}
                <span className="sr-only"> points</span>
              </span>
            </li>
          ))}
        </ol>
      ) : top ? (
        <p className="hboard__empty">{empty}</p>
      ) : null}

      {best > 0 ? (
        <p className="hboard__best">
          your best <b>{best}</b>
        </p>
      ) : null}

      <ul className="hboard__rules" aria-label="Scoring">
        {children}
      </ul>
    </section>
  )
}
