// Writes api/_facts.js: everything the site says about Nina, as plain text for the chat's AI
// (api/chat.js). It's made from src/content/, the same words visitors read on the site, so the
// AI knows what the site knows and nothing more. `npm run build` runs this first, so the file
// follows the content by itself; commit it with your content changes.
//
// On the way out it takes campus clues out of the text (REDACT below) and then refuses to write a
// file that still has one (CHECKS below), so the chat can never name her school or where it is. It
// also passes on the site's public Supabase values, which the chat's daily cap needs.
//
//   node scripts/chat-facts.mjs           write api/_facts.js
//   node scripts/chat-facts.mjs --check   exit 1 if api/_facts.js is out of date, or couldn't be
//                                         checked for every private word (changes nothing)

import { readFileSync, writeFileSync } from 'node:fs'
import { loadEnv, runnerImport } from 'vite'

const OUT = new URL('../api/_facts.js', import.meta.url)
const load = async (file) => (await runnerImport(file, { configFile: false, logLevel: 'silent' })).module

const { profile } = await load('./src/content/profile.ts')
const { projects, categories } = await load('./src/content/projects.ts')
const { chat } = await load('./src/content/chat.ts')
const { places } = await load('./src/content/places.ts')
const { playlist } = await load('./src/content/music.ts')
const { links } = await load('./src/content/links.ts')

const lines = []
const say = (...l) => lines.push(...l)

say('## About Nina (the Connect page → About me)')
say(`Name on the site: ${profile.name}. Tagline: ${profile.tagline}. From: ${profile.origin}.`)
say(`Superpower: ${profile.superpower}.`)
say(`Described as: ${profile.describedAs.join(', ')}.`)
say(...profile.intro, '', ...profile.bio, '')
say('Fun facts:', ...profile.funFacts.map((f) => `- ${f.back}`), '')

say('## Projects (the Explore, Build, Lead and Keep pages)')
for (const p of projects) {
  if (p.placeholder) continue
  const cat = categories.find((c) => c.id === p.categoryId)
  say('', `### ${p.title}${p.subtitle ? ` (${p.subtitle})` : ''}`)
  say([cat && `Category: ${cat.label}`, p.year && `When: ${p.year}`, p.role && `Role: ${p.role}`].filter(Boolean).join(' · '))
  say(p.summary)
  if (p.stats?.length) say(`Numbers: ${p.stats.map((s) => `${s.prefix ?? ''}${s.value}${s.suffix ?? ''} ${s.label}`).join('; ')}`)
  for (const s of p.story) say(`${s.heading}: ${s.body}`)
  if (p.videos?.length) say(`Videos on the site: ${p.videos.map((v) => v.title).join('; ')}`)
}
say('')

say('## Chat answers Nina wrote herself (the question chips)')
for (const q of chat.questions) say(`Q: ${q.q}`, `A: ${q.a.join(' ')}`)
say('')

say('## Places on the globe (the Go page)')
const byKind = (kind) => places.filter((p) => p.kind === kind)
say(`Hearts (where she comes from / home): ${byKind('heart').map((p) => `${p.name}, ${p.country}`).join('; ')}`)
say(`Places she has been: ${byKind('visited').map((p) => `${p.name}, ${p.country}`).join('; ')}`)
const notes = places.filter((p) => p.note)
if (notes.length) say('Her postcard notes:', ...notes.map((p) => `- ${p.name}: ${p.note}`))
say('')

say('## Songs (the Listen page; songs from her dance journey)')
say(`${playlist.name}: ${playlist.description}`)
say(...playlist.tracks.filter((t) => !t.placeholder).map((t) => `- ${t.title} by ${t.artist}${t.note ? ` (${t.note})` : ''}`))
say('')

say('## Contact')
const ready = links.filter((l) => !l.placeholder && l.href)
say(ready.length ? ready.map((l) => `${l.label}: ${l.handle}`).join('; ') : 'Contact details are not public yet ("coming soon"). People can leave a note on the Leave page (the guestbook).')

