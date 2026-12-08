import { useCallback, useEffect, useRef } from 'react'
import { door } from '../content/chapters'
import { openDoor, openRoute, useSite } from './site'

/*
 * The door. The site starts outside it, under the stars: a painted door with
 * Nina's name on a brass plate and a mailbox beside it. A click on it, a scroll,
 * a swipe up or the down arrow opens it, light pours out, and the page walks
 * through into the first chapter.
 *
 * The door is drawn here, in SVG: nothing to download before the first paint.
 */

function Frame() {
  return (
    <svg className="door__frame" viewBox="0 0 330 660" aria-hidden="true">
      <defs>
        <filter id="gate-wood-v" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.55 0.012" numOctaves="4" seed="8" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.7 0 0 0 -0.52" />
          <feComposite in2="SourceGraphic" operator="in" result="grain" />
          <feFlood floodColor="#2a1407" />
          <feComposite in2="grain" operator="in" result="dark" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="dark" />
          </feMerge>
        </filter>
        <filter id="gate-wood-h" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.55" numOctaves="4" seed="5" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.7 0 0 0 -0.52" />
          <feComposite in2="SourceGraphic" operator="in" result="grain" />
          <feFlood floodColor="#2a1407" />
          <feComposite in2="grain" operator="in" result="dark" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="dark" />
          </feMerge>
        </filter>
        <linearGradient id="gate-post" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#5d3517" />
          <stop offset="0.18" stopColor="#9a6233" />
          <stop offset="0.5" stopColor="#7f4d25" />
          <stop offset="0.86" stopColor="#8f592c" />
          <stop offset="1" stopColor="#4a2910" />
        </linearGradient>
        <linearGradient id="gate-beam" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#6a3d1b" />
          <stop offset="0.25" stopColor="#a06836" />
          <stop offset="0.7" stopColor="#84512a" />
          <stop offset="1" stopColor="#4a2910" />
        </linearGradient>
      </defs>
      {/* the two posts, the lintel and the sill */}
      <rect x="0" y="0" width="34" height="660" fill="url(#gate-post)" filter="url(#gate-wood-v)" />
      <rect x="296" y="0" width="34" height="660" fill="url(#gate-post)" filter="url(#gate-wood-v)" />
      <path d="M0 0H330L296 34H34Z" fill="url(#gate-beam)" filter="url(#gate-wood-h)" />
      <path d="M34 636H296L330 660H0Z" fill="url(#gate-beam)" filter="url(#gate-wood-h)" />
      {/* the mitred corners and the inner edge catch a little light */}
      <path d="M0 0L34 34M330 0L296 34" stroke="#2c1608" strokeWidth="1.2" opacity="0.7" />
      <rect x="34.5" y="34.5" width="261" height="601" fill="none" stroke="#1d0e05" strokeWidth="2" opacity="0.85" />
      <rect x="0.75" y="0.75" width="328.5" height="658.5" fill="none" stroke="#c98e55" strokeWidth="1" opacity="0.35" />
    </svg>
  )
}

function Panel({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      {/* the groove around a raised panel: dark above and to the left, lit below and to the right */}
      <rect x={x} y={y} width={w} height={h} fill="#123c36" />
      <path d={`M${x} ${y + h}V${y}H${x + w}`} fill="none" stroke="#0a2622" strokeWidth="3" />
      <path d={`M${x + w} ${y}V${y + h}H${x}`} fill="none" stroke="#3f8377" strokeWidth="1.6" opacity="0.8" />
      <rect x={x + 7} y={y + 7} width={w - 14} height={h - 14} fill="url(#gate-paint)" />
      <path d={`M${x + 7} ${y + h - 7}V${y + 7}H${x + w - 7}`} fill="none" stroke="#4c9486" strokeWidth="1.3" opacity="0.75" />
      <path d={`M${x + w - 7} ${y + 7}V${y + h - 7}H${x + 7}`} fill="none" stroke="#0c2e29" strokeWidth="1.6" />
      {/* where the paint has worn to the brass-coloured wood underneath */}
      <path d={`M${x + 1} ${y + h * 0.3}v${h * 0.12}M${x + w - 1} ${y + h * 0.62}v${h * 0.09}`} stroke="#b9853f" strokeWidth="1" opacity="0.5" />
    </g>
  )
}

