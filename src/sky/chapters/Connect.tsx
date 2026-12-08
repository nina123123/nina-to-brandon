import { useState } from 'react'
import { profile } from '../../content/profile'
import { playSound } from '../../lib/sound'
import { hash, vars } from '../bits'
import { Pic } from '../Pic'
import type { ChapterProps } from '../Shell'
import { markGot } from '../site'

/*
 * Connect: a small pile of prints of Nina. A tap on the top one slides it to
 * the back of the pile.
 */

type Print = { src: string; alt: string; caption: string; focus?: string }

const PRINTS: Print[] = [
  ...(profile.avatar ? [{ src: profile.avatar, alt: profile.avatarAlt ?? profile.name, caption: `Hi, I'm ${profile.name}` }] : []),
  ...(profile.photos ?? []).map((p) => ({ src: p.src, alt: p.alt, caption: p.caption ?? '', focus: p.focus })),
]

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
          const tilt = (hash(p.src) - 0.5) * 13
          return (
            <button
              key={p.src}
              type="button"
              className="print"
              data-at={Math.min(at, 4)}
              data-last={at === n - 1 && n > 1 ? '' : undefined}
              style={vars({ '--tilt': `${tilt.toFixed(2)}deg`, zIndex: n - at })}
              onClick={next}
              tabIndex={at === 0 ? 0 : -1}
              aria-hidden={at !== 0}
              aria-label={at === 0 ? `${p.caption || 'A photo of Nina'}. Next photo` : undefined}
            >
              <span className="print__photo">
                <Pic src={p.src} alt={at === 0 ? p.alt : ''} sizes="(min-width: 900px) 300px, 60vw" focus={p.focus} eager={i < 2} />
              </span>
              <span className="print__caption">{p.caption}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
