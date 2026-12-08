import type { CSSProperties, MouseEvent } from 'react'
import { playlist } from '../../content/music'
import { profile } from '../../content/profile'
import { preloadApp } from '../../os/preload'
import { rectOf } from '../../os/anchors'
import { getApp } from '../../os/apps'
import { toggleSpotify, useSpotify } from '../../os/spotify'
import { useWindows } from '../../os/store'
import type { AppId } from '../../os/types'

/*
 * Two small home-screen widgets: "now playing" (first track, spinning vinyl)
 * and "currently" (profile.currently). Each one opens its app; the now-playing
 * ▶ really plays the song when it's on Spotify (it keeps playing while the
 * visitor browses; see os/spotify.ts).
 */

function useLaunch(appId: AppId) {
  const open = useWindows((s) => s.open)
  return {
    onClick: (e: MouseEvent<HTMLElement>) => open(appId, { origin: rectOf(e.currentTarget) ?? undefined }),
    onPointerDown: () => preloadApp(appId),
  }
}

function NowPlaying() {
  const launch = useLaunch('music')
  const spId = useSpotify((s) => s.track?.id)
  const spPlaying = useSpotify((s) => s.playing)
  const track = playlist.tracks[0]
  if (!track) return null
  const style = { '--c1': track.colors[0], '--c2': track.colors[1] } as CSSProperties
  const sp =
    track.spotifyId && !track.placeholder
      ? { id: track.spotifyId, title: track.title, artist: track.artist, colors: track.colors, cover: track.cover }
      : null
  const playing = !!sp && spPlaying && spId === sp.id
  const glyph = playing ? (
    <svg viewBox="0 0 16 16">
      <path d="M5 3.5v9M11 3.5v9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16">
      <path d="M5 3.2v9.6c0 .5.6.8 1 .5l7-4.8a.6.6 0 0 0 0-1L6 2.7a.6.6 0 0 0-1 .5Z" />
    </svg>
  )
  return (
    <div className="mwidget-slot" data-reveal="card" style={style} data-playing={playing || undefined}>
      <button
        type="button"
        className="mwidget mwidget--music glass"
        aria-label={`Now playing: ${track.title} by ${track.artist}. Open ${getApp('music').name}`}
        {...launch}
      >
        <span className="mwidget__vinyl" aria-hidden="true">
          <span className="mwidget__grooves" />
          <span className="mwidget__label">{track.cover ? <img src={track.cover} alt="" /> : null}</span>
          <span className="mwidget__hole" />
        </span>
        {/* with a real song, the ▶ is its own button (layered on top below); this keeps the layout */}
        <span className="mwidget__play" aria-hidden="true" style={sp ? { visibility: 'hidden' } : undefined}>
          {glyph}
        </span>
        <span className="mwidget__track" aria-hidden="true">
          <span className="mwidget__kicker kicker">
            <span className="mwidget__eq">
              <i />
              <i />
              <i />
            </span>
            {sp && !playing ? 'tap to play' : 'now playing'}
          </span>
          <span className="mwidget__title">{track.title}</span>
          <span className="mwidget__artist">{track.artist}</span>
        </span>
      </button>
      {sp && (
        <button
          type="button"
          className="mwidget__playbtn"
          onClick={() => toggleSpotify(sp)}
          aria-label={playing ? `Pause ${track.title}` : `Play ${track.title} by ${track.artist}`}
          aria-pressed={playing}
        >
          <span className="mwidget__play">{glyph}</span>
        </button>
      )}
    </div>
  )
}

function Currently() {
  const launch = useLaunch('about')
  const items = profile.currently.slice(0, 3)
  if (!items.length) return null
  const summary = items.map((c) => `${c.label}: ${c.value}`).join('; ')
  return (
    <button
      type="button"
      className="mwidget mwidget--now glass"
      data-reveal="card"
      aria-label={`Currently, ${summary}. Open ${getApp('about').name}`}
      {...launch}
    >
      <span className="mwidget__kicker kicker" aria-hidden="true">
        <span className="mwidget__pulse" />
        currently
      </span>
      <span className="mwidget__list" aria-hidden="true">
        {items.map((c) => (
          <span key={c.label} className="mwidget__item">
            <span className="mwidget__label2">{c.label}</span>
            <span className="mwidget__value">{c.value}</span>
          </span>
        ))}
      </span>
    </button>
  )
}

export function Widgets() {
  return (
    <div className="mwidgets">
      <NowPlaying />
      <Currently />
    </div>
  )
}
