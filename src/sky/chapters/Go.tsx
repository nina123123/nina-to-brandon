import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flagUrl } from '../../games/flags/flagUrl'
import { lonDelta, rasterizeLand, rotate, viewMatrix, type Pose, type Vec3 } from '../../geo/globeGeo'
import { NORTH_LAT, SOUTH_LAT, VIEW_H, VIEW_W, project } from '../../geo/projection'
import { countryOf, localLangOf, placeCountries, places } from '../../content/places'
import { getProject } from '../../content/projects'
import type { Place } from '../../content/types'
import { playSound } from '../../lib/sound'
import { openProject } from '../bits'
import { Pic } from '../Pic'
import type { ChapterProps } from '../Shell'
import { hideTip, markGot, showTip } from '../site'

/*
 * Go: a glass globe, the land drawn in points of light, with a pin for every
 * place Nina has been (a place marked as a home would be a heart; none is). Drag it round; a pin, or a
 * flag underneath, shows the place.
 */

const RAD = Math.PI / 180

const toVec = (lat: number, lon: number): Vec3 => {
  const c = Math.cos(lat * RAD)
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)]
}

const PINS = places.map((place) => ({ place, v: toVec(place.lat, place.lon), home: place.kind === 'home' }))

/** The land as points on the sphere: x, y, z and 1 for a country Nina has been to, 0 for the rest. */
function buildLand(count: number): Float32Array {
  const raster = rasterizeLand(1024)
  const g = raster?.getContext('2d')
  if (!raster || !g) return new Float32Array(0)
  const { data, width, height } = g.getImageData(0, 0, raster.width, raster.height)
  const out: number[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count
    const r = Math.sqrt(1 - y * y)
    const phi = i * golden
    const x = r * Math.sin(phi)
    const z = r * Math.cos(phi)
    const lat = Math.asin(y) / RAD
    if (lat > NORTH_LAT || lat < SOUTH_LAT) continue
    const p = project(lat, Math.atan2(x, z) / RAD)
    const px = Math.min(width - 1, Math.max(0, Math.round((p.x / VIEW_W) * width)))
    const py = Math.min(height - 1, Math.max(0, Math.round((p.y / VIEW_H) * height)))
    const v = data[(py * width + px) * 4]
    if (v > 60) out.push(x, y, z, v > 200 ? 1 : 0)
  }
  return new Float32Array(out)
}

const poseFor = (p: Place): Pose => ({ lon: p.lon, tilt: Math.max(-32, Math.min(46, p.lat * 0.72)) })

const START: Pose = { lon: 96, tilt: 24 }

