import type { CSSProperties, PointerEvent } from 'react'
import type { ChapterId } from '../content/chapters'
import { projects } from '../content/projects'
import type { Project } from '../content/types'
import { playSound } from '../lib/sound'
import { hideTip, markGot, openRoute, showTip } from './site'

/* Small things the chapters share. */

/** CSS custom properties for a style attribute. */
export const vars = (v: Record<string, string | number>) => v as CSSProperties

/** Props that show a line beside the pointer while it is over something. */
export const tip = (text: string) => ({
  onPointerEnter: (e: PointerEvent) => {
    if (e.pointerType !== 'touch') showTip(text, e.clientX, e.clientY)
  },
  onPointerLeave: hideTip,
})

export const projectsOf = (category: string | undefined): Project[] => projects.filter((p) => p.categoryId === category)

export type Shot = { src: string; alt: string; focus?: string }

/** Every photo a project has: its cover, the ones in its story, its gallery. */
export function shotsOf(p: Project): Shot[] {
  const all: Shot[] = []
  if (p.cover) all.push({ src: p.cover, alt: p.coverAlt ?? p.title, focus: p.coverFocus })
  for (const s of p.story) if (s.image) all.push({ src: s.image, alt: s.imageAlt ?? s.heading })
  for (const g of p.gallery ?? []) all.push({ src: g.src, alt: g.alt })
  return all.filter((s, i) => all.findIndex((o) => o.src === s.src) === i)
}

/** Open a project to read, from a chapter (whose tick turns gold). */
export function openProject(id: string, from: ChapterId) {
  hideTip()
  markGot(from)
  playSound('open')
  openRoute({ kind: 'project', id })
}

/** A small number from a string, always the same one for the same string. */
export function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}
