import { chapters } from '../../content/chapters'
import { openProject, projectsOf, tip, vars } from '../bits'
import { Drawn } from '../Drawn'
import type { ChapterProps } from '../Shell'

/*
 * Explore: a strip of film for each exploration, drifting past. Its frames are
 * title cards, one for each part of that project's story, in the project's
 * colours (this site carries no photos). A frame opens the project.
 */

/** frames in one length of film: enough that a length is wider than any screen */
const LENGTH = 12

const REELS = projectsOf(chapters.find((c) => c.id === 'explore')?.category).map((p) => {
  const cards = p.story.length ? p.story.map((s) => s.heading) : [p.title]
  return { project: p, shots: Array.from({ length: Math.max(LENGTH, cards.length) }, (_, i) => cards[i % cards.length]) }
})

function Holes() {
  return <span className="film__holes" aria-hidden="true" />
}

export function Explore({ on }: ChapterProps) {
  return (
    <div className="stage">
      <div className="films" data-on={on || undefined}>
        {REELS.map(({ project, shots }, row) => (
          <div key={project.id} className="film" data-row={row % 2} style={vars({ '--frames': shots.length })}>
            <div className="film__run">
              {/* the same frames twice over: the strip loops without a seam */}
              {[0, 1].map((copy) => (
                <div key={copy} className="film__half" aria-hidden={copy === 1 || undefined}>
                  {shots.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      className="film__frame"
                      onClick={() => openProject(project.id, 'explore')}
                      tabIndex={copy === 1 || i > 0 ? -1 : 0}
                      aria-label={i === 0 ? `Read: ${project.title}` : undefined}
                      {...tip(project.title)}
                    >
                      <Holes />
                      <span className="film__photo">
                        <Drawn colors={project.colors} sign={project.emoji} words={s} />
                      </span>
                      <Holes />
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <span className="film__label">{project.title}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