export default function Go({ on }: ChapterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [picked, setPicked] = useState<Place | null>(null)
  const pickedRef = useRef<Place | null>(null)
  useEffect(() => {
    pickedRef.current = picked
  }, [picked])
  const state = useRef({ pose: { ...START }, target: null as Pose | null, dragging: false, hover: -1, idle: 0, vel: 0 })

  const land = useMemo(() => buildLand(15000), [])

  const select = useCallback((place: Place | null) => {
    setPicked(place)
    if (place) {
      state.current.target = poseFor(place)
      markGot('go')
      playSound('pop')
    } else state.current.target = null
  }, [])

  useEffect(() => {
    if (!on) hideTip()
  }, [on])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !on) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const s = state.current
    const m = new Float32Array(9)
    const out: Vec3 = [0, 0, 0]
    let size = 0
    let dpr = 1
    let R = 0
    /** where each pin is on screen this frame: x, y, depth */
    const at = new Float32Array(PINS.length * 3)

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      size = canvas.clientWidth
      canvas.width = canvas.height = Math.round(size * dpr)
      R = size * 0.46
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let raf = 0
    let was = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - was) / 1000)
      was = now
      if (!size) return

      // turning: towards a picked place, with what's left of a drag, or slowly on its own
      if (s.target && !s.dragging) {
        const k = Math.min(1, dt * 3.2)
        s.pose.lon += lonDelta(s.pose.lon, s.target.lon) * k
        s.pose.tilt += (s.target.tilt - s.pose.tilt) * k
      } else if (!s.dragging) {
        s.idle += dt
        s.pose.lon += s.vel * dt
        s.vel *= Math.exp(-dt * 2.4)
        if (!reduced && s.hover < 0 && s.idle > 1.2) s.pose.lon -= 5 * dt
      }
      viewMatrix(s.pose, m)

      const c = size / 2
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, size, size)

      // the glass
      const body = ctx.createRadialGradient(c - R * 0.34, c - R * 0.42, R * 0.05, c, c, R)
      body.addColorStop(0, 'rgba(150,185,255,0.20)')
      body.addColorStop(0.45, 'rgba(40,70,150,0.12)')
      body.addColorStop(0.86, 'rgba(18,30,80,0.14)')
      body.addColorStop(1, 'rgba(150,190,255,0.30)')
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.arc(c, c, R, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(190,215,255,0.34)'
      ctx.lineWidth = 1
      ctx.stroke()

      // the land: the far side first (seen through the glass), then the near side
      const dot = Math.max(1, R * 0.0105)
      const half = dot / 2
      for (let pass = 0; pass < 4; pass++) {
        const far = pass < 2
        const mine = pass % 2
        ctx.fillStyle = far ? (mine ? 'rgba(255,205,120,0.2)' : 'rgba(140,175,255,0.13)') : mine ? 'rgba(255,214,140,0.95)' : 'rgba(165,198,255,0.62)'
        for (let i = 0; i < land.length; i += 4) {
          if (land[i + 3] !== mine) continue
          rotate(m, land[i], land[i + 1], land[i + 2], out)
          if (out[2] < 0 !== far) continue
          const sz = far ? dot * 0.8 : dot * (0.72 + 0.5 * out[2])
          ctx.fillRect(c + out[0] * R - half, c - out[1] * R - half, sz, sz)
        }
      }

      // the pins
      const chosen = pickedRef.current
      for (let i = 0; i < PINS.length; i++) {
        const pin = PINS[i]
        rotate(m, pin.v[0], pin.v[1], pin.v[2], out)
        const x = c + out[0] * R * 1.012
        const y = c - out[1] * R * 1.012
        at[i * 3] = x
        at[i * 3 + 1] = y
        at[i * 3 + 2] = out[2]
        if (out[2] < 0.02) continue
        const hot = i === s.hover || pin.place === chosen
        const near = 0.45 + 0.55 * out[2]
        const r = (pin.home ? 4.4 : 3) * (hot ? 1.5 : 1)
        const rgb = pin.home ? '255,120,160' : '255,214,120'
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4)
        glow.addColorStop(0, `rgba(${rgb},${(0.55 * near).toFixed(3)})`)
        glow.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(x, y, r * 3.4, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = `rgba(${pin.home ? '255,170,195' : '255,240,200'},${near.toFixed(3)})`
        ctx.beginPath()
        if (pin.home) {
          // a small heart
          const h = r * 1.15
          ctx.moveTo(x, y + h)
          ctx.bezierCurveTo(x - h * 1.6, y - h * 0.2, x - h * 0.7, y - h * 1.35, x, y - h * 0.45)
          ctx.bezierCurveTo(x + h * 0.7, y - h * 1.35, x + h * 1.6, y - h * 0.2, x, y + h)
        } else ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
        if (hot) {
          ctx.strokeStyle = `rgba(${rgb},0.9)`
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.arc(x, y, r * 2.3, 0, Math.PI * 2)
          ctx.stroke()
        }
      }

      // a highlight on the glass
      const shine = ctx.createRadialGradient(c - R * 0.42, c - R * 0.5, 0, c - R * 0.42, c - R * 0.5, R * 0.55)
      shine.addColorStop(0, 'rgba(255,255,255,0.13)')
      shine.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = shine
      ctx.beginPath()
      ctx.arc(c, c, R, 0, Math.PI * 2)
      ctx.fill()
    }
    raf = requestAnimationFrame(frame)

    /** the pin on the near side closest to a point, or -1 */
    const pinAt = (x: number, y: number, reach: number) => {
      let best = -1
      let bestD = reach * reach
      for (let i = 0; i < PINS.length; i++) {
        if (at[i * 3 + 2] < 0.05) continue
        const dx = at[i * 3] - x
        const dy = at[i * 3 + 1] - y
        const d = dx * dx + dy * dy
        if (d < bestD) {
          bestD = d
          best = i
        }
      }
      return best
    }

    let downX = 0
    let downY = 0
    let lastX = 0
    let lastY = 0
    let lastT = 0
    let moved = 0
    const local = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect()
      return [e.clientX - b.left, e.clientY - b.top] as const
    }
    const onDown = (e: PointerEvent) => {
      s.dragging = true
      s.vel = 0
      moved = 0
      downX = lastX = e.clientX
      downY = lastY = e.clientY
      lastT = performance.now()
      canvas.setPointerCapture(e.pointerId)
    }
    const onMove = (e: PointerEvent) => {
      if (s.dragging) {
        const dx = e.clientX - lastX
        const dy = e.clientY - lastY
        moved = Math.max(moved, Math.hypot(e.clientX - downX, e.clientY - downY))
        if (moved > 4) {
          s.target = null
          const now = performance.now()
          const turn = (-dx / R) * 57.3
          s.pose.lon += turn
          s.pose.tilt = Math.max(-70, Math.min(70, s.pose.tilt + (dy / R) * 57.3))
          s.vel = (turn / Math.max(8, now - lastT)) * 1000
          lastT = now
          hideTip()
        }
        lastX = e.clientX
        lastY = e.clientY
        return
      }
      if (e.pointerType === 'touch') return
      const [x, y] = local(e)
      const i = pinAt(x, y, 13)
      s.hover = i
      canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'
      if (i >= 0) {
        const p = PINS[i].place
        showTip(`${p.name}, ${p.country}`, e.clientX, e.clientY)
      } else hideTip()
    }
    const onUp = (e: PointerEvent) => {
      if (!s.dragging) return
      s.dragging = false
      s.idle = 0
      if (moved <= 4) {
        s.vel = 0
        const [x, y] = local(e)
        const i = pinAt(x, y, e.pointerType === 'touch' ? 24 : 14)
        select(i >= 0 ? PINS[i].place : null)
      }
    }
    const onLeave = () => {
      s.hover = -1
      hideTip()
    }
    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    canvas.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
    }
  }, [on, land, select])

  const country = picked ? placeCountries.find((c) => c.code === countryOf(picked)) : undefined
  const siblings = country?.places ?? []
  const index = picked ? siblings.indexOf(picked) : -1
  const turn = (by: number) => select(siblings[(index + by + siblings.length) % siblings.length])
  const hello = picked?.greetings[0]
  const related = (picked?.relatedProjects ?? []).map(getProject).filter((p) => !!p)

  return (
    <div className="stage">
      <div className="globe">
        <canvas ref={canvasRef} className="globe__canvas" role="img" aria-label={`A globe with a pin on each of the ${places.length} places Nina has been`} />
        <ul className="globe__flags" aria-label="Countries">
          {placeCountries.map((c) => (
            <li key={c.code}>
              <button
                type="button"
                aria-pressed={country?.code === c.code}
                aria-label={`${c.name}: ${c.places.length} ${c.places.length === 1 ? 'place' : 'places'}`}
                onClick={() => select(c.places[0])}
                onPointerEnter={(e) => e.pointerType !== 'touch' && showTip(c.name, e.clientX, e.clientY)}
                onPointerLeave={hideTip}
              >
                <img src={flagUrl(c.code.toLowerCase())} alt="" loading="lazy" draggable={false} />
              </button>
            </li>
          ))}
        </ul>
        {picked && (
          <aside className="place" key={picked.id} aria-live="polite">
            <button type="button" className="place__close" onClick={() => select(null)} aria-label="Close">
              ×
            </button>
            {picked.photo && <Pic className="place__photo" src={picked.photo} alt={picked.photoAlt ?? ''} sizes="260px" focus={picked.photoFocus} />}
            <p className="place__kicker">
              {picked.kind === 'home' ? 'Home' : 'Been here'} · {picked.country}
            </p>
            <h3 className="place__name">
              {picked.emoji ? `${picked.emoji} ` : ''}
              {picked.name}
              {picked.local && picked.local !== picked.name && (
                <span lang={localLangOf(picked)}> {picked.local}</span>
              )}
            </h3>
            {hello && (
              <p className="place__hello">
                <span lang={hello.lang}>{hello.text}</span>
                {hello.romanized ? ` (${hello.romanized})` : ''} <i>hello in {hello.language}</i>
              </p>
            )}
            {picked.note && <p className="place__note">{picked.note}</p>}
            {related.map((p) => (
              <button key={p.id} type="button" className="more place__link" onClick={() => openProject(p.id, 'go')}>
                {p.title} →
              </button>
            ))}
            {siblings.length > 1 && (
              <p className="place__turn">
                <button type="button" onClick={() => turn(-1)} aria-label="Previous place">
                  ‹
                </button>
                <span>
                  {index + 1} of {siblings.length} in {country?.name}
                </span>
                <button type="button" onClick={() => turn(1)} aria-label="Next place">
                  ›
                </button>
              </p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
