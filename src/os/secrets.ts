import { notify } from './notify'
import { useSettings } from './settings'
import { playSound } from './sound'

/*
 * Easter eggs ("secrets"). Any module can call discover(id) when the visitor
 * finds one; it's recorded (persisted), announced with a notification and a
 * sparkle sound — once per secret.
 */

/**
 * The hints are meant to be easy: they say where to look and give a nudge, not a riddle.
 * `touchHint` replaces `hint` on touch screens (no keyboard outside text boxes; see fx/EasterEggs.tsx).
 */
export const SECRETS = [
  {
    id: 'konami',
    name: 'party mode',
    hint: 'the famous cheat code: ↑ ↑ ↓ ↓ …',
    touchHint: 'swipe the famous cheat code on the home screen: ↑ ↑ ↓ ↓ …',
  },
  { id: 'typed-nina', name: 'you said my name', hint: 'type my name anywhere on the desktop', touchHint: 'type my name in any text box' },
  { id: 'night', name: 'night owl', hint: 'switch the vibe to night' },
  { id: 'logo', name: 'logo spinner', hint: 'click the little sun (top left) 5 times fast', touchHint: 'tap the little sun at the top 5 times fast' },
  { id: 'trash', name: 'dumpster diver', hint: 'peek inside the trash' },
  { id: 'chat-all', name: 'chatterbox', hint: 'ask nina every question in the chat' },
  { id: 'guestbook', name: 'pen pal', hint: 'sign my guestbook' },
] as const

export type SecretId = (typeof SECRETS)[number]['id']

/** The hint to show for a secret, on a touch screen or with a keyboard + mouse. */
export function hintOf(secret: (typeof SECRETS)[number], touch: boolean): string {
  return touch && 'touchHint' in secret ? secret.touchHint : secret.hint
}

export function discover(id: SecretId) {
  const isNew = useSettings.getState().findSecret(id)
  if (!isNew) return
  const secret = SECRETS.find((s) => s.id === id)
  const found = useSettings.getState().secrets.length
  playSound('secret')
  notify({
    id: `secret-${id}`,
    icon: '✨',
    title: 'secret found!',
    body: `${secret?.name ?? id} · ${found}/${SECRETS.length}`,
  })
}
