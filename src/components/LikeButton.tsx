import { motion } from 'motion/react'
import { useState } from 'react'
import { toggleLike, useLike } from '../lib/likes'
import { useStats } from '../lib/stats'
import { playSound } from '../os/sound'
import { useReducedMotion } from '../os/useMedia'
import './LikeButton.css'

/*
 * The like button ♥. One like per browser; the number is the site's total,
 * which shows once the site is connected to Supabase (lib/likes.ts,
 * lib/stats.ts). Until then there's no number at all, never a made-up one.
 * Two looks: 'bar' (the desktop menu bar, always on top) and 'widget' (a phone
 * home-screen widget). They share one state, so liking in one fills every heart.
 */

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
/** 1,234 · 12.3K */
const formatLikes = (n: number) => (n < 10_000 ? n.toLocaleString('en') : compact.format(n))

const HEART = 'M12 20.6C5.6 16.1 2.4 12.6 2.4 8.6 2.4 5.6 4.7 3.4 7.5 3.4c1.9 0 3.5 1 4.5 2.6 1-1.6 2.6-2.6 4.5-2.6 2.8 0 5.1 2.2 5.1 5.2 0 4-3.2 7.5-9.6 12Z'

function HeartGlyph({ size }: { size: number }) {
  return (
    <svg className="like__heart" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={HEART} />
    </svg>
  )
}

const BITS = [-150, -115, -80, -45, -10, 25].map((deg) => (deg * Math.PI) / 180)

/** Little hearts flying off a fresh like */
function Burst({ size }: { size: number }) {
  const d = size * 1.5
  return (
    <span className="like__burst" aria-hidden="true">
      {BITS.map((a, i) => (
        <motion.svg
          key={i}
          className="like__bit"
          viewBox="0 0 24 24"
          width={size * 0.5}
          height={size * 0.5}
          initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
          animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, scale: 1, opacity: 0 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1], delay: i * 0.02 }}
        >
          <path d={HEART} />
        </motion.svg>
      ))}
    </span>
  )
}

type Props = { variant: 'bar' | 'widget'; className?: string }

export function LikeButton({ variant, className = '' }: Props) {
  const liked = useLike((s) => s.liked)
  const busy = useLike((s) => s.busy)
  const note = useLike((s) => s.note)
  const likes = useStats((s) => s.likes)
  const reduced = useReducedMotion()
  // bumps on every fresh like: replays the pop and the burst
  const [pops, setPops] = useState(0)
  const [said, setSaid] = useState('')

  const press = () => {
    if (busy) return
    if (!liked) {
      setPops((n) => n + 1)
      playSound('pop')
      setSaid('Thank you for the like!')
    } else setSaid('Like taken back.')
    void toggleLike()
  }

  const count = likes !== null ? formatLikes(likes) : null
  const label = `Like this site${likes !== null ? `, ${likes} ${likes === 1 ? 'like' : 'likes'} so far` : ''}`
  const size = variant === 'widget' ? 44 : 19
  const heart = (
    <span className="like__icon">
      <motion.span
        key={`pop-${pops}`}
        className="like__pop"
        initial={pops && !reduced ? { scale: 0.55 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 11 }}
      >
        <HeartGlyph size={size} />
      </motion.span>
      {pops && !reduced ? <Burst key={`burst-${pops}`} size={size} /> : null}
    </span>
  )
  // (beside the button, not in it: a button's insides aren't read out as their own roles)
  const status = (
    <span className="sr-only" role="status">
      {note || said}
    </span>
  )

  if (variant === 'widget') {
    return (
      <>
        <button
          type="button"
          className={`mwidget like like--widget glass ${className}`}
          aria-pressed={liked}
          aria-label={label}
          data-busy={busy || undefined}
          onClick={press}
        >
          <span className="mwidget__kicker kicker" aria-hidden="true">
            {count !== null ? 'likes' : 'like it?'}
          </span>
          {heart}
          {count !== null ? (
            <span className="like__num" aria-hidden="true">
              {count}
            </span>
          ) : null}
          <span className="like__cap" aria-hidden="true">
            {note || (liked ? 'thank you! 💕' : count !== null ? 'tap ♥ to add yours' : 'tap the heart if you like my little os')}
          </span>
        </button>
        {status}
      </>
    )
  }

  return (
    <>
      <button
        type="button"
        className={`like like--${variant} ${className}`}
        aria-pressed={liked}
        aria-label={label}
        title={note || (liked ? 'you liked NinaOS ♥ (click to take it back)' : 'like NinaOS')}
        data-busy={busy || undefined}
        onClick={press}
      >
        {heart}
        <span className="like__text" aria-hidden="true">
          {count ?? (liked ? 'liked' : 'like')}
        </span>
      </button>
      {status}
    </>
  )
}
