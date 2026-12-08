/*
 * The light on top of the page: one 2D canvas for the things that come and go.
 *
 *   the firefly   a small gold light that follows the pointer (and wanders by
 *                 itself on a touch screen)
 *   fireworks     one for every note in the guestbook
 *   meteors       now and then, and a shower when a wish is made
 *
 * While something is alight, nothing is cleared from one frame to the next: each
 * frame only takes a little light away from what's already there, so everything
 * that moves leaves a trail that fades. Such a fade never quite reaches black, so
 * once the sky has been quiet for a moment the canvas is wiped clean and the
 * firefly draws its own short tail.
 */

export type BurstStyle = 'willow' | 'peony' | 'ring' | 'palm' | 'crackle'

export type Launch = {
  /** where it bursts, CSS px */
  x: number
  y: number
  /** CSS colour of its light, #rrggbb */
  color: string
  style?: BurstStyle
  /** how big, 1 = the usual */
  size?: number
  /** called when the shell bursts (the note's words appear then) */
  onBurst?: () => void
}

type Spark = {
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  life: number
  max: number
  drag: number
  gravity: number
  width: number
  rgb: string
  /** flickers out and back as it falls */
  glitter: boolean
}

type Shell = Launch & { sx: number; sy: number; t: number; rise: number; px: number; py: number }

type Meteor = { x: number; y: number; vx: number; vy: number; life: number; max: number }

export type Fx = {
  resize(): void
  /** pointer in CSS px; `fine` = a mouse or trackpad */
  pointer(x: number, y: number, fine: boolean): void
  /** where the firefly idles when there's no pointer to follow, CSS px */
  home(x: number, y: number): void
  launch(l: Launch): void
  meteor(): void
  shower(n: number): void
  /** a small burst of sparks, e.g. under a like */
  sparkle(x: number, y: number, color: string, n?: number): void
  /** 0 hides the firefly, 1 shows it */
  firefly(on: number): void
  draw(time: number): void
  /** true while something is still alight (the loop may rest otherwise) */
  busy(): boolean
}

const hexToRgb = (hex: string) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  return m ? `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}` : '255,200,87'
}

const STYLES: BurstStyle[] = ['willow', 'peony', 'ring', 'palm', 'crackle']

/** A style for a note, always the same one for the same note. */
export function styleFor(key: string): BurstStyle {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return STYLES[h % STYLES.length]
}

