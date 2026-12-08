#!/usr/bin/env node
/*
 * The NinaOS sun mark for the end card, as a standalone SVG + transparent PNG.
 * Mirrors the "big" (≥ 40px) variant of src/components/NinaLogo.tsx exactly:
 * half sun + five rays in a butter → coral gradient, a soft glow, a highlight,
 * and two horizon lines in plum ink (cream at night).
 *
 *   node promo/capture/logo.mjs   → promo/.cache/captures/s9-logo/
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(HERE, '../.cache/captures/s9-logo')
const MANIFEST = resolve(HERE, '../.cache/captures/manifest.json')
const STILLS = [
  { name: 'ninaos-logo', ink: '#3b2559', notes: 'NinaOS sun mark (big variant of src/components/NinaLogo.tsx), plum horizon lines, transparent background.' },
  { name: 'ninaos-logo-night', ink: '#f6f0ff', notes: 'Same mark with cream (#f6f0ff) horizon lines for dark backgrounds.' },
]
const RAY_ANGLES = [-162, -126, -90, -54, -18]

export function logoSvg({ ink = '#3b2559', size = 512 } = {}) {
  const r1 = 11.4
  const r2 = 14.6
  const rays = RAY_ANGLES.map((deg) => {
    const a = (deg * Math.PI) / 180
    const f = (v) => +v.toFixed(2)
    return `<line x1="${f(16 + Math.cos(a) * r1)}" y1="${f(21 + Math.sin(a) * r1)}" x2="${f(16 + Math.cos(a) * r2)}" y2="${f(21 + Math.sin(a) * r2)}"/>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
  <defs>
    <linearGradient id="sun" x1="0" y1="5" x2="0" y2="21.5" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd96a"/><stop offset="0.55" stop-color="#ffa07a"/><stop offset="1" stop-color="#ff6b5b"/>
    </linearGradient>
    <radialGradient id="glow" cx="16" cy="20" r="14" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd96a" stop-opacity="0.45"/><stop offset="1" stop-color="#ff8475" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="sky"><rect x="0" y="0" width="32" height="21.2"/></clipPath>
  </defs>
  <circle cx="16" cy="20" r="14" fill="url(#glow)" clip-path="url(#sky)"/>
  <g stroke="url(#sun)" stroke-width="2.4" stroke-linecap="round">${rays}</g>
  <circle cx="16" cy="21" r="8.6" fill="url(#sun)" clip-path="url(#sky)"/>
  <ellipse cx="13.4" cy="16.4" rx="2.6" ry="1.5" fill="#fff" opacity="0.45" transform="rotate(-24 13.4 16.4)"/>
  <g stroke="${ink}" stroke-linecap="round" fill="none">
    <path d="M3.4 24.8h25.2" stroke-width="2.4"/>
    <path d="M9.6 28.8h12.8" stroke-width="2.2" opacity="0.5"/>
  </g>
</svg>
`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } })
  for (const { name, ink } of STILLS) {
    const svg = logoSvg({ ink, size: 1024 })
    writeFileSync(join(OUT, `${name}.svg`), svg)
    await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg}`)
    await page.screenshot({ path: join(OUT, `${name}.png`), omitBackground: true })
  }
  await browser.close()
  const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { clips: [] }
  manifest.stills = STILLS.map(({ name, notes }) => ({
    scene: 'S9',
    name,
    file: join(OUT, `${name}.svg`),
    png: join(OUT, `${name}.png`),
    width: 1024,
    height: 1024,
    notes,
  }))
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2))
  console.log(`logo → ${OUT}`)
}
