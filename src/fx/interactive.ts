/*
 * Shared helpers for the delight layer: what counts as "interactive" (for the
 * cursor's hover state and click sounds), and what counts as a text field.
 */

export const INTERACTIVE =
  'a[href], button, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="tab"], [role="option"], [role="switch"], [role="checkbox"], label, select, summary, [data-cursor]'

/** Interactive OR a text field — the nearest one decides the cursor state. */
export const CURSOR_TARGET = `${INTERACTIVE}, input, textarea, [contenteditable]`

const NON_TEXT_INPUTS = new Set([
  'button',
  'submit',
  'reset',
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'image',
  'hidden',
])

export function isTextField(el: Element): boolean {
  if (el instanceof HTMLTextAreaElement) return true
  if (el instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(el.type)
  if (el instanceof HTMLElement && el.isContentEditable) return true
  return false
}

export function isDisabled(el: Element): boolean {
  return (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true'
}

/** Nearest interactive ancestor (or self), ignoring disabled controls. */
export function interactiveFrom(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null
  const el = target.closest(INTERACTIVE)
  if (!el || isDisabled(el)) return null
  return el
}

/** True for key events that come from typing into a field (easter eggs must ignore those). */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (isTextField(target)) return true
  return target instanceof HTMLSelectElement
}
