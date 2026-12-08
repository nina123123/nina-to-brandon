import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'

export type Mood = 'sunrise' | 'sunset' | 'night'
export const MOODS: Mood[] = ['sunrise', 'sunset', 'night']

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
  /** UI sound effects (WebAudio synth). On by default; plays only after the visitor's first tap/click. */
  sound: boolean
  /** Sparkle trail behind the cursor */
  sparkles: boolean
  /** Party mode easter egg (rainbow wallpaper + confetti) */
  party: boolean
  /** Boot screen finished for this page load */
  booted: boolean
  /** Has seen the boot screen before (persisted → shorter boot next time) */
  seenBoot: boolean
  /** Ids of discovered easter eggs (persisted) */
  secrets: string[]
  setMood: (m: Mood) => void
  cycleMood: () => void
  toggleSound: () => void
  toggleSparkles: () => void
  setParty: (on: boolean) => void
  setBooted: () => void
  /** Record a secret; returns true when it's newly found */
  findSecret: (id: string) => boolean
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set, get) => ({
      mood: 'sunrise',
      sound: true,
      sparkles: true,
      party: false,
      booted: false,
      seenBoot: false,
      secrets: [],
      setMood: (mood) => set({ mood }),
      cycleMood: () => {
        const i = MOODS.indexOf(get().mood)
        set({ mood: MOODS[(i + 1) % MOODS.length] })
      },
      toggleSound: () => set((s) => ({ sound: !s.sound })),
      toggleSparkles: () => set((s) => ({ sparkles: !s.sparkles })),
      setParty: (party) => set({ party }),
      setBooted: () => set({ booted: true, seenBoot: true }),
      findSecret: (id) => {
        if (get().secrets.includes(id)) return false
        set((s) => ({ secrets: [...s.secrets, id] }))
        return true
      },
    }),
    {
      name: 'ninaos-settings',
      version: 2,
      // v2: sound effects became on by default, so returning visitors get them too
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<SettingsStore>
        return version < 2 ? { ...state, sound: true } : state
      },
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({
        mood: s.mood,
        sound: s.sound,
        sparkles: s.sparkles,
        seenBoot: s.seenBoot,
        secrets: s.secrets,
      }),
    },
  ),
)
