import { animate } from 'motion/react'
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import type { Place } from '../../content/types'
import { useFinePointer, useReducedMotion } from '../../os/useMedia'
import { clampCam, containScale, fitCam, lerpCam, maxScale, NO_INSETS, toScreen, zoomAround, type Cam, type Insets, type Size } from './camera'
import {
  ARCS,
  HOME_LINK,
  NEAR_POINTS,
  PINS,
  TINTED,
  exclaim,
  inCountry,
  pinIndex,
  pinLabel,
  pointAlong,
  pointsOf,
  type Arc,
} from './mapData'
import { PinArt, Tip } from './PinParts'
import { graticulePath, outlinePath, spreadPoints, VIEW_H, VIEW_W, type Point } from './projection'
import { BORDERS, COUNTRY_SHAPES, LAND, type CountryCode } from './world'
import './map.css'

/*
 * The flat map surface: the Map app, and the desktop widget's fallback (the
 * desktop shows a glass globe, DeskGlobe, where WebGL runs and one fits). The
 * pin art and hello tooltip come from PinParts, which the globe shares.
 *
 * Layers, bottom to top: the world (one static SVG: ocean, puffy pastel land,
 * country tints, dotted borders), drifting clouds + paper grain, the flight
 * arcs (a second SVG, so lighting one up never repaints the land), and the
 * pins, which are real <button>s (keyboard, screen readers, composited
 * twinkles). The desktop widget floats on a busy wallpaper, so it draws only a
 * ghost of the world (flat see-through land and a faint wash on the countries
 * Nina knows: no ocean, relief, borders, clouds or grain) and fades its edges
 * out (a CSS mask in map.css), leaving the pins and arcs as the only saturated
 * marks.
 *
 * The camera lives in a ref and is applied straight to the DOM
 * (both SVGs' viewBox + each pin's transform), so panning and zooming never
 * re-render React. Strokes keep their on-screen width at every zoom through
 * --u (viewBox units per CSS px), which CSS multiplies into its sizes.
 */

export type MapApi = {
  zoomBy: (factor: number) => void
  /** Back to the starting view (or the focused country) */
  reset: () => void
}

export type CamInfo = { atMin: boolean; atMax: boolean; atHome: boolean }

type Props = {
  variant: 'widget' | 'app'
  /** Accessible name of the group of pins */
  label: string
  /** Country chip that's on (highlights its places; the app also flies there) */
  focus?: string | null
  /** Place whose postcard is open (its pin and arc stay lit) */
  activeId?: string | null
  /** Pause the ambient loops (twinkles, clouds, planes) */
  paused?: boolean
  /** px kept free around the framed places for controls overlaid on the map */
  insets?: Insets
  /** `keyboard`: opened with Enter/Space (a pointer click already got ClickBurst's sound) */
  onOpen: (place: Place, pin: HTMLElement, keyboard: boolean) => void
  onCamera?: (info: CamInfo) => void
  apiRef?: RefObject<MapApi | null>
}

const OUTLINE = outlinePath()
const GRATICULE = graticulePath(30)
/** The world's rounded outline as a CSS mask (keeps the paper grain on the world, off the sky) */
const LENS_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${VIEW_W} ${VIEW_H}' preserveAspectRatio='none'><path d='${OUTLINE}'/></svg>`,
)}")`
const isCode = (c: string): c is CountryCode => c in COUNTRY_SHAPES

/* ── the world (static) ───────────────────────────────────────────── */

type GeoProps = {
  svgRef: RefObject<SVGSVGElement | null>
  uid: string
  focus: string | null
  /** the widget's see-through world: flat land and faint tints, nothing else */
  ghost: boolean
}

const Geo = memo(function Geo({ svgRef, uid, focus, ghost }: GeoProps) {
  const id = (k: string) => `${uid}-${k}`
  const tints = TINTED.filter(isCode).map((code) => (
    <path
      key={code}
      className={`wm-tint${focus === code ? ' is-focus' : focus ? ' is-dim' : ''}`}
      data-code={code}
      d={COUNTRY_SHAPES[code]}
    />
  ))
  if (ghost) {
    return (
      <svg ref={svgRef} className="wm__geo" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="wm-ghost" d={LAND} />
        {tints}
      </svg>
    )
  }
  return (
    <svg ref={svgRef} className="wm__geo" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id('sea')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" className="wm-stop-sea1" />
          <stop offset="0.55" className="wm-stop-sea2" />
          <stop offset="1" className="wm-stop-sea3" />
        </linearGradient>
        <radialGradient id={id('glow')} cx="0.5" cy="0.38" r="0.62">
          <stop offset="0" className="wm-stop-glow" />
          <stop offset="1" className="wm-stop-glow" stopOpacity="0" />
        </radialGradient>
        {/* the continents blend lavender → butter → peach → pink from west to east */}
        <linearGradient id={id('land')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={VIEW_W} y2="0">
          <stop offset="0" className="wm-stop-land1" />
          <stop offset="0.3" className="wm-stop-land1" />
          <stop offset="0.47" className="wm-stop-land2" />
          <stop offset="0.66" className="wm-stop-land3" />
          <stop offset="0.84" className="wm-stop-land3" />
          <stop offset="1" className="wm-stop-land4" />
        </linearGradient>
        <linearGradient id={id('sheen')} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={VIEW_H}>
          <stop offset="0" className="wm-stop-sheen" />
          <stop offset="0.6" className="wm-stop-sheen" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id('lens')}>
          <path d={OUTLINE} />
        </clipPath>
        <clipPath id={id('landclip')}>
          <path d={LAND} />
        </clipPath>
      </defs>
      <path className="wm-sea" d={OUTLINE} fill={`url(#${id('sea')})`} />
      <path d={OUTLINE} fill={`url(#${id('glow')})`} />
      <path className="wm-grat" d={GRATICULE} />
      <g clipPath={`url(#${id('lens')})`}>
        <path className="wm-land-shadow" d={LAND} />
        <path className="wm-land-edge" d={LAND} />
        <path className="wm-land" d={LAND} fill={`url(#${id('land')})`} />
        <path className="wm-land" d={LAND} fill={`url(#${id('sheen')})`} />
        {tints}
        <g clipPath={`url(#${id('landclip')})`}>
          <path className="wm-land-lo" d={LAND} />
          <path className="wm-land-hi" d={LAND} />
        </g>
        <path className="wm-borders" d={BORDERS} />
      </g>
      <path className="wm-rim-glow" d={OUTLINE} clipPath={`url(#${id('lens')})`} />
      <path className="wm-rim" d={OUTLINE} />
    </svg>
  )
})

