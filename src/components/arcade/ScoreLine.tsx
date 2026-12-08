import type { Headline } from '../../lib/arcade'

/** A game launcher's line under its title: the world's high score, this device's best, or a nudge to play */
export function ScoreLine({ h, nudge }: { h: Headline; nudge: string }) {
  if (h.kind === 'world')
    return (
      <>
        high score <b>{h.score}</b> · {h.name}
      </>
    )
  if (h.kind === 'mine')
    return (
      <>
        your best <b>{h.score}</b>
      </>
    )
  return <>{nudge}</>
}
