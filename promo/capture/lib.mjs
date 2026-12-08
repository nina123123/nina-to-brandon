/*
 * Frame-exact recorder for NinaOS promo captures.
 *
 * A Recorder owns one Playwright page running on the virtual clock from
 * virtual-time.js. Every call that "takes time" (hold, glide, scroll, …) is a
 * sequence of 1/30 s frames: apply this frame's input → advance the virtual clock
 * → wait for on-screen images/fonts → screenshot (only while recording). The
 * result is a PNG sequence per clip, encoded to an editor-friendly H.264 file.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const HERE = dirname(fileURLToPath(import.meta.url))
const VT_SOURCE = readFileSync(join(HERE, 'virtual-time.js'), 'utf8')

export const FPS = 30
export const FRAME_MS = 1000 / FPS

/** 1440×810 CSS px at 4/3 → 1920×1080 frames: the windows read big on a phone screen. */
export const DESKTOP = { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 4 / 3 }
/** Same layout at 5/3 → 2400×1350, headroom for a crisp push-in. */
export const DESKTOP_HI = { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 5 / 3 }
/** Same layout at 2× → 2880×1620, for close-ups cropped around one window. */
export const DESKTOP_2X = { viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 }
/** iPhone-ish portrait: 390×844 CSS px at 3× → 1170×2532. */
export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }

/** Default persisted settings (localStorage 'ninaos-settings'). */
export const BASE_SETTINGS = { mood: 'sunrise', sound: true, sparkles: true, seenBoot: true, secrets: [] }
/** zustand persist version of 'ninaos-settings' (src/os/settings.ts) */
const SETTINGS_VERSION = 2

/** Virtual wall clock at t = 0: Monday 12 Oct 2026, 9:41 am (the browser runs in UTC). */
export const EPOCH = Date.UTC(2026, 9, 12, 9, 41, 0)

/** Only the local preview server is reachable; anything else (YouTube thumbnails, a guestbook backend) is blocked. */
const isLocal = (url) => /^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/|data:|blob:|about:)/.test(url)

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  outQuint: (t) => 1 - Math.pow(1 - t, 5),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
}

/**
 * One browser per clip. Headless Chromium screenshots at the window's own scale, so the
 * clip's device scale factor is also forced on the browser (`--force-device-scale-factor`):
 * frames then come out at full device resolution, rasterised at that scale (not upscaled).
 */
export async function launchBrowser(device = DESKTOP) {
  return chromium.launch({
    args: [
      `--force-device-scale-factor=${device.deviceScaleFactor}`,
      '--enable-unsafe-swiftshader',
      '--run-all-compositor-stages-before-draw',
      '--disable-checker-imaging',
      '--disable-image-animation-resync',
      '--disable-threaded-animation',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--hide-scrollbars',
      '--font-render-hinting=none',
    ],
  })
}

