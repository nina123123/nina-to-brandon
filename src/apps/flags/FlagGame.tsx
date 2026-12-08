import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ScorePost } from '../../components/arcade/ScorePost'
import { usePageActive } from '../../components/arcade/usePageActive'
import { noteRound, startRound, useLocalBest } from '../../lib/arcade'
import { playSound } from '../../os/sound'
import type { Country } from './countries'
import { flagUrl } from './flagUrl'
import { PENALTY, Quiz, ROUND, type Question } from './quiz'
import './flags.css'

/*
 * The Flags game: the clock, the flag, its four names and the round's end
 * (your name onto the board: the arcade's ScorePost). The quiz itself is quiz.ts.
 * Two looks, like Hoops' cabinet: 'window' in the Flags app (the board beside
 * it, see index.tsx) and 'desk' on the desktop's arcade widget (compact, see
 * shell/desktop/DeskArcade.tsx). The clock runs only while a flag is showing
 * and waiting for its answer. A round holds still, its flag and names hidden,
 * while it's out of sight (`hold`), the tab is hidden or the page is in the
 * background, until the visitor presses "keep playing".
 */

type Phase = 'ready' | 'countdown' | 'play' | 'over'

type Result = {
  score: number
  right: number
  wrong: number
  bestStreak: number
  missed: { flag: Country; picked: Country }[]
  newBest: boolean
}

/** How long a right answer shows before the next flag, and a wrong one (the right name lit up to learn from) */
const SHOW_RIGHT = 380
const SHOW_WRONG = 1300
/** The countdown's beat */
const BEAT = 520
const KEYS = ['1', '2', '3', '4']
/** Behind the intro and time's-up cards: a little wall of flags */
const MOSAIC = ['jp', 'br', 'kr', 'ca', 'it', 'in', 'za', 'se', 'mx', 'gr', 'ch', 'jm']

/** Fetch a flag ahead of time, so it's there the moment its question is */
const preload = (q: Question | null) => {
  if (q) new Image().src = flagUrl(q.flag.code)
}

type Props = {
  /** 'window': the Flags app · 'desk': the desktop's arcade widget (compact) */
  variant: 'window' | 'desk'
  isMobile?: boolean
  /** hold still: its window isn't the one in front, or the widget is out of sight */
  hold: boolean
  /** a score went on the board (its id), or a new round started (null): the app's board highlights it */
  onPosted?: (id: string | null) => void
  /** the desk widget: open the Flags app (the whole board), growing out of this button */
  onOpenGame?: (from: HTMLElement) => void
}

