import { useEffect, useState } from 'react'

/** False once the tab is hidden or the page loses focus (another app, the devtools, a player's iframe): the arcade games hold still */
export function usePageActive() {
  const [active, setActive] = useState(() => !document.hidden)
  useEffect(() => {
    const show = () => setActive(!document.hidden)
    const blur = () => setActive(false)
    document.addEventListener('visibilitychange', show)
    window.addEventListener('focus', show)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('visibilitychange', show)
      window.removeEventListener('focus', show)
      window.removeEventListener('blur', blur)
    }
  }, [])
  return active
}
