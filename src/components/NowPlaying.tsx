import { useLayoutEffect, useRef } from 'react'
import { pauseSpotify, playSpotify, registerHost, setSpotifyExpanded, stopSpotify, useSpotify } from '../os/spotify'
import { useWindows } from '../os/store'
import { useIsMobile } from '../os/useMedia'
import { CoverArt } from './CoverArt'
import './NowPlaying.css'

/*
 * The "now playing" bar: a small glass pill that appears once a Spotify song
 * starts and stays above every window/sheet, so music keeps going while the
 * visitor explores. It also hosts Spotify's official player (expand it with
 * the little record). On phones the home-screen "now playing" widget is the
 * control; with an app sheet open the bar shrinks to one spinning record in
 * the empty right side of the sheet header (tap to pause/play).
 */
export function NowPlaying() {
  const hostRef = useRef<HTMLDivElement>(null)
  const { track, playing, open, expanded, needsTap, status } = useSpotify()
  const isMobile = useIsMobile()
  const sheetOpen = useWindows((s) => s.windows.some((w) => !w.minimized))
  const compact = isMobile && sheetOpen && !expanded
  // on the phone home screen the "now playing" widget is the control, so the bar steps aside
  const shown = open && !(isMobile && !sheetOpen && !expanded)

  useLayoutEffect(() => {
    registerHost(hostRef.current)
    return () => registerHost(null)
  }, [])

  const toggle = () => {
    if (!track) return
    if (playing) pauseSpotify()
    else playSpotify(track)
  }

  return (
    <section
      className="np"
      data-open={shown || undefined}
      data-expanded={expanded || undefined}
      data-compact={compact || undefined}
      data-playing={playing || undefined}
      data-mobile={isMobile || undefined}
      aria-label="now playing"
      aria-hidden={!shown}
      inert={!shown}
    >
      {/* Spotify's own player mounts here. It stays in the DOM (so the song keeps
          playing) and is only shown when expanded. */}
      <div className="np__embed" ref={hostRef} />
      {needsTap && expanded && <p className="np__hint">tap ▶ in the spotify player to start 🎧</p>}

      <div className="np__pill">
        {compact ? (
          // phone with an app open: one spinning record in the sheet header, tap to pause/play
          <button type="button" className="np__disc" onClick={toggle} aria-label={playing ? 'pause music' : 'play music'}>
            <span className="np__vinyl" aria-hidden="true">
              <span className="np__label">{track && <CoverArt colors={track.colors} src={track.cover} seed={track.id} variant="plain" />}</span>
            </span>
            {!playing && (
              <span className="np__resume" aria-hidden="true">
                ▶
              </span>
            )}
          </button>
        ) : (
          <button
            type="button"
            className="np__disc"
            onClick={() => setSpotifyExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? 'hide the Spotify player' : 'show the Spotify player'}
            data-cursor-label={expanded ? 'hide' : 'spotify'}
          >
            <span className="np__vinyl" aria-hidden="true">
              <span className="np__label">{track && <CoverArt colors={track.colors} src={track.cover} seed={track.id} variant="plain" />}</span>
            </span>
          </button>
        )}

        {!compact && (
          <div className="np__text">
            <span className="np__kicker">{status === 'error' ? "couldn't reach spotify" : playing ? 'now playing' : 'paused'}</span>
            <span className="np__title">{track?.title}</span>
            <span className="np__artist">{track?.artist}</span>
          </div>
        )}

        {!compact && (
        <button type="button" className="np__btn np__btn--pp" onClick={toggle} aria-label={playing ? 'pause music' : 'play music'}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            {playing ? (
              <path d="M8 5.5v13M16 5.5v13" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
            ) : (
              <path d="M8.5 5.6v12.8a1 1 0 0 0 1.52.85l10.2-6.4a1 1 0 0 0 0-1.7L10.02 4.75A1 1 0 0 0 8.5 5.6Z" fill="currentColor" />
            )}
          </svg>
        </button>
        )}

        {!compact && (
          <button type="button" className="np__btn np__btn--x" onClick={stopSpotify} aria-label="stop music and close">
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
    </section>
  )
}
