import { useEffect } from 'react'
import { notify } from '../os/notify'
import { discover } from '../os/secrets'
import { useSettings } from '../os/settings'
import { playSound, unlockAudio } from '../os/sound'
import { acquire, confettiRain, heartsUp, partySprinkle } from './fxEngine'
import { isEditableTarget, isTextField } from './interactive'

/*
 * Global easter-egg listeners. Visuals go to the shared fx canvas.
 *  - konami code (↑↑↓↓←→←→BA) toggles party mode, with a confetti rain
 *  - typing "nina" outside a text field sends hearts floating up
 *  - switching to the night mood is a secret too
 *  - party mode sprinkles a little sparkle confetti every now and then
 *
 * Phones have no keyboard outside text fields, so touch gets its own paths
 * (the trackers show matching hints, see SECRETS in os/secrets.ts):
 *  - swiping ↑↑↓↓←→←→ on the home screen (or desktop) toggles party mode
 *  - typing "nina" into any text box (chat, search, guestbook) says my name
 */

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a']
/** On touch the eight arrows (as swipes) are the whole code. */
const KONAMI_SWIPES = KONAMI.slice(0, 8)
const NAME = 'nina'
/** Min travel (px) for a swipe, and max time (ms). */
const SWIPE_MIN = 40
const SWIPE_MAX_MS = 1500
/** Swipes only count on the home screen / desktop, not inside apps or fields. */
const NO_SWIPE = '.msheet, .win, input, textarea, select, [contenteditable], [data-cursor="none"]'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function togglePartyMode() {
  const { party, setParty } = useSettings.getState()
  if (!party) {
    setParty(true)
    if (!reducedMotion()) confettiRain(3000)
    const known = useSettings.getState().secrets.includes('konami')
    discover('konami')
    if (known) playSound('secret')
    notify({ id: 'party-mode', icon: '🎉', title: 'party mode!', body: 'enter the code again to calm down' })
  } else {
    setParty(false)
    playSound('pop')
    notify({ id: 'party-mode', icon: '☁️', title: 'back to calm', body: 'party mode is off. the code still works.' })
  }
}

function saidMyName() {
  heartsUp({ reduced: reducedMotion() })
  const known = useSettings.getState().secrets.includes('typed-nina')
  discover('typed-nina')
  if (known) playSound('pop')
}

export function EasterEggs() {
  // keyboard eggs (+ the touch versions, sharing the konami buffer)
  useEffect(() => {
    let konami: string[] = []
    let typed = ''
    const touchFirst = window.matchMedia('(hover: none), (pointer: coarse)')

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (useSettings.getState().sound) unlockAudio()
      if (e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) {
        typed = ''
        return
      }
      const key = e.key.toLowerCase()

      konami = [...konami, key].slice(-KONAMI.length)
      if (konami.length === KONAMI.length && konami.every((k, i) => k === KONAMI[i])) {
        konami = []
        togglePartyMode()
      }

      if (key.length === 1) {
        typed = (typed + key).slice(-NAME.length)
        if (typed === NAME) {
          typed = ''
          saidMyName()
        }
      }
    }

    // touch: swipe the arrows of the code
    let start: { x: number; y: number; t: number } | null = null
    const onTouchStart = (e: TouchEvent) => {
      const target = e.target instanceof Element ? e.target : null
      const p = e.touches[0]
      start = e.touches.length === 1 && p && !target?.closest(NO_SWIPE) ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null
    }
    const onTouchEnd = (e: TouchEvent) => {
      const s = start
      start = null
      const p = e.changedTouches[0]
      if (!s || !p || e.touches.length || e.timeStamp - s.t > SWIPE_MAX_MS) return
      const dx = p.clientX - s.x
      const dy = p.clientY - s.y
      const ax = Math.abs(dx)
      const ay = Math.abs(dy)
      if (Math.max(ax, ay) < SWIPE_MIN) return
      let dir: string
      if (ax > ay * 1.4) dir = dx > 0 ? 'arrowright' : 'arrowleft'
      else if (ay > ax * 1.4) dir = dy > 0 ? 'arrowdown' : 'arrowup'
      else return // diagonal: ignore
      konami = [...konami, dir].slice(-KONAMI.length)
      const tail = konami.slice(-KONAMI_SWIPES.length)
      if (tail.length === KONAMI_SWIPES.length && tail.every((k, i) => k === KONAMI_SWIPES[i])) {
        konami = []
        togglePartyMode()
      }
    }
    const onTouchCancel = () => {
      start = null
    }

    // touch: typing my name into a text box (there's no keyboard outside one)
    const fired = new WeakMap<Element, string>()
    const onInput = (e: Event) => {
      const el = e.target
      if (!touchFirst.matches) return // desktop: the keydown path above
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !isTextField(el) || el.type === 'password') return
      const type = (e as InputEvent).inputType
      if (type && !type.startsWith('insert')) return
      // phone keyboards often add a space after a suggested word
      const text = el.value.toLowerCase().trimEnd()
      if (!text.endsWith(NAME)) {
        fired.delete(el)
        return
      }
      if (fired.get(el) === text) return // e.g. the space after "nina"
      fired.set(el, text)
      saidMyName()
    }

    window.addEventListener('keydown', onKey)
    document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true })
    document.addEventListener('touchend', onTouchEnd, { capture: true, passive: true })
    document.addEventListener('touchcancel', onTouchCancel, { capture: true, passive: true })
    document.addEventListener('input', onInput, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('touchstart', onTouchStart, { capture: true })
      document.removeEventListener('touchend', onTouchEnd, { capture: true })
      document.removeEventListener('touchcancel', onTouchCancel, { capture: true })
      document.removeEventListener('input', onInput, true)
    }
  }, [])

  // night owl: switching to the night mood
  useEffect(
    () =>
      useSettings.subscribe((s, prev) => {
        if (s.mood === 'night' && prev.mood !== 'night') discover('night')
      }),
    [],
  )

  // party ambience: occasional sparkle confetti while party mode is on
  useEffect(() => {
    const release = acquire()
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          if (!document.hidden && !reducedMotion()) partySprinkle()
          schedule()
        },
        1100 + Math.random() * 1200,
      )
    }
    const sync = (party: boolean) => {
      window.clearTimeout(timer)
      timer = 0
      if (party) schedule()
    }
    sync(useSettings.getState().party)
    const unsub = useSettings.subscribe((s, prev) => {
      if (s.party !== prev.party) sync(s.party)
    })
    return () => {
      unsub()
      window.clearTimeout(timer)
      release()
    }
  }, [])

  return null
}
