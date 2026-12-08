import { useEffect, useRef } from 'react'
import { chapters, type ChapterId } from '../content/chapters'
import { createSky } from './engine'
import { createFx } from './fx'
import { buildSeeds, buildShapes, type ShapeId } from './shapes'
import { getScroller, useSite } from './site'
import { measureStage, setSky } from './stage'

/*
 * The two canvases behind and over the page, and the one loop that draws them.
 * The page reaches them through stage.ts (`sky()`, `fx()`).
 */

/** what the particles build behind each chapter */
const SHAPE_OF: Record<ChapterId, ShapeId> = {
  connect: 'rings',
  explore: 'reel',
  build: 'frame',
  lead: 'motes',
  keep: 'orbits',
  go: 'halo',
  listen: 'record',
  play: 'court',
  ask: 'orb',
  leave: 'quiet',
  end: 'sea',
}

/** the door's sky first, then one shape per chapter */
const SHAPES: ShapeId[] = ['dust', ...chapters.map((c) => SHAPE_OF[c.id])]

/** 0 = in front of the door, 1 = inside */
let through = 0

/** Fewer particles on a small or slow device. */
function particleCount() {
  const area = window.innerWidth * window.innerHeight
  const cores = navigator.hardwareConcurrency || 4
  if (area < 500_000 || cores <= 4) return 16000
  if (area < 1_100_000) return 26000
  return 38000
}

export function SkyCanvas({ onFail }: { onFail: () => void }) {
  const glRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const glCanvas = glRef.current
    const fxCanvas = fxRef.current
    if (!glCanvas || !fxCanvas) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const count = particleCount()
    const mine = createSky(glCanvas, buildShapes(SHAPES, count), buildSeeds(count))
    const effects = createFx(fxCanvas, reduced)
    if (!mine) {
      onFail()
      return
    }
    setSky(mine, effects)

    const layout = () => {
      const m = measureStage()
      mine.setStage({ cx: m.cx, cy: m.cy, unit: m.unit })
      mine.resize()
      effects?.resize()
      effects?.home(m.cx + m.unit * 0.25, m.bottom + 34)
      const root = document.documentElement.style
      root.setProperty('--stage-top', `${m.top.toFixed(1)}px`)
      root.setProperty('--stage-height', `${(m.bottom - m.top).toFixed(1)}px`)
      root.setProperty('--unit', `${m.unit.toFixed(1)}px`)
    }
    layout()

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      mine.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
      effects?.pointer(e.clientX, e.clientY, true)
    }
    const onLost = (e: Event) => {
      e.preventDefault()
      onFail()
    }
    window.addEventListener('resize', layout)
    window.addEventListener('pointermove', onPointer, { passive: true })
    glCanvas.addEventListener('webglcontextlost', onLost)

    let raf = 0
    let was = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (now - was) / 1000)
      was = now
      const { gate } = useSite.getState()
      // through the door: the dust gathers into the first chapter's shape
      const target = gate === 'closed' ? 0 : 1
      through += (target - through) * Math.min(1, dt * (reduced ? 30 : 1.25))
      if (Math.abs(target - through) < 0.002) through = target
      const scroller = getScroller()
      const page = scroller ? scroller.scrollTop / Math.max(1, scroller.clientHeight) : 0
      mine.setProgress(through + (gate === 'closed' ? 0 : page))
      const time = now / 1000
      mine.draw(reduced ? 0 : time)
      effects?.firefly(gate === 'open' && !reduced ? 1 : 0)
      effects?.draw(time)
    }
    raf = requestAnimationFrame(frame)

    const onVisible = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        was = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', layout)
      window.removeEventListener('pointermove', onPointer)
      glCanvas.removeEventListener('webglcontextlost', onLost)
      document.removeEventListener('visibilitychange', onVisible)
      mine.destroy()
      setSky(null, null)
    }
  }, [onFail])

  return (
    <>
      <canvas ref={glRef} className="gl" aria-hidden="true" />
      <canvas ref={fxRef} className="fx" aria-hidden="true" />
    </>
  )
}
