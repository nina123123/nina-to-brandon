import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { NinaLogo } from '../../components/NinaLogo'
import { profile } from '../../content/profile'
import { hintOf, SECRETS } from '../../os/secrets'
import { useSettings } from '../../os/settings'
import { useMedia, useReducedMotion } from '../../os/useMedia'
import { CloseGlyph, SparkGlyph } from './Glyphs'
import { useShellUI } from './shellStore'
import './about.css'

/**
 * "About NinaOS": a small modal glass card with the secrets tracker and a short
 * privacy note. Rendered by both shells; the menu bar's "Privacy" item and the
 * phone home screen's "about & privacy" link open it at the privacy note.
 */
export function AboutDialog() {
  const open = useShellUI((s) => s.aboutOpen)
  return <AnimatePresence>{open && <AboutCard key="about" />}</AnimatePresence>
}

/** What the site does with visitors' data. Keep it short, plain and true. */
function PrivacyList() {
  return (
    <ul className="aboutos__plist">
      <li>
        <span aria-hidden="true">🏠</span>
        <span>
          Hosted on <b>Vercel</b>, which keeps standard server logs (such as IP addresses).
        </span>
      </li>
      <li>
        <span aria-hidden="true">🍪</span>
        <span>No ads, analytics or tracking cookies. Your settings, like the mood and sound, stay in this browser.</span>
      </li>
      <li>
        <span aria-hidden="true">💌</span>
        <span>
          Guestbook notes are stored with <b>Supabase</b> and show up on the wall right away, so please leave personal
          info out.
        </span>
      </li>
      <li>
        <span aria-hidden="true">♥</span>
        <span>
          Likes and the arcade’s high scores (Hoops, Flags) are kept with Supabase too. The site asks it for the
          like count and the high scores once when it opens. A like is counted with a random id your browser keeps;
          a score shows the name you type with it.
        </span>
      </li>
      <li>
        <span aria-hidden="true">💬</span>
        <span>
          In <b>Chat</b>, the question chips are answered in Nina’s own words. Anything you type is sent, with the
          chat so far, to <b>Anthropic</b> (Claude) to write a reply from an AI version of Nina. This site doesn’t
          keep it.
        </span>
      </li>
      <li>
        <span aria-hidden="true">▶️</span>
        <span>
          <b>Spotify</b> and <b>YouTube</b> players load only when you press play (video thumbnails come from
          YouTube).
        </span>
      </li>
      <li>
        <span aria-hidden="true">✉️</span>
        <span>Questions, or a note you'd like taken down? The Contact app has ways to reach me.</span>
      </li>
    </ul>
  )
}

function AboutCard() {
  const close = useShellUI((s) => s.closeAbout)
  const atPrivacy = useShellUI((s) => s.aboutPrivacy)
  const secrets = useSettings((s) => s.secrets)
  const reduced = useReducedMotion()
  // the phone's hints say tap and swipe (see SECRETS)
  const touch = useMedia('(hover: none), (pointer: coarse)')
  // while fading out, let clicks fall through to the desktop behind
  const present = useIsPresent()
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const privacyRef = useRef<HTMLDetailsElement>(null)
  const returnTo = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const secretsId = useId()
  const [privacyOpen, setPrivacyOpen] = useState(atPrivacy)

  useEffect(() => {
    if (!returnTo.current) {
      const a = document.activeElement
      returnTo.current = a instanceof HTMLElement && a !== document.body ? a : null
    }
    closeRef.current?.focus({ preventScroll: true })
    const back = returnTo.current
    return () => {
      if (back?.isConnected && !back.closest('[inert]')) back.focus({ preventScroll: true })
    }
  }, [])

  // Opened from "Privacy": the note starts unfolded (privacyOpen's initial value); bring it
  // into view and put focus on its toggle. (Unfolding the element fires onToggle, which keeps
  // the state in step should this ever run on a dialog that's already open.)
  useEffect(() => {
    if (!atPrivacy) return
    const el = privacyRef.current
    if (!el) return
    el.open = true
    el.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true })
    const id = requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }))
    return () => cancelAnimationFrame(id)
  }, [atPrivacy, reduced])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab') return
    // keep focus inside the dialog
    const f = Array.from(
      cardRef.current?.querySelectorAll<HTMLElement>('button, a[href], summary, [tabindex]:not([tabindex="-1"])') ?? [],
    )
    if (!f.length) return
    const first = f[0]
    const last = f[f.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const found = SECRETS.filter((s) => secrets.includes(s.id)).length
  const all = found === SECRETS.length

  return (
    <div className="aboutos" style={present ? undefined : { pointerEvents: 'none' }}>
      <motion.div
        className="aboutos__scrim"
        aria-hidden="true"
        onPointerDown={close}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        ref={cardRef}
        className="aboutos__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8, transition: { duration: 0.16 } }}
        transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 28 }}
      >
        <button ref={closeRef} type="button" className="aboutos__close" aria-label="Close About NinaOS" onClick={close}>
          <CloseGlyph size={10} />
        </button>

        <div className="aboutos__logo" aria-hidden="true">
          <span className="aboutos__halo" />
          <NinaLogo size={88} />
        </div>

        <h2 id={titleId} className="aboutos__title">
          NinaOS
        </h2>
        <p className="aboutos__version">
          1.0 · sunrise edition
        </p>

        <section className="aboutos__secrets" aria-labelledby={secretsId}>
          <div className="aboutos__secrets-head">
            <h3 id={secretsId} className="kicker">
              secrets found
            </h3>
            <span className="aboutos__count">
              <span className="sr-only">{`${found} of ${SECRETS.length}`}</span>
              <span aria-hidden="true">
                {found}
                <span>/{SECRETS.length}</span>
              </span>
            </span>
          </div>
          <div className="aboutos__meter" aria-hidden="true">
            {SECRETS.map((s) => (
              <span key={s.id} data-on={secrets.includes(s.id) || undefined} />
            ))}
          </div>
          <ul className="aboutos__list">
            {SECRETS.map((s) => {
              const got = secrets.includes(s.id)
              return (
                <li key={s.id} className="aboutos__item" data-found={got || undefined}>
                  <span className="aboutos__star" aria-hidden="true">
                    {got ? <SparkGlyph size={11} /> : '?'}
                  </span>
                  <span className="aboutos__name">
                    {got ? (
                      s.name
                    ) : (
                      <>
                        <span aria-hidden="true">???</span>
                        <span className="sr-only">not found yet, hint:</span>
                      </>
                    )}
                  </span>
                  {got ? (
                    <span className="aboutos__got">found!</span>
                  ) : (
                    <span className="aboutos__hint">{hintOf(s, touch)}</span>
                  )}
                </li>
              )
            })}
          </ul>
          {all && <p className="aboutos__all hand">you found them all. you're officially a nina expert ✨</p>}
        </section>

        <details
          ref={privacyRef}
          className="aboutos__privacy"
          open={privacyOpen}
          onToggle={(e) => setPrivacyOpen(e.currentTarget.open)}
        >
          <summary className="aboutos__psum">
            <span className="aboutos__pic" aria-hidden="true">
              🔒
            </span>
            <span className="aboutos__ptitle kicker">privacy</span>
            <span className="aboutos__phint">your data, in plain words</span>
            <span className="aboutos__chev" aria-hidden="true" />
          </summary>
          <PrivacyList />
        </details>

        <p className="aboutos__made hand">
          made with <span className="aboutos__heart">♡</span> by {profile.name.toLowerCase()}
        </p>
      </motion.div>
    </div>
  )
}
