import type { Playlist } from './types'

/*
 * ✏️ Nina — the songs on the Listen page. Every song plays for real through Spotify: add the
 * Spotify track id (the part after /track/ in a share link, Share → Copy Song
 * Link) and the page plays it, and it keeps playing while visitors
 * scroll on. Visitors logged into Spotify hear the full song, everyone else a 30s
 * preview. Add a `note` to say why you love a song (shown under it while it's on).
 */

const spotify = (id: string) => `https://open.spotify.com/track/${id}`

export const playlist: Playlist = {
  name: "nina's playlist",
  description: 'songs i love 🎧',
  tracks: [
    {
      title: 'Blueming (블루밍)',
      artist: 'IU',
      spotifyId: '4Dr2hJ3EnVh2Aaot6fRwDO',
      url: spotify('4Dr2hJ3EnVh2Aaot6fRwDO'),
      colors: ['#b5d6ff', '#e9e1ff'],
    },
    {
      title: 'Chocolate (초콜릿)',
      artist: 'BOL4',
      spotifyId: '61WC79CvmOyqAWQA9OIhUu',
      url: spotify('61WC79CvmOyqAWQA9OIhUu'),
      colors: ['#ffcbb3', '#8a5a4a'],
    },
    {
      title: 'Fix Me (고쳐주세요)',
      artist: 'BOL4',
      spotifyId: '6bSkF997fC5HQz6BuEZkXV',
      url: spotify('6bSkF997fC5HQz6BuEZkXV'),
      colors: ['#ff8475', '#fff1bd'],
    },
    {
      title: 'Stars over me (별 보러 갈래?)',
      artist: 'BOL4',
      spotifyId: '317rmVXSLB2kp1uxSMGVMi',
      url: spotify('317rmVXSLB2kp1uxSMGVMi'),
      colors: ['#c9b8ff', '#2a2f5e'],
    },
  ],
}
