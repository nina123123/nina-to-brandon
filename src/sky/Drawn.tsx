import { vars } from './bits'

type DrawnProps = {
  /** the two colours it is painted in */
  colors: [string, string]
  /** one sign in the middle (an emoji) */
  sign: string
  /** a few words under the sign */
  words?: string
  className?: string
}

/**
 * A drawn tile: two colours, one sign, sometimes a few words. It stands where a
 * photo would (this site carries none), filling the frame it is put in.
 */
export function Drawn({ colors, sign, words, className }: DrawnProps) {
  return (
    <span className={className ? `drawn ${className}` : 'drawn'} style={vars({ '--a': colors[0], '--b': colors[1] })} aria-hidden="true">
      <span className="drawn__sign">{sign}</span>
      {words && <span className="drawn__words">{words}</span>}
    </span>
  )
}
