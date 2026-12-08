import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { SAMPLES, cooldownLeft, isRude, loadDemoNotes, markSigned, saveDemoNote, type WallNote } from '../../lib/guestbookLocal'
import { LIMITS, NOTE_COLORS, addNote, isAvailable, isGuestbookError, listNotes, validateNote, type NoteColor } from '../../lib/guestbook'
import { playSound } from '../../lib/sound'
import { styleFor } from '../fx'
import type { ChapterProps } from '../Shell'
import { fx, measureStage } from '../stage'
import { markGot } from '../site'

/*
 * Leave: the guestbook. Every note in it goes up as a firework, one after the
 * other, and its words hang in the sky for a moment where it burst. A new note
 * goes up at once, and is kept for the next visitor (in the site's database,
 * see docs/GUESTBOOK.md; on this device only while the site isn't connected).
 */

/** The colour a note was written in, as light. */
const INK: Record<NoteColor, string> = {
  lavender: '#ffffff',
  butter: '#ffc857',
  pink: '#ff6b9a',
  sky: '#5ad1ff',
  mint: '#7dffa8',
  peach: '#ff9f6b',
}

const INK_NAME: Record<NoteColor, string> = { lavender: 'White', butter: 'Gold', pink: 'Pink', sky: 'Blue', mint: 'Green', peach: 'Orange' }

type Lit = { key: number; note: WallNote; x: number; y: number }

const localNotes = (): WallNote[] => [...loadDemoNotes(), ...SAMPLES]

/** Where the next firework bursts: the sky is cut into cells and they take turns. */
function useSpots() {
  const turn = useRef(0)
  return useCallback(() => {
    const m = measureStage()
    const wide = window.innerWidth >= 900
    const cols = wide ? 3 : 2
    const rows = 2
    const order = wide ? [1, 3, 5, 0, 4, 2] : [0, 3, 1, 2]
    const cell = order[turn.current++ % order.length]
    const cx = cell % cols
    const cy = Math.floor(cell / cols)
    const w = window.innerWidth
    const left = w * (wide ? 0.14 : 0.2)
    const span = w * (wide ? 0.72 : 0.6)
    const top = m.top + 20
    const tall = (m.bottom - m.top) * (wide ? 0.62 : 0.5)
    return {
      x: left + ((cx + 0.3 + Math.random() * 0.4) / cols) * span,
      y: top + ((cy + 0.25 + Math.random() * 0.5) / rows) * tall,
    }
  }, [])
}

export function Leave({ on }: ChapterProps) {
  // the notes: the world's when the site is connected (asked below), else Nina's own few and this device's
  const [notes, setNotes] = useState<WallNote[]>(() => (isAvailable() ? [] : localNotes()))
  const [lit, setLit] = useState<Lit[]>([])
  const [message, setMessage] = useState('')
  const [name, setName] = useState('')
  const [color, setColor] = useState<NoteColor>('butter')
  const [say, setSay] = useState('')
  const [sending, setSending] = useState(false)
  const next = useRef(0)
  const keys = useRef(0)
  /** the show waits until then: a note just launched has the sky to itself */
  const hold = useRef(0)
  const spot = useSpots()

  useEffect(() => {
    if (!isAvailable()) return
    let gone = false
    listNotes()
      .then((list) => !gone && setNotes(list.length ? list : SAMPLES))
      .catch(() => !gone && setNotes(localNotes()))
    return () => {
      gone = true
    }
  }, [])

  const light = useCallback(
    (note: WallNote, big = false) => {
      const at = big ? { x: window.innerWidth / 2, y: measureStage().top + (measureStage().bottom - measureStage().top) * 0.32 } : spot()
      const show = () => {
        const key = ++keys.current
        setLit((l) => [...l.slice(-3), { key, note, ...at }])
        window.setTimeout(() => setLit((l) => l.filter((x) => x.key !== key)), 6400)
      }
      const sparks = fx()
      if (sparks) sparks.launch({ ...at, color: INK[note.color] ?? INK.butter, style: styleFor(note.id), size: big ? 1.35 : 1, onBurst: show })
      else show()
    },
    [spot],
  )

  // the show: one note after the other, round and round, while this page is on screen
  useEffect(() => {
    if (!on || !notes.length) return
    const fire = () => {
      if (document.hidden || Date.now() < hold.current) return
      light(notes[next.current++ % notes.length])
    }
    const first = window.setTimeout(fire, 700)
    const loop = window.setInterval(fire, 2900)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(loop)
    }
  }, [on, notes, light])

  // off screen, the sky is cleared of words
  if (!on && lit.length) setLit([])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (sending) return
    const draft = { name: name.trim(), message: message.trim(), sticker: '', color }
    const problem = validateNote(draft)
    if (problem) return setSay(problem)
    if (isRude(draft.name, draft.message)) return setSay('let’s keep the sky kind. could you say it another way?')
    const waitMs = cooldownLeft()
    if (waitMs > 0) return setSay(`one firework a minute. yours can go up in ${Math.ceil(waitMs / 1000)}s`)
    setSending(true)
    setSay('')
    const mine: WallNote = { ...draft, id: `mine-${Date.now()}`, created_at: new Date().toISOString(), local: true }
    try {
      if (isAvailable()) await addNote(draft)
      else saveDemoNote(mine)
    } catch (err) {
      // the database has gone missing mid-visit: keep the note on this device instead
      if (isGuestbookError(err) && (err.kind === 'unavailable' || err.kind === 'not-configured')) saveDemoNote(mine)
      else {
        setSending(false)
        playSound('error')
        return setSay(isGuestbookError(err) && err.kind === 'rate-limited' ? 'the sky is full right now. try again in a minute?' : 'that one didn’t take off. check your connection and try again?')
      }
    }
    markSigned()
    markGot('leave')
    playSound('secret')
    setNotes((n) => [mine, ...n])
    next.current = 1
    hold.current = Date.now() + 5200
    setLit([])
    light(mine, true)
    setMessage('')
    setSending(false)
    setSay('up it goes. thank you!')
  }

  return (
    <>
      <div className="sparks" aria-live="polite">
        {lit.map(({ key, note, x, y }) => (
          <blockquote key={key} className="spark" style={{ left: x, top: y, color: INK[note.color] ?? INK.butter }}>
            <p>{note.message}</p>
            <footer>{note.name}</footer>
          </blockquote>
        ))}
      </div>
      <div className="stage stage--form">
        <form className="launch" onSubmit={(e) => void submit(e)} aria-label="Leave a note">
          <input className="launch__line" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={LIMITS.message} placeholder="Leave a line…" aria-label="Your note" enterKeyHint="send" />
          <div className="launch__row">
            <span className="launch__inks" role="radiogroup" aria-label="Colour">
              {NOTE_COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={INK_NAME[c]} style={{ color: INK[c] }} onClick={() => setColor(c)} />
              ))}
            </span>
            <input className="launch__name" value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.name} placeholder="Your name" aria-label="Your name" autoComplete="nickname" />
            <button type="submit" className="launch__go" disabled={sending}>
              Launch
            </button>
          </div>
          <p className="launch__say" role="status">
            {say}
          </p>
        </form>
      </div>
    </>
  )
}
