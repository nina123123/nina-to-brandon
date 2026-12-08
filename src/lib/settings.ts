import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'

/*
 * The one thing a visitor can set: whether the site makes sounds (the note in
 * the top corner). It is remembered in this browser.
 *
 * `mood` is here for the games, which were made for a site with three colour
 * moods and still ask which one is on. This site is always night.
 */

export type Mood = 'night'

/** localStorage that never throws (private mode, blocked storage, previews). */
const safeStorage: StateStorage = {
  getItem(name) {
    try {
      return window.localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem(name, value) {
    try {
      window.localStorage.setItem(name, value)
    } catch {
      /* ignore */
    }
  },
  removeItem(name) {
    try {
      window.localStorage.removeItem(name)
    } catch {
      /* ignore */
    }
  },
}

type SettingsStore = {
  mood: Mood
  /** Sound effects (a WebAudio synth, lib/sound.ts). On by default; nothing plays before the visitor's first tap or click. */
  sound: boolean
}

export const useSettings = create<SettingsStore>()(
  persist(
    (): SettingsStore => ({
      mood: 'night',
      sound: true,
    }),
    {
      name: 'nina-sky-settings',
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ sound: s.sound }),
    },
  ),
)
