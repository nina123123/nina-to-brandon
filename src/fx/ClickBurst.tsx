import { useEffect } from 'react'
import { useSettings } from '../os/settings'
import { playSound, unlockAudio } from '../os/sound'
import { acquire, burst, confettiBurst, tinyRing } from './fxEngine'
import { interactiveFrom } from './interactive'

/*
 * A little burst of stars (plus a soft ripple ring) wherever the visitor
 * clicks or taps. Party mode swaps the stars for rainbow confetti; reduced
 * motion gets a tiny fading ring. Drawn on the shared fx canvas.
 * Also plays the click sound on interactive targets (on pointerdown, unless
 * one opts out with data-click-sound="self" and plays it on its click) and keeps
 * audio unlocked.
 */
export function ClickBurst() {
  useEffect(() => {
    const release = acquire()
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const target = e.target instanceof Element ? e.target : null
      // canvas games etc. opt out of the delight layer
      if (target?.closest('[data-cursor="none"]')) return

      const { party, sound } = useSettings.getState()
      if (sound) unlockAudio()
      // ([data-click-sound="self"]: it plays its own, on a real click, e.g. the desktop globe, where a
      // press is often a drag that only spins it)
      if (interactiveFrom(target) && !target?.closest('[data-click-sound="self"]')) playSound('click')

      const x = e.clientX
      const y = e.clientY
      if (mq.matches) tinyRing(x, y)
      else if (party) confettiBurst(x, y)
      else burst(x, y, { touch: e.pointerType === 'touch' })
    }

    // touch only counts as a user gesture for audio on pointerup
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && useSettings.getState().sound) unlockAudio()
    }

    window.addEventListener('pointerdown', onDown, { capture: true, passive: true })
    window.addEventListener('pointerup', onUp, { capture: true, passive: true })
    return () => {
      window.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener('pointerup', onUp, { capture: true })
      release()
    }
  }, [])

  return null
}
