import { useEffect, useRef, useState, type FormEvent } from 'react'
import { chat } from '../../content/chat'
import { getProject } from '../../content/projects'
import { aiOn, askNina, type Turn } from '../../lib/ninaChat'
import { playSound } from '../../lib/sound'
import { openProject } from '../bits'
import type { ChapterProps } from '../Shell'
import { sky } from '../stage'
import { goToChapter, markGot, openRoute } from '../site'

/*
 * Ask: a conversation with Nina, in front of an orb of particles that swells
 * each time she answers. The questions underneath have answers she wrote; a
 * typed message goes to the AI version of her when the site has one
 * (docs/CHAT.md), and otherwise picks the nearest written answer.
 */

type Offer = { label: string; go: () => void }
type Bubble = { from: 'nina' | 'you'; text: string; offer?: Offer }

/** Where an answer's button leads on this site. */
function offerOf(q: (typeof chat.questions)[number]): Offer | undefined {
  if (!q.openLabel) return undefined
  const project = q.openProjectId ? getProject(q.openProjectId) : undefined
  if (project) return { label: q.openLabel, go: () => openProject(project.id, 'ask') }
  if (q.openApp === 'about') return { label: q.openLabel, go: () => openRoute({ kind: 'about' }) }
  if (q.openApp === 'projects') return { label: q.openLabel, go: () => goToChapter('explore') }
  if (q.openApp === 'contact') return { label: q.openLabel, go: () => openRoute({ kind: 'letter' }) }
  return undefined
}

/** The written question closest to what was typed (by shared words), or none. */
function nearest(text: string) {
  const words = text.toLowerCase().match(/[a-z']{3,}/g) ?? []
  let best: (typeof chat.questions)[number] | undefined
  let bestScore = 0
  for (const q of chat.questions) {
    const hay = `${q.q} ${q.id}`.toLowerCase()
    const score = words.filter((w) => hay.includes(w)).length
    if (score > bestScore) {
      bestScore = score
      best = q
    }
  }
  return best
}

const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms))

export function Ask({ on }: ChapterProps) {
  const [bubbles, setBubbles] = useState<Bubble[]>(() => chat.greeting.map((text) => ({ from: 'nina', text })))
  const [typing, setTyping] = useState(false)
  const [asked, setAsked] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [ai, setAi] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // is the AI there? asked once the page is first on screen
  useEffect(() => {
    if (on) void aiOn().then((yes) => alive.current && setAi(yes))
  }, [on])

  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [bubbles, typing])

  /** Nina "types" her bubbles one by one. */
  const say = async (texts: string[], offer?: Offer) => {
    for (let i = 0; i < texts.length; i++) {
      setTyping(true)
      await wait(420 + Math.min(900, texts[i].length * 14))
      if (!alive.current) return
      setTyping(false)
      const last = i === texts.length - 1
      setBubbles((b) => [...b, { from: 'nina', text: texts[i], offer: last ? offer : undefined }])
      playSound('message')
      sky()?.kick(0.7)
    }
  }

  const ask = async (q: (typeof chat.questions)[number]) => {
    if (busy.current) return
    busy.current = true
    markGot('ask')
    playSound('send')
    setAsked((a) => [...a, q.id])
    setBubbles((b) => [...b, { from: 'you', text: q.q }])
    await say(q.a, offerOf(q))
    busy.current = false
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text || busy.current) return
    busy.current = true
    markGot('ask')
    playSound('send')
    setDraft('')
    const history: Turn[] = [...bubbles.map((b) => ({ role: b.from === 'you' ? ('user' as const) : ('assistant' as const), text: b.text })), { role: 'user', text }]
    setBubbles((b) => [...b, { from: 'you', text }])
    const written = nearest(text)
    if (ai) {
      setTyping(true)
      const reply = await askNina(history)
      if (!alive.current) return
      setTyping(false)
      if ('bubbles' in reply) await say(reply.bubbles)
      else if (written) await say(written.a, offerOf(written))
      else await say([reply.error === 'busy' ? 'so many messages right now! give me a minute and ask again 🙏' : 'hmm, i lost my words for a second. try one of the questions below?'])
    } else if (written) {
      setAsked((a) => [...a, written.id])
      await say(written.a, offerOf(written))
    } else await say(['ooh, i don’t have a written answer for that one yet. try one of the questions below? 💬'])
    busy.current = false
  }

  const left = chat.questions.filter((q) => !asked.includes(q.id))

  return (
    <div className="stage">
      <div className="talk">
        <div className="talk__log" ref={logRef} role="log" aria-label="Conversation with Nina" tabIndex={0} data-keys>
          {bubbles.map((b, i) => (
            <div key={i} className={`bubble bubble--${b.from}`}>
              <p>{b.text}</p>
              {b.offer && (
                <button type="button" className="more" onClick={b.offer.go}>
                  {b.offer.label} →
                </button>
              )}
            </div>
          ))}
          {typing && (
            <div className="bubble bubble--nina bubble--typing" aria-label="Nina is typing">
              <i />
              <i />
              <i />
            </div>
          )}
        </div>
        <ul className="talk__chips" aria-label="Questions">
          {(left.length ? left : chat.questions).slice(0, 4).map((q) => (
            <li key={q.id}>
              <button type="button" onClick={() => void ask(q)}>
                {q.q}
              </button>
            </li>
          ))}
        </ul>
        <form className="talk__form" onSubmit={(e) => void send(e)}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} placeholder={ai ? 'Ask Nina anything…' : 'Type a question…'} aria-label="Your message" enterKeyHint="send" />
          <button type="submit" disabled={!draft.trim()}>
            Send
          </button>
        </form>
        <p className="talk__note">{ai ? 'The questions are answered in Nina’s own words. Anything you type is answered by an AI version of her.' : 'Answered in Nina’s own words.'}</p>
      </div>
    </div>
  )
}
