import { useLayoutEffect, useRef, useState } from 'react'
import { chapters } from '../../content/chapters'
import { useReducedMotion } from '../../lib/useMedia'
import { hash, openProject, projectsOf, tip, vars } from '../bits'
import { markGot } from '../site'

/*
 * Lead: a shelf of books, one per thing Nina has led. A book opens its story.
 * The shelf can be put in Nina's own order, or by time.
 */

const BOOKS = projectsOf(chapters.find((c) => c.id === 'lead')?.category)

type Sort = 'shelf' | 'time'

export function Lead() {
  const [sort, setSort] = useState<Sort>('shelf')
  const reduced = useReducedMotion()
  const books = sort === 'shelf' ? BOOKS : [...BOOKS].sort((a, b) => b.sortDate - a.sortDate)

  const rowRef = useRef<HTMLDivElement>(null)
  /** where each book stood before the shelf was re-ordered */
  const before = useRef(new Map<string, number>())

  const pick = (s: Sort) => {
    rowRef.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => before.current.set(el.dataset.id ?? '', el.getBoundingClientRect().left))
    setSort(s)
    markGot('lead')
  }

  // the books slide from where they stood to their new places
  useLayoutEffect(() => {
    const was = before.current
    if (!reduced) {
      rowRef.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((el) => {
        const from = was.get(el.dataset.id ?? '')
        if (from === undefined) return
        const dx = from - el.getBoundingClientRect().left
        if (Math.abs(dx) > 1) el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }], { duration: 620, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' })
      })
    }
    was.clear()
  }, [sort, reduced])

  return (
    <div className="stage">
      <div className="shelf">
        <div className="shelf__sort" role="group" aria-label="Order of the books">
          {(['shelf', 'time'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={sort === s} onClick={() => pick(s)}>
              {s === 'shelf' ? 'Shelf' : 'Time'}
            </button>
          ))}
        </div>
        <div className="shelf__row" ref={rowRef}>
          {books.map((p) => {
            const h = hash(p.id)
            const w = hash(p.id + 'w')
            return (
              <button
                key={p.id}
                data-id={p.id}
                type="button"
                className="book"
                style={vars({
                  '--h': (0.78 + h * 0.22).toFixed(3),
                  '--w': (0.8 + w * 0.5).toFixed(3),
                  '--a': p.colors[0],
                  '--b': p.colors[1],
                  '--lean': `${((hash(p.id + 'l') - 0.5) * 1.6).toFixed(2)}deg`,
                })}
                onClick={() => openProject(p.id, 'lead')}
                aria-label={`Read: ${p.title}`}
                {...tip(p.subtitle ? `${p.title} · ${p.subtitle}` : p.title)}
              >
                <span className="book__spine">
                  <span className="book__band" />
                  <span className="book__title">{p.title}</span>
                  <span className="book__mark" aria-hidden="true">
                    {p.emoji}
                  </span>
                  <span className="book__band" />
                </span>
              </button>
            )
          })}
        </div>
        <div className="shelf__board" aria-hidden="true" />
      </div>
    </div>
  )
}
