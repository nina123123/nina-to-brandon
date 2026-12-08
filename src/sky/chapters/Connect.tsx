import { useState } from 'react'
import { profile } from '../../content/profile'
import { playSound } from '../../lib/sound'
import { hash, vars } from '../bits'
import { Drawn } from '../Drawn'
import type { ChapterProps } from '../Shell'
import { markGot } from '../site'

/*
 * Connect: a small pile of cards about Nina, drawn rather than photographed
 * (profile.moments). A tap on the top one slides it to the back of the pile.
 */

const PRINTS = profile.moments ?? []

export function Connect({ on }: ChapterProps) {
  const [top, setTop] = useState(0)
  const n = PRINTS.length

  const next = () => {
    setTop((t) => (t + 1) % n)
    playSound('pop')
    markGot('connect')
  }

  return (
    <div className="stage">
      <div className="prints" data-on={on || undefined}>
        {PRINTS.map((p, i) => {
          const at = (i - top + n) % n
          // the one just sent back is last in the pile
          const tilt = (hash(p.caption) - 0.5) * 13
          return (
            <button
              key={p.caption}
              type="button"
              className="print"
              data-at={Math.min(at, 4)}
              data-last={at === n - 1 && n > 1 ? '' : undefined}
              style={vars({ '--tilt': `${tilt.toFixed(2)}deg`, zIndex: n - at })}
              onClick={next}
              tabIndex={at === 0 ? 0 : -1}
              aria-hidden={at !== 0}
              aria-label={at === 0 ? `${p.caption}. Next card` : undefined}
            >
              <span className="print__photo">
                <Drawn colors={p.colors} sign={p.emoji} />
              </span>
              <span className="print__caption">{p.caption}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
