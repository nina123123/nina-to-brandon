/*
 * Content types. Everything Nina edits lives in src/content/*.ts and is
 * typed here, so the UI never hard-codes personal content.
 */

export type Profile = {
  /** Short name used in greetings: "hi, i'm {name}" */
  name: string
  /** Full name, on About me and the last page */
  fullName: string
  age: number
  /** One-liner under the greeting, e.g. "19 · builder · dreamer" */
  tagline: string
  /** Words other people use to describe Nina */
  describedAs: string[]
  /** About-me paragraphs (plain text) */
  bio: string[]
  /** "Currently" widget: short label → value */
  currently: { label: string; value: string }[]
  /** A fact, or { front: short teaser for the card front, back: the full fact } */
  funFacts: (string | { front: string; back: string })[]
  /** Path under /public (e.g. "media/nina.jpg") or undefined for a drawn avatar */
  avatar?: string
  avatarAlt?: string
  location?: string
  /** Other names, e.g. "Ja In, Ziyin or Nina" */
  aka?: string
  /** Where Nina is from, e.g. "South Korea & China 🇰🇷🇨🇳" */
  origin?: string
  /** Nina's superpower line (her own words) */
  superpower?: string
  /** Short intro lines from her About Me, first person */
  intro?: string[]
  /** Photos of Nina (the prints on the Connect page, and About me) */
  /** `focus` is a CSS object-position for square crops (e.g. "50% 6%" keeps a face near the top) */
  photos?: { src: string; alt: string; caption?: string; focus?: string }[]
  languages?: string[]
  /** True while this is still placeholder copy */
  placeholder?: boolean
}

export type ProjectCategory = {
  id: string
  label: string
  emoji: string
  /** A CSS colour for the group (the first site's tint; the sky doesn't use it) */
  color: string
  /** One line about this group, in Nina's words */
  blurb?: string
}

export type ProjectStat = {
  label: string
  value: number
  prefix?: string
  suffix?: string
}

export type ProjectSection = {
  heading: string
  body: string
  /** Optional image path under /public */
  image?: string
  imageAlt?: string
}

export type ProjectImage = {
  src: string
  alt: string
  caption?: string
}

export type ProjectLink = {
  label: string
  href: string
}

export type ProjectVideo = {
  /** YouTube video id (the part after watch?v=) */
  youtubeId: string
  title: string
  /**
   * Optional: a photo in public/media (e.g. 'media/x/g1.webp') shown on the
   * play card instead of YouTube's own thumbnail, which loads from YouTube as
   * soon as the window opens and can only be changed on YouTube itself.
   */
  poster?: string
  /** CSS object-position for `poster` inside the 16:9 card, e.g. '50% 20%'. */
  posterFocus?: string
}

export type Project = {
  /** URL-safe id: the project's address is #/project/<id> */
  id: string
  title: string
  /** Short clarifier under the title, e.g. "H2OPE for Kachorwa · NGO co-founder" */
  subtitle?: string
  /** Display year or range, e.g. "2023" or "2022 – now"; '' when undated */
  year: string
  /** Sort key YYYYMM: larger = more recent; 0 when undated */
  sortDate: number
  categoryId: string
  emoji: string
  /** Two CSS colors for the generated cover gradient when there's no image */
  colors: [string, string]
  /** Path under /public; when absent a dreamy generated cover is drawn */
  cover?: string
  coverAlt?: string
  /** Focal point of the cover when it's cropped, as a CSS object-position (e.g. "50% 0%" keeps the top) */
  coverFocus?: string
  /** One-sentence summary for cards */
  summary: string
  /** What Nina did, e.g. "Founder", "Lead builder" */
  role?: string
  stats?: ProjectStat[]
  story: ProjectSection[]
  gallery?: ProjectImage[]
  /** YouTube videos (shown as a video strip; load the player only on click) */
  videos?: ProjectVideo[]
  links?: ProjectLink[]
  tags: string[]
  /** Pinned projects (the first site's big tiles; the sky doesn't use it) */
  featured?: boolean
  /** True while this is still placeholder copy */
  placeholder?: boolean
}

