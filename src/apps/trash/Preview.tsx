import { motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { CoverArt } from '../../components/CoverArt'
import { useBackDismiss } from '../../lib/useBackDismiss'
import { hintOf, SECRETS } from '../../os/secrets'
import { useSettings } from '../../os/settings'
import { playSound } from '../../os/sound'
import { useMedia } from '../../os/useMedia'
import { FileIcon } from './FileIcon'
import type { TrashFile } from './files'

/*
 * Quick Look for a trashed file: secret.txt shows the secrets tracker,
 * everything else is lovingly "corrupted by vibes".
 */

const REPAIRS = [
  'repairing… nope. the vibes are load-bearing.',
  'still vibes. it’s vibes all the way through.',
  'okay, this file is just like this now. we love it anyway.',
]

export function Preview({ file, onClose: onCloseProp, reduced }: { file: TrashFile; onClose: () => void; reduced: boolean }) {
  // phone back closes the preview (not the Trash sheet); × / Esc / scrim drop that history entry
  const onClose = useBackDismiss(onCloseProp)
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab') return
    // keep focus inside the preview
    const items = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex="0"]')
    if (!items?.length) return
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const fade = { duration: 0.16 }
  return (
    <div className="trash__overlay">
      <motion.div
        className="trash__scrim"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={fade}
      />
      <motion.div
        ref={dialogRef}
        className="trash__preview"
        data-kind={file.kind}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.94 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
        transition={reduced ? fade : { type: 'spring', stiffness: 420, damping: 32 }}
      >
        <header className="trash__phead">
          <FileIcon file={file} size={30} />
          <h2 id={titleId} className="trash__pname">
            {file.name}
          </h2>
          <button ref={closeRef} type="button" className="trash__pclose" onClick={onClose} aria-label="Close preview">
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>
        <div className="trash__pbody">{file.kind === 'secret' ? <SecretNote /> : <Corrupted file={file} />}</div>
      </motion.div>
    </div>
  )
}

/* ── secret.txt ───────────────────────────────────────────────── */

