/*
 * The Ask page's line to the chat's AI (api/chat.js, a Vercel Function): typed messages that
 * aren't one of the question chips get a reply from an AI version of Nina. Where there's no AI
 * (no API key on Vercel yet, the dev server without one, or any other host), `aiOn()` says no
 * and the Ask page keeps to Nina's pre-written answers. See docs/CHAT.md.
 */

/** One chat bubble (the server joins a run of them into one turn). */
export type Turn = { role: 'user' | 'assistant'; text: string }
export type Reply = { bubbles: string[] } | { error: 'busy' | 'off' | 'failed' }

const URL_ = '/api/chat'
/** False in a build for a host that can't run the function (GitHub Pages builds with
 *  VITE_CHAT=off): the site then never asks, and says so in its privacy note. */
export const AI_BUILT_IN = import.meta.env.VITE_CHAT !== 'off'
/** The "is it on?" ask gives up after this long (it doesn't wait on Claude, so it's quick). */
const PROBE_TIMEOUT = 8000
/** How much of the conversation goes with each message: the newest bubbles, up to 80 of them and
 *  8000 characters (the server keeps the last 24 turns of those, up to 6000 characters). */
const MAX_SENT = 80
const MAX_SENT_CHARS = 8000
let probe: Promise<boolean> | null = null
let said: boolean | null = null

/** Whether the AI answers here. Asked when the Ask page first comes on screen, and remembered once the
 *  site has said; a hiccup (offline, a server error) is asked again on the next call. */
export function aiOn(): Promise<boolean> {
  if (!AI_BUILT_IN) return Promise.resolve(false)
  if (probe) return probe
  const giveUp = new AbortController()
  const timer = setTimeout(() => giveUp.abort(), PROBE_TIMEOUT)
  const asking: Promise<boolean> = fetch(URL_, { headers: { accept: 'application/json' }, signal: giveUp.signal })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`chat: ${r.status}`))))
    .then((j: unknown) => {
      const on = typeof j === 'object' && j !== null && (j as { on?: unknown }).on === true
      if (probe === asking) said = on
      return on
    })
    .catch(() => {
      // no answer this time: forget it (unless a reply has switched the AI off meanwhile)
      if (probe === asking) probe = null
      return false
    })
    .finally(() => clearTimeout(timer))
  probe = asking
  return probe
}

/** What the site has said about the AI so far, without asking: on, off, or null (no answer yet). */
export const aiSaid = () => (AI_BUILT_IN ? said : false)

/** The end of the conversation, as much of it as one message carries (the newest bubbles). */
function recent(turns: Turn[]) {
  let i = turns.length
  let chars = 0
  while (i > 0 && turns.length - i < MAX_SENT && chars + turns[i - 1].text.length <= MAX_SENT_CHARS) {
    i--
    chars += turns[i].text.length
  }
  return turns.slice(i)
}

/** Nina's AI reply to the conversation so far (the last turn is the visitor's), as chat bubbles. */
export async function askNina(turns: Turn[], signal?: AbortSignal): Promise<Reply> {
  try {
    const r = await fetch(URL_, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: recent(turns) }),
      signal,
    })
    if (r.status === 429) return { error: 'busy' }
    if (r.status === 503) {
      probe = Promise.resolve(false)
      said = false
      return { error: 'off' }
    }
    const j: unknown = r.ok ? await r.json() : null
    const bubbles = typeof j === 'object' && j !== null ? (j as { bubbles?: unknown }).bubbles : null
    if (Array.isArray(bubbles) && bubbles.length && bubbles.every((b) => typeof b === 'string')) return { bubbles }
    return { error: 'failed' }
  } catch {
    return { error: 'failed' }
  }
}