export type ChatQuestion = {
  id: string
  /** What the visitor taps */
  q: string
  /** Nina's reply, one chat bubble per string */
  a: string[]
  /** Optional place to offer after the answer: 'about' (About me), 'projects' (the Explore page) or 'contact' (the letter) */
  openApp?: string
  /** Optional project to offer opening (to read); wins over openApp */
  openProjectId?: string
  /** Label for that offer button */
  openLabel?: string
}

export type ChatScript = {
  /** Bubbles Nina sends when the chat opens */
  greeting: string[]
  questions: ChatQuestion[]
}

export type Track = {
  title: string
  artist: string
  /** Why Nina loves it — shown under the song while it's on */
  note?: string
  /** Link to the song (Spotify / Apple Music / YouTube) */
  url?: string
  /** Spotify track id: the song plays through Spotify's embed. Songs without one aren't listed */
  spotifyId?: string
  /** Cover image under /public (optional) */
  cover?: string
  colors: [string, string]
  placeholder?: boolean
}

export type Playlist = {
  name: string
  description: string
  /** Optional full playlist link */
  url?: string
  tracks: Track[]
}

export type ContactLink = {
  id: string
  label: string
  /** Shown under the label, e.g. "@nina" */
  handle: string
  href: string
  emoji: string
  placeholder?: boolean
}

/** "hello" in one language, for a place on the map */
export type Greeting = {
  /** The greeting in its own script, e.g. "你好" */
  text: string
  /** Latin-letter reading for non-Latin scripts, e.g. "nǐ hǎo" */
  romanized?: string
  /** Display name of the language, e.g. "Mandarin" */
  language: string
  /** BCP 47 tag for screen readers and fonts, e.g. "zh" (use it as the lang attribute) */
  lang: string
}

export type PlaceKind = 'home' | 'visited'

/** A place on Nina's travel map */
export type Place = {
  /** URL-safe id */
  id: string
  /** English display name, e.g. "Qingdao" */
  name: string
  /** Name in the local script, e.g. "青岛" (omit when it's the same as `name` or unsure) */
  local?: string
  /** BCP 47 tag of `local`; defaults to the first greeting's `lang` */
  localLang?: string
  /** Country for display, e.g. "China" */
  country: string
  /** ISO 3166-1 alpha-2 codes for flags and the country filter. The first one is the
   *  country the place counts towards; a border pin lists both sides, e.g. ['FR', 'DE'] */
  countryCodes: [string, ...string[]]
  kind: PlaceKind
  /** Latitude / longitude in degrees (north and east are positive) */
  lat: number
  lon: number
  /** True when lat/lon are a best estimate (a region-wide pin, or a village without a precise source) */
  approx?: boolean
  emoji?: string
  /** How people say hello there; the first is the main one (the German–French border has two) */
  greetings: [Greeting, ...Greeting[]]
  /** Projects that happened here (ids from projects.ts) */
  relatedProjects?: string[]
  /** A photo of this place, under /public (e.g. "media/sikao/g1.webp") */
  photo?: string
  photoAlt?: string
  /** Focal point of the photo when its card crops it, as a CSS object-position (e.g. "50% 75%") */
  photoFocus?: string
  /** Nina's own note about the place. Empty until she writes one */
  note?: string
  /** No flag on this place's tooltip and postcard (it still counts towards its country) */
  noFlag?: boolean
}

/** A country on the globe (for the flags and the stats) */
export type PlaceCountryInfo = {
  /** ISO 3166-1 alpha-2, e.g. "KR" */
  code: string
  /** Short display name, e.g. "South Korea" */
  name: string
  /** Its name in its own language, e.g. "한국" */
  local?: string
  /** BCP 47 tag of `local` */
  lang?: string
  continent?: string
}

export type PlaceCountry = PlaceCountryInfo & {
  /** Flag emoji, e.g. "🇰🇷" */
  flag: string
  /** Its places, including border pins that touch it */
  places: Place[]
}