export class Recorder {
  /**
   * @param {import('playwright').Browser} browser
   * @param {object} o
   * @param {string} o.name      clip id (folder + file name)
   * @param {string} o.scene     storyboard scene (S1 … S9)
   * @param {string} o.outDir    captures root
   * @param {object} o.device    DESKTOP | DESKTOP_HI | DESKTOP_2X | PHONE
   * @param {object} [o.settings] overrides for BASE_SETTINGS
   * @param {number} [o.epoch]   virtual wall clock at t = 0
   * @param {number} [o.seed]    Math.random seed
   */
  static async open(browser, o) {
    const r = new Recorder()
    r.name = o.name
    r.scene = o.scene
    r.device = o.device
    r.dir = join(o.outDir, o.name)
    r.framesDir = join(r.dir, 'frames')
    rmSync(r.dir, { recursive: true, force: true })
    mkdirSync(r.framesDir, { recursive: true })
    r.context = await browser.newContext({ ...o.device, reducedMotion: 'no-preference', colorScheme: 'light', locale: 'en-US', timezoneId: 'UTC' })
    const settings = { ...BASE_SETTINGS, ...(o.settings || {}) }
    const cfg = { epoch: o.epoch ?? EPOCH, seed: o.seed ?? 7 }
    await r.context.addInitScript({
      content:
        `try{localStorage.setItem('ninaos-settings',${JSON.stringify(JSON.stringify({ state: settings, version: SETTINGS_VERSION }))})}catch(e){}\n` +
        `window.__VT_CONFIG=${JSON.stringify(cfg)};\n` +
        VT_SOURCE,
    })
    r.blocked = new Set()
    await r.context.route(
      (url) => !isLocal(url.href),
      (route) => {
        r.blocked.add(new URL(route.request().url()).host)
        return route.abort('blockedbyclient')
      },
    )
    r.page = await r.context.newPage()
    r.cdp = await r.context.newCDPSession(r.page)
    // Freeze the document timeline: CSS animations / transitions never advance in real
    // time (not even while a slow screenshot renders); virtual-time.js seeks them per frame.
    await r.cdp.send('Animation.enable')
    await r.cdp.send('Animation.setPlaybackRate', { playbackRate: 0 })
    r.errors = []
    r.page.on('pageerror', (e) => r.errors.push(`pageerror: ${e.message}`))
    r.page.on('console', (m) => {
      if (m.type() === 'error' && !/ERR_BLOCKED_BY_CLIENT/.test(m.text())) r.errors.push(`console: ${m.text()}`)
    })
    r.page.on('requestfailed', (q) => {
      if (isLocal(q.url())) r.errors.push(`requestfailed: ${q.url()} ${q.failure()?.errorText}`)
    })
    r.recording = false
    r.count = 0
    r.ticks = 0
    /** take a screenshot every `every` recorded frames (1 = every frame; previews use more) */
    r.every = o.every ?? 1
    r.marks = []
    r.rects = []
    r.mouse = { x: -1, y: -1 }
    r.settleTimeouts = 0
    r.t0 = Date.now()
    return r
  }

  get scale() {
    return this.device.deviceScaleFactor
  }

  async goto(url) {
    await this.page.goto(url, { waitUntil: 'load' })
    await this.page.evaluate(() => document.fonts.ready.then(() => true))
  }

  /** Name the current frame (seconds into the clip) for the manifest notes. */
  mark(label) {
    this.marks.push({ label, frame: this.count, t: +(this.count / FPS).toFixed(2) })
  }

  /** Record where an element sits (output pixels), so the editor can crop or push in on it. */
  async rect(label, selector) {
    const b = await this.page.locator(selector).first().boundingBox()
    if (!b) return
    const s = this.scale
    this.rects.push({ label, frame: this.count, x: Math.round(b.x * s), y: Math.round(b.y * s), w: Math.round(b.width * s), h: Math.round(b.height * s) })
  }

  start() {
    this.recording = true
  }

  stop() {
    this.recording = false
  }

