import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ScorePost } from '../../components/arcade/ScorePost'
import { usePageActive } from '../../components/arcade/usePageActive'
import { noteRound, startRound, useLocalBest } from '../../lib/arcade'
import { useSettings } from '../../os/settings'
import { playSound } from '../../os/sound'
import { useReducedMotion } from '../../os/useMedia'
import { H, Hoops, LEVELS, MISSES, W, type HoopEvent, type Phase } from './engine'
import './hoops.css'

/*
 * The Hoops cabinet: the game's clock, screen, buttons and the round's end
 * (your name onto the board). A round lasts until the third miss. The game itself is engine.ts. Two looks: 'window'
 * in the Hoops app (the score bar over the court, the board beside it, see
 * index.tsx) and 'desk' in the desktop widget (compact, the score on the court,
 * see shell/desktop/DeskArcade.tsx). A round holds still while it's out of
 * sight (`hold`), the tab is hidden or the page is in the background, and
 * resumes only when the visitor presses "keep playing". The end of a round
 * (your name onto the board) is the arcade's ScorePost.
 */

const STEP = 1 / 120

type Result = { score: number; shots: number; makes: number; swishes: number; bestStreak: number; level: number; newBest: boolean }

type Hud = { score: number; lives: number; level: number; fire: boolean }

type Props = {
  /** 'window': the Hoops app (score bar over the court) · 'desk': the desktop widget (compact, the score on the court) */
  variant: 'window' | 'desk'
  isMobile?: boolean
  /** hold still: its window isn't the one in front, or windows cover the desk widget */
  hold: boolean
  /** a score went on the board (its id), or a new round started (null): the app's board highlights it */
  onPosted?: (id: string | null) => void
  /** the desk widget: open the Hoops app (the whole board), growing out of this button */
  onOpenGame?: (from: HTMLElement) => void
}