export function FlagGame({ variant, isMobile = false, hold, onPosted, onOpenGame }: Props) {
  const desk = variant === 'desk'
  const ids = useId()
  const pageActive = usePageActive()
  const best = useLocalBest((s) => s.flags)

  const rootRef = useRef<HTMLDivElement>(null)
  const choiceRefs = useRef<(HTMLButtonElement | null)[]>([])
  const playRef = useRef<HTMLButtonElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  /** this round's quiz (the next round's, ready with its first flag, between rounds) */
  const quizRef = useRef<Quiz | null>(null)
  /** the question after the one showing: its flag is already on its way */
  const nextRef = useRef<Question | null>(null)

  const [phase, setPhase] = useState<Phase>('ready')
  const [count, setCount] = useState(3)
  const [q, setQ] = useState<Question | null>(null)
  /** the flag that has finished loading (the clock waits for it) */
  const [loaded, setLoaded] = useState<string | null>(null)
  /** a flag that didn't load: its question can be skipped */
  const [broken, setBroken] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ picked: string; right: boolean } | null>(null)
  const [hud, setHud] = useState({ score: 0, time: ROUND, fire: false })
  /** bumps with every wrong answer: a "−3s" floats off the clock */
  const [lost, setLost] = useState(0)
  const [paused, setPaused] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  /** the round's id from the database (see lib/arcade.ts), for its score */
  const [run, setRun] = useState<Promise<string | null> | null>(null)
  const [said, setSaid] = useState('')

  /** A fresh quiz with its first question picked, and that flag fetched */
  const prepare = () => {
    quizRef.current = new Quiz()
    nextRef.current = quizRef.current.next()
    preload(nextRef.current)
  }

  // the first round's first flag, fetched while the visitor reads the rules
  useEffect(() => {
    if (!quizRef.current) prepare()
  }, [])

  // hold still while out of sight (see `hold`), the tab is hidden or the page is in the background
  const live = phase === 'countdown' || phase === 'play'
  const shouldPause = live && (hold || !pageActive)
  if (shouldPause && !paused) setPaused(true)

  /** Show the next flag (fetched already) and fetch the one after it */
  const showNext = () => {
    const quiz = quizRef.current
    if (!quiz) return
    const upcoming = nextRef.current ?? quiz.next()
    nextRef.current = quiz.next()
    preload(nextRef.current)
    setQ(upcoming)
    setBroken(null)
    setFeedback(null)
  }

  const finish = () => {
    const quiz = quizRef.current
    if (!quiz) return
    const newBest = noteRound('flags', quiz.score)
    setResult({ score: quiz.score, right: quiz.right, wrong: quiz.wrong, bestStreak: quiz.bestStreak, missed: quiz.missed, newBest })
    setHud({ score: quiz.score, time: 0, fire: false })
    setPhase('over')
    setQ(null)
    setFeedback(null)
    playSound('buzzer')
    setSaid(`Time's up! ${quiz.score} ${quiz.score === 1 ? 'point' : 'points'}${newBest ? ', a new personal best' : ''}.`)
    // the next round's first flag, ready for "play again"
    prepare()
  }

  // ── the countdown: 3, 2, 1, then the first flag ─────────────────────────
  useEffect(() => {
    if (phase !== 'countdown' || paused) return
    const t = window.setTimeout(() => {
      if (count > 1) {
        setCount(count - 1)
        playSound('tick')
        return
      }
      showNext()
      setPhase('play')
      playSound('go')
      requestAnimationFrame(() => choiceRefs.current[0]?.focus({ preventScroll: true }))
    }, BEAT)
    return () => window.clearTimeout(t)
  }, [phase, count, paused])

  // ── the clock: only while a flag is up and waiting for its answer ────────
  const running = phase === 'play' && !paused && !feedback && q !== null && loaded === q.flag.code
  useEffect(() => {
    const quiz = quizRef.current
    if (!running || !quiz) return
    let raf = 0
    let last = performance.now()
    let shown = Math.ceil(quiz.timeLeft)
    const loop = (now: number) => {
      // (a long gap, say the tab coming back, counts for a quarter second at most)
      quiz.tick(Math.min(0.25, (now - last) / 1000))
      last = now
      const t = Math.ceil(quiz.timeLeft)
      if (t !== shown) {
        shown = t
        setHud((h) => ({ ...h, time: t }))
        if (t > 0 && t <= 5) playSound('tick')
      }
      if (quiz.over) {
        finish()
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [running])

  // ── after an answer: a moment to see it, then the next flag (or the end) ──
  useEffect(() => {
    if (!feedback || paused) return
    const t = window.setTimeout(
      () => {
        if (quizRef.current?.over) finish()
        else showNext()
      },
      feedback.right ? SHOW_RIGHT : SHOW_WRONG,
    )
    return () => window.clearTimeout(t)
  }, [feedback, paused])

  // after a round, the name field (or the play-again button) takes focus
  useEffect(() => {
    if (phase !== 'over') return
    const t = window.setTimeout(() => (nameRef.current ?? playRef.current)?.focus({ preventScroll: true }), 60)
    return () => window.clearTimeout(t)
  }, [phase])

  // ── buttons ───────────────────────────────────────────────────────────────
  const start = () => {
    // (a quiz that's been played from needs replacing; a fresh one already has its first flag on the way)
    if (!quizRef.current || quizRef.current.n !== 1 || !nextRef.current) prepare()
    setRun(startRound('flags'))
    setResult(null)
    onPosted?.(null)
    setHud({ score: 0, time: ROUND, fire: false })
    setQ(null)
    setLoaded(null)
    setBroken(null)
    setFeedback(null)
    setPaused(false)
    setCount(3)
    setPhase('countdown')
    setSaid('3, 2, 1…')
    playSound('click')
    // the play button is going away: keep focus in the game
    rootRef.current?.focus({ preventScroll: true })
  }

  const resume = () => {
    setPaused(false)
    requestAnimationFrame(() => (phase === 'play' ? choiceRefs.current[0] : rootRef.current)?.focus({ preventScroll: true }))
  }

  const choose = (code: string) => {
    const quiz = quizRef.current
    if (phase !== 'play' || !q || !quiz || feedback || paused || loaded !== q.flag.code) return
    const a = quiz.answer(q, code)
    setFeedback({ picked: code, right: a.right })
    setHud({ score: quiz.score, time: Math.ceil(quiz.timeLeft), fire: quiz.onFire })
    if (a.right) {
      playSound(a.fire ? 'fire' : 'right')
      setSaid(`Right: ${q.flag.name}! ${a.fire ? 'On fire: every flag counts double.' : `Score ${quiz.score}.`}`)
    } else {
      playSound('wrong')
      setLost((n) => n + 1)
      setSaid(`Not quite: that was ${q.flag.name}. ${PENALTY} seconds off the clock.`)
    }
  }

  // 1–4 pick a name (while focus is anywhere in the game)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (phase !== 'play' || !q || e.altKey || e.ctrlKey || e.metaKey) return
    const i = KEYS.indexOf(e.key)
    if (i < 0 || !q.choices[i]) return
    e.preventDefault()
    e.stopPropagation()
    choose(q.choices[i].code)
  }

  const hintId = `${ids}-hint`
  const showPause = paused && live
  const stateOf = (c: Country | undefined) => {
    if (!feedback || !q || !c) return undefined
    if (c.code === q.flag.code) return 'right'
    return c.code === feedback.picked ? 'wrong' : 'dim'
  }

  return (
    <div
      ref={rootRef}
      className={`flags__play flags__play--${variant}`}
      tabIndex={-1}
      data-mobile={isMobile || undefined}
      data-phase={phase}
      data-paused={paused || undefined}
      data-fire={hud.fire || undefined}
      onKeyDown={onKey}
    >
      <div className="flags__hud">
        <div className="flags__stat">
          <span className="kicker">score</span>
          <b className="flags__num">{hud.score}</b>
        </div>
        <div className="flags__flags" aria-hidden="true">
          {hud.fire ? <span className="flags__fire">🔥 ×2</span> : null}
        </div>
        <div className="flags__stat flags__stat--time" data-low={(live && hud.time <= 10) || undefined}>
          <span className="kicker">time</span>
          <b className="flags__num">{hud.time}</b>
          {lost ? (
            <span key={lost} className="flags__lost" aria-hidden="true">
              −{PENALTY}s
            </span>
          ) : null}
        </div>
        <button
          type="button"
          className="flags__pause"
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

      <div className="flags__stage">
        <div className="flags__flag" data-state={feedback ? (feedback.right ? 'right' : 'wrong') : undefined}>
          {phase === 'ready' || phase === 'over' ? (
            <div className="flags__mosaic" aria-hidden="true">
              {MOSAIC.map((code) => (
                <img key={code} src={flagUrl(code)} alt="" decoding="async" draggable={false} />
              ))}
            </div>
          ) : null}
          {phase === 'countdown' ? (
            <span key={count} className="flags__count" aria-hidden="true">
              {count}
            </span>
          ) : null}
          {q ? (
            <img
              key={q.flag.code}
              className="flags__img"
              src={flagUrl(q.flag.code)}
              alt={`Mystery flag ${q.n + 1}`}
              draggable={false}
              // (its file name is the answer)
              onContextMenu={(e) => e.preventDefault()}
              onLoad={() => setLoaded(q.flag.code)}
              onError={() => setBroken(q.flag.code)}
            />
          ) : null}
          {q && broken === q.flag.code ? (
            <p className="flags__broken">
              this flag didn’t load.{' '}
              <button type="button" className="flags__skip" onClick={showNext}>
                skip it ↷
              </button>
            </p>
          ) : null}
        </div>

        <div className="flags__choices" role="group" aria-label="Which country’s flag is it?" aria-describedby={hintId}>
          {KEYS.map((key, i) => {
            const c = phase === 'play' ? q?.choices[i] : undefined
            return (
              <button
                key={key}
                ref={(el) => {
                  choiceRefs.current[i] = el
                }}
                type="button"
                className="flags__choice"
                disabled={!c}
                aria-disabled={(c && (feedback !== null || loaded !== q?.flag.code)) || undefined}
                aria-keyshortcuts={key}
                data-state={stateOf(c)}
                onClick={() => c && choose(c.code)}
              >
                <span className="flags__key" aria-hidden="true">
                  {key}
                </span>
                <span className="flags__name">{c?.name ?? ''}</span>
              </button>
            )
          })}
        </div>

        {phase === 'ready' ? (
          <div className="flags__card flags__intro">
            <p className="kicker">nina’s arcade</p>
            <h2 className="flags__title">guess the flag!</h2>
            <ul className="flags__rules">
              <li>
                <b>{ROUND} seconds.</b> pick the country for each flag
              </li>
              <li>
                five in a row: <b>on fire</b>, every flag ×2 🔥
              </li>
              <li>
                a wrong guess costs <b>{PENALTY} seconds</b>
              </li>
            </ul>
            <button ref={playRef} type="button" className="btn btn--accent flags__go" onClick={start}>
              play <span aria-hidden="true">🌍</span>
            </button>
            {best > 0 ? <p className="flags__mine">your best: {best}</p> : null}
          </div>
        ) : null}

        {showPause ? (
          <div className="flags__card flags__paused">
            <p className="flags__title">paused</p>
            <p className="flags__line">the flag hides while you’re away</p>
            <button type="button" className="btn btn--accent flags__go" onClick={resume}>
              keep playing <span aria-hidden="true">▶</span>
            </button>
          </div>
        ) : null}

        {phase === 'over' && result ? (
          <div className="flags__card flags__over">
            <p className="kicker">time’s up!</p>
            <p className="flags__final">
              <b>{result.score}</b> {result.score === 1 ? 'point' : 'points'}
            </p>
            <p className="flags__line">
              {result.right} right · {result.wrong} missed
              {desk ? null : ` · best streak ${result.bestStreak}`}
            </p>
            {result.newBest ? <p className="flags__best hand">new personal best! ✨</p> : null}

            {result.score > 0 ? (
              <ScorePost
                game="flags"
                score={result.score}
                run={run}
                compact={desk}
                inputRef={nameRef}
                onPosted={onPosted}
                onSay={setSaid}
                onDone={() => playRef.current?.focus({ preventScroll: true })}
              />
            ) : (
              <p className="flags__line">no flags this time. one more go?</p>
            )}

            {!desk && result.missed.length ? (
              <div className="flags__review">
                <p className="flags__reviewtitle">the ones that got away</p>
                <ul className="flags__missed">
                  {result.missed.slice(-4).map((m) => (
                    <li key={m.flag.code}>
                      <img src={flagUrl(m.flag.code)} alt="" />
                      <span>{m.flag.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flags__endrow">
              <button ref={playRef} type="button" className="btn flags__again" onClick={start}>
                play again <span aria-hidden="true">↻</span>
              </button>
              {desk && onOpenGame ? (
                <button type="button" className="btn btn--ghost flags__board" onClick={(e) => onOpenGame(e.currentTarget)}>
                  board <span aria-hidden="true">↗</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <p id={hintId} className={desk ? 'sr-only' : 'flags__hint'}>
        pick the country{isMobile ? '' : ' · keys 1–4'}
      </p>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {said}
      </p>
    </div>
  )
}
