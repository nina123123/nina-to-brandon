import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from 'react'
import { lastName, postScore, PostError, type Game } from '../../lib/arcade'
import { cleanName, finalName, NAME_MAX, nameProblem } from '../../lib/names'
import { useStats } from '../../lib/stats'
import { playSound } from '../../lib/sound'
import './arcade.css'

/*
 * Putting a round on its game's board, at the end of a Hoops or Flags round:
 * the name field and its button, then where the score landed. It
 * lives on the time's-up card, so a new round (which takes the card away) also
 * drops a post that's still on its way: it can't land on the next round.
 */

type Post = { state: 'idle' | 'posting' | 'posted' | 'error'; message: string; rank: number; name: string }
const IDLE: Post = { state: 'idle', message: '', rank: 0, name: '' }

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

type Props = {
  game: Game
  score: number
  /** the round's id from startRound (null: it can't join the world board) */
  run: Promise<string | null> | null
  /** the desk widgets' smaller look and shorter help */
  compact?: boolean
  /** its name field, for the game to focus when the round ends */
  inputRef: RefObject<HTMLInputElement | null>
  /** it went on the board (its id): the app's board highlights it */
  onPosted?: (id: string) => void
  /** said in the game's live region */
  onSay: (text: string) => void
  /** once it's posted the form makes way: focus goes here instead (the play-again button) */
  onDone: () => void
}

export function ScorePost({ game, score, run, compact = false, inputRef, onPosted, onSay, onDone }: Props) {
  const ids = useId()
  // rounds go on the world's board while the site is connected
  const world = useStats((s) => s.status !== 'off')
  const [name, setName] = useState(() => lastName(game))
  const [post, setPost] = useState<Post>(IDLE)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (post.state === 'posting' || post.state === 'posted') return
    const final = finalName(name)
    const problem = nameProblem(final)
    if (problem) {
      setPost({ ...IDLE, state: 'error', message: problem })
      return
    }
    setName(final)
    setPost({ ...IDLE, state: 'posting' })
    try {
      const id = run ? await run : null
      if (!alive.current) return
      const done = await postScore(game, id, final, score)
      if (!alive.current) return
      setPost({ state: 'posted', message: '', rank: done.rank, name: final })
      onPosted?.(done.id)
      onSay(world ? `You're ${ordinal(done.rank)} in the world, ${final}!` : `${ordinal(done.rank)} on this device, ${final}!`)
      playSound('secret')
      requestAnimationFrame(onDone)
    } catch (err) {
      if (!alive.current) return
      setPost({ ...IDLE, state: 'error', message: err instanceof PostError ? err.message : 'that didn’t work. try again?' })
      inputRef.current?.focus({ preventScroll: true })
    }
  }

  if (post.state === 'posted')
    return (
      <p className="hpost__posted" data-compact={compact || undefined}>
        {world ? `you’re ${ordinal(post.rank)} in the world, ` : `${ordinal(post.rank)} on this device, `}
        <span className="hpost__who">{post.name}</span>!{' '}
        <span aria-hidden="true">{post.rank <= 3 ? '🏆' : '🎉'}</span>
      </p>
    )

  return (
    <form className="hpost" data-compact={compact || undefined} onSubmit={submit} noValidate>
      <label className="hpost__label" htmlFor={`${ids}-name`}>
        {world ? 'put your name on the world board' : 'put your name on the board'}
      </label>
      <div className="hpost__row">
        <input
          ref={inputRef}
          id={`${ids}-name`}
          className="hpost__name"
          value={name}
          onChange={(e) => {
            setName(cleanName(e.target.value))
            if (post.state === 'error') setPost(IDLE)
          }}
          placeholder="your name"
          // (counted again in characters as you type: cleanName)
          maxLength={NAME_MAX * 2}
          autoComplete="nickname"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="send"
          aria-describedby={`${ids}-help`}
          aria-invalid={post.state === 'error' || undefined}
          readOnly={post.state === 'posting'}
        />
        <button
          type="submit"
          className="btn btn--accent hpost__send"
          disabled={!name.trim()}
          aria-disabled={post.state === 'posting' || undefined}
        >
          {post.state === 'posting' ? 'posting…' : 'post'}
        </button>
      </div>
      <p id={`${ids}-help`} className="hpost__help">
        {post.state === 'error' ? (
          <span role="alert">{post.message}</span>
        ) : world ? (
          compact ? (
            'a name or nickname. everyone can see it.'
          ) : (
            'a name or nickname. everyone who visits can see it.'
          )
        ) : (
          'a name or nickname.'
        )}
      </p>
    </form>
  )
}
