import { profile } from '../../content/profile'
import { AboutDialog } from './AboutDialog'
import { Desktop } from './Desktop'
import { Dock } from './Dock'
import { useDeskIntroTriggers, useDeskShown } from './intro'
import { MenuBar } from './MenuBar'
import { WindowLayer } from './WindowLayer'
import './shell.css'

/*
 * NinaOS desktop shell (≥ 768px with a mouse): menu bar, desktop surface
 * (icons, widgets, context menu), windows, dock and the "About NinaOS"
 * dialog. Rendered inside <main class="os"> by App.
 *
 * Stacking comes from z-index tokens, so the DOM order is chosen for the
 * keyboard: menu bar → desktop icons → windows → dock.
 *
 * After boot the welcome card has the desktop to itself for a moment; the
 * icons, globe, arcade and dock come in after it (intro.ts).
 */
export function DesktopShell() {
  useDeskIntroTriggers()
  const shown = useDeskShown()
  return (
    // data-intro: the desktop is still to come (the welcome card's "psst" waits for the icons)
    <div className="dshell" data-intro={!shown || undefined}>
      {/* the page's heading even on an empty desktop (windows add their own h2s) */}
      <h1 className="sr-only">NinaOS, {profile.name}'s desktop</h1>
      <MenuBar />
      <Desktop />
      <WindowLayer />
      <Dock />
      <AboutDialog />
    </div>
  )
}
