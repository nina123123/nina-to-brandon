import type { ChatQuestion } from '../../content/types'

/*
 * Chat helpers: timing, matching typed text to a question, and the
 * generic UI copy Nina's pre-written self uses (no personal facts here —
 * those all live in src/content/chat.ts).
 */

/** How long the typing indicator shows before a bubble: scales with length, capped ~1.4s
 *  (~0.7s for an AI reply, which already kept the visitor waiting while it was written). */
export function typingDelay(text: string, reduced: boolean, quick = false) {
  const ms = Math.min(quick ? 700 : 1400, 420 + [...text].length * 13)
  return reduced ? Math.min(ms, 600) : ms
}

/** Pause between two bubbles of the same answer. */
export const BETWEEN_BUBBLES = 260
/** Pause after the visitor sends, before Nina starts typing ("read"). */
export const READ_PAUSE = 520

/** The chat's own asides (this one and the two below): never sent to the AI as Nina's words. */
export const FALLBACK = ["i'm a pre-written nina 🙈 pick a question below!"]
/** When the AI version of Nina (lib/ninaChat.ts) is busy, or can't answer right now. */
export const AI_BUSY = ['phew, lots of people texting me right now 😵‍💫', 'try again in a minute, or pick a question below!']
export const AI_DOWN = ["hmm, my brain glitched and that one didn't send 🙈", 'try again, or pick a question below!']
export const CLOSING = ['wait… you asked me everything!! 🥹', 'thanks for chatting with me. come say hi anytime ✨']

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** If the visitor typed one of the questions, return it. `strict` (while the AI answers typed
 *  messages): only the question itself, give or take case, punctuation and emoji. Otherwise
 *  roughly: text that contains a question, or is part of one, counts too. */
export function matchQuestion(
  text: string,
  questions: ChatQuestion[],
  { strict = false } = {},
): ChatQuestion | undefined {
  const t = norm(text)
  if (t.length < 4) return undefined
  return questions.find((q) => {
    const n = norm(q.q)
    return n === t || (!strict && t.length >= 8 && (n.includes(t) || t.includes(n)))
  })
}

const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
export const formatTime = (at: number) => timeFmt.format(at).toLowerCase().replace(/\s/g, ' ')