function Leaf() {
  return (
    <svg className="door__leaf-art" viewBox="0 0 262 602" aria-hidden="true">
      <defs>
        <filter id="gate-brush" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.4 0.006" numOctaves="3" seed="21" />
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.25 0 0 0 -0.5" />
          <feComposite in2="SourceGraphic" operator="in" result="strokes" />
          <feFlood floodColor="#06211d" />
          <feComposite in2="strokes" operator="in" result="dark" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="dark" />
          </feMerge>
        </filter>
        <linearGradient id="gate-paint" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2a6b60" />
          <stop offset="0.5" stopColor="#1f574e" />
          <stop offset="1" stopColor="#18463f" />
        </linearGradient>
        <linearGradient id="gate-brass" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e6c46f" />
          <stop offset="0.45" stopColor="#b8913d" />
          <stop offset="1" stopColor="#8b6a26" />
        </linearGradient>
        <linearGradient id="gate-brass-side" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#8b6a26" />
          <stop offset="0.4" stopColor="#ecd08a" />
          <stop offset="1" stopColor="#8f6d28" />
        </linearGradient>
      </defs>

      <g filter="url(#gate-brush)">
        <rect width="262" height="602" fill="url(#gate-paint)" />
        <Panel x={24} y={34} w={96} h={280} />
        <Panel x={142} y={34} w={96} h={280} />
        <Panel x={24} y={408} w={96} h={160} />
        <Panel x={142} y={408} w={96} h={160} />
      </g>
      {/* worn edges */}
      <rect x="0.75" y="0.75" width="260.5" height="600.5" fill="none" stroke="#b9853f" strokeWidth="1.5" opacity="0.5" />
      <rect x="2.5" y="2.5" width="257" height="597" fill="none" stroke="#0b2925" strokeWidth="2" opacity="0.7" />

      {/* a four-pointed star, set into the top rail */}
      <path d="M131 6c1.4 6.6 3 8.200 9.6 9.600c-6.600 1.400-8.200 3-9.600 9.600c-1.400-6.600-3-8.200-9.600-9.600c6.600-1.400 8.200-3 9.600-9.600z" fill="#e0a54a" />

      {/* the brass plate */}
      <g>
        <rect x="59" y="335" width="144" height="46" rx="2.5" fill="#5f4718" />
        <rect x="58" y="333" width="144" height="46" rx="2.5" fill="url(#gate-brass)" />
        <rect x="60.5" y="335.5" width="139" height="41" rx="1.5" fill="none" stroke="#f3dc9c" strokeWidth="0.8" opacity="0.6" />
        <circle cx="65.5" cy="356" r="1.5" fill="#6f531c" />
        <circle cx="194.5" cy="356" r="1.5" fill="#6f531c" />
        <text className="door__name" x="130" y={door.also ? 355.5 : 362} textAnchor="middle">
          {door.name}
        </text>
        {door.also && (
          <text className="door__also" x="130" y="370.500" textAnchor="middle">
            {door.also}
          </text>
        )}
      </g>

      {/* the handle: a back plate, a lever and a keyhole */}
      <g>
        <rect x="233" y="262" width="16" height="92" rx="7" fill="#3f300f" />
        <rect x="232" y="260" width="16" height="92" rx="7" fill="url(#gate-brass-side)" />
        <path d="M241 288c-10 0-22-1-34 1c-5 1-5 8 0 8.500c11 1 23 0 34-0.500z" fill="#5a4315" />
        <path d="M241 285c-10 0-22-1-34 1c-5 1-5 8 0 8.500c11 1 23 0 34-0.500z" fill="url(#gate-brass)" />
        <circle cx="240" cy="290" r="6.500" fill="url(#gate-brass)" stroke="#6f531c" strokeWidth="0.8" />
        <path d="M240 322a3.200 3.200 0 0 1 1.800 5.800l1 7h-5.600l1-7a3.200 3.200 0 0 1 1.800-5.800z" fill="#2a1f08" />
      </g>
    </svg>
  )
}

