// @ts-check
/*
 * The chat's AI: a Vercel Function at /api/chat. The Ask page (src/sky/chapters/Ask.tsx) sends it the
 * conversation so far; it asks Claude to reply as Nina's digital twin (api/_persona.js) from the
 * site's own content (api/_facts.js) and sends back a few chat bubbles.
 *
 *   GET  /api/chat   → { on: true } once the API key is set (the Ask page asks when it comes on screen)
 *   POST /api/chat   { messages: [{ role: 'user' | 'assistant', text }] } → { bubbles: string[] }
 *
 * The key lives only in Vercel (Settings → Environment Variables → ANTHROPIC_API_KEY): never in
 * the code or the browser. Also there: CHAT_PRIVATE_WORDS, the words a reply must never contain
 * (below). Optional: CHAT_MODEL picks another Claude model, CHAT_DAILY_LIMIT how many replies a
 * day the whole site may send (counted in Supabase, supabase/chat.sql). Without a key the
 * Chat app keeps to Nina's pre-written answers. Nothing visitors type is stored or logged here.
 * See docs/CHAT.md.
 */
import Anthropic from '@anthropic-ai/sdk'
import { FACTS, SUPABASE } from './_facts.js'
import { PERSONA, SITE_RULES } from './_persona.js'

const MODEL = process.env.CHAT_MODEL || 'claude-opus-5-5'

// What a visitor can send: a short message, a short conversation
const MAX_BODY = 16_000
const MAX_TURNS = 24
const MAX_USER_CHARS = 300
const MAX_NINA_CHARS = 1500
// and the whole conversation stays small too, however many turns it has
const MAX_CHAT_CHARS = 6000
// What comes back: a few bubbles
const MAX_BUBBLES = 4
const MAX_BUBBLE_CHARS = 600

// Flood guards, per server instance (Vercel reuses one for many requests): a visitor gets 8
// replies a minute and 40 an hour, everyone together 400 an hour. The whole site shares one
// daily cap in Supabase on top (ticket() below), and a spend limit on the Anthropic account is
// the real ceiling (docs/CHAT.md).
const PER_MINUTE = 8
const PER_HOUR = 40
const ALL_PER_HOUR = 400
const SEEN_MAX = 5000
const DAILY = Number(process.env.CHAT_DAILY_LIMIT) || 200

/**
 * A comma-separated list of words or phrases as patterns, any case: the gaps in a phrase match
 * any spaces or punctuation, or none ("new york" also catches "New-York's"), and a word of up to
 * three letters or digits only counts on its own, not inside a longer one. Same as
 * scripts/chat-facts.mjs.
 */
function toPatterns(/** @type {string | undefined} */ list) {
  return (list ?? '')
    .split(',')
    .map((entry) => entry.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))
    .filter((parts) => parts.length > 0)
    .map((parts) => {
      const alone = (/** @type {string} */ part) => /^[a-z0-9]{1,3}$/.test(part)
      const before = alone(parts[0]) ? '(?<![\\p{L}\\p{N}])' : ''
      const after = alone(parts[parts.length - 1]) ? '(?![\\p{L}\\p{N}])' : ''
      return new RegExp(`${before}${parts.join('[^\\p{L}\\p{N}]*')}${after}`, 'iu')
    })
}

// A reply that still points at her school doesn't go out. First the campus clues in the site's
// own words, the ones scripts/chat-facts.mjs keeps out of what the AI is told (they're on the site
// already, so naming them here gives nothing away; keep the two lists in step)...
const CLUES = [/castle/i, /cowbridge/i, /seascape/i, /prentis/i, /hideout/i, /doughty/i, /£/]
// ...then the words this site never writes: her legal name, the school's name and where it is,
// campus slang. A list of those in a public repo would say exactly what it hides, so it lives only
// in CHAT_PRIVATE_WORDS, set in Vercel: the same list scripts/chat-facts.mjs checks the facts with.
const PRIVATE = toPatterns(process.env.CHAT_PRIVATE_WORDS)

const SYSTEM = `${SITE_RULES}

<site_content>
${FACTS}
</site_content>

<personality_prompt>
${PERSONA}
</personality_prompt>`

/** @type {Map<string, number[]>} */
const seen = new Map()
/** @type {number[]} */
let everyone = []
let saidNoSupabase = false
let saidNoWords = false

/**
 * Who a reply is counted against: the visitor's address, except that an IPv6 visitor counts by
 * their /64 (the block one home or phone gets, so changing addresses within it doesn't reset
 * their count). An IPv4-mapped address ("::ffff:1.2.3.4") is an IPv4 visitor.
 */
