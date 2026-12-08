import { create } from 'zustand'

/*
 * One Spotify player for the whole OS, driven through Spotify's official
 * iFrame API (https://developer.spotify.com/documentation/embeds). It lives
 * outside every window (see components/NowPlaying.tsx), so a song keeps
 * playing after the Music app is minimized or closed.
 *
 * Visitors logged into Spotify in their browser hear the full song; everyone
 * else gets Spotify's 30-second preview. Nothing ever autoplays: playback only
 * starts from a visitor's tap/click.
 *
 * Privacy: nothing from Spotify loads until a visitor presses play. Opening the
 * Music app (or the phone widget) makes no request to Spotify; the first play
 * fetches the iFrame API script and creates the embed, so visitors who never
 * press play never talk to Spotify at all.
 */

export type SpotifyTrack = {
  id: string
  title: string
  artist: string
  colors: [string, string]
  cover?: string
}

type Status = 'idle' | 'loading' | 'ready' | 'error'

type SpotifyStore = {
  /** The track loaded in the player (null until something is prepared) */
  track: SpotifyTrack | null
  status: Status
  /** Playing right now (optimistic on click, then synced from Spotify) */
  playing: boolean
  /** The "now playing" bar is showing */
  open: boolean
  /** The official Spotify player is expanded inside the bar */
  expanded: boolean
  /** Spotify didn't start within a few seconds (e.g. the browser blocked it): ask for a tap inside the player */
  needsTap: boolean
}

export const useSpotify = create<SpotifyStore>()(() => ({
  track: null,
  status: 'idle',
  playing: false,
  open: false,
  expanded: false,
  needsTap: false,
}))

/* ── minimal typings for the iFrame API ───────────────────────── */

type PlaybackUpdate = { data: { isPaused: boolean; isBuffering: boolean; duration: number; position: number } }
type EmbedController = {
  loadUri: (uri: string) => void
  play: () => void
  pause: () => void
  resume: () => void
  togglePlay: () => void
  destroy: () => void
  addListener: {
    (event: 'ready', cb: () => void): void
    (event: 'playback_update', cb: (e: PlaybackUpdate) => void): void
  }
}
type IFrameAPI = {
  createController: (
    el: HTMLElement,
    options: { uri: string; width?: string | number; height?: string | number },
    cb: (controller: EmbedController) => void,
  ) => void
}

const API_SRC = 'https://open.spotify.com/embed/iframe-api/v1'
const uriOf = (id: string) => `spotify:track:${id}`

let apiPromise: Promise<IFrameAPI> | null = null
let controllerPromise: Promise<EmbedController> | null = null
let controller: EmbedController | null = null
let loadedUri = ''
let host: HTMLElement | null = null
let hostWaiters: ((el: HTMLElement) => void)[] = []
/** Play as soon as the embed reports ready (after creating it or loading a new song) */
let playWhenReady = false
/** Has Spotify confirmed playback since the last play request? */
let confirmed = false
let startedOnce = false
let watchdog = 0

/** NowPlaying hands over the element the Spotify iframe mounts into. */
export function registerHost(el: HTMLElement | null) {
  host = el
  if (el) {
    hostWaiters.forEach((w) => w(el))
    hostWaiters = []
  }
}

function waitForHost(): Promise<HTMLElement> {
  return host ? Promise.resolve(host) : new Promise((resolve) => hostWaiters.push(resolve))
}

function loadApi(): Promise<IFrameAPI> {
  if (apiPromise) return apiPromise
  apiPromise = new Promise<IFrameAPI>((resolve, reject) => {
    const w = window as unknown as { onSpotifyIframeApiReady?: (api: IFrameAPI) => void }
    w.onSpotifyIframeApiReady = (api) => resolve(api)
    const script = document.createElement('script')
    script.src = API_SRC
    script.async = true
    script.onerror = () => reject(new Error('Spotify player failed to load'))
    document.head.appendChild(script)
    window.setTimeout(() => reject(new Error('Spotify player timed out')), 15000)
  }).catch((err) => {
    apiPromise = null // allow a retry on the next tap
    throw err
  })
  return apiPromise
}

function ensureController(track: SpotifyTrack): Promise<EmbedController> {
  if (controllerPromise) return controllerPromise
  useSpotify.setState({ status: 'loading' })
  controllerPromise = Promise.all([loadApi(), waitForHost()])
    .then(
      ([api, el]) =>
        new Promise<EmbedController>((resolve) => {
          const mount = document.createElement('div')
          el.replaceChildren(mount)
          loadedUri = uriOf(track.id)
          api.createController(mount, { uri: loadedUri, width: '100%', height: 80 }, (c) => {
            controller = c
            c.addListener('ready', () => {
              useSpotify.setState({ status: 'ready' })
              if (playWhenReady) {
                playWhenReady = false
                c.play()
              }
            })
            c.addListener('playback_update', (e) => {
              const playing = !e.data.isPaused
              if (playing) {
                confirmed = true
                startedOnce = true
                useSpotify.setState({ needsTap: false })
              }
              useSpotify.setState({ playing })
            })
            resolve(c)
          })
        }),
    )
    .catch((err) => {
      controllerPromise = null
      useSpotify.setState({ status: 'error', playing: false })
      throw err
    })
  return controllerPromise
}

/** Start (or restart) a song from a tap/click. The first one loads Spotify's player. */
export function playSpotify(track: SpotifyTrack) {
  const uri = uriOf(track.id)
  // The very first play also has to fetch Spotify's script and embed, so allow it longer.
  const cold = !controller
  confirmed = false
  useSpotify.setState({ track, open: true, playing: true, needsTap: false })
  window.clearTimeout(watchdog)
  // If Spotify hasn't confirmed playback after a few seconds (blocked autoplay, slow
  // network), stop pretending and open the official player so a tap inside it works.
  watchdog = window.setTimeout(
    () => {
      if (!confirmed && useSpotify.getState().playing) {
        useSpotify.setState({ playing: false, needsTap: true, expanded: true })
      }
    },
    cold ? 10000 : 6000,
  )

  ensureController(track)
    .then((c) => {
      if (loadedUri !== uri) {
        loadedUri = uri
        playWhenReady = true
        startedOnce = false
        c.loadUri(uri)
        // some browsers don't fire a second 'ready' after loadUri
        window.setTimeout(() => {
          if (playWhenReady) {
            playWhenReady = false
            c.play()
          }
        }, 1500)
      } else if (useSpotify.getState().status === 'ready') {
        if (startedOnce) c.resume()
        else c.play()
      } else {
        playWhenReady = true
      }
    })
    .catch(() => {
      window.clearTimeout(watchdog)
      useSpotify.setState({ playing: false })
    })
}

export function pauseSpotify() {
  window.clearTimeout(watchdog)
  playWhenReady = false
  useSpotify.setState({ playing: false })
  controller?.pause()
}

/** Play/pause toggle for a given song (switches songs when a different one is asked for). */
export function toggleSpotify(track: SpotifyTrack) {
  const s = useSpotify.getState()
  if (s.playing && s.track?.id === track.id) pauseSpotify()
  else playSpotify(track)
}

/** Stop and tuck the "now playing" bar away. */
export function stopSpotify() {
  pauseSpotify()
  useSpotify.setState({ open: false, expanded: false, needsTap: false })
}

export function setSpotifyExpanded(expanded: boolean) {
  useSpotify.setState({ expanded })
}
