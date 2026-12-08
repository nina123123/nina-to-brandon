import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { initLikes } from './lib/likes'
import { Player } from './sky/chapters/Listen'
import { Gate } from './sky/Gate'
import { Shell } from './sky/Shell'
import { SkyCanvas } from './sky/Sky'
import { parseRoute, useSite, type Route } from './sky/site'

const Over = lazy(() => import('./sky/Over'))

/** What's open over the page, read from the address after the #. */
function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))
  useEffect(() => {
    const onHash = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}

export default function App() {
  const gate = useSite((s) => s.gate)
  const route = useRoute()
  const [flat, setFlat] = useState(false)
  const onFail = useCallback(() => setFlat(true), [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('gated', gate !== 'open')
  }, [gate])

  // the like count and the games' high scores: one small request, once inside
  useEffect(() => {
    if (gate !== 'open') return
    const handle = window.requestIdleCallback
      ? window.requestIdleCallback(() => void initLikes(), { timeout: 3000 })
      : window.setTimeout(() => void initLikes(), 300)
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [gate])

  const covered = route.kind !== 'none'

  return (
    <div className="sky-root" data-flat={flat || undefined}>
      {!flat && <SkyCanvas onFail={onFail} />}
      <Shell covered={covered} />
      <Gate />
      <Player />
      {covered && (
        <Suspense fallback={null}>
          <Over route={route} />
        </Suspense>
      )}
    </div>
  )
}
