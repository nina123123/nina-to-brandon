import { useEffect, useState } from 'react'
import { FlagGame } from '../games/flags/FlagGame'
import { FIRE_AT, PENALTY, ROUND } from '../games/flags/quiz'
import { Cabinet } from '../games/hoops/Cabinet'
import { MISSES } from '../games/hoops/engine'
import { Board } from '../games/arcade/Board'
import { loadBoard, type Game } from '../lib/arcade'
import { useIsMobile } from '../lib/useMedia'

/*
 * A game, opened from the Play page: the game itself with its leaderboard
 * beside it (below it when narrow). The games are the same ones as on Nina's
 * first site (src/games/hoops, src/games/flags).
 */

const TITLE: Record<Game, string> = { hoops: 'Hoops', flags: 'Flags' }

export default function Games({ id }: { id: Game }) {
  const isMobile = useIsMobile()
  const [posted, setPosted] = useState<string | null>(null)

  // the board: the world's (asked now that the game is open) or this device's
  useEffect(() => {
    void loadBoard(id)
  }, [id])

  return (
    <div className="play">
      <h1 className="play__title">{TITLE[id]}</h1>
      {id === 'hoops' ? (
        <div className="hoops" data-mobile={isMobile || undefined}>
          <div className="hoops__layout">
            <Cabinet variant="window" isMobile={isMobile} hold={false} onPosted={setPosted} />
            <aside className="hoops__side">
              <Board game="hoops" highlight={posted} empty="no scores yet. be the first! 🏀">
                <li>
                  <b>2</b> a basket
                </li>
                <li>
                  <b>3</b> a swish (no rim, no board)
                </li>
                <li>
                  <b>×2</b> on fire: after three in a row, until you miss 🔥
                </li>
                <li>
                  <b>{MISSES}</b> misses and you’re out (a new level gives one back)
                </li>
              </Board>
            </aside>
          </div>
        </div>
      ) : (
        <div className="flags" data-mobile={isMobile || undefined}>
          <div className="flags__layout">
            <FlagGame variant="window" isMobile={isMobile} hold={false} onPosted={setPosted} />
            <aside className="flags__side">
              <Board game="flags" highlight={posted} empty="no scores yet. be the first! 🌍">
                <li>
                  <b>1</b> a flag you name
                </li>
                <li>
                  <b>×2</b> on fire: {FIRE_AT} in a row 🔥
                </li>
                <li>
                  <b>−{PENALTY}s</b> a wrong guess
                </li>
                <li>
                  <b>{ROUND}s</b> of thinking time
                </li>
              </Board>
            </aside>
          </div>
        </div>
      )}
    </div>
  )
}
