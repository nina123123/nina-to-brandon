import { chapters, endNote } from '../../content/chapters'
import { links } from '../../content/links'
import { profile } from '../../content/profile'
import { toggleLike, useLike } from '../../lib/likes'
import { useStats } from '../../lib/stats'
import { playSound } from '../../lib/sound'
import { fx, sky } from '../stage'
import { openRoute } from '../site'

/*
 * The last page: one line over the sea, a heart to leave, and where else to
 * find Nina.
 */

const LINE = chapters.find((c) => c.id === 'end')?.line ?? ''

export function End() {
  const liked = useLike((s) => s.liked)
  const note = useLike((s) => s.note)
  const likes = useStats((s) => s.likes)

  const like = (e: React.MouseEvent<HTMLButtonElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    if (!liked) {
      fx()?.sparkle(b.left + 12, b.top + b.height / 2, '#ff4f7b', 18)
      sky()?.kick(1)
      playSound('pop')
    }
    void toggleLike()
  }

  return (
    <div className="end">
      <p className="end__line">{LINE}</p>
      <p className="end__from">{endNote}</p>
      <button type="button" className="love" onClick={like} aria-pressed={liked} aria-label={liked ? 'Take your like back' : 'Like this site'}>
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
          <path d="M12 20.500s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.700c0 5.600-7.500 10.200-7.500 10.200z" fill={liked ? '#ff4f7b' : 'none'} stroke={liked ? '#ff4f7b' : 'currentColor'} strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        <span>{likes === null ? (liked ? 'Liked' : 'Like') : `${likes} ${likes === 1 ? 'like' : 'likes'}`}</span>
      </button>
      {note && (
        <p className="end__say" role="status">
          {note}
        </p>
      )}
      <nav className="end__links" aria-label="Elsewhere">
        {links.map((l) => (
          <a key={l.id} href={l.href} target="_blank" rel="noreferrer">
            {l.label}
          </a>
        ))}
        <button type="button" onClick={() => openRoute({ kind: 'letter' })}>
          Letter
        </button>
        <button type="button" onClick={() => openRoute({ kind: 'privacy' })}>
          Privacy
        </button>
      </nav>
      <p className="credit">
        {profile.fullName} · the sky is after{' '}
        <a href="https://aura.my/brandon" target="_blank" rel="noreferrer">
          Brandon’s
        </a>
      </p>
    </div>
  )
}
