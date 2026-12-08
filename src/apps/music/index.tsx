import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useEffectEvent, useId, useRef, useState, type CSSProperties } from 'react'
import { CoverArt } from '../../components/CoverArt'
import { LangText } from '../../components/LangText'
import { playlist } from '../../content/music'
import type { Track } from '../../content/types'
import { playSound } from '../../os/sound'
import { pauseSpotify, playSpotify, toggleSpotify, useSpotify, type SpotifyTrack } from '../../os/spotify'
import type { AppProps } from '../../os/types'
import { useReducedMotion } from '../../os/useMedia'
import './music.css'

/*
 * Nina's record player. Songs with a spotifyId really play, through the
 * OS-wide Spotify player (os/spotify.ts + components/NowPlaying.tsx), so they
 * keep going after this window is minimized or closed; the record spins in
 * sync with Spotify. Spotify's player only loads when the visitor presses play
 * (opening this app sends nothing to Spotify). Songs without one play "silently" (the vinyl spins, the
 * tonearm swings in, the equalizer dances) and offer a "listen ↗" link.
 * Space toggles play, ←/→ change tracks (when focus isn't on a control) —
 * anywhere in the window, including the window frame itself, which is where
 * focus lands when it opens.
 */

/** Tonearm angles (deg). Geometry in music.css: at 27° the needle sits ~0.82r from the center. */
const ARM_REST = -5
const ARM_PLAY = 27

const pad = (n: number) => String(n).padStart(2, '0')

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false
  return !!el.closest('input, textarea, select, button, a, iframe, [contenteditable=""], [contenteditable="true"]')
}

const trackVars = (t: Track) => ({ '--c1': t.colors[0], '--c2': t.colors[1] }) as CSSProperties

const asSpotify = (t: Track | undefined): SpotifyTrack | null =>
  t?.spotifyId && !t.placeholder ? { id: t.spotifyId, title: t.title, artist: t.artist, colors: t.colors, cover: t.cover } : null

