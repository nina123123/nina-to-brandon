import type { CSSProperties } from 'react'
import { flagUrl } from './flagUrl'

/** Three little flags fanned out: the picture on the Flags game box on the Play page (sky/chapters/Play.tsx) */
export function FlagFan({ className }: { className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {['kr', 'br', 'it'].map((code, i) => (
        <img key={code} src={flagUrl(code)} alt="" decoding="async" draggable={false} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  )
}