/* ── flight arcs ──────────────────────────────────────────────────── */

const ARC_DRAW = 1.5 // s per arc in the intro

function ArcPaths({ arc, uid, index }: { arc: Arc; uid: string; index: number }) {
  return (
    <>
      {arc.pieces.map((piece, k) => {
        const gid = `${uid}-g${index}-${k}`
        const a = piece.pts[0]
        const b = piece.pts[piece.pts.length - 1]
        const style = {
          '--f0': `${(piece.f0 * 100).toFixed(1)}%`,
          '--f1': `${(piece.f1 * 100).toFixed(1)}%`,
          '--draw-delay': `${(index * 0.07 + piece.f0 * ARC_DRAW).toFixed(2)}s`,
          '--draw-dur': `${Math.max(0.2, (piece.f1 - piece.f0) * ARC_DRAW).toFixed(2)}s`,
        } as CSSProperties
        return (
          <g key={k} style={style}>
            <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}>
              <stop offset="0" className="wm-stop-arc0" />
              <stop offset="1" className="wm-stop-arc1" />
            </linearGradient>
            <path className="wm-arc__glow" d={piece.d} />
            <path className="wm-arc__line" d={piece.d} stroke={`url(#${gid})`} pathLength={1} />
            <path className="wm-arc__flow" d={piece.d} />
          </g>
        )
      })}
    </>
  )
}

const Arcs = memo(function Arcs({
  svgRef,
  uid,
  hot,
  focus,
  activeId,
}: {
  svgRef: RefObject<SVGSVGElement | null>
  uid: string
  hot: string | null
  focus: string | null
  activeId: string | null
}) {
  // a home lights up every arc that leaves it
  const hotPlace = hot ? PINS[pinIndex.get(hot) ?? -1]?.place : undefined
  const lit = (arc: Arc) =>
    arc.id === hot || arc.id === activeId || (hotPlace?.kind === 'home' && arc.from.id === hotPlace.id) || (!!focus && inCountry(arc.place, focus))
  return (
    <svg ref={svgRef} className="wm__arcs" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {HOME_LINK ? (
        <g className={`wm-link${hotPlace?.kind === 'home' ? ' is-lit' : ''}`}>
          <path className="wm-link__glow" d={HOME_LINK.pieces[0].d} />
          <path className="wm-link__line" d={HOME_LINK.pieces[0].d} />
        </g>
      ) : null}
      {ARCS.map((arc, i) => (
        <g
          key={arc.id}
          className={`wm-arc${lit(arc) ? ' is-lit' : (hot || focus) ? ' is-dim' : ''}${arc.id === hot || arc.id === activeId ? ' is-hot' : ''}`}
          data-arc={arc.id}
        >
          <ArcPaths arc={arc} uid={uid} index={i} />
        </g>
      ))}
    </svg>
  )
})

/* ── the map ──────────────────────────────────────────────────────── */

