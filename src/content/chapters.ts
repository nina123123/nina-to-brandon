import { placeStats } from './places'
import { playlist } from './music'
import { profile } from './profile'

/*
 * ✏️ Nina — the pages of your site, top to bottom.
 *
 * Each page is one word (the big italic one) and one line under it. Change the
 * words here; the order here is the order visitors scroll through. `id` ties a
 * page to what stands in the middle of it (your photos, the film, the monitor,
 * the shelf …), so leave the ids as they are.
 */

export type ChapterId = 'connect' | 'explore' | 'build' | 'lead' | 'keep' | 'go' | 'listen' | 'play' | 'ask' | 'leave' | 'end'

export type Chapter = {
  id: ChapterId
  /** the big italic word; '' on the last page, which only has its line */
  verb: string
  line: string
  /** the projects on this page: a category id from projects.ts */
  category?: string
}

export const chapters: Chapter[] = [
  { id: 'connect', verb: 'Connect', line: profile.intro?.[0] ?? `Hello! I'm ${profile.name}.` },
  { id: 'explore', verb: 'Explore', line: 'My roots, and my own reflection.', category: 'explorations' },
  { id: 'build', verb: 'Build', line: 'Ideas I turned into action.', category: 'initiatives' },
  { id: 'lead', verb: 'Lead', line: 'Spaces where people feel heard, accepted and connected.', category: 'leadership' },
  { id: 'keep', verb: 'Keep', line: 'The things I keep coming back to.', category: 'pursuits' },
  { id: 'go', verb: 'Go', line: `${placeStats.countries} countries, ${placeStats.places} places so far.` },
  { id: 'listen', verb: 'Listen', line: `${playlist.tracks.length} songs I love.` },
  { id: 'play', verb: 'Play', line: 'Two games I made. Put your name on the board.' },
  { id: 'ask', verb: 'Ask', line: 'Pick a question, or type anything.' },
  { id: 'leave', verb: 'Leave', line: 'Every note here goes up as a firework.' },
  { id: 'end', verb: '', line: 'To be both compassionate and true.' },
]

/** What the door says. */
export const door = {
  /** the brass plate */
  name: profile.name,
  /** a smaller line under it (also under the letter's signature); '' = none */
  also: '',
  hint: 'Open the door',
  scroll: 'Scroll down',
}

/** Where the last page's line comes from. */
export const endNote = 'from a poem I wrote about myself'