  /** One frame: input for this frame → advance the clock → settle → screenshot. */
  async frame(input) {
    if (input) await input()
    await this.page.evaluate((ms) => window.__vt.frame(ms), FRAME_MS)
    if (!this.recording) return
    if (this.ticks++ % this.every !== 0) return
    const ok = await this.page.evaluate(() => window.__vt.settle(6000))
    if (!ok) {
      this.settleTimeouts++
      const srcs = await this.page.evaluate(() => window.__vt.lastWaiting())
      this.errors.push(`frame ${this.count + 1}: images still loading after 6 s: ${srcs.join(', ')}`)
    }
    await this.page.evaluate(() => window.__vt.paint(2))
    const { data } = await this.cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })
    this.count++
    writeFileSync(join(this.framesDir, `${String(this.count).padStart(5, '0')}.png`), Buffer.from(data, 'base64'))
    if (this.count % 60 === 0) process.stdout.write(`  ${this.name}: ${this.count} frames (${(this.count / FPS).toFixed(1)}s)\n`)
  }

  /** Step frames until `selector` is in the DOM (at most `maxMs` of virtual time). */
  async waitFor(selector, maxMs = 5000) {
    for (let t = 0; t <= maxMs; t += FRAME_MS) {
      if (await this.page.$(selector)) return
      await this.frame()
    }
    throw new Error(`waitFor timed out: ${selector}`)
  }

  /** Let `ms` of virtual time pass (recording or not). */
  async hold(ms) {
    const n = Math.max(1, Math.round(ms / FRAME_MS))
    for (let i = 0; i < n; i++) await this.frame()
  }

  async moveNow(x, y) {
    this.mouse = { x, y }
    await this.page.mouse.move(x, y)
  }

  /** Glide the mouse to (x, y) over `ms`, one pointermove per frame along an eased, slightly arced path. */
  async glide(x, y, ms = 700, { curve = 0.12, fn = ease.inOut } = {}) {
    const from = { ...this.mouse }
    if (from.x < 0) return this.moveNow(x, y)
    const n = Math.max(1, Math.round(ms / FRAME_MS))
    const dx = x - from.x
    const dy = y - from.y
    // a gentle arc: offset the midpoint perpendicular to the travel direction
    const nx = -dy * curve
    const ny = dx * curve
    for (let i = 1; i <= n; i++) {
      const t = fn(i / n)
      const bow = 4 * t * (1 - t)
      const px = from.x + dx * t + nx * bow
      const py = from.y + dy * t + ny * bow
      await this.frame(() => this.moveNow(px, py))
    }
  }

  /** Centre of an element (CSS px), optionally offset by fractions of its size. */
  async center(selector, fx = 0.5, fy = 0.5) {
    const box = await this.page.locator(selector).first().boundingBox()
    if (!box) throw new Error(`no box for ${selector}`)
    return { x: box.x + box.width * fx, y: box.y + box.height * fy }
  }

  async glideTo(selector, ms, opts, fx = 0.5, fy = 0.5) {
    const p = await this.center(selector, fx, fy)
    await this.glide(p.x, p.y, ms, opts)
    return p
  }

  /** A real click: press, hold two frames (the squish shows), release. */
  async click({ holdFrames = 2 } = {}) {
    await this.frame(() => this.page.mouse.down())
    for (let i = 1; i < holdFrames; i++) await this.frame()
    await this.frame(() => this.page.mouse.up())
  }

  /** A real double-click (clickCount 1 then 2, ~130 ms apart). */
  async dblclick() {
    await this.frame(() => this.page.mouse.down({ clickCount: 1 }))
    await this.frame(() => this.page.mouse.up({ clickCount: 1 }))
    await this.frame()
    await this.frame(() => this.page.mouse.down({ clickCount: 2 }))
    await this.frame(() => this.page.mouse.up({ clickCount: 2 }))
  }

  /** A real tap (touchstart + touchend in the same frame, so it never turns into a long-press). */
  async tap(x, y) {
    await this.frame(() => this.page.touchscreen.tap(x, y))
  }

  /** A finger press held for `frames` frames (the pressed squish shows), then lifted: a tap. */
  async press(x, y, frames = 4) {
    const pt = [{ x, y, radiusX: 8, radiusY: 8, force: 1, id: 1 }]
    await this.frame(() => this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt }))
    for (let i = 1; i < frames; i++) await this.frame()
    await this.frame(() => this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }))
  }

  async pressOn(selector, fx = 0.5, fy = 0.5, frames = 4) {
    const p = await this.center(selector, fx, fy)
    await this.press(p.x, p.y, frames)
    return p
  }

  async tapOn(selector, fx = 0.5, fy = 0.5) {
    const p = await this.center(selector, fx, fy)
    await this.tap(p.x, p.y)
    return p
  }

  /** Keyboard presses, `gapFrames` frames apart. */
  async keys(list, gapFrames = 3) {
    for (const k of list) {
      await this.frame(() => this.page.keyboard.press(k))
      for (let i = 1; i < gapFrames; i++) await this.frame()
    }
  }

  /** Type into the focused field like a person: one character every `frames` frames. */
  async type(text, frames = 2) {
    for (const ch of [...text]) {
      await this.frame(() => this.page.keyboard.insertText(ch))
      for (let i = 1; i < frames; i++) await this.frame()
    }
  }

  /** Scroll an element to `top` over `ms` (eased, one step per frame). */
  async scroll(selector, top, ms, fn = ease.inOut) {
    const from = await this.page.$eval(selector, (el) => el.scrollTop)
    const n = Math.max(1, Math.round(ms / FRAME_MS))
    for (let i = 1; i <= n; i++) {
      const y = from + (top - from) * fn(i / n)
      await this.frame(() => this.page.$eval(selector, (el, v) => (el.scrollTop = v), y))
    }
  }

  async eval(fn, arg) {
    return this.page.evaluate(fn, arg)
  }

  async close() {
    await this.context.close()
  }

  /**
   * Encode the PNG sequence: H.264 crf 12, keyframe every 15 frames (cheap seeking in an editor).
   * RGB → YCbCr uses the BT.709 matrix explicitly (ffmpeg's default is BT.601), so the file's
   * bt709 tags are true. Clips shot before this fix were BT.601-coded with bt709 tags; their
   * manifest entries have no `colorMatrix`, and promo/render.mjs decodes them as BT.601.
   */
  encode() {
    const out = join(this.dir, `${this.name}.mp4`)
    const res = spawnSync(
      'ffmpeg',
      ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(this.framesDir, '%05d.png'), '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2:0:0,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-g', '15', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', out],
      { stdio: 'inherit' },
    )
    if (res.status !== 0) throw new Error(`ffmpeg failed for ${this.name}`)
    return out
  }

  /** A contact sheet of `cols×rows` evenly spaced frames, for a quick visual check. */
  contactSheet(cols = 5, rows = 4) {
    const out = join(this.dir, `${this.name}-sheet.jpg`)
    const total = this.count
    const step = Math.max(1, Math.floor(total / (cols * rows)))
    const portrait = this.device.viewport.height > this.device.viewport.width
    const w = portrait ? 240 : 384
    spawnSync(
      'ffmpeg',
      ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(this.framesDir, '%05d.png'), '-vf', `select='not(mod(n\\,${step}))',scale=${w}:-1,drawtext=text='%{n}':x=6:y=6:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.5,tile=${cols}x${rows}:padding=4:color=white`, '-frames:v', '1', '-q:v', '3', out],
      { stdio: 'inherit' },
    )
    return out
  }

  /** Drop the PNG sequence once the clip is encoded (KEEP_FRAMES=1 keeps it). */
  dropFrames() {
    if (process.env.KEEP_FRAMES === '1') return false
    rmSync(this.framesDir, { recursive: true, force: true })
    return true
  }

  summary(notes) {
    const px = (v) => Math.round(v * this.scale)
    const keptFrames = process.env.KEEP_FRAMES === '1'
    return {
      scene: this.scene,
      name: this.name,
      file: join(this.dir, `${this.name}.mp4`),
      frames: keptFrames ? join(this.framesDir, '%05d.png') : null,
      sheet: join(this.dir, `${this.name}-sheet.jpg`),
      kind: 'video',
      width: px(this.device.viewport.width),
      height: px(this.device.viewport.height),
      cssViewport: this.device.viewport,
      deviceScaleFactor: this.scale,
      fps: FPS,
      /** RGB → YCbCr matrix the MP4 was encoded with (see encode()) */
      colorMatrix: 'bt709',
      frameCount: this.count,
      durationSec: +(this.count / FPS).toFixed(3),
      marks: this.marks,
      rects: this.rects,
      notes,
      errors: this.errors,
      blockedHosts: [...this.blocked],
      settleTimeouts: this.settleTimeouts,
      captureSeconds: Math.round((Date.now() - this.t0) / 1000),
    }
  }
}
