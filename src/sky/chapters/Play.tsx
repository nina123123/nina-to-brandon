import { FlagFan } from '../../games/flags/FlagFan'
import { HoopArt } from '../../games/hoops/HoopArt'
import { launcherLabel, useHeadline, type Game, type Headline } from '../../lib/arcade'
import { playSound } from '../../lib/sound'
import { markGot, openRoute } from '../site'

/*
 * Play: the two games Nina made, as boxes on a wooden shelf, with the high
 * score on a note stuck beside each. A box opens its game.
 */

const GAMES: { id: Game; title: string; says: string }[] = [
  { id: 'hoops', title: 'Hoops', says: 'Swipe the ball into the hoop. Three misses and you’re out.' },
  { id: 'flags', title: 'Flags', says: 'Sixty seconds. How many flags can you name?' },
]

const scoreLine = (h: Headline) => (h.kind === 'world' ? `${h.score} · ${h.name}` : h.kind === 'mine' ? `${h.score} · you` : 'no score yet')

function Box({ game }: { game: (typeof GAMES)[number] }) {
  const h = useHeadline(game.id)
  const open = () => {
    markGot('play')
    playSound('open')
    openRoute({ kind: 'game', id: game.id })
  }
  return (
    <li className="game" data-game={game.id}>
      <button type="button" className="game__box" onClick={open} aria-label={launcherLabel(game.id, h)}>
        <span className="game__art">{game.id === 'hoops' ? <HoopArt className="game__hoop" /> : <FlagFan className="game__fan" />}</span>
        <span className="game__title">{game.title}</span>
        <span className="game__says">{game.says}</span>
        <span className="game__go">Play →</span>
      </button>
      <p className="game__note" aria-hidden="true">
        <span>{h.kind === 'world' ? 'high score' : h.kind === 'mine' ? 'your best' : 'be the first'}</span>
        <b>{scoreLine(h)}</b>
      </p>
    </li>
  )
}

export function Play() {
  return (
    <div className="stage">
      <div className="arcade">
        <ul className="arcade__row">
          {GAMES.map((g) => (
            <Box key={g.id} game={g} />
          ))}
        </ul>
        <div className="shelf__board" aria-hidden="true" />
      </div>
    </div>
  )
}
