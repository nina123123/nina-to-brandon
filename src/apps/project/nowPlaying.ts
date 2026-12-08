import { create } from 'zustand'

/*
 * The one project video that may play at a time, across every project window
 * and sheet. `owner` is `${windowId}::${youtubeId}`; a Videos strip shows its
 * player only while it owns the slot, so starting a video anywhere stops the
 * one playing elsewhere. `stop` only clears the slot for its current owner.
 */

type NowPlaying = {
  owner: string | null
  play: (owner: string) => void
  stop: (owner: string) => void
}

export const useNowPlaying = create<NowPlaying>((set, get) => ({
  owner: null,
  play: (owner) => set({ owner }),
  stop: (owner) => {
    if (get().owner === owner) set({ owner: null })
  },
}))
