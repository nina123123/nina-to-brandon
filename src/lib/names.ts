/*
 * The names on the arcade leaderboards: what a player may put there, as they
 * type it and when they post it. The database checks the same rules again
 * (supabase/likes-arcade.sql, ninaos_arcade_submit: keep the two in step).
 *
 * A name is 1–20 characters: letters and numbers in any script (Nina, 김지윤,
 * 王小明, José), spaces and a little punctuation (. ' ’ - _ ·), at least one
 * letter or number. No links, no emoji or symbols, and nothing invisible or
 * direction-flipping (those can make a name pass for another). A short list of
 * rude words is refused; anything else Nina can hide from the dashboard.
 */

export const NAME_MAX = 20

/** Invisible, control and direction-flipping characters: dropped as you type */
// oxlint-disable-next-line no-control-regex -- finding them is the point
const SNEAKY = /[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g
/** What a name may hold */
const ALLOWED = /^[\p{L}\p{M}\p{N} .'’_\-·・]*$/u
const HAS_WORD = /[\p{L}\p{N}]/u
/** The punctuation a name may have, which the rude-word check looks through */
const SEPARATORS = /[ .'’_\-·・]+/g
const LINK = /www|\.(com|net|org|io|co|kr|cn|jp|me|xyz|app|dev|gg|tv|ly)(?![a-z0-9])/i

/** Refused anywhere in a name, spaces and punctuation ignored, any case (the SQL has the same lists) */
const RUDE_PARTS = [
  'fuck', 'cunt', 'nigger', 'nigga', 'faggot', 'whore', 'bitch', 'asshole', 'dickhead', 'motherf',
  'wanker', 'rapist', 'hitler', '시발', '씨발', '병신', '좆', '개새끼', '지랄', '傻逼', '他妈',
  '妈的', '婊子', '草泥马', '操你', '鸡巴', 'まんこ', 'ちんこ',
]
/** …and as whole words (inside longer words they're innocent: Cassandra, Dickens, Essex, Matsushita) */
const RUDE_WORDS = new Set([
  'ass', 'cum', 'dick', 'cock', 'tit', 'tits', 'fag', 'sex', 'kys', 'kkk', 'wtf', 'stfu', 'xxx',
  'rape', 'boob', 'boobs', 'shit', 'slut', 'porn', 'nazi', 'penis', 'vagina', 'retard', 'nsfw', 'piss',
])

/** What the name field keeps as you type: nothing invisible, single spaces, at most NAME_MAX characters */
export function cleanName(raw: string): string {
  const s = raw.normalize('NFC').replace(SNEAKY, '').replace(/\s+/g, ' ').replace(/^ /, '')
  return [...s].slice(0, NAME_MAX).join('')
}

/** The name as it goes on the board */
export const finalName = (raw: string) => cleanName(raw).trim()

function isRude(name: string) {
  const low = name.toLowerCase()
  const squashed = low.replace(SEPARATORS, '')
  return RUDE_PARTS.some((w) => squashed.includes(w)) || low.split(SEPARATORS).some((w) => RUDE_WORDS.has(w))
}

/** Why this name can't go on the board (said to the player), or null when it can */
export function nameProblem(name: string): string | null {
  if (!name) return 'type your name first'
  if ([...name].length > NAME_MAX) return `${NAME_MAX} characters at most`
  if (!ALLOWED.test(name) || !HAS_WORD.test(name)) return 'just letters, numbers and spaces'
  if (LINK.test(name)) return 'just a name, no links'
  if (isRude(name)) return 'pick a different name'
  return null
}

/** A name from the network or this device's storage, made safe to show (null: none worth showing) */
export function readName(v: unknown): string | null {
  if (typeof v !== 'string') return null
  return finalName(v) || null
}
