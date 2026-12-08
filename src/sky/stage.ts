import type { Sky as Engine, Stage } from './engine'
import type { Fx } from './fx'

/*
 * The handles the page shares with the two canvases (Sky.tsx owns them): the
 * particle sky and the effects, for the few places that set something off (a
 * firework, a swell of the orb), and the measure of the stage.
 */

let engine: Engine | null = null
let effects: Fx | null = null

export const sky = () => engine
export const fx = () => effects

/** Sky.tsx hands the engine, the effects and the stage over as they come and go. */
export function setSky(next: Engine | null, nextFx: Fx | null) {
  engine = next
  effects = nextFx
}

/** The stage: the part of the viewport the chapter's centrepiece stands in. */
export function measureStage(): Stage & { top: number; bottom: number } {
  const w = window.innerWidth
  const h = window.innerHeight
  const wide = w >= 900
  const top = wide ? Math.min(104, h * 0.12) : Math.min(84, h * 0.1)
  const bottom = h - (wide ? Math.min(250, h * 0.29) : Math.min(292, h * 0.36))
  const height = Math.max(160, bottom - top)
  return { cx: w / 2, cy: top + height / 2, unit: Math.min(height * 0.5, w * 0.44), top, bottom }
}
