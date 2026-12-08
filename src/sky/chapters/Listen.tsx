import { useEffect, useLayoutEffect, useRef } from 'react'
import { playlist } from '../../content/music'
import { registerHost, stopSpotify, toggleSpotify, useSpotify, type SpotifyTrack } from '../../lib/spotify'
import type { ChapterProps } from '../Shell'
import { sky } from '../stage'
import { markGot } from '../site'

/*
 * Listen: the particles are the record; these are its songs. A song plays for
 * real, through Spotify's own player (which only loads once a song is asked
 * for), and keeps playing while the visitor moves on.
 */

const TRACKS = playlist.tracks.filter((t) => t.spotifyId)

const toSpotify = (t: (typeof TRACKS)[number]): SpotifyTrack => ({ id: t.spotifyId as string, title: t.title, artist: t.artist, colors: t.colors, cover: t.cover })

export function Listen({ on }: ChapterProps) {
  const track = useSpotify((s) => s.track)
  const playing = useSpotify((s) => s.playing)

  // while a song plays, the record breathes with it
  useEffect(() => {
    if (!on || !playing) return
    const beat = window.setInterval(() => sky()?.kick(0.34), 620)
    return () => window.clearInterval(beat)
  }, [on, playing])

  return (
    <div className="stage">
      <ol className="tracks" aria-label={playlist.name}>
        {TRACKS.map((t, i) => {
          const mine = track?.id === t.spotifyId
          const live = mine && playing
          return (
            <li key={t.spotifyId}>
              <button
                type="button"
                className="track"
                data-on={mine || undefined}
                aria-pressed={live}
                aria-label={`${live ? 'Pause' : 'Play'}: ${t.title}, ${t.artist}`}
                onClick={() => {
                  toggleSpotify(toSpotify(t))
                  markGot('listen')
                  sky()?.kick(0.8)
                }}
              >
                <span className="track__n" aria-hidden="true">
                  {live ? (
                    <i className="track__bars">
                      <b />
                      <b />
                      <b />
                    </i>
                  ) : (
                    String(i + 1).padStart(2, '0')
                  )}
                </span>
                <span className="track__title">{t.title}</span>
                <span className="track__artist">{t.artist}</span>
                {mine && t.note && <span className="track__note">{t.note}</span>}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** Spotify's own player: it sits in a corner once a song has been asked for, on every page. */
export function Player() {
  const hostRef = useRef<HTMLDivElement>(null)
  const open = useSpotify((s) => s.open)
  const needsTap = useSpotify((s) => s.needsTap)
  const status = useSpotify((s) => s.status)

  useLayoutEffect(() => {
    registerHost(hostRef.current)
    return () => registerHost(null)
  }, [])

  return (
    <section className="np" data-open={open || undefined} aria-label="Now playing" aria-hidden={!open} inert={!open}>
      <div className="np__embed" ref={hostRef} />
      {status === 'error' ? <p className="np__say">Couldn’t reach Spotify.</p> : needsTap ? <p className="np__say">Press play in the Spotify player to start.</p> : null}
      <button type="button" className="np__close" onClick={stopSpotify} aria-label="Stop the music">
        ×
      </button>
    </section>
  )
}