function whoFrom(/** @type {string} */ ip) {
  const addr = ip.trim().toLowerCase()
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(addr)
  if (mapped) return mapped[1]
  if (!addr.includes(':')) return addr
  // "2001:db8:1:2::9" → the four hextets before the "::" stand in for the missing ones
  const [head, tail] = addr.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const full = addr.includes('::') ? [...left, ...Array(Math.max(8 - left.length - right.length, 0)).fill('0'), ...right] : left
  return `${full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, '')).join(':')}::/64`
}

/** True when this visitor (or everyone) has had enough replies for now. */
function limited(/** @type {string} */ who) {
  const now = Date.now()
  everyone = everyone.filter((t) => now - t < 3_600_000)
  const mine = (seen.get(who) ?? []).filter((t) => now - t < 3_600_000)
  // a Map remembers the order keys were added, so the visitors seen longest ago go first: a flood
  // of new addresses doesn't wipe everyone else's count the way starting over would
  while (seen.size > SEEN_MAX) {
    const oldest = seen.keys().next().value
    if (oldest === undefined) break
    seen.delete(oldest)
  }
  // set again at the end, so the Map's order is who was seen longest ago first
  seen.delete(who)
  if (everyone.length >= ALL_PER_HOUR || mine.length >= PER_HOUR || mine.filter((t) => now - t < 60_000).length >= PER_MINUTE) {
    seen.set(who, mine)
    return true
  }
  mine.push(now)
  seen.set(who, mine)
  everyone.push(now)
  return false
}

/** @param {unknown} body @param {number} [status] */
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

/**
 * One reply counted against the day the whole site shares, in Supabase (supabase/chat.sql),
 * because each Vercel server only sees its own visitors. False when today's cap is reached. When
 * the count isn't available at all (no Supabase, the SQL not run there yet, a slow answer) it says
 * yes and leaves a line in the logs: a cap that can't be read must never silence the chat.
 */
async function ticket() {
  const url = (process.env.SUPABASE_URL || SUPABASE.url || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '')
  const key = (process.env.SUPABASE_PUBLISHABLE_KEY || SUPABASE.key || '').trim()
  if (!url || !key) {
    // said once per server, not once per visitor: it won't change while this one is running
    if (!saidNoSupabase) console.error('chat: daily cap unavailable (no Supabase project configured)')
    saidNoSupabase = true
    return true
  }
  try {
    const response = await fetch(`${url}/rest/v1/rpc/ninaos_chat_ticket`, {
      method: 'POST',
      // legacy anon keys are JWTs ("eyJ…") and also go in Authorization; newer publishable keys
      // are not, and travel in `apikey` only (same as src/lib/supabase.ts)
      headers: {
        apikey: key,
        ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}),
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({ p_limit: DAILY }),
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) {
      console.error(`chat: daily cap unavailable (${response.status}${response.status === 404 ? ', has supabase/chat.sql been run?' : ''})`)
      return true
    }
    return (await response.json()) !== false
  } catch (error) {
    console.error(`chat: daily cap unavailable (${error instanceof Error ? error.name : 'no answer'})`)
    return true
  }
}

/**
 * Only this site's own pages may post here: a browser always sends Origin on a fetch POST, so a
 * missing or foreign one is turned away. It stops other sites' pages and naive scripts, nothing
 * more: a determined script can send any Origin it likes. The guards above are for those.
 */
function fromOtherSite(/** @type {Request} */ request) {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))
  } catch {
    return true
  }
}

/**
 * The conversation from the Ask page, checked and trimmed: alternating turns (Nina's bubbles in
 * a row become one turn), starting and ending with the visitor. Null when it doesn't add up.
 * @param {unknown} raw
 * @returns {Anthropic.Beta.BetaMessageParam[] | null}
 */
function toMessages(raw) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 200) return null
  /** @type {{ role: 'user' | 'assistant', text: string }[]} */
  const turns = []
  for (const m of raw) {
    if (!m || typeof m !== 'object') return null
    const { role, text } = /** @type {{ role?: unknown, text?: unknown }} */ (m)
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string') return null
    const clean = text.trim()
    if (!clean) continue
    if (clean.length > (role === 'user' ? MAX_USER_CHARS : MAX_NINA_CHARS)) return null
    const last = turns[turns.length - 1]
    if (last && last.role === role) last.text += `\n\n${clean}`
    else turns.push({ role, text: clean })
  }
  const recent = turns.slice(-MAX_TURNS)
  // a long chat of short messages adds up too: the oldest turns go until the whole thing fits
  let total = recent.reduce((n, t) => n + t.text.length, 0)
  while (recent.length > 1 && total > MAX_CHAT_CHARS) total -= recent.shift()?.text.length ?? 0
  // the visitor's messages in a row become one turn too: one still too long on its own is refused
  if (total > MAX_CHAT_CHARS) return null
  while (recent.length && recent[0].role !== 'user') recent.shift()
  if (!recent.length || recent[recent.length - 1].role !== 'user') return null
  return recent.map((t) => ({ role: t.role, content: t.text }))
}

