import { launcherLabel, useHeadline, type Game } from '../../lib/arcade'
import { rectOf } from '../../os/anchors'
import { preloadApp } from '../../os/preload'
import { useWindows } from '../../os/store'
import './deskarcade.css'

/*
 * Nina's arcade on a desktop too short for the widget with the games in it
 * (DeskArcade): a small card with a button for each game, with its high score,
 * that opens it in its window (slot MINI in deskDecor.ts, loaded lazily by
 * DecorLayer).
 */

const GAMES: { id: Game; title: string; icon: string }[] = [
  { id: 'hoops', title: 'hoops', icon: '🏀' },
  { id: 'flags', title: 'flags', icon: '🌍' },
]

function GameButton({ game, title, icon }: { game: Game; title: string; icon: string }) {
  const h = useHeadline(game)
  return (
    <button
      type="button"
      className="darcade-mini__game"
      aria-label={launcherLabel(game, h)}
      onClick={(e) => useWindows.getState().open(game, { origin: rectOf(e.currentTarget) ?? undefined })}
      onPointerEnter={() => preloadApp(game)}
      onFocus={() => preloadApp(game)}
    >
      <span className="darcade-mini__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="darcade-mini__text" aria-hidden="true">
        <span className="darcade-mini__title">{title}</span>
        <span className="darcade-mini__score">
          {h.kind === 'world' ? (
            <>
              🏆 <b>{h.score}</b> {h.name}
            </>
          ) : h.kind === 'mine' ? (
            <>
              best <b>{h.score}</b>
            </>
          ) : (
            'play ↗'
          )}
        </span>
      </span>
    </button>
  )
}

export default function DeskArcadeMini() {
  return (
    <section className="darcade-mini" aria-label="Nina’s arcade">
      <p className="kicker darcade-mini__kicker" aria-hidden="true">
        nina’s arcade
      </p>
      <div className="darcade-mini__games">
        {GAMES.map((g) => (
          <GameButton key={g.id} game={g.id} title={g.title} icon={g.icon} />
        ))}
      </div>
    </section>
  )
}
