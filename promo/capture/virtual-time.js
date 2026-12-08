/*
 * Virtual clock for frame-exact captures of NinaOS (injected with page.addInitScript
 * before any page script runs). Time only moves when the capture script calls
 * `await window.__vt.frame(ms)`, so every spring, CSS reveal, count-up, sparkle and
 * the WebGL wallpaper advance exactly 1/30 s per captured frame, no matter how
 * slowly headless Chromium renders.
 *
 * Virtualised: performance.now, Date / Date.now, Event#timeStamp,
 * document.timeline.currentTime, setTimeout / setInterval, requestAnimationFrame,
 * requestIdleCallback, smooth scrolling (scrollTo / scrollBy / scrollIntoView with
 * behavior: 'smooth'), and every CSS animation / CSS transition / Web Animation
 * (the timeline is frozen over CDP; each animation is seeked every frame and parked
 * on its last frame when it ends).
 *
 * motion/react uses WAAPI only when Element.prototype owns `animate`, so the method
 * moves to HTMLElement / SVGElement: motion falls back to its rAF-driven JS
 * animations (which run on this clock) while page code can still call el.animate().
 *
 * Each frame also lets Chromium run one real rendering update, so IntersectionObserver
 * (scroll reveals, count-ups) fires even on frames that take no screenshot. The capture
 * script freezes the document timeline over CDP (Animation.setPlaybackRate 0), so CSS
 * animations never advance in real time between frames either.
 *
 * Config (optional) goes in window.__VT_CONFIG before this script:
 *   { epoch: <ms since 1970 for virtual time 0>, seed: <uint32 for a seeded Math.random> }
 */
