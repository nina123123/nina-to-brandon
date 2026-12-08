import { useId } from 'react'
import type { TrashFile } from './files'

/*
 * A soft pastel file (or folder) icon with a dog-eared corner, a type badge
 * and an emoji sticker. Decorative: the caller names the file.
 */
export function FileIcon({ file, size = 64 }: { file: TrashFile; size?: number }) {
  const uid = useId().replace(/:/g, '')
  const [c1, c2] = file.colors
  const grad = `${uid}-g`
  const sheen = `${uid}-s`
  const small = size < 40

  return (
    <span className="ficon" data-kind={file.kind} style={{ width: size, height: size }} aria-hidden="true">
      <svg className="ficon__file" viewBox="0 0 64 64" width={size} height={size}>
        <defs>
          <linearGradient id={grad} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor={c1} />
            <stop offset="1" stopColor={c2} />
          </linearGradient>
          <linearGradient id={sheen} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {file.kind === 'folder' ? (
          <>
            <path d="M7 17.5a5 5 0 0 1 5-5h12.6a4 4 0 0 1 2.9 1.2l3.3 3.3H52a5 5 0 0 1 5 5V27H7z" fill={c2} />
            <rect x="7" y="21" width="50" height="35" rx="6.5" fill={`url(#${grad})`} />
            <rect x="7" y="21" width="50" height="35" rx="6.5" fill={`url(#${sheen})`} />
            <rect x="7.6" y="21.6" width="48.8" height="33.8" rx="6" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.2" />
          </>
        ) : (
          <>
            <path d="M16 4h21.5L52 18.5V55a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z" fill={`url(#${grad})`} />
            <path d="M16 4h21.5L52 18.5V55a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5z" fill={`url(#${sheen})`} />
            <path
              d="M16 4.7h21.2L51.3 18.8V55a4.3 4.3 0 0 1-4.3 4.3H16A4.3 4.3 0 0 1 11.7 55V9A4.3 4.3 0 0 1 16 4.7z"
              fill="none"
              stroke="#fff"
              strokeOpacity="0.7"
              strokeWidth="1.2"
            />
            <path d="M37.5 4v10a4.5 4.5 0 0 0 4.5 4.5h10z" fill="#fff" fillOpacity="0.78" />
            {!small && file.ext ? (
              <g>
                <rect x="14.5" y="47" width={file.ext.length * 4.3 + 7} height="9" rx="4.5" fill="#3b2559" fillOpacity="0.82" />
                <text x="18" y="53.6" fontSize="6.4" fontFamily="DM Mono, ui-monospace, monospace" fontWeight="500" fill="#fff" letterSpacing="0.4">
                  {file.ext}
                </text>
              </g>
            ) : null}
          </>
        )}
      </svg>
      <span className="ficon__emoji" style={{ fontSize: Math.round(size * (file.kind === 'folder' ? 0.3 : 0.32)) }}>
        {file.emoji}
      </span>
      {file.kind === 'secret' && !small ? (
        <svg className="ficon__glint" viewBox="0 0 24 24" width={size * 0.3} height={size * 0.3}>
          <path d="M12 1.5q1.2 9.3 10.5 10.5Q13.2 13.2 12 22.5 10.8 13.2 1.5 12 10.8 10.8 12 1.5z" />
        </svg>
      ) : null}
    </span>
  )
}