export function createFx(canvas: HTMLCanvasElement, reduced: boolean): Fx | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  let w = 1
  let h = 1
  let dpr = 1
  const sparks: Spark[] = []
  const shells: Shell[] = []
  const meteors: Meteor[] = []
  const fly = { x: -100, y: -100, tx: 0, ty: 0, hx: 0, hy: 0, fine: false, seen: 0, on: 0, want: 0 }
  let last = 0
  let nextMeteor = 6
  let cleared = true
  /** seconds since the last spark went out */
  let quiet = 10
  /** where the firefly has just been (its tail) */
  const tail: number[] = []

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = canvas.clientWidth || window.innerWidth
    h = canvas.clientHeight || window.innerHeight
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (fly.x < 0) {
      fly.x = fly.tx = w * 0.5
      fly.y = fly.ty = h * 0.8
    }
  }
  resize()

  const burst = (s: Shell) => {
    const rgb = hexToRgb(s.color)
    const size = (s.size ?? 1) * Math.min(1.15, Math.max(0.62, Math.min(w, h) / 760))
    const style = s.style ?? 'willow'
    const add = (angle: number, speed: number, o: Partial<Spark> = {}) => {
      sparks.push({
        x: s.x,
        y: s.y,
        px: s.x,
        py: s.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        max: 1.6,
        drag: 1.9,
        gravity: 70,
        width: 1.4,
        rgb,
        glitter: false,
        ...o,
      })
    }
    if (style === 'willow') {
      // long gold strands that hang in the air and droop
      for (let i = 0; i < 84; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = (120 + Math.random() * 250) * size
        add(a, sp, { max: 2.6 + Math.random() * 1.1, drag: 1.25, gravity: 92, width: 1.25, glitter: Math.random() > 0.6 })
      }
    } else if (style === 'peony') {
      for (let i = 0; i < 120; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = (150 + Math.random() * 190) * size * Math.sqrt(Math.random())
        add(a, sp, { max: 1.3 + Math.random() * 0.7, drag: 2.3, gravity: 46 })
      }
      for (let i = 0; i < 26; i++) add(Math.random() * Math.PI * 2, 60 * size * Math.random(), { max: 0.8, rgb: '255,255,255', width: 1.1 })
    } else if (style === 'ring') {
      const tilt = 0.35 + Math.random() * 0.4
      const turn = Math.random() * Math.PI
      for (let k = 0; k < 2; k++) {
        const n = k ? 34 : 64
        const sp = (k ? 150 : 290) * size
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2
          const x = Math.cos(a)
          const y = Math.sin(a) * tilt
          const rx = x * Math.cos(turn) - y * Math.sin(turn)
          const ry = x * Math.sin(turn) + y * Math.cos(turn)
          add(Math.atan2(ry, rx), sp * Math.hypot(rx, ry), { max: 1.7, drag: 2.5, gravity: 36, rgb: k ? '255,255,255' : rgb })
        }
      }
    } else if (style === 'palm') {
      for (let arm = 0; arm < 9; arm++) {
        const a = (arm / 9) * Math.PI * 2 + Math.random() * 0.25
        for (let i = 0; i < 9; i++) add(a + (Math.random() - 0.5) * 0.07, (210 + i * 22) * size, { max: 2 + Math.random() * 0.5, drag: 1.5, gravity: 120, width: 1.8 })
      }
    } else {
      for (let i = 0; i < 150; i++) {
        const a = Math.random() * Math.PI * 2
        add(a, (60 + Math.random() * 300) * size, { max: 0.9 + Math.random() * 1.3, drag: 2.9, gravity: 60, width: 1.1, glitter: true })
      }
    }
    s.onBurst?.()
  }

  return {
    resize,
    pointer(x, y, fine) {
      fly.tx = x
      fly.ty = y
      fly.fine = fine
      fly.seen = last
    },
    home(x, y) {
      fly.hx = x
      fly.hy = y
    },
    launch(l) {
      if (reduced) {
        // no flight, no sparks: the note's words simply appear
        l.onBurst?.()
        return
      }
      const sx = l.x + (Math.random() - 0.5) * 60
      shells.push({ ...l, sx, sy: h + 10, t: 0, rise: 0.75 + Math.random() * 0.25, px: sx, py: h + 10 })
    },
    meteor() {
      if (reduced) return
      const fromLeft = Math.random() > 0.5
      const speed = 620 + Math.random() * 380
      const a = (fromLeft ? 0.38 : Math.PI - 0.38) + (Math.random() - 0.5) * 0.24
      meteors.push({
        x: fromLeft ? Math.random() * w * 0.6 : w * (0.4 + Math.random() * 0.6),
        y: Math.random() * h * 0.42,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0,
        max: 0.6 + Math.random() * 0.5,
      })
    },
    shower(n) {
      for (let i = 0; i < n; i++) window.setTimeout(() => this.meteor(), i * 170 + Math.random() * 120)
    },
    sparkle(x, y, color, n = 18) {
      if (reduced) return
      const rgb = hexToRgb(color)
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const sp = 40 + Math.random() * 130
        sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0, max: 0.5 + Math.random() * 0.5, drag: 2.6, gravity: 150, width: 1.3, rgb, glitter: false })
      }
    },
    firefly(on) {
      fly.want = on
    },
    busy: () => sparks.length > 0 || shells.length > 0 || meteors.length > 0 || fly.on > 0.01 || !cleared,
    draw(time) {
      const dt = Math.min(0.05, last ? time - last : 0.016)
      last = time

      // While something burns, each frame keeps a little of the last one (the trails).
      // That never fades to nothing, so once the sky is quiet it is wiped clean every frame.
      const alight = sparks.length > 0 || shells.length > 0 || meteors.length > 0
      quiet = alight ? 0 : quiet + dt
      const wipe = quiet > 0.8
      if (wipe) {
        ctx.globalCompositeOperation = 'source-over'
        ctx.clearRect(0, 0, w, h)
      } else {
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 8.5)})`
        ctx.fillRect(0, 0, w, h)
      }
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'

      // shells on their way up
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i]
        s.t += dt / s.rise
        const e = 1 - Math.pow(1 - Math.min(1, s.t), 2.2)
        const x = s.sx + (s.x - s.sx) * e + Math.sin(s.t * 9) * 3
        const y = s.sy + (s.y - s.sy) * e
        ctx.strokeStyle = `rgba(${hexToRgb(s.color)},0.9)`
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(s.px, s.py)
        ctx.lineTo(x, y)
        ctx.stroke()
        s.px = x
        s.py = y
        if (s.t >= 1) {
          shells.splice(i, 1)
          burst(s)
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]
        p.life += dt
        if (p.life >= p.max) {
          sparks.splice(i, 1)
          continue
        }
        const k = Math.exp(-p.drag * dt)
        p.vx *= k
        p.vy = p.vy * k + p.gravity * dt
        p.px = p.x
        p.py = p.y
        p.x += p.vx * dt
        p.y += p.vy * dt
        const left = 1 - p.life / p.max
        let alpha = Math.min(1, left * 1.6)
        if (p.glitter && left < 0.6) alpha *= Math.random() > 0.45 ? 1 : 0.15
        ctx.strokeStyle = `rgba(${p.rgb},${alpha.toFixed(3)})`
        ctx.lineWidth = p.width
        ctx.beginPath()
        ctx.moveTo(p.px, p.py)
        ctx.lineTo(p.x, p.y)
        ctx.stroke()
      }

      // a meteor of its own accord, now and then
      nextMeteor -= dt
      if (nextMeteor <= 0) {
        nextMeteor = 7 + Math.random() * 11
        if (!document.hidden) this.meteor()
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i]
        m.life += dt
        if (m.life >= m.max) {
          meteors.splice(i, 1)
          continue
        }
        const x = m.x + m.vx * dt
        const y = m.y + m.vy * dt
        const alpha = Math.sin((m.life / m.max) * Math.PI)
        ctx.strokeStyle = `rgba(200,222,255,${(alpha * 0.9).toFixed(3)})`
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(m.x, m.y)
        ctx.lineTo(x, y)
        ctx.stroke()
        m.x = x
        m.y = y
      }

      // the firefly
      fly.on += (fly.want - fly.on) * Math.min(1, dt * 3)
      if (fly.on > 0.01) {
        const idle = !fly.fine || time - fly.seen > 6
        if (idle) {
          // wander around its home
          fly.tx = fly.hx + Math.sin(time * 0.31) * w * 0.12 + Math.sin(time * 0.83) * 26
          fly.ty = fly.hy + Math.cos(time * 0.43) * h * 0.05 + Math.sin(time * 1.1) * 14
        }
        const ease = Math.min(1, dt * (idle ? 1.1 : 2.6))
        // it hangs a little below and behind the pointer, never under it
        const ox = idle ? 0 : 22
        const oy = idle ? 0 : 30
        fly.x += (fly.tx + ox - fly.x) * ease
        fly.y += (fly.ty + oy - fly.y) * ease
        const pulse = 0.82 + 0.18 * Math.sin(time * 2.3)
        const r = 26 * pulse
        const g = ctx.createRadialGradient(fly.x, fly.y, 0, fly.x, fly.y, r)
        // over a wiped sky it is drawn whole, with its own tail; over the trails of a firework it
        // lands on what's left of the last frame, so each frame adds only what was taken away
        const a = wipe ? fly.on : fly.on * Math.min(1, dt * 8.5)
        if (wipe) {
          tail.push(fly.x, fly.y)
          if (tail.length > 36) tail.splice(0, 2)
          for (let i = 0; i < tail.length - 2; i += 2) {
            const k = i / tail.length
            ctx.fillStyle = `rgba(255,196,90,${(fly.on * k * k * 0.16).toFixed(3)})`
            ctx.beginPath()
            ctx.arc(tail[i], tail[i + 1], 1.2 + k * 2.2, 0, Math.PI * 2)
            ctx.fill()
          }
        } else tail.length = 0
        g.addColorStop(0, `rgba(255,236,170,${a.toFixed(3)})`)
        g.addColorStop(0.12, `rgba(255,205,96,${(a * 0.55).toFixed(3)})`)
        g.addColorStop(0.45, `rgba(255,170,50,${(a * 0.1).toFixed(3)})`)
        g.addColorStop(1, 'rgba(255,170,50,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(fly.x, fly.y, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = `rgba(255,250,225,${a.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(fly.x, fly.y, 2.2, 0, Math.PI * 2)
        ctx.fill()
      }
      cleared = sparks.length === 0 && shells.length === 0 && meteors.length === 0 && fly.on <= 0.01
    },
  }
}