function Mailbox() {
  return (
    <svg viewBox="0 0 84 116" aria-hidden="true">
      <defs>
        <linearGradient id="gate-box" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2c6d62" />
          <stop offset="1" stopColor="#163f39" />
        </linearGradient>
      </defs>
      <rect x="4" y="22" width="76" height="92" rx="4" fill="url(#gate-box)" stroke="#0b2925" strokeWidth="2" />
      {/* the letters */}
      <path d="M14 30l44-12l4 16l-44 12z" fill="#f1ead8" />
      <path d="M20 34l46-6l2 14l-46 6z" fill="#fffaf0" stroke="#d9cfb8" strokeWidth="0.6" />
      {/* the lid */}
      <path d="M2 8q0-6 6-6h68q6 0 6 6v18H2z" fill="#256158" stroke="#0b2925" strokeWidth="2" />
      <path d="M4 9q0-4 5-4h66" fill="none" stroke="#4c9486" strokeWidth="1.2" opacity="0.8" />
      <rect x="4" y="42" width="76" height="6" fill="#0f332e" opacity="0.7" />
      {/* a brass envelope and a lock */}
      <rect x="29" y="60" width="26" height="17" rx="1.5" fill="#c9a24d" />
      <path d="M30 61l12 9l12-9" fill="none" stroke="#6f531c" strokeWidth="1.3" />
      <circle cx="42" cy="96" r="4.500" fill="#c9a24d" />
      <rect x="41.200" y="94" width="1.600" height="4.500" fill="#3f300f" />
    </svg>
  )
}

export function Gate() {
  const gate = useSite((s) => s.gate)
  const startY = useRef<number | null>(null)

  const onMail = useCallback(() => openRoute({ kind: 'letter' }), [])

  // a scroll, a swipe up or a key opens the door, as well as a click on it
  useEffect(() => {
    if (gate !== 'closed') return
    const quiet = () => window.location.hash.startsWith('#/')
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY > 3 && !quiet()) openDoor()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || quiet()) return
      const el = e.target as HTMLElement | null
      if (el?.closest('button, a, input, textarea')) return
      if (['ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault()
        openDoor()
      }
    }
    const onStart = (e: TouchEvent) => {
      startY.current = e.touches[0].clientY
    }
    const onEnd = (e: TouchEvent) => {
      const from = startY.current
      startY.current = null
      if (from !== null && from - e.changedTouches[0].clientY > 28 && !quiet()) openDoor()
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend', onEnd, { passive: true })
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchend', onEnd)
    }
  }, [gate])

  if (gate === 'open') return null

  return (
    <div className="gate" data-state={gate}>
      <div className="gate__scene">
        <div className="door">
          <div className="door__glow" aria-hidden="true" />
          <div className="door__light" aria-hidden="true" />
          <Frame />
          <button type="button" className="door__leaf" onClick={openDoor} disabled={gate !== 'closed'} aria-label={`${door.hint}: ${door.name}`}>
            <Leaf />
          </button>
          <div className="door__sill" aria-hidden="true" />
          <button type="button" className="mailbox" onClick={onMail} disabled={gate !== 'closed'} aria-label="Write to Nina">
            <Mailbox />
          </button>
        </div>
      </div>
      <p className="hint show" aria-hidden="true">
        {door.hint}
      </p>
    </div>
  )
}
