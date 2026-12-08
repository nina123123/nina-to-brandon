import { useEffect, useState } from 'react'
import { Board } from '../../components/arcade/Board'
import { loadBoard } from '../../lib/arcade'
import { useWindows } from '../../os/store'
import type { AppProps } from '../../os/types'
import { FlagGame } from './FlagGame'
import { FIRE_AT, PENALTY, ROUND } from './quiz'

/*
 * Flags: Nina's flag quiz. 60 seconds to name as many of the world's flags as
 * you can, four names to choose from, then your score on the leaderboard under
 * your name (the world's when the site is connected to Supabase, else
 * this device's, see lib/arcade.ts). This window is the game (FlagGame.tsx)
 * with the board beside it (below it when narrow). It holds still while its
 * window isn't the one in front. The same game is the second tab of the
 * desktop's arcade widget (shell/desktop/DeskArcade.tsx).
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
    void loadBoard('flags')
  }, [])

  return (
    <div className="flags" data-mobile={isMobile || undefined}>
      <div className="flags__layout">
        <FlagGame variant="window" isMobile={isMobile} hold={!inFront} onPosted={setPosted} />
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
  )
}
