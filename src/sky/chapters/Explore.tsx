import { chapters } from '../../content/chapters'
import { openProject, projectsOf, shotsOf, tip, vars } from '../bits'
import { Pic } from '../Pic'
import type { ChapterProps } from '../Shell'

/*
 * Explore: a strip of film for each exploration, its frames the photos of that
 * project, drifting past. A frame opens the project.
 */

const REELS = projectsOf(chapters.find((c) => c.id === 'explore')?.category).map((p) => ({ project: p, shots: shotsOf(p) }))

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
                      key={s.src}
                      type="button"
                      className="film__frame"
                      onClick={() => openProject(project.id, 'explore')}
                      tabIndex={copy === 1 || i > 0 ? -1 : 0}
                      aria-label={i === 0 ? `Read: ${project.title}` : undefined}
                      {...tip(project.title)}
                    >
                      <Holes />
                      <span className="film__photo">
                        <Pic src={s.src} alt={copy === 0 ? s.alt : ''} sizes="240px" focus={s.focus} />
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
