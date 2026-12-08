import { AnimatePresence, motion } from 'motion/react'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { AppIcon } from '../../components/AppIcon'
import { CoverArt } from '../../components/CoverArt'
import { responsiveProps } from '../../components/responsiveImage'
import { chat } from '../../content/chat'
import { profile } from '../../content/profile'
import { getCategory, getProject } from '../../content/projects'
import type { ChatQuestion } from '../../content/types'
import { rectOf } from '../../os/anchors'
import { APPS } from '../../os/apps'
import { discover } from '../../os/secrets'
import { playSound } from '../../os/sound'
import { useWindows } from '../../os/store'
import type { AppId, AppProps } from '../../os/types'
import { useReducedMotion } from '../../os/useMedia'
import { aiOn, aiSaid, askNina, type Turn } from '../../lib/ninaChat'
import { keepForWindow, peekStash } from '../../lib/windowStash'
import { openProject } from '../projects/shared'
import { preloadApp } from '../../os/preload'
import {
  AI_BUSY,
  AI_DOWN,
  BETWEEN_BUBBLES,
  CLOSING,
  FALLBACK,
  formatTime,
  matchQuestion,
  READ_PAUSE,
  typingDelay,
} from './script'
import './chat.css'

/*
 * Chat with Nina — an iMessage-ish conversation, NinaOS style.
 * Content: src/content/chat.ts. The question chips get Nina's pre-written
 * answers (so does typed text that matches one). Other typed messages get a
 * reply from an AI version of Nina (lib/ninaChat.ts → api/chat.js) where the
 * site has one, and a friendly "i'm pre-written" reply where it doesn't. The
 * chat says so above the conversation. State lives here: the window stays mounted,
 * and a desktop ⇄ phone shell swap (which remounts apps) resumes from a
 * snapshot instead of starting over.
 */

type Action = { projectId?: string; appId?: AppId; label: string }
/** `aside`: the chat's own line ("i'm pre-written", "try again"), left out of what the AI is sent.
 *  `order`: where a bubble sent while Nina was still answering comes in the conversation (its id
 *  is where it shows). */
type Msg =
  | { id: number; from: 'nina' | 'me'; kind: 'text'; text: string; at: number; aside?: boolean; order?: number }
  | { id: number; from: 'nina'; kind: 'action'; action: Action; at: number }
type NewMsg = Msg extends infer M ? (M extends Msg ? Omit<M, 'id' | 'at'> : never) : never
type Typing = { id: 'typing'; from: 'nina'; kind: 'typing' }
type Item = Msg | Typing
type Group = { key: string; from: 'nina' | 'me'; items: Item[] }
/** A visitor message waiting for (or in the middle of) its answer. `shownId`: its bubble, once on screen. */
type Pending = { text: string; qid: string | null; shownId?: number }
/** What a shell swap carries over (see lib/windowStash). */
type Snapshot = {
  messages: Msg[]
  asked: string[]
  ready: boolean
  done: boolean
  startedAt: number
  answered: string[]
  closed: boolean
  pending: Pending[]
  nextId: number
}

const STASH_KEY = 'chat'
/** The unsent text in the input, stashed on its own (it changes on every keystroke). */
const DRAFT_KEY = 'draft'
/** Pointer clicks on chips closer together than this are one (double) click. */
const DOUBLE_TAP_MS = 400
/** An AI reply that takes longer than this is given up on (the server gives Claude ~50 s). */
const AI_TIMEOUT = 60_000
const APP_IDS = new Set<string>(APPS.map((a) => a.id))
const TOTAL = chat.questions.length
const questionById = (id: string | null) => (id ? chat.questions.find((q) => q.id === id) ?? null : null)

function actionFor(q: ChatQuestion): Action | null {
  if (q.openProjectId && getProject(q.openProjectId)) {
    return { projectId: q.openProjectId, label: q.openLabel ?? `open ${getProject(q.openProjectId)?.title}` }
  }
  if (q.openApp && APP_IDS.has(q.openApp)) return { appId: q.openApp as AppId, label: q.openLabel ?? 'open' }
  return null
}

