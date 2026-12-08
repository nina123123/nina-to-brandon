/*
 * Hoops' picture on its launcher on the phone's home screen (shell/mobile/
 * PlayRow.tsx). Its line (the high score) is the arcade's ScoreLine.
 */

/** A little hoop with a ball on its way in */
export function HoopArt({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 84 76" aria-hidden="true">
      <rect x="18" y="2" width="56" height="36" rx="6" fill="#fff" opacity="0.9" />
      <rect x="35" y="13" width="22" height="15" rx="2" fill="none" stroke="#ff8475" strokeWidth="2.4" />
      <path d="M33 37.5 37 55h18l4-17.5M39.5 37.5l2 17.5M52.5 37.5l-2 17.5M35 46h22" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M31 37.5h30" stroke="#ff6b5b" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M6 72Q8 38 24 30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 5" opacity="0.45" />
      <circle cx="22" cy="22" r="11" fill="#f57f38" />
      <path d="M11.5 20.5q10.5 4 21 0M22 11q-4 11 0 22" fill="none" stroke="#6e2c0e" strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="18" cy="17.5" r="2.4" fill="#fff" opacity="0.45" />
    </svg>
  )
}