// Clues about which campus Nina goes to, taken out of what the AI is told. They are still in the
// site's own words (src/content/), which is hers to decide; the chat gets the neutral version, so
// it can't name the school, its buildings or where they are. Applied in order to the text above.
const REDACT = [
  [/the castle['’]s library/gi, 'the school library'],
  [/in front of the castle/gi, 'on campus'],
  [/\bthe castle\b/gi, 'the school'],
  [/\bcastles?\b/gi, 'school'],
  // a room described closely enough to find a photo of it
  [/,? ?beside a carved stone fireplace/gi, ''],
  [/,? ?by the carved stone fireplace/gi, ''],
  [/ ?under a timber-vaulted ceiling/gi, ''],
  [/\bCowbridge School\b/gi, 'a nearby school'],
  // one named event, then any other mention of it or of the groups behind it
  [/Seascapes Prentis x UWY: a SEASCAPES UNESCO Blue Curriculum event/gi, 'an ocean-themed human library for a UNESCO Blue Curriculum event'],
  [/\bseascapes?\b/gi, 'ocean stories'],
  [/\bprentis\b/gi, 'a partner group'],
  [/\bhideout\b/gi, 'another student initiative'],
  // £ amounts next to "UWC" point at one campus: the number says enough on its own
  [/£/g, ''],
  [/([\d,]+) pounds\b/gi, '$1'],
]

// .env.local (never committed) and the environment, for the private words below; .env.production
// for the site's public Supabase values further down
const env = loadEnv('production', process.cwd(), ['VITE_', 'CHAT_'])

// A comma-separated list of words or phrases as patterns, any case: the gaps in a phrase match any
// spaces or punctuation, or none ("new york" also catches "New-York's"), and a word of up to three
// letters or digits only counts on its own, not inside a longer one. Same as api/chat.js.
const toPatterns = (list) =>
  (list ?? '')
    .split(',')
    .map((entry) => entry.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))
    .filter((parts) => parts.length > 0)
    .map((parts) => {
      const alone = (part) => /^[a-z0-9]{1,3}$/.test(part)
      const before = alone(parts[0]) ? '(?<![\\p{L}\\p{N}])' : ''
      const after = alone(parts[parts.length - 1]) ? '(?![\\p{L}\\p{N}])' : ''
      return new RegExp(`${before}${parts.join('[^\\p{L}\\p{N}]*')}${after}`, 'iu')
    })

// What must never reach the chat, checked after the replacements above, so a new clue in the
// content stops the build instead of quietly reaching the AI. First the campus clues in the site's
// own words (they're on the site already, so naming them here gives nothing away; api/chat.js has
// the same list)...
const CLUES = ['castle', 'cowbridge', 'seascape', 'prentis', 'hideout', 'doughty', '£']
// ...then the words this site never writes: her legal name, the school's name and where it is,
// campus slang. A list of those in a public repo would say exactly what it hides, so it lives only
// in CHAT_PRIVATE_WORDS, in .env.local and in Vercel (docs/CHAT.md), and api/chat.js reads the same
// one. Without it this part is skipped with a warning, and --check fails.
const PRIVATE = toPatterns(env.CHAT_PRIVATE_WORDS)
const CHECKS = [
  ...CLUES.map((clue) => ({
    re: new RegExp(clue, 'i'),
    what: `"${clue}"`,
    fix: 'Add a replacement to REDACT in scripts/chat-facts.mjs, or change the content',
  })),
  // named by their place in the list, not written out, so a build log stays clean as well (and
  // not fixed in REDACT, which would write it into the code)
  ...PRIVATE.map((re, i) => ({ re, what: `word no. ${i + 1} of CHAT_PRIVATE_WORDS`, fix: 'Take it out of the content' })),
]

let text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
for (const [pattern, instead] of REDACT) text = text.replace(pattern, instead)

for (const { re, what, fix } of CHECKS) {
  const hit = re.exec(text)
  if (!hit) continue
  const line = text.slice(0, hit.index).split('\n').length
  console.error(`The chat's facts still mention ${what} (line ${line} of the generated text).`)
  console.error(`${fix}, then run it again.`)
  process.exit(1)
}

// The site's Supabase project, for the chat's shared daily cap (supabase/chat.sql). Both
// values are public and committed in .env.production, but a Vercel Function never sees that file,
// so they travel in here. Same tidying as src/lib/supabase.ts.
const supabase = {
  url: (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, ''),
  key: (env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
}

const file = `// Made by scripts/chat-facts.mjs from src/content/ (npm run build runs it). Don't edit by hand:
// change the content, then build.
export const FACTS = ${JSON.stringify(text)}

// The site's Supabase project (public values): api/chat.js counts the day's replies there.
export const SUPABASE = ${JSON.stringify(supabase)}
`

const unchecked = 'CHAT_PRIVATE_WORDS is not set (in .env.local or the environment), so the facts were not checked for the words this site never writes (docs/CHAT.md).'

if (process.argv.includes('--check')) {
  let now = ''
  try {
    now = readFileSync(OUT, 'utf8')
  } catch {}
  if (now !== file) {
    console.error('api/_facts.js is out of date: run `node scripts/chat-facts.mjs` (or npm run build) and commit it.')
    process.exit(1)
  }
  if (!PRIVATE.length) {
    console.error(unchecked)
    process.exit(1)
  }
  console.log('api/_facts.js is up to date.')
} else {
  writeFileSync(OUT, file)
  console.log(`api/_facts.js: ${text.length} characters (about ${Math.round(text.length / 4)} tokens)`)
  // a build without it (GitHub's checks, say) still works: the content was checked where it is set
  if (!PRIVATE.length) console.warn(unchecked)
  if (!supabase.url || !supabase.key) {
    console.log('No Supabase in .env.production: the chat works, but its shared daily cap stays off (docs/CHAT.md).')
  }
}
