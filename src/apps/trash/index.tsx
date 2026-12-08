import { AnimatePresence } from 'motion/react'
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { AppIcon } from '../../components/AppIcon'
import { notify } from '../../os/notify'
import { discover } from '../../os/secrets'
import { playSound } from '../../os/sound'
import type { AppProps } from '../../os/types'
import { useReducedMotion } from '../../os/useMedia'
import { FileIcon } from './FileIcon'
import { TRASH_FILES } from './files'
import { Preview } from './Preview'
import './trash.css'

/*
 * Trash: a dreamy little file browser of "deleted" things.
 *  - click selects, double-click / Enter / Space opens (tap opens on touch)
 *  - arrow keys, Home and End move through the grid (roving tabindex)
 *  - secret.txt reveals the secrets tracker and counts as a secret itself
 *  - "Empty Trash" refuses, adorably
 */

/** allow long snake_case names to wrap at underscores */
const soft = (name: string) => name.replace(/([_.(])/g, '​$1')

export default function TrashApp({ isMobile }: AppProps) {
  const files = TRASH_FILES
  const [selected, setSelected] = useState(0)
  const [openId, setOpenId] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const canRef = useRef<HTMLSpanElement>(null)
  const pointerType = useRef('mouse')
  const reduced = useReducedMotion()
  const howtoId = useId()
  const openFile = files.find((f) => f.id === openId) ?? null

  const options = () => Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])

  const focusItem = (i: number) => {
    const next = Math.max(0, Math.min(files.length - 1, i))
    setSelected(next)
    options()[next]?.focus()
  }

  const open = (i: number) => {
    const f = files[i]
    setSelected(i)
    setOpenId(f.id)
    playSound('pop')
    if (f.kind === 'secret') discover('trash')
  }

  const close = () => {
    setOpenId(null)
    requestAnimationFrame(() => options()[selected]?.focus({ preventScroll: true }))
  }

  const onListKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const els = options()
    if (!els.length) return
    // columns = how many tiles share the first row
    const top = els[0].offsetTop
    const cols = Math.max(1, els.filter((el) => el.offsetTop === top).length)
    let next: number | null = null
    switch (e.key) {
      case 'ArrowRight':
        next = selected + 1
        break
      case 'ArrowLeft':
        next = selected - 1
        break
      case 'ArrowDown':
        next = selected + cols
        break
      case 'ArrowUp':
        next = selected - cols
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = files.length - 1
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        open(selected)
        return
      default:
        return
    }
    e.preventDefault()
    if (next >= 0 && next < files.length) focusItem(next)
  }

  const emptyTrash = () => {
    playSound('error')
    notify({ id: 'trash-empty', icon: '🗑️', title: "trash can't be emptied", body: 'nina never throws anything away 🫶' })
    if (reduced) return
    canRef.current?.animate(
      [
        { transform: 'rotate(0)' },
        { transform: 'rotate(-14deg) scale(1.06)' },
        { transform: 'rotate(10deg)' },
        { transform: 'rotate(-6deg)' },
        { transform: 'rotate(0)' },
      ],
      { duration: 620, easing: 'ease-out' },
    )
    options().forEach((el, i) => {
      el.animate(
        [
          { transform: 'none' },
          { transform: 'translateY(-6px) rotate(-7deg)' },
          { transform: 'translateY(0) rotate(6deg)' },
          { transform: 'translateY(-2px) rotate(-4deg)' },
          { transform: 'rotate(2deg)' },
          { transform: 'none' },
        ],
        { duration: 720, delay: i * 40, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
      )
    })
  }

  const sel = files[selected]

  return (
    <div className="trash" data-mobile={isMobile || undefined}>
      <header className="trash__bar">
        <span ref={canRef} className="trash__can">
          <AppIcon appId="trash" size={isMobile ? 40 : 44} />
        </span>
        <div className="trash__heading">
          <p className="trash__count">
            {files.length} items <span aria-hidden="true">·</span> 0 bytes of regret
          </p>
          <p className="trash__note hand">definitely nothing interesting in here</p>
        </div>
        <button type="button" className="btn trash__empty" onClick={emptyTrash} aria-label="Empty Trash">
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
            <path d="M4 6h12M8 6V4.5h4V6M5.5 6l.8 9.2a1.5 1.5 0 0 0 1.5 1.3h4.4a1.5 1.5 0 0 0 1.5-1.3L14.5 6" />
          </svg>
          <span>
            Empty<span className="trash__emptyword"> Trash</span>
          </span>
        </button>
      </header>

      <div className="trash__scroll">
        <ul
          ref={listRef}
          className="trash__grid"
          role="listbox"
          aria-label="Deleted files"
          aria-describedby={howtoId}
          onKeyDown={onListKeyDown}
        >
          {files.map((f, i) => (
            <li
              key={f.id}
              role="option"
              aria-selected={i === selected}
              tabIndex={i === selected ? 0 : -1}
              className="trash__file"
              data-kind={f.kind}
              aria-label={f.name}
              onPointerDown={(e: PointerEvent) => {
                pointerType.current = e.pointerType
              }}
              onClick={(e) => {
                if (isMobile || pointerType.current !== 'mouse' || e.detail === 0) open(i)
                else setSelected(i)
              }}
              onDoubleClick={() => open(i)}
              onFocus={() => setSelected(i)}
            >
              <span className="trash__icon">
                <FileIcon file={f} size={isMobile ? 58 : 64} />
              </span>
              <span className="trash__name">{soft(f.name)}</span>
            </li>
          ))}
        </ul>
      </div>

      <footer className="trash__status">
        <span className="trash__statusname">{sel.name}</span>
        <span className="trash__statusmeta">
          {sel.size} · {sel.deleted}
        </span>
        <span id={howtoId} className="trash__howto">
          {isMobile ? (
            'tap a file to peek'
          ) : (
            <>
              double-click<span className="sr-only"> or press enter</span> to peek
            </>
          )}
        </span>
      </footer>

      <AnimatePresence>
        {openFile ? <Preview key={openFile.id} file={openFile} onClose={close} reduced={reduced} /> : null}
      </AnimatePresence>
    </div>
  )
}
