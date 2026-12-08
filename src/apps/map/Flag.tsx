import { useId, type ReactNode } from 'react'

/*
 * Little hand-drawn flags for the countries on Nina's map. Flag emoji don't
 * render on Windows (they show up as two letters), so the map draws its own:
 * simplified, slightly softened, on a 30×20 card with rounded corners.
 * Decorative (aria-hidden): the country's name is always written next to it.
 */

const W = 30
const H = 20

/** 5-point star */
function star(cx: number, cy: number, r: number, rot = -90) {
  let d = ''
  for (let i = 0; i < 10; i++) {
    const a = ((rot + i * 36) * Math.PI) / 180
    const rr = i % 2 ? r * 0.42 : r
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`
  }
  return `${d}Z`
}

/** n-point star (Australia's are 7-pointed) */
/** A five-pointed star drawn as one line (each point joined to the one two along), as on Morocco's flag */
function pentagram(cx: number, cy: number, r: number) {
  const at = (k: number) => {
    const a = ((-90 + k * 72) * Math.PI) / 180
    return `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`
  }
  return `M${[0, 2, 4, 1, 3].map(at).join('L')}Z`
}

function starN(cx: number, cy: number, r: number, n: number, inner = 0.45) {
  let d = ''
  for (let i = 0; i < 2 * n; i++) {
    const a = ((-90 + (i * 180) / n) * Math.PI) / 180
    const rr = i % 2 ? r * inner : r
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`
  }
  return `${d}Z`
}

/** The Union Jack in the top-left quarter (Australia's and New Zealand's canton) */
function canton(clip: string) {
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <rect width={W / 2} height={H / 2} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <path d="M0 0L15 10M15 0L0 10" stroke="#fff" strokeWidth={2.2} />
        <path d="M0 0L15 10M15 0L0 10" stroke="#e5414f" strokeWidth={0.8} />
        <path d="M7.5 0V10M0 5H15" stroke="#fff" strokeWidth={3.2} />
        <path d="M7.5 0V10M0 5H15" stroke="#e5414f" strokeWidth={1.8} />
      </g>
    </>
  )
}

/** one of the Taegukgi's trigrams: 3 bars, `broken` says which ones have a gap */
function trigram(cx: number, cy: number, angle: number, broken: [boolean, boolean, boolean]) {
  const bars = [-1.3, 0, 1.3].map((dy, i) => {
    const y = cy + dy
    return broken[i] ? (
      <g key={i}>
        <rect x={cx - 2.2} y={y - 0.42} width={1.85} height={0.84} />
        <rect x={cx + 0.35} y={y - 0.42} width={1.85} height={0.84} />
      </g>
    ) : (
      <rect key={i} x={cx - 2.2} y={y - 0.42} width={4.4} height={0.84} />
    )
  })
  return <g transform={`rotate(${angle} ${cx} ${cy})`}>{bars}</g>
}

