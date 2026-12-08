import { useEffect, useRef } from 'react'
import { create } from 'zustand'
import { useSettings } from '../../os/settings'
import { useWindows } from '../../os/store'

/*
 * The desktop's entrance. Once NinaOS has booted there's only the wallpaper, the menu bar and the
 * welcome card, so a visitor meets Nina first. Her desktop (the icons, the globe, the arcade beside
 * it, the dock) comes in once they're done with the card: they close or minimize it, open another
 * window, or a few seconds go by.
 */

/** How long the welcome card has the desktop to itself */
const WELCOME_MS = 6000
/** How long to wait for it to open at all */
const NO_WELCOME_MS = 1200

export const useDeskIntro = create<{ done: boolean }>()(() => ({ done: false }))

const finish = () => useDeskIntro.setState({ done: true })

/** NinaOS is up and the intro is over: the desktop's own things can show */
export function useDeskShown() {
  const booted = useSettings((s) => s.booted)
  const done = useDeskIntro((s) => s.done)
  return booted && done
}

/** Ends the intro at the right moment (DesktopShell runs it) */
export function useDeskIntroTriggers() {
  const booted = useSettings((s) => s.booted)
  const done = useDeskIntro((s) => s.done)
  // NinaOS was already up when the desktop first showed (a window widened past the phone layout):
  // there's no welcome card coming, so no intro either
  const late = useRef(useSettings.getState().booted)

  useEffect(() => {
    if (late.current) finish()
  }, [])

  useEffect(() => {
    // a restart plays it again
    if (!booted) {
      useDeskIntro.setState({ done: false })
      return
    }
    if (done) return
    let seen = false
    let timer = window.setTimeout(finish, NO_WELCOME_MS)
    const check = () => {
      const open = useWindows.getState().windows.filter((w) => !w.minimized)
      const welcome = open.some((w) => w.appId === 'welcome')
      if (open.some((w) => w.appId !== 'welcome')) finish()
      else if (welcome && !seen) {
        seen = true
        window.clearTimeout(timer)
        timer = window.setTimeout(finish, WELCOME_MS)
      } else if (!welcome && seen) finish()
    }
    check()
    const off = useWindows.subscribe(check)
    return () => {
      off()
      window.clearTimeout(timer)
    }
  }, [booted, done])
}