export default function App({ isMobile }: AppProps) {
  const tracks = playlist.tracks
  const reduced = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(1)
  /** "Silent" playback for songs that aren't on Spotify */
  const [localPlaying, setLocalPlaying] = useState(false)
  const spTrackId = useSpotify((s) => s.track?.id)
  const spPlaying = useSpotify((s) => s.playing)
  /** What a screen reader hears after a track change ("<title> by <artist>"). */
  const [announce, setAnnounce] = useState('')
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const track: Track | undefined = tracks[index]
  const spot = asSpotify(track)
  const playing = spot ? spPlaying && spTrackId === spot.id : localPlaying

  /** Start a song: through Spotify when it's there, otherwise the silent spin. */
  const start = (t: Track) => {
    const s = asSpotify(t)
    if (s) {
      setLocalPlaying(false)
      playSpotify(s)
    } else {
      if (useSpotify.getState().playing) pauseSpotify()
      setLocalPlaying(true)
    }
  }

  const go = (i: number, direction: number, autoplay = playing) => {
    const n = tracks.length
    const to = ((i % n) + n) % n
    const t = tracks[to]
    setDir(direction)
    setIndex(to)
    setAnnounce(t.placeholder ? `track ${to + 1}` : `${t.title} by ${t.artist}`)
    // like a real player: skipping while music plays keeps the music going
    if (autoplay) start(t)
  }
  const prev = () => go(index - 1, -1)
  const next = () => go(index + 1, 1)
  const toggle = () => {
    if (spot) toggleSpotify(spot)
    else if (localPlaying) setLocalPlaying(false)
    else if (track) start(track)
    playSound('click')
  }
  const pick = (i: number) => {
    if (i === index) {
      toggle()
      return
    }
    go(i, i > index ? 1 : -1, true)
  }

  // The shortcuts listen on the whole window (like Projects' "/"), so they work
  // straight after opening, while focus is still on the window frame.
  const onShortcut = useEffectEvent((e: globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTypingTarget(e.target)) return
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault()
      toggle()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      next()
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      prev()
    }
  })
  const hasTracks = tracks.length > 0
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const host = root.closest<HTMLElement>('[data-window-id], [role="dialog"]') ?? root
    const onKeyDown = (e: globalThis.KeyboardEvent) => onShortcut(e)
    host.addEventListener('keydown', onKeyDown)
    return () => host.removeEventListener('keydown', onKeyDown)
  }, [hasTracks])

  if (!track) {
    return (
      <div className="music music--empty">
        <p className="music__empty">the record crate is empty for now 💿</p>
      </div>
    )
  }

  const title = track.placeholder ? 'Song title' : track.title
  const artist = track.placeholder ? 'Artist' : track.artist
  const swap = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, x: dir * 70, rotate: dir * 50, scale: 0.92 },
        animate: { opacity: 1, x: 0, rotate: 0, scale: 1 },
        exit: { opacity: 0, x: dir * -70, rotate: dir * -50, scale: 0.92 },
      }

  return (
    <div
      ref={rootRef}
      className="music"
      data-playing={playing || undefined}
      data-mobile={isMobile || undefined}
      tabIndex={-1}
      aria-label={`record player: ${playlist.name}`}
      role="region"
    >
      <div className="music__scroll">
        <section className="music__player" aria-label="now playing">
          <p className="sr-only" role="status">
            {announce}
          </p>
          {/* ── the turntable ─────────────────────────────── */}
          <div className="music__deck" style={trackVars(track)}>
            <div className="music__glow" aria-hidden="true" />
            <div className="music__platter" aria-hidden="true">
              <AnimatePresence initial={false} mode="popLayout" custom={dir}>
                <motion.div
                  key={index}
                  className="music__vinyl-slot"
                  {...swap}
                  transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                >
                  <div className="music__vinyl" style={trackVars(track)}>
                    <div className="music__label">
                      <CoverArt colors={track.colors} src={track.cover} seed={`track-${index}`} variant="plain" />
                      <span className="music__label-text">{pad(index + 1)} · side a</span>
                      <span className="music__label-dot" />
                    </div>
                    <span className="music__hole" />
                  </div>
                </motion.div>
              </AnimatePresence>
              <div className="music__sheen" />
            </div>

            <motion.div
              className="music__arm"
              aria-hidden="true"
              initial={false}
              animate={{ rotate: playing ? ARM_PLAY : ARM_REST }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 14, mass: 0.9 }}
            >
              <svg viewBox="0 0 80 220" width="80" height="220">
                <defs>
                  <linearGradient id="music-arm-metal" x1="0" x2="1">
                    <stop offset="0" stopColor="#f6f0ff" />
                    <stop offset="0.5" stopColor="#cbbfdc" />
                    <stop offset="1" stopColor="#8c7aa8" />
                  </linearGradient>
                </defs>
                {/* pivot base */}
                <circle cx="40" cy="30" r="24" fill="var(--music-plinth-2)" />
                <circle cx="40" cy="30" r="17" fill="url(#music-arm-metal)" />
                <circle cx="40" cy="30" r="6" fill="var(--accent)" />
                {/* counterweight */}
                <rect x="31" y="0" width="18" height="12" rx="5" fill="#8c7aa8" />
                {/* arm */}
                <path d="M40 30 L40 160 Q40 178 30 190" fill="none" stroke="url(#music-arm-metal)" strokeWidth="6" strokeLinecap="round" />
                {/* headshell + needle */}
                <g transform="rotate(28 30 190)">
                  <rect x="18" y="182" width="22" height="30" rx="5" fill="#f6f0ff" stroke="#8c7aa8" strokeWidth="1.5" />
                  <rect x="25" y="208" width="8" height="6" rx="1.5" fill="var(--accent)" />
                </g>
              </svg>
            </motion.div>

            <div className="music__speed" aria-hidden="true">
              <span className="music__led" />
              33⅓
            </div>

            <div className="music__notes" aria-hidden="true">
              <span>♪</span>
              <span>♫</span>
              <span>♪</span>
            </div>
          </div>

          {/* ── what's spinning ───────────────────────────── */}
          <div className="music__meta">
            <div className="music__status">
              <Equalizer playing={playing} />
              <span className="kicker">
                {playing ? 'now spinning' : 'paused'} · {pad(index + 1)} / {pad(tracks.length)}
              </span>
            </div>
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                key={index}
                className="music__titles"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, filter: 'blur(4px)' }}
                transition={{ duration: 0.22 }}
              >
                <h2 className="music__title" data-placeholder={track.placeholder || undefined}>
                  {/* one flex item for the text (LangText splits it into several runs) */}
                  <span>
                    <LangText text={title} />
                  </span>
                  {track.placeholder && <span className="music__draft">draft</span>}
                </h2>
                <p className="music__artist" data-placeholder={track.placeholder || undefined}>
                  {artist}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* ── controls ──────────────────────────────────── */}
          <div className="music__controls">
            <button type="button" className="music__ctl" onClick={prev} aria-label="previous song">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M7 5v14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M19 6.2v11.6a1 1 0 0 1-1.55.83L9.6 13.03a1.2 1.2 0 0 1 0-2.06l7.85-5.6A1 1 0 0 1 19 6.2Z" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              className="music__play"
              onClick={toggle}
              aria-label={playing ? 'pause' : 'play'}
              aria-keyshortcuts="Space"
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.svg
                  key={playing ? 'pause' : 'play'}
                  viewBox="0 0 24 24"
                  width="28"
                  height="28"
                  aria-hidden="true"
                  initial={{ scale: 0.4, opacity: 0, rotate: -30 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={{ scale: 0.4, opacity: 0, rotate: 30 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                >
                  {playing ? (
                    <path d="M8 5.5v13M16 5.5v13" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
                  ) : (
                    <path d="M8.5 5.6v12.8a1 1 0 0 0 1.52.85l10.2-6.4a1 1 0 0 0 0-1.7L10.02 4.75A1 1 0 0 0 8.5 5.6Z" fill="currentColor" />
                  )}
                </motion.svg>
              </AnimatePresence>
            </button>
            <button type="button" className="music__ctl" onClick={next} aria-label="next song">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path d="M17 5v14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M5 6.2v11.6a1 1 0 0 0 1.55.83l7.85-5.6a1.2 1.2 0 0 0 0-2.06l-7.85-5.6A1 1 0 0 0 5 6.2Z" fill="currentColor" />
              </svg>
            </button>
          </div>

          {/* ── real listening ────────────────────────────── */}
          {(track.spotifyId || track.url) && !track.placeholder && (
            <div className="music__listen">
              {track.url && (
                <a
                  className="music__link"
                  href={track.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`listen to ${track.title} by ${track.artist} (opens in a new tab)`}
                >
                  <span className="music__link-icon" aria-hidden="true">
                    ♫
                  </span>
                  listen <span aria-hidden="true">↗</span>
                </a>
              )}
              {spot ? (
                <span className="music__silent">{playing ? 'playing on spotify 🎧' : 'plays through spotify 🎧'}</span>
              ) : (
                <span className="music__silent">{playing ? 'silent disco mode 🤫' : 'the record plays silently'}</span>
              )}
            </div>
          )}

          {/* ── the liner note ────────────────────────────── */}
          {track.note && (
            <AnimatePresence initial={false} mode="wait">
              <motion.figure
                key={index}
                className="music__note"
                initial={reduced ? { opacity: 0 } : { opacity: 0, rotate: -6, y: 10 }}
                animate={{ opacity: 1, rotate: -1.6, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 2, y: -6 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              >
                <span className="music__tape" aria-hidden="true" />
                <figcaption className="sr-only">why nina loves it</figcaption>
                <blockquote className="music__note-text hand">{track.note}</blockquote>
              </motion.figure>
            </AnimatePresence>
          )}
        </section>

        {/* ── the crate ───────────────────────────────────── */}
        <section className="music__crate" aria-labelledby={listId}>
          <header className="music__crate-head">
            <h3 id={listId} className="music__crate-title">
              {playlist.name}
            </h3>
            <p className="music__crate-desc">{playlist.description}</p>
            {playlist.url && (
              <a className="music__crate-link" href={playlist.url} target="_blank" rel="noopener noreferrer">
                full playlist <span aria-hidden="true">↗</span>
              </a>
            )}
          </header>
          <ol className="music__tracks">
            {tracks.map((t, i) => {
              const active = i === index
              return (
                <li key={`${t.title}-${i}`}>
                  <button
                    type="button"
                    className="music__track"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => pick(i)}
                    style={trackVars(t)}
                  >
                    <span className="music__mini" aria-hidden="true">
                      <span className="music__mini-label">
                        <CoverArt colors={t.colors} src={t.cover} seed={`track-${i}`} variant="plain" />
                      </span>
                    </span>
                    <span className="music__track-n" aria-hidden="true">
                      {pad(i + 1)}
                    </span>
                    <span className="music__track-text">
                      <span className="music__track-title" data-placeholder={t.placeholder || undefined}>
                        {t.placeholder ? 'Song title' : <LangText text={t.title} />}
                      </span>
                      <span className="music__track-artist" data-placeholder={t.placeholder || undefined}>
                        {t.placeholder ? 'Artist' : t.artist}
                      </span>
                    </span>
                    {t.placeholder && <span className="music__draft">draft</span>}
                    <span className="music__track-end" aria-hidden="true">
                      {active && playing ? <Equalizer playing small /> : <span className="music__track-play">▶</span>}
                    </span>
                    {active && <span className="sr-only">{playing ? '(now spinning)' : '(selected)'}</span>}
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="music__tip" aria-hidden="true">
            <kbd>space</kbd> play / pause · <kbd>←</kbd> <kbd>→</kbd> skip
          </p>
        </section>
      </div>
    </div>
  )
}

function Equalizer({ playing, small = false }: { playing: boolean; small?: boolean }) {
  return (
    <span className={`music__eq${small ? ' music__eq--small' : ''}`} data-on={playing || undefined} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
      {!small && <span />}
    </span>
  )
}