;(() => {
  if (window.__vt) return
  const cfg = window.__VT_CONFIG || {}
  const RealDate = Date
  const realMessageChannel = MessageChannel
  const realSetTimeout = window.setTimeout.bind(window)
  const realPerfNow = performance.now.bind(performance)
  const realRaf = window.requestAnimationFrame.bind(window)

  let now = 0
  const epoch = typeof cfg.epoch === 'number' ? cfg.epoch : RealDate.now()

  /* ── seeded Math.random (mulberry32): sparkles, confetti and bursts repeat exactly ── */
  if (typeof cfg.seed === 'number') {
    let seed = cfg.seed >>> 0
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) >>> 0
      let t = seed
      t = Math.imul(t ^ (t >>> 15), t | 1)
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  /* ── clocks ─────────────────────────────────────────────────────── */
  performance.now = () => now

  function VDate(...args) {
    if (!new.target) return new RealDate(Math.floor(epoch + now)).toString()
    return Reflect.construct(RealDate, args.length ? args : [Math.floor(epoch + now)], new.target)
  }
  VDate.prototype = RealDate.prototype
  VDate.now = () => Math.floor(epoch + now)
  VDate.parse = RealDate.parse
  VDate.UTC = RealDate.UTC
  window.Date = VDate

  const stamps = new WeakMap()
  Object.defineProperty(Event.prototype, 'timeStamp', {
    configurable: true,
    enumerable: true,
    get() {
      let t = stamps.get(this)
      if (t === undefined) {
        t = now
        stamps.set(this, t)
      }
      return t
    },
  })

  try {
    Object.defineProperty(AnimationTimeline.prototype, 'currentTime', { configurable: true, get: () => now })
  } catch {
    /* ignore */
  }

  /* ── timers ─────────────────────────────────────────────────────── */
  const timers = new Map()
  let timerSeq = 0
  const addTimer = (fn, ms, args, repeat) => {
    const id = ++timerSeq
    const delay = Math.max(0, Number(ms) || 0)
    const cb = typeof fn === 'function' ? fn : new Function(String(fn))
    timers.set(id, { id, cb, args, at: now + delay, every: repeat ? Math.max(4, delay) : 0 })
    return id
  }
  window.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false)
  window.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true)
  window.clearTimeout = (id) => void timers.delete(id)
  window.clearInterval = (id) => void timers.delete(id)

  const rafs = new Map()
  let rafSeq = 0
  window.requestAnimationFrame = (cb) => {
    const id = ++rafSeq
    rafs.set(id, cb)
    return id
  }
  window.cancelAnimationFrame = (id) => void rafs.delete(id)
  window.requestIdleCallback = (cb) => addTimer(() => cb({ didTimeout: false, timeRemaining: () => 40 }), 1, [], false)
  window.cancelIdleCallback = (id) => void timers.delete(id)

  /* ── Web Animations: motion uses its JS engine, page code keeps el.animate() ── */
  const nativeAnimate = Element.prototype.animate
  if (nativeAnimate && Object.prototype.hasOwnProperty.call(Element.prototype, 'animate')) {
    delete Element.prototype.animate
    HTMLElement.prototype.animate = nativeAnimate
    SVGElement.prototype.animate = nativeAnimate
  }

  /* ── smooth scrolling on the virtual clock ──────────────────────── */
  const topDesc = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')
  const leftDesc = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollLeft')
  const setTop = (el, v) => topDesc.set.call(el, v)
  const setLeft = (el, v) => leftDesc.set.call(el, v)
  const scrolls = new Map()
  Object.defineProperty(Element.prototype, 'scrollTop', {
    configurable: true,
    enumerable: true,
    get() {
      return topDesc.get.call(this)
    },
    set(v) {
      scrolls.delete(this)
      setTop(this, v)
    },
  })
  Object.defineProperty(Element.prototype, 'scrollLeft', {
    configurable: true,
    enumerable: true,
    get() {
      return leftDesc.get.call(this)
    },
    set(v) {
      scrolls.delete(this)
      setLeft(this, v)
    },
  })
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  function smoothTo(el, left, top) {
    const L = clamp(left, 0, Math.max(0, el.scrollWidth - el.clientWidth))
    const T = clamp(top, 0, Math.max(0, el.scrollHeight - el.clientHeight))
    const fromL = leftDesc.get.call(el)
    const fromT = topDesc.get.call(el)
    const dist = Math.hypot(L - fromL, T - fromT)
    if (dist < 0.5) return void scrolls.delete(el)
    const dur = clamp(160 + dist * 0.5, 280, 720)
    scrolls.set(el, { fromL, fromT, L, T, start: now, dur })
  }
  function stepScrolls() {
    for (const [el, s] of scrolls) {
      const p = Math.min(1, (now - s.start) / s.dur)
      const e = easeInOut(p)
      setLeft(el, s.fromL + (s.L - s.fromL) * e)
      setTop(el, s.fromT + (s.T - s.fromT) * e)
      if (p >= 1) scrolls.delete(el)
    }
  }
  const isSmooth = (o) => o && typeof o === 'object' && o.behavior === 'smooth'
  const realScrollTo = Element.prototype.scrollTo
  const realScrollBy = Element.prototype.scrollBy
  const realScrollIntoView = Element.prototype.scrollIntoView
  Element.prototype.scrollTo = Element.prototype.scroll = function (a, b) {
    if (isSmooth(a)) return smoothTo(this, a.left ?? this.scrollLeft, a.top ?? this.scrollTop)
    scrolls.delete(this)
    return typeof a === 'object' ? realScrollTo.call(this, a) : realScrollTo.call(this, a, b)
  }
  Element.prototype.scrollBy = function (a, b) {
    if (isSmooth(a)) return smoothTo(this, this.scrollLeft + (a.left ?? 0), this.scrollTop + (a.top ?? 0))
    scrolls.delete(this)
    return typeof a === 'object' ? realScrollBy.call(this, a) : realScrollBy.call(this, a, b)
  }
  Element.prototype.scrollIntoView = function (arg) {
    if (!isSmooth(arg)) return realScrollIntoView.call(this, arg)
    const before = []
    for (let p = this.parentElement; p; p = p.parentElement) before.push([p, p.scrollLeft, p.scrollTop])
    realScrollIntoView.call(this, { ...arg, behavior: 'instant' })
    for (const [p, l, t] of before) {
      const nl = p.scrollLeft
      const nt = p.scrollTop
      if (nl !== l || nt !== t) {
        setLeft(p, l)
        setTop(p, t)
        smoothTo(p, nl, nt)
      }
    }
  }
  const realWinScrollTo = window.scrollTo.bind(window)
  window.scrollTo = window.scroll = (a, b) => {
    const se = document.scrollingElement
    if (isSmooth(a) && se) return smoothTo(se, a.left ?? se.scrollLeft, a.top ?? se.scrollTop)
    return typeof a === 'object' ? realWinScrollTo(a) : realWinScrollTo(a, b)
  }

  /* ── CSS animations / transitions / Web Animations ──────────────── */
  /*
   * The capture script freezes the document timeline over CDP
   * (Animation.setPlaybackRate 0), so no animation moves in real time. Each one keeps
   * its own playbackRate (never forced to 0: Chromium paints a CSS-paused animation
   * with playbackRate 0 as its first keyframe) and is seeked to its own clock every
   * frame. Animations are kept in `live` rather than re-read from getAnimations()
   * alone, and finished ones stay parked on their last frame (re-seeked if anything
   * rewinds them).
   */
  const tracked = new WeakMap()
  const live = new Set()
  /** animations parked on their last frame → that frame's time */
  const parked = new Map()
  const gone = (a) => {
    if (a.playState === 'idle') return true
    const target = a.effect && a.effect.target
    return !!target && !target.isConnected
  }
  /*
   * Only CSS pauses animations in NinaOS (animation-play-state: paused, e.g. the vinyl
   * when the music stops, the home screen's loops under a sheet), so read that rather
   * than playState, which Chromium can misreport for a seeked, replaced transition.
   */
  function isPaused(a) {
    if (!(typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation)) return false
    const target = a.effect && a.effect.target
    if (!target) return false
    const cs = getComputedStyle(target, a.effect.pseudoElement || null)
    const names = cs.animationName.split(',').map((n) => n.trim())
    const states = cs.animationPlayState.split(',').map((n) => n.trim())
    const i = names.indexOf(a.animationName)
    return i >= 0 && states[i % states.length] === 'paused'
  }
  const seek = (a, t) => {
    try {
      if (a.currentTime === null || Math.abs(a.currentTime - t) > 0.01) a.currentTime = t
    } catch {
      /* ignore */
    }
  }

  function syncAnimations(dt) {
    for (const a of document.getAnimations()) if (!parked.has(a)) live.add(a)
    let running = 0
    for (const a of live) {
      if (gone(a)) {
        live.delete(a)
        continue
      }
      let s = tracked.get(a)
      if (!s) {
        s = { t: a.currentTime ?? 0 }
        tracked.set(a, s)
      } else if (!isPaused(a)) {
        s.t += dt * (a.playbackRate || 0)
      }
      let end = Infinity
      try {
        end = a.effect ? a.effect.getComputedTiming().endTime : Infinity
      } catch {
        /* ignore */
      }
      const rate = a.playbackRate || 0
      if ((rate > 0 && Number.isFinite(end) && s.t >= end) || (rate < 0 && s.t <= 0)) {
        const last = rate > 0 ? end : 0
        live.delete(a)
        parked.set(a, last)
        seek(a, last)
        continue
      }
      running++
      seek(a, s.t)
    }
    for (const [a, last] of parked) {
      if (gone(a)) parked.delete(a)
      else seek(a, last)
    }
    return running
  }

  /* ── stepping ───────────────────────────────────────────────────── */
  /** Yield one real macrotask: microtasks, React's scheduler and pending events run. */
  const yieldTask = () =>
    new Promise((resolve) => {
      const ch = new realMessageChannel()
      ch.port1.onmessage = () => resolve()
      ch.port2.postMessage(0)
    })

  function nextTimer(limit) {
    let best = null
    for (const t of timers.values()) if (t.at <= limit && (!best || t.at < best.at || (t.at === best.at && t.id < best.id))) best = t
    return best
  }

  /**
   * Let Chromium run one real rendering update (style, layout, paint and the
   * IntersectionObserver checks that drive <Reveal> and <CountUp>), then one more
   * macrotask so the observers' callbacks run before this frame's animations sync.
   * Without it, steps that take no screenshot never render and IO never fires.
   */
  const renderTick = () =>
    new Promise((resolve) => {
      let done = false
      const fin = () => {
        if (done) return
        done = true
        yieldTask().then(resolve)
      }
      realRaf(fin)
      realSetTimeout(fin, 120)
    })

  let frames = 0
  let errors = 0
  const call = (fn, ...args) => {
    try {
      fn(...args)
    } catch (e) {
      errors++
      // surface it like an uncaught error (Playwright's 'pageerror'), keep the clock going
      if (typeof window.reportError === 'function') window.reportError(e)
      else console.error(e)
    }
  }

  /**
   * Wait (in real time) until fonts are ready and every image that is on screen has
   * loaded and decoded, so no frame shows a half-loaded photo. Returns false on timeout.
   */
  async function settle(maxMs = 5000) {
    const deadline = realPerfNow() + maxMs
    const vw = window.innerWidth
    const vh = window.innerHeight
    const onScreen = (img) => {
      const r = img.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < vw && r.top < vh
    }
    // loading="lazy" images Chromium hasn't started fetching (e.g. tiles inside a sheet
    // that is still scaled down mid-zoom) only hold the frame briefly
    const lazyDeadline = realPerfNow() + 1500
    for (;;) {
      let waiting = [...document.images].filter((img) => !img.complete && onScreen(img))
      if (realPerfNow() > lazyDeadline) waiting = waiting.filter((img) => img.loading !== 'lazy')
      if (document.fonts.status === 'loaded' && waiting.length === 0) {
        const fresh = [...document.images].filter((img) => img.complete && img.naturalWidth && onScreen(img) && !decoded.has(img))
        await Promise.all(fresh.map((img) => img.decode().then(() => decoded.add(img)).catch(() => decoded.add(img))))
        return true
      }
      if (realPerfNow() > deadline) {
        lastWaiting = waiting.map((img) => img.currentSrc || img.src)
        return false
      }
      await new Promise((r) => realSetTimeout(r, 20))
    }
  }
  const decoded = new WeakSet()
  let lastWaiting = []

  /**
   * Advance virtual time by `ms`: due timers run in order (each followed by a real
   * macrotask so promise chains settle at their virtual time), then smooth scrolls
   * step, then one rAF tick at the new time, then CSS / Web Animations are seeked.
   */
  async function frame(ms = 1000 / 30) {
    const target = now + ms
    for (let guard = 0; guard < 2000; guard++) {
      const t = nextTimer(target)
      if (!t) break
      now = Math.max(now, t.at)
      if (t.every) t.at += t.every
      else timers.delete(t.id)
      call(t.cb, ...t.args)
      await yieldTask()
    }
    now = target
    stepScrolls()
    const due = [...rafs.entries()]
    rafs.clear()
    for (const [, cb] of due) call(cb, now)
    await yieldTask()
    await renderTick()
    await yieldTask()
    const running = syncAnimations(ms)
    frames++
    return { now, running, timers: timers.size, rafs: rafs.size }
  }

  window.__vt = {
    frame,
    settle,
    now: () => now,
    wall: () => epoch + now,
    frames: () => frames,
    errors: () => errors,
    /**
     * Wait `n` real rendering frames. Chromium only starts a new main frame once the
     * previous commit is rastered and activated, so this gives freshly composited
     * layers (a sheet pushing the home screen back, a window springing open) time
     * to raster before the screenshot; otherwise a frame can catch them undrawn.
     */
    paint: async (n = 2) => {
      for (let i = 0; i < n; i++) await renderTick()
    },
    /** images settle() gave up on last time */
    lastWaiting: () => lastWaiting,
    stats: () => ({ now, timers: timers.size, rafs: rafs.size, scrolls: scrolls.size, animations: live.size, parked: parked.size, frames }),
  }
})()
