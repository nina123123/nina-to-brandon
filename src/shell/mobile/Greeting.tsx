import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react'
import { profile } from '../../content/profile'
import { preloadApp } from '../../os/preload'
import { rectOf } from '../../os/anchors'
import { useWindows } from '../../os/store'
import { useReducedMotion } from '../../os/useMedia'

/*
 * The home screen's first screen, and its one focus: Nina. A big photo, her
 * name, who she is in a line, and the two ways in (her work, a chat). It fills
 * the space between the status bar and the dock; everything else on the home
 * screen waits below it and comes in as it's scrolled to (HomeScreen).
 */

function Sparkle({ className }: { className: string }) {
  return (
    <svg className={`mgreet__sparkle ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5c.6 5.4 3.6 8.9 10.5 10.5-6.9 1.6-9.9 5.1-10.5 10.5C11.4 17.1 8.4 13.6 1.5 12 8.4 10.4 11.4 6.9 12 1.5Z" />
    </svg>
  )
}

/** The big round photo (or a drawn initial until there is one), with a soft glow behind it */
function Portrait() {
  return (
    <span className="mgreet__portrait" data-rise style={{ '--i': 0 } as CSSProperties}>
      <span className="mgreet__glow" aria-hidden="true" />
      <span className="mgreet__ring">
        {profile.avatar ? (
          <img src={profile.avatar} alt={profile.avatarAlt ?? profile.name} width={640} height={640} decoding="async" fetchPriority="high" />
        ) : (
          <span className="mgreet__orb" aria-hidden="true">
            <span className="mgreet__initial">{profile.name.slice(0, 1).toUpperCase()}</span>
          </span>
        )}
      </span>
      <span className="mgreet__wave" aria-hidden="true">
        <span>👋</span>
      </span>
      <Sparkle className="mgreet__sparkle--a" />
      <Sparkle className="mgreet__sparkle--b" />
      <Sparkle className="mgreet__sparkle--c" />
    </span>
  )
}

/**
 * "people say i'm ___" with the describedAs words flipping in: one pass through
 * the list, then it settles on the first word again (no endless motion beside
 * the text, WCAG 2.2.2). It holds while paused (covered, hovered, focused) and
 * never flips with reduced motion.
 */
function FlipWord({ words, paused }: { words: string[]; paused: boolean }) {
  const reduced = useReducedMotion()
  const [flips, setFlips] = useState(0)
  const done = flips >= words.length // back on words[0] after one pass
  const i = reduced ? 0 : flips % Math.max(1, words.length)

  useEffect(() => {
    if (paused || done || reduced || words.length < 2) return
    const t = window.setInterval(() => setFlips((f) => f + 1), 2300)
    return () => window.clearInterval(t)
  }, [paused, done, reduced, words.length])

  if (!words.length) return null
  return (
    <span className="mgreet__flip" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.span
          key={i}
          className="mgreet__word"
          initial={reduced ? { opacity: 0 } : { opacity: 0, rotateX: -85, y: '45%' }}
          animate={{ opacity: 1, rotateX: 0, y: '0%' }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, rotateX: 85, y: '-45%' }}
          transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 260, damping: 22 }}
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function listJoin(words: string[]) {
  if (words.length < 2) return words.join('')
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

export function Greeting({ paused }: { paused: boolean }) {
  const open = useWindows((s) => s.open)
  const reduced = useReducedMotion()
  const name = profile.name.toLowerCase()
  // The flip word holds still while the hero is being pointed at or has focus.
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)

  const launch = (appId: 'projects' | 'chat') => (e: MouseEvent<HTMLButtonElement>) => {
    open(appId, { origin: rectOf(e.currentTarget) ?? undefined })
  }

  // "there's more": down to the first card under the hero
  const more = (e: MouseEvent<HTMLButtonElement>) => {
    const next = e.currentTarget.closest('.mgreet')?.nextElementSibling
    next?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <section
      className="mgreet"
      aria-labelledby="mgreet-title"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
    >
      <div className="mgreet__main">
        <Portrait />

        <div className="mgreet__text">
          <h1 id="mgreet-title" className="mgreet__title" data-rise style={{ '--i': 1 } as CSSProperties}>
            <span className="sr-only">hi, i'm {profile.name}</span>
            <span aria-hidden="true">
              hi, i'm <em className="mgreet__name">{name}</em>
            </span>
          </h1>
          <p className="mgreet__tagline" data-rise style={{ '--i': 2 } as CSSProperties}>
            {profile.tagline}
          </p>

          {profile.describedAs.length > 0 && (
            <p className="mgreet__said" data-rise style={{ '--i': 3 } as CSSProperties}>
              <span className="sr-only">People describe me as {listJoin(profile.describedAs)}.</span>
              <span className="mgreet__saidlead" aria-hidden="true">
                people say i'm
              </span>
              <FlipWord words={profile.describedAs} paused={paused || hovered || focused} />
            </p>
          )}

          <div className="mgreet__actions" data-rise style={{ '--i': 4 } as CSSProperties}>
            <button
              type="button"
              className="btn btn--accent mgreet__cta"
              onClick={launch('projects')}
              onPointerDown={() => preloadApp('projects')}
            >
              see what i made <span className="mgreet__arrow" aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              className="btn mgreet__chat"
              onClick={launch('chat')}
              onPointerDown={() => preloadApp('chat')}
            >
              chat with me <span aria-hidden="true">💬</span>
            </button>
          </div>
        </div>
      </div>

      <div className="mgreet__foot" data-rise style={{ '--i': 6 } as CSSProperties}>
        <button type="button" className="mgreet__more" onClick={more}>
          <span className="hand">there's more</span>
          <svg className="mgreet__chev" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </section>
  )
}
