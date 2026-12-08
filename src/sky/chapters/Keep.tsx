import { chapters } from '../../content/chapters'
import { useMedia } from '../../lib/useMedia'
import { hash, openProject, projectsOf, tip, vars } from '../bits'
import { Pic } from '../Pic'

/*
 * Keep: the long-term pursuits, pegged to a string like prints left to dry.
 * A print opens its story.
 */

const PRINTS = projectsOf(chapters.find((c) => c.id === 'keep')?.category)

/** how far the string hangs at a point t (0 … 1) along it, as a share of its sag */
const droop = (t: number) => 4 * t * (1 - t)

export function Keep() {
  const narrow = useMedia('(max-width: 899px)')
  const perRow = narrow ? Math.ceil(PRINTS.length / 2) : PRINTS.length
  const rows = []
  for (let i = 0; i < PRINTS.length; i += perRow) rows.push(PRINTS.slice(i, i + perRow))

  return (
    <div className="stage">
      <div className="lines">
        {rows.map((row, r) => (
          <div key={r} className="line-row">
            <svg className="line-row__string" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 1 Q50 37 100 1" fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </svg>
            <ul className="line-row__prints">
              {row.map((p, i) => {
                const t = (i + 0.5) / row.length
                return (
                  <li key={p.id} style={vars({ '--drop': droop(t).toFixed(3), '--tilt': `${((hash(p.id) - 0.5) * 9).toFixed(2)}deg`, '--delay': `${(hash(p.id + 'd') * -4).toFixed(2)}s` })}>
                    <button type="button" className="peg" onClick={() => openProject(p.id, 'keep')} aria-label={`Read: ${p.title}`} {...tip(p.summary.length > 90 ? p.title : p.summary)}>
                      <span className="peg__clip" aria-hidden="true" />
                      <span className="peg__photo">{p.cover ? <Pic src={p.cover} alt={p.coverAlt ?? ''} sizes="(min-width: 900px) 170px, 30vw" focus={p.coverFocus} /> : <span style={{ background: `linear-gradient(140deg, ${p.colors[0]}, ${p.colors[1]})` }} />}</span>
                      <span className="peg__caption">{p.title}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