function groupItems(items: Item[]): Group[] {
  const groups: Group[] = []
  for (const it of items) {
    const last = groups[groups.length - 1]
    if (last && last.from === it.from) last.items.push(it)
    else groups.push({ key: `g-${it.id}`, from: it.from, items: [it] })
  }
  return groups
}

export default function App({ isMobile, windowId }: AppProps) {
  const reduced = useReducedMotion()
  // Back from a shell swap? Pick the conversation up where it was.
  const [snap] = useState(() => peekStash<Snapshot>(windowId, STASH_KEY) ?? null)
  const [messages, setMessages] = useState<Msg[]>(() => snap?.messages ?? [])
  const [typing, setTyping] = useState(false)
  const [asked, setAsked] = useState<string[]>(() => snap?.asked ?? [])
  const [ready, setReady] = useState(() => snap?.ready ?? false)
  const [done, setDone] = useState(() => snap?.done ?? false)
  const [draft, setDraft] = useState(() => peekStash<string>(windowId, DRAFT_KEY) ?? '')
  const [timesShown, setTimesShown] = useState(false)
  const [startedAt, setStartedAt] = useState(() => snap?.startedAt ?? Date.now())
  /** An AI version of Nina answers typed messages here (asked once when the chat opens) */
  const [ai, setAi] = useState(false)
  const aiRef = useRef(false)

  const inputId = useId()
  const logRef = useRef<HTMLDivElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  const chipRefs = useRef(new Map<string, HTMLButtonElement>())
  const focusChipAfter = useRef<string | null>(null)
  /** When the last chip was clicked or tapped (event time), to swallow the second half of a double-click. */
  const lastChipAt = useRef(-Infinity)
  const reducedRef = useRef(reduced)
  useEffect(() => {
    reducedRef.current = reduced
  }, [reduced])
  useEffect(() => {
    let live = true
    void aiOn().then((on) => {
      if (!live) return
      aiRef.current = on
      setAi(on)
    })
    return () => {
      live = false
    }
  }, [])

  // ── sequencer: a serial queue of conversation steps, cancellable ──────────
  const gen = useRef(0)
  const timers = useRef(new Set<number>())
  const queue = useRef<Array<(g: number) => Promise<boolean>>>([])
  const running = useRef(false)
  const nextId = useRef(snap?.nextId ?? 1)
  const answered = useRef(new Set<string>(snap?.answered))
  const closed = useRef(snap?.closed ?? false)
  /** Synchronous twin of `asked`: a double-click lands before React re-renders the chip away. */
  const askedRef = useRef(new Set<string>(snap?.asked))
  /** Visitor messages not fully answered yet, in order (re-asked after a shell swap). */
  const pending = useRef<Pending[]>([])
  /** Messages with an id up to this one belong to finished steps (greeting, answers, closing). */
  const settled = useRef(snap ? snap.nextId - 1 : 0)
  /** The AI reply being written, called off by cancelAll(). */
  const request = useRef<AbortController | null>(null)

  // the half-typed message survives a shell swap too
  useLayoutEffect(() => {
    keepForWindow(windowId, DRAFT_KEY, draft)
  }, [windowId, draft])

  // Mirror the conversation into the window's stash after every change, so the
  // other shell's copy of this app (desktop ⇄ phone) carries on where it was:
  // the finished part, plus whatever was still waiting for an answer.
  const view = useRef({ messages, asked, ready, done, startedAt })
  const persist = useCallback(() => {
    const v = view.current
    keepForWindow<Snapshot>(windowId, STASH_KEY, {
      messages: v.messages.filter((m) => m.id <= settled.current),
      asked: v.asked,
      ready: v.ready,
      done: v.done,
      startedAt: v.startedAt,
      answered: [...answered.current],
      closed: closed.current,
      pending: [...pending.current],
      nextId: nextId.current,
    })
  }, [windowId])
  useLayoutEffect(() => {
    view.current = { messages, asked, ready, done, startedAt }
    persist()
  }, [messages, asked, ready, done, startedAt, persist])

  const sleep = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        const t = window.setTimeout(() => {
          timers.current.delete(t)
          resolve()
        }, ms)
        timers.current.add(t)
      }),
    [],
  )

  const cancelAll = useCallback(() => {
    gen.current++
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current.clear()
    request.current?.abort()
    request.current = null
    queue.current = []
    running.current = false
  }, [])

  const push = useCallback((m: NewMsg) => {
    const msg = { ...m, id: nextId.current++, at: Date.now() } as Msg
    setMessages((list) => [...list, msg])
    return msg
  }, [])

  /** Nina "types" each line, then sends it. Resolves false if cancelled. */
  const ninaSays = useCallback(
    async (lines: string[], g: number, quick = false, aside = false) => {
      for (const line of lines) {
        setTyping(true)
        await sleep(typingDelay(line, reducedRef.current, quick))
        if (g !== gen.current) return false
        setTyping(false)
        push({ from: 'nina', kind: 'text', text: line, aside })
        playSound('message')
        await sleep(BETWEEN_BUBBLES)
        if (g !== gen.current) return false
      }
      return true
    },
    [push, sleep],
  )

  const pump = useCallback(async () => {
    if (running.current) return
    running.current = true
    const g = gen.current
    while (queue.current.length) {
      const task = queue.current.shift()!
      const ok = await task(g)
      if (!ok || g !== gen.current) return // cancelled; cancelAll() already reset `running`
      settled.current = nextId.current - 1
      persist()
    }
    running.current = false
  }, [persist])

  const enqueue = useCallback(
    (task: (g: number) => Promise<boolean>) => {
      queue.current.push(task)
      void pump()
    },
    [pump],
  )

  const closingTask = useCallback(
    async (g: number) => {
      await sleep(700)
      if (g !== gen.current) return false
      discover('chat-all')
      const ok = await ninaSays(CLOSING, g)
      if (ok) setDone(true)
      return ok
    },
    [ninaSays, sleep],
  )

  /** The AI version of Nina's reply to a typed message (the conversation so far goes with it). */
  const aiReply = useCallback(async (item: Pending) => {
    // Everything said so far but the chat's asides, in conversation order, with this message last:
    // its bubble (and any sent after it, still waiting their turn) can sit before Nina's last answer on screen.
    const waiting = new Set(pending.current.map((p) => p.shownId))
    const turns: Turn[] = view.current.messages
      .flatMap((m) => (m.kind === 'text' && !m.aside && !waiting.has(m.id) ? [m] : []))
      .sort((a, b) => (a.order ?? a.id) - (b.order ?? b.id))
      .map((m) => ({ role: m.from === 'me' ? ('user' as const) : ('assistant' as const), text: m.text }))
    turns.push({ role: 'user', text: item.text })
    // called off by cancelAll(), or given up on after a minute
    const ctl = new AbortController()
    request.current = ctl
    const timer = window.setTimeout(() => ctl.abort(), AI_TIMEOUT)
    const reply = await askNina(turns, ctl.signal)
    window.clearTimeout(timer)
    if (request.current === ctl) request.current = null
    if ('bubbles' in reply) return reply.bubbles
    if (reply.error === 'off') {
      aiRef.current = false
      setAi(false)
    }
    // switched off just now (no key or credit): the pre-written chat from here on
    return reply.error === 'busy' ? AI_BUSY : reply.error === 'off' ? FALLBACK : AI_DOWN
  }, [])

  /** The visitor's bubble (unless it's on screen already), then Nina's answer (+ an "open …" offer). */
  const answerTask = useCallback(
    (item: Pending) => async (g: number) => {
      let q = questionById(item.qid)
      const shownId = item.shownId
      if (shownId === undefined) {
        item.shownId = push({ from: 'me', kind: 'text', text: item.text }).id
        playSound('send')
      } else {
        // on screen already, but in the conversation it's said now (just before its answer)
        const order = nextId.current - 0.5
        setMessages((list) => list.map((m) => (m.id === shownId && m.kind === 'text' ? { ...m, order } : m)))
      }
      await sleep(READ_PAUSE)
      if (g !== gen.current) return false
      let viaAi = !q && aiRef.current
      if (!q && !viaAi) {
        // typed before the chat heard back about the AI (or that ask failed): wait for it
        setTyping(true)
        viaAi = await aiOn()
        if (g !== gen.current) return false
        if (viaAi) {
          aiRef.current = true
          setAi(true)
        } else {
          // no AI after all: a question in there still gets its pre-written answer
          const loose = matchQuestion(item.text, chat.questions)
          if (loose) {
            q = loose
            item.qid = loose.id // so a shell swap re-asks it as that question
            if (!askedRef.current.has(loose.id)) {
              askedRef.current.add(loose.id)
              setAsked((list) => [...list, loose.id])
            }
          }
        }
      }
      let lines = q ? q.a : FALLBACK
      if (viaAi) {
        // she's typing while the reply is written
        setTyping(true)
        lines = await aiReply(item)
        if (g !== gen.current) return false
      }
      const aside = lines === FALLBACK || lines === AI_BUSY || lines === AI_DOWN
      const ok = await ninaSays(lines, g, viaAi, aside)
      if (!ok) return false
      if (q) {
        const action = actionFor(q)
        if (action) {
          push({ from: 'nina', kind: 'action', action })
          playSound('pop')
          await sleep(BETWEEN_BUBBLES)
          if (g !== gen.current) return false
        }
        answered.current.add(q.id)
        if (answered.current.size >= TOTAL && !closed.current) {
          closed.current = true
          queue.current.push(closingTask)
        }
      }
      pending.current = pending.current.filter((p) => p !== item)
      return true
    },
    [aiReply, closingTask, ninaSays, push, sleep],
  )

  const queueAnswer = useCallback(
    (item: Pending, resumed = false) => {
      // Nina's busy (an AI reply takes a few seconds): a new message shows right away and waits
      // its turn, as long as the ones before it are on screen too (so they stay in order)
      if (!resumed && running.current && pending.current.every((p) => p.shownId !== undefined)) {
        item.shownId = push({ from: 'me', kind: 'text', text: item.text }).id
        playSound('send')
      }
      pending.current.push(item)
      persist()
      enqueue(answerTask(item))
    },
    [answerTask, enqueue, persist, push],
  )

  /** Nina's greeting, then the question chips. */
  const greet = useCallback(() => {
    enqueue(async (g) => {
      await sleep(reducedRef.current ? 150 : 450)
      if (g !== gen.current) return false
      const ok = await ninaSays(chat.greeting, g)
      if (ok) setReady(true)
      return ok
    })
  }, [enqueue, ninaSays, sleep])

  /** "start over": wipe the conversation and greet again. */
  const start = () => {
    cancelAll()
    answered.current = new Set()
    askedRef.current = new Set()
    pending.current = []
    settled.current = nextId.current - 1
    closed.current = false
    setMessages([])
    setTyping(false)
    setAsked([])
    setReady(false)
    setDone(false)
    setStartedAt(Date.now())
    greet()
  }

  // Greet on open (or carry on after a shell swap); stop every timer on unmount.
  useEffect(() => {
    pending.current = []
    if (!snap || !snap.ready) {
      greet()
    } else {
      // a beat before carrying on with whatever was mid-answer
      enqueue(async (g) => {
        await sleep(reducedRef.current ? 150 : 450)
        return g === gen.current
      })
    }
    // re-ask what was waiting: a bubble the snapshot didn't keep is sent again by its task
    snap?.pending.forEach((p) => {
      const kept = snap.messages.some((m) => m.id === p.shownId)
      queueAnswer({ ...p, shownId: kept ? p.shownId : undefined }, true)
    })
    if (snap?.closed && !snap.done) enqueue(closingTask)
    return () => {
      cancelAll()
      persist() // a no-op once the window is closed
    }
  }, [snap, greet, enqueue, sleep, queueAnswer, closingTask, cancelAll, persist])

  // ── visitor actions ──────────────────────────────────────────────────────
  const ask = (q: ChatQuestion, from?: HTMLElement | null) => {
    // A double-click's second click can land on the chip while it animates out.
    if (askedRef.current.has(q.id)) return
    askedRef.current.add(q.id)
    // Keyboard users keep their place in the chip row when this chip disappears.
    if (from && document.activeElement === from && from.matches(':focus-visible')) {
      const open = chat.questions.filter((x) => !asked.includes(x.id))
      const i = open.findIndex((x) => x.id === q.id)
      focusChipAfter.current = open[i + 1]?.id ?? open[i - 1]?.id ?? 'input'
    }
    setAsked((list) => [...list, q.id])
    queueAnswer({ text: q.q, qid: q.id })
  }

  const send = (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    setDraft('')
    // unless the AI is known to be off, only the question itself counts (anything more is the AI's
    // to answer; with no AI after all, the answer task looks again)
    const q = matchQuestion(text, chat.questions, { strict: aiSaid() !== false }) ?? null
    if (q && !askedRef.current.has(q.id)) {
      askedRef.current.add(q.id)
      setAsked((list) => [...list, q.id])
    }
    queueAnswer({ text, qid: q?.id ?? null })
  }

  const openAction = (action: Action, el: HTMLElement) => {
    if (action.projectId) {
      const p = getProject(action.projectId)
      // Same window id / params / title as the Projects app, growing out of the link card.
      if (p) openProject(p, el)
    } else if (action.appId) {
      useWindows.getState().open(action.appId, { origin: rectOf(el) ?? undefined })
    }
  }

  const openGuestbook = (el: HTMLElement) => {
    useWindows.getState().open('guestbook', { origin: rectOf(el) ?? undefined })
  }

  // Keep keyboard focus on the chip row after a chip disappears.
  useEffect(() => {
    const target = focusChipAfter.current
    if (!target) return
    focusChipAfter.current = null
    const el = target === 'input' ? document.getElementById(inputId) : chipRefs.current.get(target)
    el?.focus({ preventScroll: true })
  })

  // ── auto-scroll ──────────────────────────────────────────────────────────
  const scrollToEnd = useCallback((smooth = true) => {
    const log = logRef.current
    if (!log) return
    log.scrollTo({ top: log.scrollHeight, behavior: smooth && !reducedRef.current ? 'smooth' : 'auto' })
  }, [])

  useLayoutEffect(() => {
    scrollToEnd(messages.length > 1)
  }, [messages.length, typing, scrollToEnd])

  // ── long-press (touch) reveals every timestamp, like a swipe in iMessage ──
  const pressTimer = useRef(0)
  const hideTimer = useRef(0)
  const onLogPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse') return
    window.clearTimeout(pressTimer.current)
    window.clearTimeout(hideTimer.current)
    pressTimer.current = window.setTimeout(() => setTimesShown(true), 420)
  }
  const onLogPointerEnd = () => {
    window.clearTimeout(pressTimer.current)
    if (timesShown) hideTimer.current = window.setTimeout(() => setTimesShown(false), 1800)
  }
  useEffect(
    () => () => {
      window.clearTimeout(pressTimer.current)
      window.clearTimeout(hideTimer.current)
    },
    [],
  )

  // A keyboard-focused chip that is half out of the row slides fully into view
  // (scroll-padding alone doesn't do it: Chrome skips partly visible items).
  const revealFocused = (e: ReactFocusEvent<HTMLDivElement>) => {
    const el = e.target
    if (!(el instanceof HTMLElement) || !el.matches(':focus-visible')) return
    el.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }

  // Mouse wheels scroll the (horizontal) chip row sideways.
  useEffect(() => {
    const row = chipsRef.current
    if (!row) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      if (row.scrollWidth <= row.clientWidth + 1) return
      e.preventDefault()
      row.scrollLeft += e.deltaY
    }
    row.addEventListener('wheel', onWheel, { passive: false })
    return () => row.removeEventListener('wheel', onWheel)
  }, [])

  // ── render ───────────────────────────────────────────────────────────────
  const items: Item[] = useMemo(
    () => (typing ? [...messages, { id: 'typing', from: 'nina', kind: 'typing' } as Typing] : messages),
    [messages, typing],
  )
  const groups = useMemo(() => groupItems(items), [items])
  const lastMine = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].from === 'me') return messages[i].id
    return -1
  }, [messages])
  const readReceipt = lastMine !== -1 && (typing || messages[messages.length - 1]?.id !== lastMine)
  const unasked = chat.questions.filter((q) => !asked.includes(q.id))
  const avatarName = profile.name.toLowerCase()

  const pop = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.15 } }
    : {
        initial: { opacity: 0, scale: 0.55, y: 10 },
        animate: { opacity: 1, scale: 1, y: 0 },
        transition: { type: 'spring' as const, stiffness: 560, damping: 26, mass: 0.7 },
      }

  return (
    <div className="chat" data-mobile={isMobile || undefined}>
      {!isMobile && (
        <header className="chat__head">
          <Avatar size={40} online />
          <div className="chat__who">
            <p className="chat__name">{avatarName}</p>
            <p className="chat__status">usually replies instantly ✨</p>
          </div>
          <button type="button" className="chat__icon-btn" onClick={start} aria-label="start the chat over">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4v4.5H9"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </header>
      )}

      <div
        ref={logRef}
        className="chat__log"
        role="log"
        aria-live="polite"
        aria-label={`conversation with ${avatarName}`}
        data-times={timesShown || undefined}
        onPointerDown={onLogPointerDown}
        onPointerUp={onLogPointerEnd}
        onPointerCancel={onLogPointerEnd}
        onPointerLeave={onLogPointerEnd}
      >
        <div className="chat__thread">
          <div className="chat__system" aria-hidden="true">
            <span className="chat__system-link">🔗 you're connected with {avatarName}</span>
            <span className="chat__system-time">today {formatTime(startedAt)}</span>
          </div>
          {ai && (
            <p className="chat__ai-note">
              <span aria-hidden="true">✨</span> the questions below are answered in my own words. anything you type gets
              a reply from an <b>AI version of me</b>, so it can get things wrong!
            </p>
          )}

          {groups.map((g) => (
            <div key={g.key} className={`chat__group chat__group--${g.from}`}>
              {g.from === 'nina' && (
                <div className="chat__group-avatar" aria-hidden="true">
                  <Avatar size={28} />
                </div>
              )}
              <div className="chat__stack">
                <AnimatePresence initial={false}>
                  {g.items.map((it, i) => {
                    const pos = g.items.length === 1 ? 'single' : i === 0 ? 'first' : i === g.items.length - 1 ? 'last' : 'mid'
                    const tail = i === g.items.length - 1
                    if (it.kind === 'typing') {
                      return (
                        // Visual only: inside the live log it would announce "is typing" before every line.
                        <motion.div
                          key="typing"
                          className="chat__row chat__row--nina"
                          aria-hidden="true"
                          {...pop}
                          exit={{ opacity: 0, transition: { duration: 0.06 } }}
                        >
                          <div className="chat__bubble chat__bubble--nina chat__typing" data-pos={pos} data-tail>
                            <span className="chat__dot" />
                            <span className="chat__dot" />
                            <span className="chat__dot" />
                          </div>
                        </motion.div>
                      )
                    }
                    if (it.kind === 'action') {
                      return (
                        <motion.div key={it.id} className="chat__row chat__row--nina chat__row--action" {...pop}>
                          <ActionCard action={it.action} onOpen={openAction} onMediaLoad={() => scrollToEnd()} />
                        </motion.div>
                      )
                    }
                    return (
                      <motion.div key={it.id} className={`chat__row chat__row--${it.from}`} {...pop}>
                        <div className="chat__bubble-wrap">
                          <div className={`chat__bubble chat__bubble--${it.from}`} data-pos={pos} data-tail={tail || undefined}>
                            <span className="sr-only">{it.from === 'nina' ? `${avatarName}: ` : 'you: '}</span>
                            {it.text}
                          </div>
                          <time className="chat__time" dateTime={new Date(it.at).toISOString()} aria-hidden="true">
                            {formatTime(it.at)}
                          </time>
                        </div>
                        {it.id === lastMine && readReceipt && (
                          <motion.span
                            className="chat__receipt"
                            initial={{ opacity: 0, y: -2 }}
                            animate={{ opacity: 1, y: 0 }}
                            aria-hidden="true"
                          >
                            read
                          </motion.span>
                        )}
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="chat__composer">
        <div
          ref={chipsRef}
          className="chat__chips"
          role="group"
          aria-label="questions you can ask"
          data-ready={ready || undefined}
          onFocus={revealFocused}
        >
          <AnimatePresence initial={false} mode="popLayout">
            {ready &&
              unasked.map((q, i) => (
                <motion.button
                  layout={!reduced}
                  // only re-measure when the chip list changes, not on every composer keystroke
                  layoutDependency={unasked.length}
                  key={q.id}
                  ref={(el: HTMLButtonElement | null) => {
                    if (el) chipRefs.current.set(q.id, el)
                    else chipRefs.current.delete(q.id)
                  }}
                  type="button"
                  className="chat__chip"
                  onClick={(e) => {
                    // The second click of a double-click/tap lands on the chip that slides
                    // into this one's place; keyboard presses (detail 0) always count.
                    if (e.detail > 0 && e.timeStamp - lastChipAt.current < DOUBLE_TAP_MS) return
                    if (e.detail > 0) lastChipAt.current = e.timeStamp
                    ask(q, e.currentTarget)
                  }}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: messages.length <= 2 ? i * 0.04 : 0 } }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: -14, transition: { duration: 0.18 } }}
                  transition={{ type: 'spring', stiffness: 480, damping: 32 }}
                >
                  {q.q}
                </motion.button>
              ))}
            {done && (
              <motion.button
                key="restart"
                type="button"
                className="chat__chip chat__chip--accent"
                onClick={start}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                start over <span aria-hidden="true">↺</span>
              </motion.button>
            )}
            {done && (
              <motion.button
                key="guestbook"
                type="button"
                className="chat__chip"
                onClick={(e) => openGuestbook(e.currentTarget)}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1, transition: { delay: 0.06 } }}
              >
                sign the guestbook <span aria-hidden="true">✍️</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <form className="chat__form" onSubmit={send}>
          <label htmlFor={inputId} className="sr-only">
            message {avatarName}
          </label>
          <input
            id={inputId}
            className="chat__input"
            type="text"
            placeholder={ai ? 'ask me anything…' : 'type a message…'}
            autoComplete="off"
            enterKeyHint="send"
            maxLength={240}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="chat__send" disabled={!draft.trim()} aria-label="send message">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                d="M12 19V5M5.5 11.5 12 5l6.5 6.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </form>
      </div>
    </div>
  )
}

function Avatar({ size, online = false }: { size: number; online?: boolean }) {
  return (
    <span className="chat__avatar" style={{ width: size, height: size }}>
      {profile.avatar ? (
        <img src={profile.avatar} alt="" width={size} height={size} decoding="async" />
      ) : (
        <span className="chat__avatar-letter">{profile.name.slice(0, 1).toLowerCase()}</span>
      )}
      {online && <span className="chat__online" aria-hidden="true" />}
    </span>
  )
}

function ActionCard({
  action,
  onOpen,
  onMediaLoad,
}: {
  action: Action
  onOpen: (a: Action, el: HTMLElement) => void
  onMediaLoad: () => void
}) {
  if (action.projectId) {
    const p = getProject(action.projectId)
    if (!p) return null
    const cat = getCategory(p.categoryId)
    return (
      <button
        type="button"
        className="chat__card"
        onPointerEnter={() => preloadApp('project')}
        onFocus={() => preloadApp('project')}
        onClick={(e) => onOpen(action, e.currentTarget)}
        data-cursor-label="open"
        aria-label={`${action.label}: ${p.title}`}
      >
        <span className="chat__card-media">
          {p.cover ? (
            <img
              src={p.cover}
              {...responsiveProps(p.cover, '272px')}
              alt=""
              loading="lazy"
              decoding="async"
              width={520}
              height={300}
              onLoad={onMediaLoad}
            />
          ) : (
            <CoverArt colors={p.colors} emoji={p.emoji} seed={p.id} />
          )}
          {cat && (
            <span className="chat__card-cat">
              <span aria-hidden="true">{cat.emoji}</span> {cat.label}
            </span>
          )}
        </span>
        <span className="chat__card-body">
          <span className="chat__card-title">{p.title}</span>
          {p.subtitle && <span className="chat__card-sub">{p.subtitle}</span>}
          <span className="chat__card-cta">
            {action.label} <span aria-hidden="true">→</span>
          </span>
        </span>
      </button>
    )
  }
  if (!action.appId) return null
  const appId = action.appId
  return (
    <button type="button" className="chat__app-link" onClick={(e) => onOpen(action, e.currentTarget)}>
      <span className="chat__app-icon">
        <AppIcon appId={appId} size={28} />
      </span>
      <span>{action.label}</span>
      <span className="chat__app-arrow" aria-hidden="true">
        →
      </span>
    </button>
  )
}
