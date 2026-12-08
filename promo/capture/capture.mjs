#!/usr/bin/env node
/*
 * Capture the NinaOS promo shots, frame-exact, from a running build of the site.
 *
 *   # 1. build + serve a frozen copy of the committed site (so edits in the working
 *   #    tree can't change a take halfway through). The current cut was shot from ca633d0;
 *   #    drop .env.production so the guestbook runs in demo mode and never reaches the live wall:
 *   SRC=$(mktemp -d) && git archive ca633d0 | tar -x -C "$SRC" && rm -f "$SRC/.env.production" && ln -s "$PWD/node_modules" "$SRC/node_modules"
 *   (cd "$SRC" && npx vite build --outDir "$SRC/dist" && npx vite preview --outDir "$SRC/dist" --port 5601 --strictPort &)
 *   # 2. shoot (each clip launches its own headless Chromium):
 *   node promo/capture/capture.mjs                 # every clip
 *   node promo/capture/logo.mjs                    # the end-card sun mark (SVG + PNG)
 *   PREVIEW=1 node promo/capture/capture.mjs …     # fast low-res choreography check
 *   node promo/capture/capture.mjs s3-projects     # just some
 *   NINAOS_URL=http://localhost:5601/ JOBS=2 KEEP_FRAMES=1 node promo/capture/capture.mjs
 *
 * Output: promo/.cache/captures/<clip>/<clip>.mp4 (+ a contact sheet) and
 * promo/.cache/captures/manifest.json (merged with earlier runs, so single
 * clips can be re-shot). JOBS browsers run side by side (default 2).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launchBrowser, Recorder } from './lib.mjs'
import { ALL } from './scenes.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
/** PREVIEW=1: a quick low-res pass (every 5th frame at 1×, no encode) to check the choreography. */
const PREVIEW = process.env.PREVIEW === '1'
const OUT = resolve(HERE, PREVIEW ? '../.cache/captures-preview' : '../.cache/captures')
const MANIFEST = join(OUT, 'manifest.json')
const JOBS = Math.max(1, Number(process.env.JOBS) || 2)

const wanted = process.argv.slice(2)
const unknown = wanted.filter((n) => !ALL[n])
if (unknown.length) {
  console.error(`unknown clip(s): ${unknown.join(', ')}\nknown: ${Object.keys(ALL).join(', ')}`)
  process.exit(1)
}
const names = wanted.length ? wanted : Object.keys(ALL)
mkdirSync(OUT, { recursive: true })

async function shoot(name) {
  const def = ALL[name]
  const device = PREVIEW ? { ...def.device, deviceScaleFactor: 1 } : def.device
  const browser = await launchBrowser(device)
  try {
    const r = await Recorder.open(browser, { name, scene: def.scene, outDir: OUT, device, settings: def.settings, every: PREVIEW ? 5 : 1 })
    const t0 = Date.now()
    process.stdout.write(`▶ ${name}\n`)
    await def.run(r)
    r.stop()
    const errs = await r.eval(() => window.__vt.errors())
    if (errs) r.errors.push(`${errs} error(s) thrown inside virtual-clock callbacks`)
    await r.close()
    if (PREVIEW) {
      r.contactSheet(8, 6)
      process.stdout.write(`✓ ${name} (preview): ${r.ticks} frames → ${r.dir}\n`)
      return null
    }
    r.encode()
    r.contactSheet()
    r.dropFrames()
    const s = r.summary(def.notes)
    process.stdout.write(`✓ ${name}: ${s.frameCount} frames, ${s.durationSec}s, ${s.width}×${s.height}, ${Math.round((Date.now() - t0) / 1000)}s wall, ${s.errors.length} errors\n`)
    return s
  } finally {
    await browser.close()
  }
}

const results = []
const queue = [...names]
await Promise.all(
  Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
    while (queue.length) {
      const name = queue.shift()
      try {
        const s = await shoot(name)
        if (s) results.push(s)
      } catch (e) {
        console.error(`✗ ${name}: ${e.stack || e}`)
        process.exitCode = 1
      }
    }
  }),
)

if (PREVIEW) process.exit()
const prev = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { clips: [] }
const byName = new Map(prev.clips.map((c) => [c.name, c]))
for (const s of results) byName.set(s.name, s)
for (const c of byName.values()) if (ALL[c.name]) c.notes = ALL[c.name].notes // keep notes in step with scenes.mjs
const order = Object.keys(ALL)
const clips = [...byName.values()].sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
writeFileSync(
  MANIFEST,
  JSON.stringify(
    {
      ...prev, // keeps `stills` from logo.mjs
      generatedAt: new Date().toISOString(),
      source: process.env.NINAOS_URL || 'http://localhost:5601/',
      method:
        'Deterministic virtual clock (promo/capture/virtual-time.js): performance.now/Date/timers/rAF virtualised, CSS + Web Animations seeked per frame with the document timeline frozen over CDP; one PNG screenshot per 1/30 s step, encoded to H.264 crf 12 yuv420p.',
      clips,
    },
    null,
    2,
  ),
)
console.log(`manifest → ${MANIFEST}`)