export function Cabinet({ variant, isMobile = false, hold, onPosted, onOpenGame }: Props) {
  const desk = variant === 'desk'
  const ids = useId()
  const mood = useSettings((s) => s.mood)
  const reduced = useReducedMotion()
  const pageActive = usePageActive()
  const best = useLocalBest((s) => s.hoops)

  const courtRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playRef = useRef<HTMLButtonElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const pausedRef = useRef(false)
  const heldPointer = useRef<number | null>(null)

  const [phase, setPhase] = useState<Phase>('ready')
  const [paused, setPaused] = useState(false)
  const [hud, setHud] = useState<Hud>({ score: 0, lives: MISSES, level: 0, fire: false })
  const [result, setResult] = useState<Result | null>(null)
  /** the round's id from the database (see lib/arcade.ts), for its score */
  const [run, setRun] = useState<Promise<string | null> | null>(null)
  const [said, setSaid] = useState('')

  // ── the engine ────────────────────────────────────────────────────────────
  const onEvent = useCallback((e: HoopEvent) => {
    switch (e.type) {
      case 'count':
        if (e.n === 0) setPhase('play')
        break
      case 'score':
        setSaid(`${e.swish ? 'Swish!' : 'Basket!'} ${e.points} points. Score ${e.total}.`)
        break
      case 'miss':
        if (e.left > 0) setSaid(e.left === 1 ? 'Missed. Last ball!' : `Missed. ${e.left} balls left.`)
        break
      // going on fire or up a level comes right after its basket's score (the same step): said after it, not instead
      case 'fire':
        setSaid((s) => `${s} On fire! Every basket counts double until you miss.`)
        break
      case 'level':
        setSaid((s) => `${s} Level ${e.n}: ${e.name}. The hoop gets trickier.${e.bonus ? ' You got a ball back.' : ''}`)
        break
      case 'final':
        setPhase('final')
        setSaid('Game over.')
        break
      case 'end': {
        const newBest = noteRound('hoops', e.score)
        setResult({
          score: e.score,
          shots: e.shots,
          makes: e.makes,
          swishes: e.swishes,
          bestStreak: e.bestStreak,
          level: e.level,
          newBest,
        })
        setPhase('over')
        setSaid(`Game over! ${e.score} points${newBest ? ', a new personal best' : ''}.`)
        break
      }
    }
  }, [])

  const [engine] = useState(() => new Hoops({ mood, reduced, emit: onEvent, sound: (s) => playSound(s) }))
  const engineRef = useRef(engine)

  useEffect(() => engine.setMood(mood), [engine, mood])
  useEffect(() => engine.setReduced(reduced), [engine, reduced])

  // hold still while out of sight (see `hold`), the tab is hidden or the page is in the background
  const live = phase === 'countdown' || phase === 'play' || phase === 'final'
  const shouldPause = live && (hold || !pageActive)
  if (shouldPause && !paused) setPaused(true)
  useEffect(() => {
    pausedRef.current = paused
    if (paused) {
      engineRef.current?.cancel()
      heldPointer.current = null
    }
  }, [paused])

  // ── size the canvas to its box (3:4), sharp on any screen ─────────────────
  const scaleRef = useRef(1)
  const dirtyRef = useRef(true)
  useEffect(() => {
    const box = courtRef.current
    const canvas = canvasRef.current
    if (!box || !canvas) return
    const fit = () => {
      // layout size for CSS; the size it really shows at (a CSS scale on the way: the desk slot) for sharpness
      const cw = box.clientWidth
      const ch = box.clientHeight
      const w = Math.max(120, Math.min(cw, (ch * W) / H))
      const h = (w * H) / W
      const zoom = cw ? box.getBoundingClientRect().width / cw : 1
      const dpr = Math.min(2, window.devicePixelRatio || 1) * (zoom || 1)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      scaleRef.current = (w / W) * dpr
      dirtyRef.current = true
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    // a new window size can change the desk slot's scale without resizing the box
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [])

  // ── the clock: fixed steps, painted every frame, the HUD synced when it changes ──
  // Between rounds it paints a third as often (nothing much moves); out of sight it doesn't paint at all,
  // and a round holds still (above).
  const asleep = hold || !pageActive
  const idle = !live || asleep
  const modeRef = useRef({ idle, asleep })
  useEffect(() => {
    modeRef.current = { idle, asleep }
  }, [idle, asleep])
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    const g = engineRef.current
    if (!ctx || !g) return
    let raf = 0
    let last = 0
    let acc = 0
    let frame = 0
    let shown: Hud = { score: -1, lives: -1, level: -1, fire: false }
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      // real time, down to 10 frames a second (slower than that, the game slows down rather than jump)
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      if (document.hidden) return
      if (!pausedRef.current) {
        acc += dt
        while (acc >= STEP) {
          g.step(STEP)
          acc -= STEP
        }
      } else acc = 0
      const mode = modeRef.current
      if (!dirtyRef.current && (mode.asleep || (mode.idle && frame++ % 3))) return
      dirtyRef.current = false
      const s = scaleRef.current
      ctx.setTransform(s, 0, 0, s, 0, 0)
      g.draw(ctx)
      if (g.score !== shown.score || g.lives !== shown.lives || g.level !== shown.level || g.onFire !== shown.fire) {
        shown = { score: g.score, lives: g.lives, level: g.level, fire: g.onFire }
        setHud(shown)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  // ── buttons ───────────────────────────────────────────────────────────────
  const start = () => {
    const g = engineRef.current
    if (!g) return
    g.start()
    setRun(startRound('hoops'))
    setResult(null)
    onPosted?.(null)
    setPaused(false)
    setPhase('countdown')
    setSaid('3, 2, 1…')
    playSound('click')
    canvasRef.current?.focus({ preventScroll: true })
  }

  const resume = () => {
    setPaused(false)
    canvasRef.current?.focus({ preventScroll: true })
  }

  // after a round, the name field (or the play-again button) takes focus
  useEffect(() => {
    if (phase !== 'over') return
    const t = window.setTimeout(() => (nameRef.current ?? playRef.current)?.focus({ preventScroll: true }), 60)
    return () => window.clearTimeout(t)
  }, [phase])

  // ── input ─────────────────────────────────────────────────────────────────
  const toCanvas = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height }
  }
  const onPointer = (kind: 'down' | 'move' | 'up' | 'cancel') => (e: PointerEvent<HTMLCanvasElement>) => {
    const g = engineRef.current
    if (!g || pausedRef.current) return
    if (kind === 'down') {
      if (heldPointer.current !== null || (e.pointerType === 'mouse' && e.button !== 0)) return
      heldPointer.current = e.pointerId
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.focus({ preventScroll: true })
    }
    if (heldPointer.current !== e.pointerId) return
    const p = toCanvas(e)
    g.pointer(kind, p.x, p.y)
    if (kind === 'up' || kind === 'cancel') heldPointer.current = null
  }
  const onKey = (down: boolean) => (e: KeyboardEvent<HTMLCanvasElement>) => {
    const g = engineRef.current
    if (!g || pausedRef.current) return
    if (down && e.repeat && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault()
      return
    }
    // a held arrow drifts on its own (the engine's steer): the key's auto-repeat would pile nudges on top
    if (down && e.repeat && e.key.startsWith('Arrow')) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    // the game's keys stay in the game (arrows mid-round aren't a secret code)
    if (g.key(e.key, down)) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const showIntro = phase === 'ready'
  const showPause = paused && live
  const hintId = `${ids}-hint`

  const scoreBar = (
    <div className="hoops__hud">
      <div className="hoops__stat">
        <span className="kicker">score</span>
        <b className="hoops__num">{hud.score}</b>
      </div>
      <div className="hoops__flags" aria-hidden="true">
        {hud.fire ? <span className="hoops__flag hoops__flag--fire">🔥 {desk ? '×2' : 'on fire ×2'}</span> : null}
        {live && !desk ? (
          <span className="hoops__flag hoops__flag--level">
            lv {hud.level + 1} · {LEVELS[hud.level].name}
          </span>
        ) : null}
      </div>
      <div className="hoops__stat hoops__stat--balls" data-low={(live && hud.lives === 1) || undefined}>
        <span className="kicker">balls</span>
        <span className="hoops__lives" role="img" aria-label={`${hud.lives} of ${MISSES} balls left`}>
          {Array.from({ length: MISSES }, (_, i) => (
            <span key={i} className="hoops__life" data-gone={i >= hud.lives || undefined} />
          ))}
        </span>
      </div>
      <button
        type="button"
        className="hoops__pause"
        aria-label={paused ? 'Resume' : 'Pause'}
        disabled={!live}
        onClick={() => (paused ? resume() : setPaused(true))}
      >
        {paused ? (
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path d="M5 3.2v9.6c0 .5.6.8 1 .5l7-4.8a.6.6 0 0 0 0-1L6 2.7a.6.6 0 0 0-1 .5Z" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path d="M5 3.5v9M11 3.5v9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          </svg>
        )}
      </button>
    </div>
  )

  return (
    <div
      className={`hoops__play hoops__play--${variant}`}
      data-mobile={isMobile || undefined}
      data-phase={phase}
      data-paused={paused || undefined}
    >
      {desk ? null : scoreBar}

      <div ref={courtRef} className="hoops__court">
        <canvas
          ref={canvasRef}
          className="hoops__canvas"
          tabIndex={0}
          role="application"
          aria-label="Hoops court"
          aria-describedby={hintId}
          onBlur={() => engineRef.current?.cancel()}
          onPointerDown={onPointer('down')}
          onPointerMove={onPointer('move')}
          onPointerUp={onPointer('up')}
          onPointerCancel={onPointer('cancel')}
          onLostPointerCapture={() => {
            if (heldPointer.current !== null) {
              heldPointer.current = null
              engineRef.current?.cancel()
            }
          }}
          onKeyDown={onKey(true)}
          onKeyUp={onKey(false)}
        />
        {/* on the desk the score and the balls left sit on the court, while a round is on */}
        {desk && phase !== 'ready' && phase !== 'over' ? scoreBar : null}

        {showIntro ? (
          <div className="hoops__card hoops__intro">
            <p className="kicker">nina’s arcade</p>
            <h2 className="hoops__title">shoot hoops!</h2>
            {desk ? (
              <ul className="hoops__rules">
                <li>
                  drag up from the ball and let go · <b>{MISSES} misses</b> and you’re out
                </li>
                <li>
                  swish <b>3</b> · three in a row: <b>on fire ×2</b> 🔥
                </li>
              </ul>
            ) : (
              <ul className="hoops__rules">
                <li>
                  swipe up from the ball to shoot · <b>{MISSES} misses</b> and you’re out
                </li>
                <li>
                  basket <b>2</b> · swish <b>3</b> · three in a row: <b>on fire</b>, every basket <b>×2</b> 🔥
                </li>
                <li>the hoop starts moving… and it only gets wilder</li>
              </ul>
            )}
            <button ref={playRef} type="button" className="btn btn--accent hoops__go" onClick={start}>
              play <span aria-hidden="true">🏀</span>
            </button>
            {best > 0 ? <p className="hoops__mine">your best: {best}</p> : null}
          </div>
        ) : null}

        {showPause ? (
          <div className="hoops__card hoops__paused">
            <p className="hoops__title">paused</p>
            <button type="button" className="btn btn--accent hoops__go" onClick={resume}>
              keep playing <span aria-hidden="true">▶</span>
            </button>
          </div>
        ) : null}

        {phase === 'over' && result ? (
          <div className="hoops__card hoops__over">
            <p className="kicker">game over</p>
            <p className="hoops__final">
              <b>{result.score}</b> {result.score === 1 ? 'point' : 'points'}
            </p>
            <p className="hoops__line">
              {result.makes}/{result.shots} in · {result.swishes} {result.swishes === 1 ? 'swish' : 'swishes'}
              {desk ? null : ` · best streak ${result.bestStreak}`} · level {result.level}
            </p>
            {result.newBest ? <p className="hoops__best hand">new personal best! ✨</p> : null}

            {result.score > 0 ? (
              <ScorePost
                game="hoops"
                score={result.score}
                run={run}
                compact={desk}
                inputRef={nameRef}
                onPosted={onPosted}
                onSay={setSaid}
                onDone={() => playRef.current?.focus({ preventScroll: true })}
              />
            ) : (
              <p className="hoops__line">no baskets this time. one more go?</p>
            )}

            <div className="hoops__endrow">
              <button ref={playRef} type="button" className="btn hoops__again" onClick={start}>
                play again <span aria-hidden="true">↻</span>
              </button>
              {desk && onOpenGame ? (
                <button type="button" className="btn btn--ghost hoops__board" onClick={(e) => onOpenGame(e.currentTarget)}>
                  board <span aria-hidden="true">↗</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <p id={hintId} className={desk ? 'sr-only' : 'hoops__hint'}>
        {isMobile ? 'swipe up from the ball to shoot' : 'drag up from the ball and let go to shoot'}
        <span className="hoops__keys"> · keyboard: ← → aim, ↑ ↓ power, space shoots</span>
      </p>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {said}
      </p>
    </div>
  )
}
