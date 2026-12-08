import { useEffect, useRef } from 'react'
import { useSettings } from '../os/settings'
import { playSound } from '../os/sound'
import { useFinePointer, useMedia } from '../os/useMedia'
import { acquire, sparkle } from './fxEngine'
import { CURSOR_TARGET, isDisabled, isTextField } from './interactive'
import './cursor.css'

/*
 * Nina's signature cursor: a soft glowing orb that lazily follows the pointer,
 * a tiny exact dot, a sparkle trail, and contextual shapes.
 *
 * Contract (docs/ARCHITECTURE.md):
 *  - only for fine pointers (and never in forced-colors mode); adds
 *    html.has-custom-cursor (hides the native cursor)
 *  - hover state over a, button, [role=button|menuitem|tab|option], label,
 *    select, summary, [data-cursor]
 *  - data-cursor="drag" | "text" | "zoom" | "none", data-cursor-label="…"
 *  - inputs, textareas and [contenteditable] keep the native caret (orb shrinks)
 *
 * Performance: one rAF loop that sleeps when the orb settles, transforms are
 * written straight to the DOM, state changes are data-attributes (no React
 * renders after mount). Sparkles go to the shared fx canvas.
 */

type CursorState = 'rest' | 'hover' | 'drag' | 'text' | 'zoom' | 'none' | 'input'
const SPECIAL = new Set(['drag', 'text', 'zoom', 'none'])

export function Cursor() {
  const fine = useFinePointer()
  // High-contrast (forced colors) strips the orb's gradients and glow, so it
  // would vanish while the native pointer stays hidden: keep the real pointer.
  const forced = useMedia('(forced-colors: active)')
  return fine && !forced ? <CursorOrb /> : null
}

function classify(target: Element | null): { state: CursorState; el: Element | null } {
  const el = target?.closest(CURSOR_TARGET) ?? null
  if (!el) return { state: 'rest', el: null }
  if (isTextField(el)) return { state: 'input', el }
  const c = el.getAttribute('data-cursor')
  if (c && SPECIAL.has(c)) return { state: c as CursorState, el }
  if (el.hasAttribute('contenteditable') && c === null && !el.matches('a, button, label, select, summary, [role]')) {
    return { state: 'rest', el: null } // contenteditable="false" island
  }
  if (isDisabled(el)) return { state: 'rest', el: null }
  return { state: 'hover', el }
}