function SecretNote() {
  const secrets = useSettings((s) => s.secrets)
  // touch screens find two secrets differently (no keyboard outside text boxes)
  const touch = useMedia('(hover: none), (pointer: coarse)')
  const found = SECRETS.filter((s) => secrets.includes(s.id))
  const n = found.length
  const all = n === SECRETS.length

  return (
    <div className="trash__paper">
      <p className="hand trash__found">you found it ✨</p>
      <p className="trash__lead">
        there are {SECRETS.length} secrets hidden in NinaOS. you&rsquo;ve found <strong>{n}</strong>.
      </p>

      {/* a little dot per secret, linked as they're found: connect the dots 🔗 */}
      <div className="trash__chain" aria-hidden="true">
        {SECRETS.map((s, i) => {
          const on = secrets.includes(s.id)
          const nextOn = i < SECRETS.length - 1 && on && secrets.includes(SECRETS[i + 1].id)
          return (
            <span key={s.id} className="trash__link" data-on={on || undefined} data-linked={nextOn || undefined}>
              <span className="trash__node" />
            </span>
          )
        })}
      </div>

      <ul className="trash__secrets">
        {SECRETS.map((s) => {
          const on = secrets.includes(s.id)
          return (
            <li key={s.id} className="trash__secret" data-found={on || undefined}>
              <span className="trash__mark" aria-hidden="true">
                {on ? (
                  <svg viewBox="0 0 16 16" width="12" height="12">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                ) : (
                  '?'
                )}
              </span>
              {on ? (
                <span className="trash__sname">
                  <span className="sr-only">found: </span>
                  {s.name}
                </span>
              ) : (
                <span className="trash__hint">
                  <span className="sr-only">not found yet, hint: </span>
                  {hintOf(s, touch)}
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <p className="trash__ps hand">{all ? 'all of them! you’re officially a NinaOS legend 🏆' : 'p.s. the hints are free, the glory is yours'}</p>
    </div>
  )
}

/* ── everything else: corrupted by vibes ─────────────────────── */

function Corrupted({ file }: { file: TrashFile }) {
  const [tries, setTries] = useState(0)
  const repair = () => {
    playSound('error')
    setTries((t) => t + 1)
  }

  return (
    <div className="trash__corrupt">
      <div className="trash__screen" data-kind={file.kind}>
        <Visual file={file} />
        <span key={tries} className="trash__stamp">
          corrupted by vibes ✨
        </span>
      </div>
      <p className="trash__caption">{file.caption}</p>
      <p className="trash__meta">
        {file.size} · {file.deleted}
      </p>
      <div className="trash__pactions">
        <button type="button" className="btn trash__repair" onClick={repair}>
          <span aria-hidden="true">🪄</span> try to repair
        </button>
        <p className="trash__repairmsg" role="status">
          {tries > 0 ? REPAIRS[Math.min(tries - 1, REPAIRS.length - 1)] : ''}
        </p>
      </div>
    </div>
  )
}

const WAVE = Array.from({ length: 34 }, (_, i) => 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.45)))

function Visual({ file }: { file: TrashFile }) {
  switch (file.kind) {
    case 'sketch':
      return (
        <svg className="tv tv--sketch" viewBox="0 0 200 120" aria-hidden="true">
          <path className="tv__ink" d="M100 22c-17 0-28 12-28 26 0 11 7 17 11 23 3 5 3 9 3 12h28c0-3 0-7 3-12 4-6 11-12 11-23 0-14-11-26-28-26z" />
          <path className="tv__ink" d="M88 90h24M90 98h20M94 106h12" />
          <path className="tv__scribble" d="M60 40c18-14 26 22 46 6s30 18 44 4M58 74c22-10 30 14 52 2s28 12 42-2" />
          <path className="tv__ray" d="M100 8v6M64 20l5 5M136 20l-5 5M52 48h7M141 48h7" />
        </svg>
      )
    case 'doc':
      return (
        <div className="tv tv--doc" aria-hidden="true">
          <span className="tv__doctitle">essay_final_FINAL</span>
          {[92, 100, 84, 96, 70, 98, 88, 60].map((w, i) => (
            <span key={i} className="tv__line" data-struck={i % 3 === 1 || undefined} style={{ width: `${w}%` }} />
          ))}
        </div>
      )
    case 'image':
      return (
        <div className="tv tv--image" aria-hidden="true">
          <div className="tv__frame">
            <div className="tv__frame">
              <div className="tv__frame">
                <div className="tv__frame">
                  <div className="tv__frame tv__frame--last">
                    <CoverArt colors={file.colors} emoji="🖼️" seed="screenshot" variant="plain" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )
    case 'text':
      return (
        <div className="tv tv--text" aria-hidden="true">
          <p className="tv__blurry">
            what if the moon is just
            <br />
            the sky&rsquo;s night mood. and stars are
            <br />
            tiny notifications nobody
            <br />
            ever dismissed…
          </p>
          <span className="tv__sunrise">unreadable after sunrise ☀️</span>
        </div>
      )
    case 'folder':
      return (
        <div className="tv tv--folder" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="tv__mini" style={{ '--i': i } as CSSProperties}>
              <FileIcon file={{ ...file, emoji: i === 3 ? '❓' : '📁' }} size={64 - i * 12} />
            </span>
          ))}
        </div>
      )
    case 'zip':
      return (
        <div className="tv tv--zip" aria-hidden="true">
          <span className="tv__zipicon">📦</span>
          <span className="tv__bar">
            <span className="tv__fill" />
          </span>
          <span className="tv__zipmsg">unzipping… 99% (since forever)</span>
        </div>
      )
    case 'audio':
      return (
        <div className="tv tv--audio" aria-hidden="true">
          <span className="tv__play">▶</span>
          <span className="tv__wave">
            {WAVE.map((h, i) => (
              <span key={i} style={{ transform: `scaleY(${h.toFixed(2)})` }} />
            ))}
          </span>
          <span className="tv__time">3:14 / ∞</span>
        </div>
      )
    case 'locked':
      return (
        <div className="tv tv--locked" aria-hidden="true">
          <span className="tv__lock">🔐</span>
          <span className="tv__field">••••••••••</span>
          <span className="tv__lockhint">hint: it&rsquo;s not &ldquo;password123&rdquo;</span>
        </div>
      )
    case 'pdf':
    default:
      return (
        <div className="tv tv--pdf" aria-hidden="true">
          <span className="tv__page">
            <span className="tv__pagenum">page 1 of 40</span>
            <span className="tv__line" style={{ width: '86%' }} />
            <span className="tv__line" style={{ width: '64%' }} />
            <span className="tv__torn" />
          </span>
        </div>
      )
  }
}