/** Claude's reply as chat bubbles: split at blank lines, markdown stripped (POST keeps a few). */
function toBubbles(/** @type {string} */ text) {
  return text
    .replace(/\*\*|__|^#+\s*|^[-*•]\s+/gm, '')
    .split(/\n\s*\n/)
    .map((b) => b.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
}

/** A bubble cut to MAX_BUBBLE_CHARS, by whole characters (an emoji never comes apart). */
function clip(/** @type {string} */ bubble) {
  const chars = Array.from(bubble)
  return chars.length > MAX_BUBBLE_CHARS ? `${chars.slice(0, MAX_BUBBLE_CHARS - 1).join('').trimEnd()}…` : bubble
}

let client = /** @type {Anthropic | null} */ (null)

export function GET() {
  return json({ on: Boolean(process.env.ANTHROPIC_API_KEY) })
}

export async function POST(/** @type {Request} */ request) {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'off' }, 503)
  if (fromOtherSite(request)) return json({ error: 'forbidden' }, 403)

  const raw = await request.text()
  if (raw.length > MAX_BODY) return json({ error: 'too_long' }, 413)
  /** @type {unknown} */
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  const messages = toMessages(body && typeof body === 'object' ? /** @type {{ messages?: unknown }} */ (body).messages : null)
  if (!messages) return json({ error: 'bad_request' }, 400)

  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'someone'
  if (limited(whoFrom(ip))) return json({ error: 'busy' }, 429)
  if (!(await ticket())) return json({ error: 'busy' }, 429)

  client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 })
  try {
    // Streamed, so a slow reply is never cut off halfway and paid for twice (the SDK retries only
    // before the first token: maxRetries stays at 1).
    const response = await client.beta.messages
      .stream(
        {
          model: MODEL,
          // thinking is always on for claude-opus-5-5 and counts towards this
          max_tokens: 2000,
          // chat replies don't need deep thinking
          output_config: { effort: 'low' },
          // if Claude's safety filters decline, Anthropic's recommended model answers instead
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          // the long, unchanging part is cached, so each reply after the first costs a fraction of it
          system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
          messages,
        },
        { signal: AbortSignal.timeout(50_000) },
      )
      .finalMessage()
    if (response.stop_reason === 'refusal') {
      return json({ bubbles: ['hmm, i’d rather not go there 🙈', 'ask me something else?'] })
    }
    // joined as they come: after a switch to the fallback model mid-reply, the second model carries
    // on from where the first one stopped
    const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
    const all = toBubbles(text)
    if (!all.length) return json({ error: 'empty' }, 502)
    if (response.stop_reason === 'max_tokens') {
      // the reply ran out mid-sentence: the last bubble is the cut-off one, unless it's all there is
      if (all.length > 1) all.pop()
      else if (!all[0].endsWith('…')) all[0] = `${all[0]}…`
    }
    const bubbles = all.slice(0, MAX_BUBBLES).map(clip)
    // the last line: whatever the rules and the facts do, a reply that points at the school stays in
    if (!PRIVATE.length && !saidNoWords) {
      console.error('chat: CHAT_PRIVATE_WORDS is not set, so the privacy filter has only its public list (docs/CHAT.md)')
      saidNoWords = true
    }
    if ([...CLUES, ...PRIVATE].some((clue) => clue.test(bubbles.join('\n')))) {
      console.error('chat: a reply was withheld (privacy filter)')
      return json({ bubbles: ['hmm i’d rather keep that part private 🙈', 'ask me about my projects instead?'] })
    }
    return json({ bubbles })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429)
    const status = error instanceof Anthropic.APIError && typeof error.status === 'number' ? error.status : null
    // the API's own error type when there is one ("billing_error"), else the SDK's class name
    // ("APIUserAbortError" for the timeout above): every SDK error is plainly named "Error"
    const kind = (error instanceof Anthropic.APIError ? error.type : null) ?? (error instanceof Error ? error.constructor.name : '')
    if (status !== null && status < 500) {
      // the messages were already checked here, so a 4xx is something only the owner can fix: a
      // wrong key (401/403), no credit or the spend limit reached (402), an unknown CHAT_MODEL (404)
      console.error(`chat: Anthropic API error ${status} ${kind} (key, credit, spend limit or CHAT_MODEL?)`)
      return json({ error: 'off' }, 503)
    }
    // Anthropic having a moment (5xx, 529), a timeout, or no connection at all
    console.error(`chat: no reply from Anthropic: ${status ?? 'no status (timeout or network)'} ${kind}`)
    return json({ error: 'upstream' }, 502)
  }
}
