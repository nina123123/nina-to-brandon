/*
 * The "deleted" files in NinaOS's Trash. Pure UI jokes: generic and playful,
 * nothing here is a fact about Nina.
 */

export type TrashKind = 'sketch' | 'doc' | 'image' | 'text' | 'secret' | 'folder' | 'zip' | 'audio' | 'pdf' | 'locked'

export type TrashFile = {
  id: string
  name: string
  /** file-type badge on the icon */
  ext: string
  kind: TrashKind
  emoji: string
  /** icon gradient (raw palette, fixed illustration colors) */
  colors: [string, string]
  size: string
  deleted: string
  /** the joke under the "corrupted by vibes" preview */
  caption: string
}

export const TRASH_FILES: TrashFile[] = [
  {
    id: 'bad-idea',
    name: 'bad_idea_v1.sketch',
    ext: 'SKETCH',
    kind: 'sketch',
    emoji: '💡',
    colors: ['#fff4c7', '#ffd96a'],
    size: '2.3 MB',
    deleted: 'deleted right before v2',
    caption: 'every good idea starts life as a bad_idea_v1.',
  },
  {
    id: 'essay',
    name: 'essay_draft_final_FINAL_v7.docx',
    ext: 'DOCX',
    kind: 'doc',
    emoji: '📝',
    colors: ['#d8eaff', '#b5d6ff'],
    size: '48 KB',
    deleted: 'deleted at 11:58 pm',
    caption: 'spoiler: v8 was the real final. probably.',
  },
  {
    id: 'screenshot',
    name: 'screenshot_of_a_screenshot.png',
    ext: 'PNG',
    kind: 'image',
    emoji: '🖼️',
    colors: ['#ffe1d2', '#ffb08f'],
    size: '8.1 MB',
    deleted: 'deleted (and screenshotted)',
    caption: 'resolution: emotionally low.',
  },
  {
    id: '3am',
    name: '3am_thoughts.txt',
    ext: 'TXT',
    kind: 'text',
    emoji: '🌙',
    colors: ['#e9e1ff', '#bba6ff'],
    size: '3 KB',
    deleted: 'deleted at 3:07 am',
    caption: 'too profound to be read in daylight.',
  },
  {
    id: 'secret',
    name: 'secret.txt',
    ext: 'TXT',
    kind: 'secret',
    emoji: '🤫',
    colors: ['#ffd6e7', '#ffb3d1'],
    size: '1 KB',
    deleted: 'deleted on purpose (?)',
    caption: '',
  },
  {
    id: 'folder',
    name: 'untitled folder (4)',
    ext: '',
    kind: 'folder',
    emoji: '📁',
    colors: ['#d6c8ff', '#ffcbb3'],
    size: '4 folders',
    deleted: 'deleted, recursively',
    caption: "it's untitled folders all the way down.",
  },
  {
    id: 'node-modules',
    name: 'node_modules.zip',
    ext: 'ZIP',
    kind: 'zip',
    emoji: '📦',
    colors: ['#d4f4e6', '#7fd8b2'],
    size: '∞ GB',
    deleted: 'deleted for the planet',
    caption: 'this archive has its own gravity. do not unzip.',
  },
  {
    id: 'earworm',
    name: 'earworm_on_loop.mp3',
    ext: 'MP3',
    kind: 'audio',
    emoji: '🎧',
    colors: ['#ffd6e7', '#d6c8ff'],
    size: '3:14 × ∞',
    deleted: 'deleted for everyone’s sanity',
    caption: 'warning: may get stuck in your head.',
  },
  {
    id: 'passwords',
    name: 'passwords.txt',
    ext: 'TXT',
    kind: 'locked',
    emoji: '🔐',
    colors: ['#fff4c7', '#ffcbb3'],
    size: '12 B',
    deleted: 'deleted for security reasons',
    caption: 'nice try 👀',
  },
  {
    id: 'homework',
    name: 'homework_(do_not_open).pdf',
    ext: 'PDF',
    kind: 'pdf',
    emoji: '📚',
    colors: ['#ffc9c1', '#ffa196'],
    size: '1 page of 40',
    deleted: 'deleted at 7:59 am',
    caption: 'the wifi ate this one. allegedly.',
  },
]