function CursorOrb() {
  const rootRef = useRef<HTMLDivElement>(null)
  const orbRef = useRef<HTMLDivElement>(null)
  const stretchRef = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const orb = orbRef.current
    const stretch = stretchRef.current
    const pin = pinRef.current
    const label = labelRef.current
    if (!root || !orb || !stretch || !pin || !label) return

    const html = document.documentElement
    // The native pointer stays until the orb can actually appear (first mouse
    // move), so a visitor who hasn't moved yet is never left without a cursor.
    let claimed = false
    const release = acquire()

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = mq.matches
    const onMq = () => {
      reduced = mq.matches
    }
    mq.addEventListener('change', onMq)

    let sparklesOn = useSettings.getState().sparkles
    const unsub = useSettings.subscribe((s) => {
      sparklesOn = s.sparkles
    })

    // positions: target (exact pointer) and orb (lagged)
    let tx = -200
    let ty = -200
    let ox = -200
    let oy = -200
    let visible = false
    let raf = 0
    let lastT = 0
    let state: CursorState = 'rest'
    let hoverEl: Element | null = null
    let lastTarget: EventTarget | null = null
    let labelText = ''

    // trail bookkeeping
    let lx = 0
    let ly = 0
    let lt = 0
    let acc = 0

    const setVisible = (v: boolean) => {
      if (v === visible) return
      visible = v
      root.dataset.visible = v ? 'true' : 'false'
    }

    const write = () => {
      orb.style.transform = `translate3d(${ox}px, ${oy}px, 0)`
      pin.style.transform = `translate3d(${tx}px, ${ty}px, 0)`
    }

    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(64, now - lastT || 16.67)
      lastT = now
      if (reduced) {
        ox = tx
        oy = ty
      } else {
        const k = 1 - Math.pow(1 - 0.22, dt / 16.67)
        ox += (tx - ox) * k
        oy += (ty - oy) * k
      }
      const dx = tx - ox
      const dy = ty - oy
      const dist = Math.hypot(dx, dy)
      write()
      // playful squash & stretch along the direction of travel
      if (!reduced && dist > 0.6 && (state === 'rest' || state === 'hover')) {
        const s = Math.min(dist / 110, 0.26)
        const a = Math.atan2(dy, dx)
        stretch.style.transform = `rotate(${a}rad) scale(${1 + s}, ${1 - s * 0.5}) rotate(${-a}rad)`
      } else if (stretch.style.transform) {
        stretch.style.transform = ''
      }
      if (dist > 0.12) {
        raf = requestAnimationFrame(tick)
      } else {
        ox = tx
        oy = ty
        write()
        stretch.style.transform = ''
      }
    }

    const kick = () => {
      if (raf) return
      lastT = performance.now()
      raf = requestAnimationFrame(tick)
    }

    const setState = (next: CursorState, el: Element | null) => {
      if (el !== hoverEl && el && (next === 'hover' || next === 'zoom')) playSound('hover')
      hoverEl = el
      if (next === state) return
      state = next
      root.dataset.state = next
    }

    const setLabel = (text: string) => {
      if (text === labelText) return
      labelText = text
      if (text) label.textContent = text
      root.dataset.label = text ? 'on' : 'off'
    }

    const evaluate = (target: EventTarget | null) => {
      const t = target instanceof Element ? target : null
      const { state: next, el } = classify(t)
      setState(next, el)
      let text = ''
      const labelEl = t?.closest('[data-cursor-label]')
      if (labelEl && next !== 'none' && next !== 'input' && (!el || labelEl === el || el.contains(labelEl))) {
        text = labelEl.getAttribute('data-cursor-label') ?? ''
      }
      setLabel(text)
    }

    const trail = (now: number) => {
      const dx = tx - lx
      const dy = ty - ly
      const d = Math.hypot(dx, dy)
      const dt = now - lt
      lt = now
      const prevX = lx
      const prevY = ly
      lx = tx
      ly = ty
      if (!sparklesOn || reduced || state === 'none' || state === 'input' || state === 'text') {
        acc = 0
        return
      }
      const speed = d / Math.max(dt, 1)
      if (speed < 0.35 || d > 420) {
        acc = Math.min(acc, 8)
        return
      }
      acc += d
      const spacing = 15
      const n = Math.min(3, Math.floor(acc / spacing))
      if (!n) return
      acc -= n * spacing
      // drift slightly against the motion, like glitter shaken off the orb
      const vx = (-dx / d) * 0.02
      const vy = (-dy / d) * 0.02
      for (let i = 1; i <= n; i++) {
        const f = i / n
        sparkle(prevX + dx * f, prevY + dy * f, { vx, vy })
      }
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setVisible(false)
        return
      }
      tx = e.clientX
      ty = e.clientY
      if (!claimed) {
        claimed = true
        html.classList.add('has-custom-cursor')
      }
      if (!visible) {
        // (re)appearing: snap instead of flying in from where we left
        ox = tx
        oy = ty
        lx = tx
        ly = ty
        acc = 0
        write()
        setVisible(true)
      }
      if (e.target !== lastTarget) {
        lastTarget = e.target
        evaluate(e.target)
      }
      trail(e.timeStamp)
      kick()
    }

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setVisible(false)
        return
      }
      root.dataset.pressed = 'true'
    }

    let recheck = 0
    const recheckSoon = (delay: number) => {
      window.clearTimeout(recheck)
      recheck = window.setTimeout(() => {
        if (!visible) return
        lastTarget = document.elementFromPoint(tx, ty)
        evaluate(lastTarget)
      }, delay)
    }

    const onUp = () => {
      root.dataset.pressed = 'false'
      // the thing under the pointer may have just closed/moved
      recheckSoon(80)
    }

    const onOut = (e: PointerEvent) => {
      // relatedTarget null → left the window; an iframe (e.g. a YouTube embed) shows its own cursor
      if (!e.relatedTarget || e.relatedTarget instanceof HTMLIFrameElement) setVisible(false)
    }

    const onBlur = () => {
      root.dataset.pressed = 'false'
    }

    const onScroll = () => recheckSoon(90)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true, capture: true })
    window.addEventListener('pointerup', onUp, { passive: true, capture: true })
    window.addEventListener('pointercancel', onUp, { passive: true, capture: true })
    window.addEventListener('blur', onBlur)
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    document.addEventListener('pointerout', onOut, { passive: true })

    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(recheck)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener('pointerup', onUp, { capture: true })
      window.removeEventListener('pointercancel', onUp, { capture: true })
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('scroll', onScroll, { capture: true })
      document.removeEventListener('pointerout', onOut)
      mq.removeEventListener('change', onMq)
      unsub()
      release()
      html.classList.remove('has-custom-cursor')
    }
  }, [])

  return (
    <div ref={rootRef} className="cursor" aria-hidden="true" data-state="rest" data-visible="false" data-pressed="false" data-label="off">
      <div ref={orbRef} className="cursor__orb">
        <div className="cursor__press">
          <div className="cursor__glow" />
          <div ref={stretchRef} className="cursor__stretch">
            <div className="cursor__body" />
            <div className="cursor__bubble" />
            <div className="cursor__ring" />
          </div>
          <div className="cursor__grab" />
          <svg className="cursor__icon cursor__icon--zoom" viewBox="0 0 24 24" width="18" height="18">
            <path d="M12 6v12M6 12h12" />
          </svg>
          <svg className="cursor__icon cursor__icon--drag" viewBox="0 0 24 24" width="22" height="22">
            <path d="M5 12h14M5 12l3-3M5 12l3 3M19 12l-3-3M19 12l-3 3" />
          </svg>
        </div>
        <span className="cursor__label">
          <span ref={labelRef} className="cursor__labeltext" />
        </span>
      </div>
      <div ref={pinRef} className="cursor__pin">
        <div className="cursor__dot" />
        <div className="cursor__caret" />
      </div>
    </div>
  )
}
