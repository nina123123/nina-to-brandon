import { useState } from 'react'
import { chapters } from '../../content/chapters'
import { playSound } from '../../lib/sound'
import { openProject, projectsOf } from '../bits'
import { Drawn } from '../Drawn'
import { Pic } from '../Pic'
import type { ChapterProps } from '../Shell'
import { markGot } from '../site'

/*
 * Build: an old monitor. Its desktop has an icon per initiative; a click on
 * one "runs" it on the screen (the project's colours, its numbers) and from
 * there the whole story opens.
 */

const APPS = projectsOf(chapters.find((c) => c.id === 'build')?.category)

const fmt = new Intl.NumberFormat('en-US')

export function Build({ on }: ChapterProps) {
  const [running, setRunning] = useState<string | null>(null)
  const app = APPS.find((p) => p.id === running)

  // leaving the page switches the program off
  if (!on && running) setRunning(null)

  const run = (id: string) => {
    setRunning(id)
    playSound('open')
    markGot('build')
  }

  return (
    <div className="stage">
      <div className="crt">
        <div className="crt__case">
          <div className="crt__screen" data-running={app ? '' : undefined}>
            {app ? (
              <div className="crt__app" key={app.id}>
                {app.cover ? (
                  <Pic className="crt__cover" src={app.cover} alt={app.coverAlt ?? ''} sizes="(min-width: 900px) 520px, 90vw" focus={app.coverFocus} />
                ) : (
                  <Drawn className="crt__cover" colors={app.colors} sign={app.emoji} />
                )}
                <div className="crt__shade" />
                <button type="button" className="crt__quit" onClick={() => setRunning(null)} aria-label={`Close ${app.title}`}>
                  ×
                </button>
                <div className="crt__info">
                  <p className="crt__kicker">
                    {app.role}
                    {app.year ? ` · ${app.year}` : ''}
                  </p>
                  <h3 className="crt__title">{app.title}</h3>
                  {app.stats && (
                    <ul className="crt__stats">
                      {app.stats.slice(0, 3).map((s) => (
                        <li key={s.label}>
                          <b>
                            {s.prefix}
                            {fmt.format(s.value)}
                            {s.suffix}
                          </b>
                          <span>{s.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button type="button" className="crt__open" onClick={() => openProject(app.id, 'build')}>
                    Read the story →
                  </button>
                </div>
              </div>
            ) : (
              <div className="crt__desk">
                <p className="crt__bar">
                  <span>nina</span>
                  <span>{APPS.length} programs</span>
                </p>
                <ul className="crt__icons">
                  {APPS.map((p) => (
                    <li key={p.id}>
                      <button type="button" className="crt__icon" onClick={() => run(p.id)}>
                        <span className="crt__glyph" style={{ background: `linear-gradient(140deg, ${p.colors[0]}, ${p.colors[1]})` }} aria-hidden="true">
                          {p.emoji}
                        </span>
                        <span className="crt__name">{p.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="crt__prompt" aria-hidden="true">
                  &gt; click a program to run it<i>_</i>
                </p>
              </div>
            )}
            <span className="crt__lines" aria-hidden="true" />
            <span className="crt__glare" aria-hidden="true" />
          </div>
          <div className="crt__chin" aria-hidden="true">
            <span className="crt__badge">NINA</span>
            <span className="crt__led" data-on={app ? '' : undefined} />
          </div>
        </div>
        <div className="crt__neck" aria-hidden="true" />
        <div className="crt__foot" aria-hidden="true" />
      </div>
    </div>
  )
}
