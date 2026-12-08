import { useCallback, useEffect } from 'react'
import { NowPlaying } from './components/NowPlaying'
import { ClickBurst } from './fx/ClickBurst'
import { Cursor } from './fx/Cursor'
import { EasterEggs } from './fx/EasterEggs'
import { Toaster } from './fx/Toaster'
import { Wallpaper } from './fx/Wallpaper'
import { initLikes } from './lib/likes'
import { useSettings } from './os/settings'
import { openApp } from './os/store'
import { useIsMobile } from './os/useMedia'
import { BootScreen } from './shell/boot/BootScreen'
import { DesktopShell } from './shell/desktop/DesktopShell'
import { MobileShell } from './shell/mobile/MobileShell'

export default function App() {
  const isMobile = useIsMobile()
  const mood = useSettings((s) => s.mood)
  const party = useSettings((s) => s.party)
  const booted = useSettings((s) => s.booted)
  const setBooted = useSettings((s) => s.setBooted)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.mood = mood
    root.dataset.party = party ? 'true' : 'false'
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', mood === 'night' ? '#1a1230' : mood === 'sunset' ? '#ffd9e8' : '#efe6ff')
  }, [mood, party])

  const onBootDone = useCallback(() => {
    setBooted()
    // Desktop greets visitors with the welcome card; mobile shows its home-screen widget instead.
    if (!window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-width: 900px)').matches) {
      openApp('welcome')
    }
  }, [setBooted])

  // the like count and the arcade's high scores: one small request once NinaOS is up (nothing when not connected),
  // when the page is idle or 3s on at the latest (a busy page, say the globe drawn without a GPU, may never idle)
  useEffect(() => {
    if (!booted) return
    const handle = window.requestIdleCallback
      ? window.requestIdleCallback(() => void initLikes(), { timeout: 3000 })
      : window.setTimeout(() => void initLikes(), 300)
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [booted])

  // ?skipboot skips the boot animation (handy for screenshots and returning visitors' deep links)
  useEffect(() => {
    if (!useSettings.getState().booted && new URLSearchParams(location.search).has('skipboot')) onBootDone()
  }, [onBootDone])

  return (
    <>
      <Wallpaper />
      <main className="os" aria-label="NinaOS" inert={!booted}>
        {isMobile ? <MobileShell /> : <DesktopShell />}
      </main>
      <NowPlaying />
      <Toaster />
      <EasterEggs />
      <ClickBurst />
      {!booted && <BootScreen onDone={onBootDone} />}
      <Cursor />
    </>
  )
}
