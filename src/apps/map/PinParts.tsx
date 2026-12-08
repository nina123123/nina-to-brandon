import type { Place } from '../../content/types'
import { Flag } from './Flag'
import { exclaim, flagsOf } from './mapData'

/*
 * The pieces every map pin is made of, shared by the flat map (WorldMap) and
 * the desktop globe (DeskGlobe): the heart / star art inside a pin button and
 * the hello tooltip. Their styles are the .wm-pin* and .wm-tip* rules in
 * map.css (colours come from the --wm-* tokens on the surrounding .wm).
 */

const HEART =
  'M12 21.2C9.3 19.3 2 14.4 2 8.6 2 5.4 4.5 3 7.6 3c1.9 0 3.5 1 4.4 2.5C12.9 4 14.5 3 16.4 3 19.5 3 22 5.4 22 8.6c0 5.8-7.3 10.7-10 12.6Z'
const STAR = (() => {
  let d = ''
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180
    const r = i % 2 ? 4.6 : 10
    d += `${i ? 'L' : 'M'}${(12 + Math.cos(a) * r).toFixed(2)} ${(12.6 + Math.sin(a) * r).toFixed(2)}`
  }
  return `${d}Z`
})()

/** A pin's mark: a glossy heart for a home, a star for everywhere else */
export function PinArt({ home }: { home: boolean }) {
  return (
    <svg className="wm-pin__svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {home ? (
        <>
          <path d={HEART} className="wm-pin__shape" />
          <path d="M6.6 7.4c.5-1.3 1.6-2 2.8-2" className="wm-pin__shine" />
        </>
      ) : (
        <path d={STAR} className="wm-pin__shape" />
      )}
    </svg>
  )
}

/** Inside of the hover / focus tooltip: flags, names, hello in the local language, the call to action */
export function Tip({ place, touch }: { place: Place; touch: boolean }) {
  const home = place.kind === 'home'
  return (
    <>
      <span className="wm-tip__head">
        <span className="wm-tip__flags">
          {flagsOf(place).map((c) => (
            <Flag key={c} code={c} size={12} />
          ))}
        </span>
        <span className="wm-tip__name">{place.name}</span>
        {place.local ? (
          <span className="wm-tip__local" lang={place.localLang ?? place.greetings[0].lang}>
            {place.local}
          </span>
        ) : null}
        {home ? <span className="wm-tip__home">home ♥</span> : null}
      </span>
      <span className="wm-tip__hello">
        {/* dir="auto": a right-to-left hello (Arabic) keeps its "!" at its own end */}
        {place.greetings.map((g) => (
          <span key={g.lang} lang={g.lang} dir="auto">
            {exclaim(g.text, g.lang)}
          </span>
        ))}
      </span>
      <span className="wm-tip__sub">
        {place.greetings
          .map((g) => (g.romanized ? `${g.romanized} · ${g.language.toLowerCase()}` : g.language.toLowerCase()))
          .join(' · ')}
        <span className="wm-tip__cta">{touch ? 'tap' : 'click'} for a postcard ✉️</span>
      </span>
    </>
  )
}