const FLAGS: Record<string, (id: (k: string) => string) => ReactNode> = {
  CN: () => (
    <>
      <rect width={W} height={H} fill="#e8463e" />
      <path d={star(6.2, 6.2, 3.6)} fill="#ffd84d" />
      {[
        [11, 2.6, -55],
        [13, 4.8, -78],
        [13, 7.8, -100],
        [11, 9.9, -125],
      ].map(([x, y, r]) => (
        <path key={`${x}${y}`} d={star(x, y, 1.15, r)} fill="#ffd84d" />
      ))}
    </>
  ),
  KR: () => (
    <>
      <rect width={W} height={H} fill="#fff" />
      <g transform="rotate(33.7 15 10)">
        <path d="M10 10a5 5 0 0 1 10 0a2.5 2.5 0 0 1-5 0a2.5 2.5 0 0 0-5 0Z" fill="#e2414b" />
        <path d="M10 10a5 5 0 0 0 10 0a2.5 2.5 0 0 1-5 0a2.5 2.5 0 0 0-5 0Z" fill="#2f5fd0" />
      </g>
      <g fill="#2a2333">
        {trigram(7.2, 4.6, -56.3, [false, false, false])}
        {trigram(22.8, 15.4, -56.3, [true, true, true])}
        {trigram(22.8, 4.6, 56.3, [true, false, true])}
        {trigram(7.2, 15.4, 56.3, [false, true, false])}
      </g>
    </>
  ),
  JP: () => (
    <>
      <rect width={W} height={H} fill="#fff" />
      <circle cx={15} cy={10} r={6} fill="#e6394a" />
    </>
  ),
  NP: () => (
    <>
      <path d="M8 1.2L22.2 10H12.6L22.8 18.8H8Z" fill="#dc2e43" stroke="#1d3f9e" strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M10.4 4.6a2.6 2.6 0 0 0 5 0a2.7 2 0 0 1-5 0Z" fill="#fff" />
      <circle cx={12.9} cy={14.4} r={1.9} fill="#fff" />
      <path d={star(12.9, 14.4, 3, -90)} fill="#fff" opacity={0.85} />
    </>
  ),
  FR: () => (
    <>
      <rect width={W} height={H} fill="#fff" />
      <rect width={10} height={H} fill="#3557d6" />
      <rect x={20} width={10} height={H} fill="#ee4c4c" />
    </>
  ),
  DE: () => (
    <>
      <rect width={W} height={H / 3 + 0.1} fill="#2a2333" />
      <rect y={H / 3} width={W} height={H / 3 + 0.1} fill="#e04848" />
      <rect y={(2 * H) / 3} width={W} height={H / 3} fill="#ffcc4d" />
    </>
  ),
  GB: (id) => (
    <>
      <defs>
        <clipPath id={id('gb')}>
          <rect width={W} height={H} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id('gb')})`}>
        <rect width={W} height={H} fill="#24409c" />
        <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth={4} />
        <path d="M0 0L30 20M30 0L0 20" stroke="#e5414f" strokeWidth={1.3} />
        <path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth={6} />
        <path d="M15 0V20M0 10H30" stroke="#e5414f" strokeWidth={3.4} />
      </g>
    </>
  ),
  IT: () => (
    <>
      <rect width={W} height={H} fill="#fff" />
      <rect width={10} height={H} fill="#3fae6a" />
      <rect x={20} width={10} height={H} fill="#ee4c4c" />
    </>
  ),
  ID: () => (
    <>
      <rect width={W} height={H} fill="#fff" />
      <rect width={W} height={H / 2} fill="#e5414f" />
    </>
  ),
  MA: () => (
    <>
      <rect width={W} height={H} fill="#d8343f" />
      {/* the green pentagram, drawn as an outline */}
      <path d={pentagram(15, 10.4, 5)} fill="none" stroke="#2f8a4f" strokeWidth={1.1} strokeLinejoin="round" />
    </>
  ),
  TR: () => (
    <>
      <rect width={W} height={H} fill="#e5414f" />
      {/* the crescent: a white moon with a red one over it, then the star facing it */}
      <circle cx={11} cy={10} r={5} fill="#fff" />
      <circle cx={12.3} cy={10} r={4} fill="#e5414f" />
      <path d={star(17.4, 10, 2.5, 180)} fill="#fff" />
    </>
  ),
  AM: () => (
    <>
      <rect width={W} height={H / 3 + 0.1} fill="#e5414f" />
      <rect y={H / 3} width={W} height={H / 3 + 0.1} fill="#3557d6" />
      <rect y={(2 * H) / 3} width={W} height={H / 3} fill="#f6a33a" />
    </>
  ),
  QA: () => (
    <>
      <rect width={W} height={H} fill="#8f2449" />
      {/* the white band, its nine points biting into the maroon */}
      <path
        d={`M0 0H8${Array.from({ length: 9 }, (_, i) => `L11.6 ${(((i + 0.5) * H) / 9).toFixed(2)}L8 ${(((i + 1) * H) / 9).toFixed(2)}`).join('')}H0Z`}
        fill="#fff"
      />
    </>
  ),
  AU: (id) => (
    <>
      <rect width={W} height={H} fill="#24409c" />
      {canton(id('au'))}
      <g fill="#fff">
        <path d={starN(7.5, 15, 2.6, 7)} />
        <path d={starN(22.5, 16.4, 1.4, 7)} />
        <path d={starN(18.6, 9.6, 1.3, 7)} />
        <path d={starN(22.5, 4, 1.3, 7)} />
        <path d={starN(26.2, 8.4, 1.3, 7)} />
        <path d={star(24.2, 11.6, 0.8)} />
      </g>
    </>
  ),
  NZ: (id) => (
    <>
      <rect width={W} height={H} fill="#24409c" />
      {canton(id('nz'))}
      <g fill="#e5414f" stroke="#fff" strokeWidth={0.5} strokeLinejoin="round">
        <path d={star(22.6, 15.6, 1.6)} />
        <path d={star(19.2, 9.6, 1.35)} />
        <path d={star(22.6, 4.4, 1.35)} />
        <path d={star(26, 8.4, 1.2)} />
      </g>
    </>
  ),
  NO: () => (
    <>
      <rect width={W} height={H} fill="#e5414f" />
      <path d="M10.5 0V20M0 10H30" stroke="#fff" strokeWidth={5} />
      <path d="M10.5 0V20M0 10H30" stroke="#22408f" strokeWidth={2.5} />
    </>
  ),
  US: () => (
    <>
      <rect width={W} height={H} fill="#fff" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} y={(i * 2 * H) / 13} width={W} height={H / 13} fill="#e04a4a" />
      ))}
      <rect width={13} height={(7 * H) / 13} fill="#2f4b9e" />
      <g fill="#fff">
        {[0, 1, 2, 3].flatMap((r) =>
          [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={2 + c * 3 + (r % 2) * 1.2} cy={1.8 + r * 2.6} r={0.55} />),
        )}
      </g>
    </>
  ),
}

/** A small rounded flag (height in px; it's 1.5× as wide) */
export function Flag({ code, size = 14, className }: { code: string; size?: number; className?: string }) {
  const raw = useId()
  const uid = `fl${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const id = (k: string) => `${uid}-${k}`
  const draw = FLAGS[code]
  const shaped = code === 'NP' // Nepal's flag isn't a rectangle
  return (
    <svg
      className={`flag${className ? ` ${className}` : ''}`}
      width={(size * W) / H}
      height={size}
      viewBox={`0 0 ${W} ${H}`}
      aria-hidden="true"
      focusable="false"
      data-flag={code}
    >
      <defs>
        <clipPath id={id('r')}>
          <rect width={W} height={H} rx={3.2} />
        </clipPath>
      </defs>
      {draw ? (
        shaped ? (
          draw(id)
        ) : (
          <g clipPath={`url(#${id('r')})`}>
            {draw(id)}
            <rect width={W} height={H} rx={3.2} fill="none" stroke="#2a1842" strokeOpacity={0.14} strokeWidth={1.2} />
          </g>
        )
      ) : (
        <g clipPath={`url(#${id('r')})`}>
          <rect width={W} height={H} fill="#e9e1ff" />
          <text x={15} y={13.5} textAnchor="middle" fontSize={9} fontFamily="ui-monospace, monospace" fill="#3b2559">
            {code}
          </text>
        </g>
      )}
    </svg>
  )
}