export function WorldMap({ variant, label, focus = null, activeId = null, paused = false, insets, onOpen, onCamera, apiRef }: Props) {
  const app = variant === 'app'
  const fine = useFinePointer()
  const reduced = useReducedMotion()
  const raw = useId()
  const uid = `wm${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const tipId = `${uid}-tip`

  const rootRef = useRef<HTMLDivElement>(null)
  const geoRef = useRef<SVGSVGElement>(null)
  const arcsRef = useRef<SVGSVGElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const planeRef = useRef<HTMLDivElement>(null)
  const helloRef = useRef<HTMLDivElement>(null)
  const doodleRef = useRef<HTMLDivElement>(null)
  const grainRef = useRef<HTMLDivElement>(null)
  const pinsRef = useRef<HTMLDivElement>(null)
  const pinEls = useRef<(HTMLButtonElement | null)[]>([])

  const size = useRef<Size>({ w: 0, h: 0 })
  const cam = useRef<Cam>({ x: VIEW_W / 2, y: VIEW_H / 2, s: 0 })
  const screen = useRef<Point[]>([])
  const flight = useRef<{ stop: () => void } | null>(null)
  const userMoved = useRef(false)
  const lastInfo = useRef('')
  const frame = useRef(0)

  const [ready, setReady] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const [rove, setRove] = useState(() => pinIndex.get(PINS.find((p) => p.home)?.place.id ?? '') ?? 0)
  const [docHidden, setDocHidden] = useState(false)
  const [offscreen, setOffscreen] = useState(false)
  const [intro, setIntro] = useState<'wait' | 'play' | 'done'>('wait')

  const props = useRef({ focus, insets, onCamera, app, fine, hot: null as string | null, reduced })
  useLayoutEffect(() => {
    props.current = { focus, insets, onCamera, app, fine, hot, reduced }
  })

  /**
   * How far apart (px) crowded pins are nudged, and how big they're drawn (1 = full
   * size), at a given zoom. On a phone the whole world is small, so pins start
   * smaller and closer and grow to finger size as you zoom in.
   */
  const pinScale = useCallback((zoom: number) => {
    const { app: isApp, fine: isFine } = props.current
    if (!isApp) return { gap: 13, k: 1 }
    if (isFine) return { gap: 18, k: 1 }
    const t = Math.min(1, Math.max(0, (zoom - 1.4) / 1.2))
    return { gap: 15 + 9 * t, k: 0.8 + 0.2 * t }
  }, [])

  const insetsNow = () => props.current.insets ?? NO_INSETS

  /** Where the camera rests: the focused country's places, or all of them */
  const homeCam = useCallback((): Cam => {
    const { focus: f, insets: ins, app: isApp } = props.current
    const s = size.current
    // the whole world (its rounded outline is half the charm) unless a country is picked
    if (!isApp) return clampCam({ x: VIEW_W / 2, y: VIEW_H / 2, s: 0 }, s)
    // on a phone (or a narrow window) the empty oceans at the edges give way to bigger pins
    if (!f && props.current.fine && s.w >= 560) return clampCam({ x: VIEW_W / 2, y: VIEW_H / 2, s: 0 }, s, ins)
    if (f) return fitCam(pointsOf(f), s, { pad: 0.3, minUnits: 190, insets: ins })
    // a tall, narrow map (a phone): fitting every place from California to Japan leaves
    // the world a thin band with empty sky above and below. Frame Europe → Japan
    // instead, as big as the free height allows; the USA is a swipe (or a chip) away.
    if (s.h > s.w * 1.2) {
      const pts = NEAR_POINTS
      const xs = pts.map((p) => p.x)
      const x0 = Math.min(...xs)
      const x1 = Math.max(...xs)
      const fit = fitCam(pts, s, { pad: 0.02, minUnits: 600, insets: ins })
      const fill = (s.h - (ins?.top ?? 0) - (ins?.bottom ?? 0)) / VIEW_H
      const edgeToEdge = (s.w - 56) / Math.max(1, x1 - x0)
      const scale = Math.max(fit.s, Math.min(fill, edgeToEdge))
      return clampCam({ s: scale, x: (x0 + x1) / 2, y: fit.y }, s, ins)
    }
    return fitCam(pointsOf(null), s, { pad: 0.05, minUnits: 600, insets: ins })
  }, [])

  /* ── name labels (app): each pin's name goes right, left, above or below it,
     wherever it overlaps no other pin and no label already placed. Homes go
     first, then the chosen country's places, then the loneliest pins. ── */
  const labelSize = useRef<{ w: number; h: number }[]>([])
  const placeLabels = useCallback((shown: Point[], k: number, s: Size) => {
    const sizes = labelSize.current
    const n = PINS.length
    for (let i = 0; i < n; i++) {
      // the text never changes: measure once (again after the web fonts land, see below)
      if (sizes[i]?.w) continue
      const lab = pinEls.current[i]?.querySelector<HTMLElement>('.wm-pin__label')
      sizes[i] = { w: lab?.offsetWidth ?? 0, h: lab?.offsetHeight ?? 0 }
    }
    const f = props.current.focus
    const visible = (p: Point) => p.x > -8 && p.y > -8 && p.x < s.w + 8 && p.y < s.h + 8
    const loneliness = shown.map((p, i) => {
      let near = Infinity
      for (let j = 0; j < n; j++) if (j !== i) near = Math.min(near, Math.hypot(shown[j].x - p.x, shown[j].y - p.y))
      return near
    })
    const rank = (i: number) => (PINS[i].home ? 0 : !f ? 2 : inCountry(PINS[i].place, f) ? 1 : 3)
    const order = shown.map((_, i) => i).sort((a, b) => rank(a) - rank(b) || loneliness[b] - loneliness[a])

    type Box = { x0: number; y0: number; x1: number; y1: number }
    const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
    // every pin's mark is in the way (a little bigger than drawn)
    const marks: Box[] = shown.map((p, i) => {
      const r = (PINS[i].home ? 11 : 8) * k + 2
      return { x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r }
    })
    const taken: Box[] = []
    // labels stay clear of the edges, and of the controls that sit in the wider insets
    const ins = props.current.insets ?? NO_INSETS
    const right = s.w - Math.max(3, ins.right - 12)
    const bottom = s.h - Math.max(3, ins.bottom - 12)
    const SIDES = ['right', 'left', 'above', 'below'] as const
    for (const i of order) {
      const el = pinEls.current[i]
      if (!el) continue
      const p = shown[i]
      const { w, h } = sizes[i]
      let side: string = 'off'
      if (w && visible(p)) {
        const gx = (PINS[i].home ? 14 : 11) * k
        const gy = (PINS[i].home ? 12 : 9) * k
        const box = (sd: string): Box =>
          sd === 'right'
            ? { x0: p.x + gx, y0: p.y - h / 2, x1: p.x + gx + w, y1: p.y + h / 2 }
            : sd === 'left'
              ? { x0: p.x - gx - w, y0: p.y - h / 2, x1: p.x - gx, y1: p.y + h / 2 }
              : sd === 'above'
                ? { x0: p.x - w / 2, y0: p.y - gy - h, x1: p.x + w / 2, y1: p.y - gy }
                : { x0: p.x - w / 2, y0: p.y + gy, x1: p.x + w / 2, y1: p.y + gy + h }
        // keep the side it had if it still fits, so labels don't hop about while panning
        const prev = el.dataset.labelSide
        const tries = prev && prev !== 'off' ? [prev, ...SIDES.filter((x) => x !== prev)] : SIDES
        for (const sd of tries) {
          const b = box(sd)
          if (b.x0 < 3 || b.y0 < 3 || b.x1 > right || b.y1 > bottom) continue
          if (marks.some((m, j) => j !== i && visible(shown[j]) && hits(b, m))) continue
          if (taken.some((t) => hits(b, t))) continue
          taken.push({ x0: b.x0 - 3, y0: b.y0 - 2, x1: b.x1 + 3, y1: b.y1 + 2 })
          side = sd
          break
        }
      }
      if (el.dataset.labelSide !== side) el.dataset.labelSide = side
    }
  }, [])

  /* ── apply the camera to the DOM (no React) ── */
  const apply = useCallback(() => {
    const root = rootRef.current
    const s = size.current
    if (!root || !s.w || !s.h) return
    const c = cam.current
    const vw = s.w / c.s
    const vh = s.h / c.s
    const vb = `${(c.x - vw / 2).toFixed(2)} ${(c.y - vh / 2).toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`
    geoRef.current?.setAttribute('viewBox', vb)
    arcsRef.current?.setAttribute('viewBox', vb)
    // Custom properties only change when they must: a change on the root restyles
    // the whole map (every SVG path that sizes its stroke with --u), so panning,
    // which keeps the scale, touches none of them.
    const set = (el: HTMLElement | null | undefined, name: string, value: string) => {
      if (el && el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value)
    }
    set(root, '--u', (1 / c.s).toFixed(4))
    // the paper grain's mask follows the world
    const grain = grainRef.current
    if (grain) {
      const pos = `${(s.w / 2 - c.x * c.s).toFixed(1)}px ${(s.h / 2 - c.y * c.s).toFixed(1)}px`
      const dim = `${(VIEW_W * c.s).toFixed(1)}px ${(VIEW_H * c.s).toFixed(1)}px`
      grain.style.maskPosition = pos
      grain.style.maskSize = dim
      grain.style.setProperty('-webkit-mask-position', pos)
      grain.style.setProperty('-webkit-mask-size', dim)
    }
    const zoom = c.s / containScale(s)
    // close up, dotted borders would turn into scattered specks: draw them as soft lines
    const near = c.s > 0.7 ? 'true' : 'false'
    if (root.dataset.near !== near) root.dataset.near = near

    // pins: true spots, nudged apart where they crowd, with a thread back to the true spot
    const truth = PINS.map((pin) => toScreen(pin.p, c, s))
    const { gap, k } = pinScale(zoom)
    set(pinsRef.current, '--pin-k', k.toFixed(2))
    const shown = spreadPoints(truth, gap)
    screen.current = shown
    for (let i = 0; i < PINS.length; i++) {
      const el = pinEls.current[i]
      if (!el) continue
      const p = shown[i]
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`
      const dx = truth[i].x - p.x
      const dy = truth[i].y - p.y
      const d = Math.hypot(dx, dy)
      const tether = el.firstElementChild as HTMLElement | null
      if (tether) tether.style.transform = d > 2.5 ? `rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scaleX(${d.toFixed(1)})` : 'scaleX(0)'
    }
    if (props.current.app) placeLabels(shown, k, s)

    // the handwritten "home" doodle sits beside the hearts while the world is small
    const doodle = doodleRef.current
    if (doodle) {
      const busan = truth[pinIndex.get('busan') ?? 0]
      const qingdao = truth[pinIndex.get('qingdao') ?? 0]
      const anchor = busan && qingdao ? { x: (busan.x + qingdao.x) / 2, y: Math.max(busan.y, qingdao.y) } : null
      if (anchor) doodle.style.transform = `translate3d(${anchor.x.toFixed(1)}px, ${anchor.y.toFixed(1)}px, 0)`
      const fits = !!anchor && anchor.x + 150 < s.w && anchor.y + 50 < s.h
      doodle.dataset.show = zoom < 2.2 && fits ? 'true' : 'false'
    }

    placeTip()

    const info: CamInfo = {
      atMin: c.s <= containScale(s) * 1.001,
      atMax: c.s >= maxScale(s) * 0.999,
      atHome: !userMoved.current,
    }
    const key = `${info.atMin}${info.atMax}${info.atHome}`
    if (key !== lastInfo.current) {
      lastInfo.current = key
      props.current.onCamera?.(info)
    }
    // (placeTip, defined below, only reads refs)
  }, [pinScale, placeLabels])

  const schedule = useCallback(() => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      apply()
    })
  }, [apply])

  // label widths were measured in the fallback font if the web fonts were still on their way
  useEffect(() => {
    let live = true
    document.fonts?.ready.then(() => {
      if (!live) return
      labelSize.current = []
      schedule()
    })
    return () => {
      live = false
    }
  }, [schedule])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  /* ── tooltip placement ── */
  function placeTip() {
    const tip = tipRef.current
    const id = props.current.hot
    if (!tip || !id) return
    const i = pinIndex.get(id)
    const p = i === undefined ? null : screen.current[i]
    if (!p) return
    const s = size.current
    const tw = tip.offsetWidth
    const th = tip.offsetHeight
    const lift = PINS[i ?? 0]?.home ? 18 : 14
    const below = p.y - lift - th < 6
    const x = Math.min(Math.max(p.x - tw / 2, 6), s.w - tw - 6)
    const y = below ? p.y + lift : p.y - lift - th
    tip.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    tip.dataset.side = below ? 'below' : 'above'
    tip.style.setProperty('--tail', `${(p.x - x).toFixed(1)}px`)
  }
  useLayoutEffect(() => {
    if (hot) placeTip()
  }, [hot])

  /* ── camera flights ── */
  const stopFlight = () => {
    flight.current?.stop()
    flight.current = null
  }
  const flyTo = useCallback(
    (target: Cam, duration = 0.95) => {
      stopFlight()
      const to = clampCam(target, size.current, insetsNow())
      if (props.current.reduced) {
        cam.current = to
        schedule()
        return
      }
      const from = { ...cam.current }
      const controls = animate(0, 1, {
        duration,
        ease: [0.42, 0, 0.18, 1],
        onUpdate: (t) => {
          cam.current = lerpCam(from, to, t)
          apply()
        },
      })
      flight.current = controls
    },
    [apply, schedule],
  )

  /* ── size ── */
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const measure = () => {
      // The layout box, never getBoundingClientRect: that includes whatever scale
      // animation a parent is playing (a window growing out of its icon, the phone
      // sheet zooming open, a maximize FLIP, the desktop map's entrance), and the
      // camera would keep that squashed size after the animation settles.
      const next = { w: root.clientWidth, h: root.clientHeight }
      if (!next.w || !next.h) return
      const prev = size.current
      if (prev.w === next.w && prev.h === next.h) return
      size.current = next
      if (!prev.w || !userMoved.current) {
        stopFlight()
        cam.current = homeCam()
      } else {
        // keep the same relative zoom and centre
        const rel = cam.current.s / containScale(prev)
        cam.current = clampCam({ ...cam.current, s: rel * containScale(next) }, next, insetsNow())
      }
      apply()
      setReady(true)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(root)
    return () => ro.disconnect()
  }, [apply, homeCam])

  /* ── focus (country chip): fly there in the app ── */
  const firstFocus = useRef(true)
  useEffect(() => {
    if (firstFocus.current) {
      firstFocus.current = false
      return
    }
    if (!app || !size.current.w) return
    userMoved.current = false
    flyTo(homeCam(), 1.05)
  }, [focus, app, flyTo, homeCam])

  /* ── imperative api for the app's zoom buttons ── */
  useEffect(() => {
    if (!apiRef) return
    apiRef.current = {
      zoomBy: (factor) => {
        userMoved.current = true
        const s = size.current
        flyTo(zoomAround(cam.current, factor, { x: s.w / 2, y: s.h / 2 }, s, insetsNow()), 0.5)
      },
      reset: () => {
        userMoved.current = false
        flyTo(homeCam(), 0.9)
      },
    }
    return () => {
      apiRef.current = null
    }
  }, [apiRef, flyTo, homeCam])

  /* ── pan & zoom (app only): drag, pinch, wheel, double-click ── */
  useEffect(() => {
    const root = rootRef.current
    if (!app || !root) return
    const pointers = new Map<number, Point>()
    let base: { cam: Cam; at: Point; dist: number } | null = null
    let moved = false
    let suppress = false
    let vel = { x: 0, y: 0, t: 0 }
    let glide = 0

    /** pointer → map px (unscaled, so a drag during a parent's scale animation still lines up) */
    const local = (e: { clientX: number; clientY: number }): Point => {
      const r = root.getBoundingClientRect()
      const kx = r.width ? root.clientWidth / r.width : 1
      const ky = r.height ? root.clientHeight / r.height : 1
      return { x: (e.clientX - r.left) * kx, y: (e.clientY - r.top) * ky }
    }
    const centroid = () => {
      const ps = [...pointers.values()]
      const at = { x: ps.reduce((a, p) => a + p.x, 0) / ps.length, y: ps.reduce((a, p) => a + p.y, 0) / ps.length }
      const dist = ps.length > 1 ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0
      return { at, dist }
    }
    const rebase = () => {
      const { at, dist } = centroid()
      base = { cam: { ...cam.current }, at, dist }
    }
    const stopGlide = () => {
      cancelAnimationFrame(glide)
      glide = 0
    }

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      if ((e.target as Element).closest('.wm-ui')) return
      stopFlight()
      stopGlide()
      pointers.set(e.pointerId, local(e))
      if (pointers.size === 1) moved = false
      if (pointers.size === 2) {
        moved = true
        for (const id of pointers.keys()) {
          try {
            root.setPointerCapture(id)
          } catch {
            /* ignore */
          }
        }
        root.dataset.dragging = 'true'
      }
      rebase()
      vel = { x: 0, y: 0, t: performance.now() }
    }

    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId) || !base) return
      const prev = pointers.get(e.pointerId)!
      const now = local(e)
      pointers.set(e.pointerId, now)
      const { at, dist } = centroid()
      if (!moved) {
        if (Math.hypot(at.x - base.at.x, at.y - base.at.y) < (e.pointerType === 'mouse' ? 4 : 8)) return
        moved = true
        root.dataset.dragging = 'true'
        try {
          root.setPointerCapture(e.pointerId)
        } catch {
          /* ignore */
        }
      }
      userMoved.current = true
      const s = size.current
      let next = base.cam
      if (pointers.size > 1 && base.dist > 0) next = zoomAround(base.cam, dist / base.dist, base.at, s, insetsNow())
      next = clampCam({ ...next, x: next.x - (at.x - base.at.x) / next.s, y: next.y - (at.y - base.at.y) / next.s }, s, insetsNow())
      cam.current = next
      const t = performance.now()
      const dt = Math.max(1, t - vel.t)
      if (pointers.size === 1) vel = { x: (now.x - prev.x) / dt, y: (now.y - prev.y) / dt, t }
      schedule()
    }

    const onUp = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return
      if (pointers.size) {
        rebase() // pinch → one finger: carry on panning from here
        return
      }
      base = null
      delete root.dataset.dragging
      if (!moved) return
      suppress = true
      window.setTimeout(() => (suppress = false), 0)
      // a little glide after a flick
      const speed = Math.hypot(vel.x, vel.y)
      if (props.current.reduced || speed < 0.25 || performance.now() - vel.t > 80) return
      let vx = vel.x * 16
      let vy = vel.y * 16
      const step = () => {
        vx *= 0.9
        vy *= 0.9
        const c = cam.current
        cam.current = clampCam({ ...c, x: c.x - vx / c.s, y: c.y - vy / c.s }, size.current, insetsNow())
        apply()
        glide = Math.hypot(vx, vy) > 0.4 ? requestAnimationFrame(step) : 0
      }
      glide = requestAnimationFrame(step)
    }

    // a drag that started on a pin must not also "click" it
    const onClickCapture = (e: MouseEvent) => {
      if (!suppress) return
      e.stopPropagation()
      e.preventDefault()
      suppress = false
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      stopFlight()
      stopGlide()
      userMoved.current = true
      const s = size.current
      const at = local(e)
      const px = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? s.h : 1
      const dx = e.deltaX * px
      const dy = e.deltaY * px
      // pinch on a trackpad (ctrl+wheel), or a mouse wheel's notches → zoom; two-finger scroll → pan
      const mouseWheel = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 40 && Number.isInteger(dy))
      if (e.ctrlKey || mouseWheel) {
        const factor = Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0028))
        cam.current = zoomAround(cam.current, factor, at, s, insetsNow())
      } else {
        const c = cam.current
        cam.current = clampCam({ ...c, x: c.x + dx / c.s, y: c.y + dy / c.s }, s, insetsNow())
      }
      schedule()
    }

    const onDbl = (e: MouseEvent) => {
      if ((e.target as Element).closest('.wm-pin, .wm-ui')) return
      e.preventDefault()
      userMoved.current = true
      flyTo(zoomAround(cam.current, e.shiftKey ? 0.5 : 2, local(e), size.current, insetsNow()), 0.45)
    }

    root.addEventListener('pointerdown', onDown)
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerup', onUp)
    root.addEventListener('pointercancel', onUp)
    root.addEventListener('click', onClickCapture, true)
    root.addEventListener('wheel', onWheel, { passive: false })
    root.addEventListener('dblclick', onDbl)
    return () => {
      stopGlide()
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
      root.removeEventListener('click', onClickCapture, true)
      root.removeEventListener('wheel', onWheel)
      root.removeEventListener('dblclick', onDbl)
    }
  }, [app, apply, schedule, flyTo])

  /* ── pause: hidden tab, scrolled/minimized away, or the caller says so ── */
  useEffect(() => {
    const onVis = () => setDocHidden(document.visibilityState === 'hidden')
    onVis()
    document.addEventListener('visibilitychange', onVis)
    const root = rootRef.current
    let io: IntersectionObserver | null = null
    if (root && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([e]) => setOffscreen(!e.isIntersecting))
      io.observe(root)
    }
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      io?.disconnect()
    }
  }, [])
  const still = paused || docHidden || offscreen

  /* ── intro: arcs draw themselves in once the map is first really seen ── */
  // (not while paused: under the welcome card, or behind a postcard opened straight
  // from the desktop, it waits, so closing that is what sets the arcs flying)
  useEffect(() => {
    if (intro !== 'wait' || !ready || docHidden || offscreen || paused || reduced) return
    const raf = requestAnimationFrame(() => setIntro('play'))
    return () => cancelAnimationFrame(raf)
  }, [intro, ready, docHidden, offscreen, paused, reduced])
  useEffect(() => {
    if (intro !== 'play') return
    const t = window.setTimeout(() => setIntro('done'), (ARCS.length * 0.07 + ARC_DRAW + 0.4) * 1000)
    return () => window.clearTimeout(t)
  }, [intro])
  // with reduced motion nothing draws itself in: everything is simply there
  const phase = reduced && ready ? 'done' : intro

  /* ── a little paper plane flies one of the arcs now and then, and says hello
     in the local language when it lands (so the greetings show without a hover) ── */
  useEffect(() => {
    const plane = planeRef.current
    const arcsEl = arcsRef.current
    const hello = helloRef.current
    if (!plane || !arcsEl || still || reduced || phase !== 'done') return
    let timer = 0
    let raf = 0
    let byeTimer = 0
    let last = ''
    const sayHello = (arc: Arc) => {
      const bubble = hello?.firstElementChild as HTMLElement | null | undefined
      const i = pinIndex.get(arc.place.id)
      const p = i === undefined ? undefined : screen.current[i]
      const s = size.current
      if (!hello || !bubble || i === undefined || !p || props.current.hot) return
      if (p.x < 0 || p.x > s.w || p.y < 24 || p.y > s.h) return
      const g = arc.place.greetings[0]
      bubble.textContent = exclaim(g.text, g.lang)
      bubble.lang = g.lang
      bubble.dir = 'auto'
      const half = bubble.offsetWidth / 2 + 4
      const x = Math.min(Math.max(p.x, half), s.w - half)
      hello.style.transform = `translate3d(${x.toFixed(1)}px, ${(p.y - (PINS[i].home ? 15 : 11)).toFixed(1)}px, 0)`
      hello.style.setProperty('--tail', `${(p.x - x).toFixed(1)}px`)
      hello.dataset.show = 'true'
      window.clearTimeout(byeTimer)
      byeTimer = window.setTimeout(() => (hello.dataset.show = 'false'), 1300)
    }
    const fly = () => {
      const pool = ARCS.filter((a) => a.id !== last)
      const arc = pool[Math.floor(Math.random() * pool.length)]
      last = arc.id
      const lineEl = arcsEl.querySelector(`[data-arc="${arc.id}"]`)
      lineEl?.classList.add('is-flying')
      const dur = Math.min(5200, 2200 + arc.len * 1.8)
      const start = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / dur)
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
        const at = pointAlong(arc, e * arc.len)
        const p = toScreen(at.p, cam.current, size.current)
        const edgeFade = Math.min(1, (at.edge * cam.current.s) / 18)
        const fade = Math.min(1, t / 0.08, (1 - t) / 0.12) * edgeFade
        plane.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${at.angle.toFixed(3)}rad)`
        plane.style.opacity = fade.toFixed(3)
        if (t < 1) raf = requestAnimationFrame(step)
        else {
          plane.style.opacity = '0'
          lineEl?.classList.remove('is-flying')
          sayHello(arc)
          timer = window.setTimeout(fly, 1600 + Math.random() * 2600)
        }
      }
      raf = requestAnimationFrame(step)
    }
    timer = window.setTimeout(fly, 900)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(byeTimer)
      cancelAnimationFrame(raf)
      plane.style.opacity = '0'
      if (hello) hello.dataset.show = 'false'
      arcsEl.querySelectorAll('.is-flying').forEach((el) => el.classList.remove('is-flying'))
    }
  }, [still, reduced, phase])

  /* ── hover / focus → greeting tooltip ── */
  const leaveTimer = useRef(0)
  const showHot = (id: string) => {
    window.clearTimeout(leaveTimer.current)
    setHot(id)
  }
  const hideHot = (id: string) => {
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => setHot((h) => (h === id ? null : h)), 90)
  }
  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])

  /* ── keyboard: one tab stop for all pins, arrows move between them ── */
  /** A pin that gets keyboard focus while the camera is elsewhere: fly to it */
  const revealPin = (i: number) => {
    const p = screen.current[i]
    const s = size.current
    if (app && p && (p.x < 24 || p.y < 24 || p.x > s.w - 24 || p.y > s.h - 24)) {
      userMoved.current = true
      flyTo({ ...cam.current, x: PINS[i].p.x, y: PINS[i].p.y }, 0.6)
    }
  }
  const focusPin = (i: number) => {
    setRove(i)
    pinEls.current[i]?.focus({ preventScroll: true })
    revealPin(i)
  }
  const onPinsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const cur = pinEls.current.findIndex((el) => el === document.activeElement)
    if (cur < 0) return
    const k = e.key
    if (k === 'Home' || k === 'End') {
      e.preventDefault()
      focusPin(k === 'Home' ? 0 : PINS.length - 1)
      return
    }
    if (app && (k === '+' || k === '=' || k === '-' || k === '_' || k === '0')) {
      e.preventDefault()
      if (k === '0') apiRef?.current?.reset()
      else {
        userMoved.current = true
        const p = screen.current[cur]
        flyTo(zoomAround(cam.current, k === '-' || k === '_' ? 1 / 1.8 : 1.8, p, size.current, insetsNow()), 0.45)
      }
      return
    }
    if (!k.startsWith('Arrow')) return
    e.preventDefault()
    const from = screen.current[cur]
    if (!from) return
    let best = -1
    let bestScore = Infinity
    for (let j = 0; j < PINS.length; j++) {
      const p = screen.current[j]
      if (j === cur || !p) continue
      const dx = p.x - from.x
      const dy = p.y - from.y
      const [primary, secondary] =
        k === 'ArrowRight' ? [dx, dy] : k === 'ArrowLeft' ? [-dx, dy] : k === 'ArrowDown' ? [dy, dx] : [-dy, dx]
      if (primary <= 0.5) continue
      const score = primary + Math.abs(secondary) * 2.2
      if (score < bestScore) {
        bestScore = score
        best = j
      }
    }
    // nothing further that way: wrap through the list instead
    if (best < 0) best = (cur + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1) + PINS.length) % PINS.length
    focusPin(best)
  }

  const hotPlace = hot ? PINS[pinIndex.get(hot) ?? -1]?.place : undefined
  const delays = useMemo(() => PINS.map((_, i) => ((i * 0.61803) % 1) * 3.2), [])

  return (
    <div
      ref={rootRef}
      className={`wm wm--${variant}${fine ? '' : ' wm--touch'}`}
      data-cursor={app ? 'drag' : undefined}
      // (older browsers without overflow: clip) a focused pin off the edge must not scroll the layers
      onScroll={(e) => {
        e.currentTarget.scrollTop = 0
        e.currentTarget.scrollLeft = 0
      }}
      data-ready={ready}
      data-paused={still}
      data-intro={phase}
      data-focus={focus ?? undefined}
    >
      <Geo svgRef={geoRef} uid={uid} focus={focus} ghost={!app} />

      {app ? (
        <>
          <div className="wm__clouds" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className={`wm-cloud wm-cloud--${i}`}>
                <svg viewBox="0 0 120 50" focusable="false">
                  <path d="M18 44c-9 0-15-5-15-12 0-6 5-11 12-11 1-8 8-14 17-14 7 0 13 4 16 9 3-5 9-8 15-8 10 0 18 7 19 16 1 0 2 0 3 0 9 0 16 5 16 11 0 6-6 9-14 9Z" />
                </svg>
              </span>
            ))}
          </div>
          <div ref={grainRef} className="wm__grain" aria-hidden="true" style={{ WebkitMaskImage: LENS_MASK, maskImage: LENS_MASK } as CSSProperties} />
        </>
      ) : null}

      <Arcs svgRef={arcsRef} uid={uid} hot={hot} focus={focus} activeId={activeId} />

      <div ref={planeRef} className="wm-plane" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M22 12 3 4.5l3.4 7.5L3 19.5Z" className="wm-plane__wing" />
          <path d="M22 12 6.4 12 3 19.5Z" className="wm-plane__fold" />
        </svg>
      </div>

      <div ref={helloRef} className="wm-hello" aria-hidden="true" data-show="false">
        <span className="wm-hello__bubble" />
      </div>

      <div ref={doodleRef} className="wm-doodle" aria-hidden="true" data-show="true">
        <svg className="wm-doodle__arrow" viewBox="0 0 40 30" focusable="false">
          <path d="M34 26C26 25 17 19 12 8" />
          <path d="M8.5 13.5 11.6 6.8l6.4 3.4" />
        </svg>
        <span className="wm-doodle__text hand">my homes ♥</span>
      </div>

      <div ref={pinsRef} className="wm__pins" role="group" aria-label={label} onKeyDown={onPinsKey}>
        {PINS.map((pin, i) => {
          const id = pin.place.id
          const dim = !!focus && !pin.home && !inCountry(pin.place, focus)
          return (
            <button
              key={id}
              ref={(el) => {
                pinEls.current[i] = el
              }}
              type="button"
              className={`wm-pin wm-pin--${pin.home ? 'home' : 'star'}`}
              tabIndex={i === rove ? 0 : -1}
              aria-label={pinLabel(pin.place)}
              aria-describedby={hot === id ? tipId : undefined}
              data-place={id}
              data-hot={hot === id || activeId === id || undefined}
              data-dim={dim || undefined}
              style={{ '--d': `${delays[i].toFixed(2)}s`, '--i': i } as CSSProperties}
              onPointerEnter={(e) => e.pointerType === 'mouse' && showHot(id)}
              onPointerLeave={() => hideHot(id)}
              onFocus={(e) => {
                setRove(i)
                // the hello pops up for keyboard focus only: not when a click, a tap or a
                // closing postcard hands focus back to the pin
                if (e.currentTarget.matches(':focus-visible')) showHot(id)
                revealPin(i)
              }}
              onBlur={() => hideHot(id)}
              onClick={(e) => {
                setHot(null)
                onOpen(pin.place, e.currentTarget, e.detail === 0)
              }}
            >
              <span className="wm-pin__tether" />
              <span className="wm-pin__body">
                <span className="wm-pin__size">
                  <span className="wm-pin__halo" />
                  <PinArt home={pin.home} />
                  {!pin.home ? <span className="wm-pin__glint" /> : null}
                </span>
              </span>
              {app ? (
                <span className="wm-pin__label" aria-hidden="true">
                  {pin.place.name}
                  {pin.home ? ' ♥' : ''}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div ref={tipRef} id={tipId} className="wm-tip" role="tooltip" data-show={!!hotPlace} data-home={hotPlace?.kind === 'home' || undefined}>
        {hotPlace ? <Tip place={hotPlace} touch={!fine} /> : null}
      </div>
    </div>
  )
}
