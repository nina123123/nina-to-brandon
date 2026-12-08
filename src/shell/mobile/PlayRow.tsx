import type { MouseEvent } from 'react'
import { FlagFan } from '../../apps/flags/FlagFan'
import { HoopArt } from '../../apps/hoops/HoopArt'
import { ScoreLine } from '../../components/arcade/ScoreLine'
import { LikeButton } from '../../components/LikeButton'
import { launcherLabel, useHeadline } from '../../lib/arcade'
import { rectOf } from '../../os/anchors'
import { preloadApp } from '../../os/preload'
import { useWindows } from '../../os/store'

/*
 * First under the greeting: the arcade's two games (with their high scores) and
 * the like button, the things on NinaOS every visitor can join in. Hoops and
 * the like button side by side, the flag quiz across the row under them. They
 * come in as they're scrolled to (data-reveal, see HomeScreen).
 */

function HoopsWidget() {
  const open = useWindows((s) => s.open)
  const h = useHeadline('hoops')
  return (
    <button
      type="button"
      className="mwidget mwidget--hoops glass"
      data-reveal="card"
      aria-label={launcherLabel('hoops', h)}
      onClick={(e: MouseEvent<HTMLElement>) => open('hoops', { origin: rectOf(e.currentTarget) ?? undefined })}
      onPointerDown={() => preloadApp('hoops')}
    >
      <HoopArt className="mwidget__hoop" />
      <span className="mwidget__kicker kicker" aria-hidden="true">
        arcade
      </span>
      <span className="mwidget__track" aria-hidden="true">
        <span className="mwidget__title">shoot hoops</span>
        <span className="mwidget__score">
          <ScoreLine h={h} nudge="3 misses and you’re out. go! 🏀" />
        </span>
      </span>
    </button>
  )
}

function FlagsWidget() {
  const open = useWindows((s) => s.open)
  const h = useHeadline('flags')
  return (
    <button
      type="button"
      className="mwidget mwidget--flags glass"
      data-reveal="card"
      aria-label={launcherLabel('flags', h)}
      onClick={(e: MouseEvent<HTMLElement>) => open('flags', { origin: rectOf(e.currentTarget) ?? undefined })}
      onPointerDown={() => preloadApp('flags')}
    >
      <FlagFan className="mwidget__fan" />
      <span className="mwidget__kicker kicker" aria-hidden="true">
        quiz
      </span>
      <span className="mwidget__track" aria-hidden="true">
        <span className="mwidget__title">guess the flag</span>
        <span className="mwidget__score">
          <ScoreLine h={h} nudge="60 seconds. how many? 🌍" />
        </span>
      </span>
    </button>
  )
}

export function PlayRow() {
  return (
    <div className="mplay">
      <HoopsWidget />
      <div className="mwidget-slot" data-reveal="card">
        <LikeButton variant="widget" />
      </div>
      <FlagsWidget />
    </div>
  )
}
