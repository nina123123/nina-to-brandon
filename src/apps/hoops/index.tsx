import { useEffect, useState } from 'react'
import { Board } from '../../components/arcade/Board'
import { loadBoard } from '../../lib/arcade'
import { useWindows } from '../../os/store'
import type { AppProps } from '../../os/types'
import { Cabinet } from './Cabinet'
import { MISSES } from './engine'

/*
 * Hoops: Nina's little arcade game. Swipe the ball up into a hoop that soon
 * starts sliding (faster and wilder each level) until your third miss, then put
 * your score on the leaderboard under your name (the world's
 * when the site is connected to Supabase, else this device's, see lib/arcade.ts).
 * This window is the cabinet (Cabinet.tsx: the game, its clock and buttons) with
 * the board beside it (below it when narrow). It holds still while its window
 * isn't the one in front. The same cabinet stands on the desktop too (shell/
 * desktop/DeskArcade.tsx).
 */

/** True while this window is the one in front (always true in the dev harness, which has no window) */
function useInFront(windowId: string) {
  return useWindows((s) => {
    const w = s.windows.find((x) => x.id === windowId)
    return !w || (!w.minimized && s.focusedId === windowId)
  })
}

export default function App({ windowId, isMobile }: AppProps) {
  const inFront = useInFront(windowId)
  const [posted, setPosted] = useState<string | null>(null)

  // the board: the world's (asked now that the game is open) or this device's
  useEffect(() => {
    void loadBoard('hoops')
  }, [])

  return (
    <div className="hoops" data-mobile={isMobile || undefined}>
      <div className="hoops__layout">
        <Cabinet variant="window" isMobile={isMobile} hold={!inFront} onPosted={setPosted} />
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
  )
}
