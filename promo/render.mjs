#!/usr/bin/env node
/*
 * Render the NinaOS promo to MP4, deterministically, frame by frame.
 *
 *   node promo/render.mjs                    # everything: extract → frames → audio → MP4 → poster → QA sheets
 *   node promo/render.mjs --stills 9.8,33.5  # just a few frames as PNGs (promo/.cache/compose/stills/)
 *   node promo/render.mjs --frames 600-720   # re-render frame ranges (e.g. 0-212,579-686), then re-encode
 *   node promo/render.mjs --encode-only      # re-mix the audio and re-encode the frames already on disk
 *   JOBS=4 node promo/render.mjs             # parallel browsers (default 3)
 *
 * Inputs:  promo/.cache/captures/<clip>/<clip>.mp4   (promo/capture/capture.mjs)
 *          promo/.cache/audio/{music,click,pop,whoosh}.wav (promo/audio/make-music.mjs)
 * Outputs: promo/out/ninaos-promo.mp4, promo/out/ninaos-promo-preview.mp4 (1280×720 crf 23, for
 *          quick sharing), promo/out/poster.jpg, promo/out/stills/*.jpg (six key moments)
 *          promo/.cache/compose/{frames,out,qa}/ (extracted capture frames, rendered PNGs, contact sheets)
 *
 * How: promo/compose/index.html is a 1920×1080 stage. window.renderFrame(t) draws the exact
 * frame for time t from promo/compose/plan.js (pure functions of t), so each frame is
 * independent: N headless Chromiums render interleaved chunks, Playwright screenshots
 * each to a PNG, and ffmpeg encodes the PNG sequence at exactly 30 fps with the mix.
 */
import { spawnSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { ACCENTS, CLIPS, DURATION, FPS, FRAMES, H, SCENES, W, frameState } from './compose/plan.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const CACHE = join(HERE, '.cache')
const CAPTURES = join(CACHE, 'captures')
const AUDIO = join(CACHE, 'audio')
const WORK = join(CACHE, 'compose')
const FRAMES_DIR = join(WORK, 'frames')
const OUT_FRAMES = join(WORK, 'out')
const QA = join(WORK, 'qa')
const STILLS = join(WORK, 'stills')
const OUT = join(HERE, 'out')
const MP4 = join(OUT, 'ninaos-promo.mp4')
const PREVIEW = join(OUT, 'ninaos-promo-preview.mp4')
const POSTER = join(OUT, 'poster.jpg')
/** Full-size stills of the film's key moments (for sharing alongside it): output frame → name. */
const STILL_PICKS = { 135: '01-hello', 300: '02-projects', 429: '03-sikao-stats', 795: '04-party-mode', 885: '05-phone', 1050: '06-end-card' }
/** The poster: the end card with the sun up, the wordmark and the URL (all settled). */
const POSTER_T = Number(process.env.POSTER_T || 35.0)

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const opt = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const JOBS = Math.max(1, Number(process.env.JOBS) || 3)

function run(cmd, argv, { quiet = false } = {}) {
  const r = spawnSync(cmd, argv, { stdio: quiet ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit'], maxBuffer: 2 ** 30 })
  if (r.status !== 0) throw new Error(`${cmd} failed (${r.status}): ${argv.join(' ')}\n${r.stderr?.toString() ?? ''}`)
  return r
}
const log = (...a) => console.log(...a)

/* ── 1. which capture frames the edit uses, and their extraction ─────── */

function neededFrames(list) {
  const need = {}
  for (const n of list) {
    for (const v of frameState(n).views) for (const L of v.layers) (need[L.clip] ||= new Set()).add(L.frame)
  }
  return need
}

/**
 * The RGB → YCbCr matrix each take was encoded with. Takes shot before the capture encoder
 * fix were BT.601-coded (but tagged bt709) and have no `colorMatrix` in the manifest.
 */
function captureMatrix(name) {
  const file = join(CAPTURES, 'manifest.json')
  if (!existsSync(file)) return 'bt601'
  const clip = JSON.parse(readFileSync(file, 'utf8')).clips?.find((c) => c.name === name)
  return clip?.colorMatrix || 'bt601'
}

function extract(need) {
  for (const [clip, set] of Object.entries(need)) {
    const { name, n: total } = CLIPS[clip]
    const dir = join(FRAMES_DIR, name)
    mkdirSync(dir, { recursive: true })
    const missing = [...set].filter((f) => !existsSync(join(dir, `${f}.jpg`))).sort((a, b) => a - b)
    if (!missing.length) continue
    const src = join(CAPTURES, name, `${name}.mp4`)
    if (!existsSync(src)) throw new Error(`missing capture ${src}: run node promo/capture/capture.mjs ${name}`)
    const lo = missing[0]
    const hi = missing[missing.length - 1]
    if (hi >= total) throw new Error(`${name}: frame ${hi} is past the clip's ${total} frames`)
    const matrix = captureMatrix(name)
    log(`  extract ${name} frames ${lo}–${hi} (${matrix})`)
    // JFIF (JPEG) is decoded as BT.601 full range in the browser. A BT.601-coded take keeps
    // its YCbCr as is (only the range is expanded); a BT.709 take is decoded to RGB with its
    // own matrix first, then re-coded as BT.601 by the JPEG encoder. Colours come out exact.
    const conv = matrix === 'bt709' ? ',scale=in_color_matrix=bt709:in_range=tv:flags=accurate_rnd+full_chroma_int,format=rgb24' : ''
    run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `select='between(n\\,${lo}\\,${hi})'${conv}`, '-fps_mode', 'passthrough', '-start_number', String(lo), '-q:v', '2', join(dir, '%d.jpg')])
  }
}

/* ── 2. a tiny static server for the compose page, fonts and frames ──── */

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' }

function serve() {
  const server = createServer((req, res) => {
    const path = normalize(join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)))
    if (!path.startsWith(ROOT + sep) || !existsSync(path) || statSync(path).isDirectory()) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' })
    createReadStream(path).pipe(res)
  })
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)))
}

/* ── 3. rendering ───────────────────────────────────────────────────── */

async function openPage(url) {
  const browser = await chromium.launch({
    args: ['--force-device-scale-factor=1', '--hide-scrollbars', '--font-render-hinting=none', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--enable-unsafe-swiftshader', '--run-all-compositor-stages-before-draw'],
  })
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(url)
  await page.evaluate(() => window.compose.ready)
  const fontsOk = await page.evaluate(() => ['600 46px Fraunces', 'italic 560 46px Fraunces', '700 48px Caveat', '500 31px "DM Mono"', '600 16px "DM Sans"'].every((f) => document.fonts.check(f)))
  if (!fontsOk) throw new Error('compose fonts failed to load')
  return { browser, page, errors }
}

async function renderFrames(list, outDir, url) {
  mkdirSync(outDir, { recursive: true })
  const queue = []
  for (let i = 0; i < list.length; i += 12) queue.push(list.slice(i, i + 12))
  let done = 0
  const t0 = Date.now()
  const workers = Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
    const { browser, page, errors } = await openPage(url)
    try {
      while (queue.length) {
        const chunk = queue.shift()
        for (const n of chunk) {
          await page.evaluate((t) => window.renderFrame(t), n / FPS)
          await page.screenshot({ path: join(outDir, `${String(n).padStart(5, '0')}.png`), type: 'png', caret: 'hide' })
          if (errors.length) throw new Error(`frame ${n}: ${errors.join('\n')}`)
          done++
          if (done % 60 === 0) log(`  ${done}/${list.length} frames (${((Date.now() - t0) / done).toFixed(0)} ms/frame per worker pool)`)
        }
      }
    } finally {
      await browser.close()
    }
  })
  await Promise.all(workers)
  log(`  rendered ${done} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}

/* ── 4. audio: the music bed + UI accents at their on-screen moments ─── */

function mixAudio() {
  const music = join(AUDIO, 'music.wav')
  if (!existsSync(music)) throw new Error(`missing ${music}: run node promo/audio/make-music.mjs`)
  const inputs = ['-i', music]
  const chains = []
  const labels = ['[0:a]']
  ACCENTS.forEach((a, i) => {
    inputs.push('-i', join(AUDIO, a.file))
    const ms = Math.round(a.at * 1000)
    chains.push(`[${i + 1}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${a.gain}dB,adelay=${ms}|${ms}[a${i}]`)
    labels.push(`[a${i}]`)
  })
  const graph = `${chains.join(';')};${labels.join('')}amix=inputs=${labels.length}:normalize=0:dropout_transition=0,atrim=0:${DURATION},apad=whole_dur=${DURATION},aformat=sample_rates=48000:channel_layouts=stereo[mix]`
  const mix = join(WORK, 'mix.wav')
  run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[mix]', '-c:a', 'pcm_s24le', mix])
  const stats = loudness(mix)
  log(`  mix: ${stats.I} LUFS integrated, ${stats.TP} dBTP true peak, LRA ${stats.LRA} LU`)
  if (stats.TP > -1.0) throw new Error(`mix true peak ${stats.TP} dBTP is above -1 dBTP: lower an accent`)
  return { mix, stats }
}

function loudness(file) {
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { quiet: true })
  const txt = r.stderr.toString()
  const summary = txt.slice(txt.lastIndexOf('Summary:'))
  const num = (re) => Number((summary.match(re) || [])[1])
  return { I: num(/I:\s+(-?[\d.]+) LUFS/), LRA: num(/LRA:\s+(-?[\d.]+) LU/), TP: num(/Peak:\s+(-?[\d.]+) dBFS/) }
}

/* ── 5. encode + poster + contact sheets ────────────────────────────── */

function encode(mix) {
  mkdirSync(OUT, { recursive: true })
  const count = readdirSync(OUT_FRAMES).filter((f) => f.endsWith('.png')).length
  if (count !== FRAMES) throw new Error(`expected ${FRAMES} rendered frames, found ${count}`)
  run('ffmpeg', [
    '-v', 'error', '-y',
    '-framerate', String(FPS), '-i', join(OUT_FRAMES, '%05d.png'),
    '-i', mix,
    '-map', '0:v', '-map', '1:a',
    // RGB → BT.709 limited range explicitly (ffmpeg would otherwise use BT.601 coefficients)
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
    // High@4.1 (x264 caps the reference frames to fit): plays on older phones and chat apps too
    '-profile:v', 'high', '-level:v', '4.1',
    '-x264-params', 'aq-mode=3',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
    '-t', String(DURATION),
    '-movflags', '+faststart',
    MP4,
  ])
}

/** A light 720p copy for chats: the same picture scaled down, crf 23, the same AAC audio. */
function preview() {
  run('ffmpeg', [
    '-v', 'error', '-y', '-i', MP4,
    '-map', '0:v', '-map', '0:a',
    '-vf', 'scale=1280:720:flags=lanczos+accurate_rnd+full_chroma_int',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-profile:v', 'high', '-level:v', '4.0',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
    '-c:a', 'copy',
    '-movflags', '+faststart',
    PREVIEW,
  ])
}

function poster() {
  const n = Math.round(POSTER_T * FPS)
  run('ffmpeg', ['-v', 'error', '-y', '-i', join(OUT_FRAMES, `${String(n).padStart(5, '0')}.png`), '-vf', 'scale=1280:720:flags=lanczos', '-q:v', '2', POSTER])
}

function keyStills() {
  const dir = join(OUT, 'stills')
  mkdirSync(dir, { recursive: true })
  for (const [n, name] of Object.entries(STILL_PICKS)) {
    run('ffmpeg', ['-v', 'error', '-y', '-i', join(OUT_FRAMES, `${String(n).padStart(5, '0')}.png`), '-q:v', '2', join(dir, `${name}.jpg`)])
  }
}

function contactSheets(src, dir, step = 0.5) {
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  // exactly every `step` s (every Nth frame, not the fps filter's nearest pick), 3×3 tiles of
  // 640×360 per sheet, each stamped with its own time
  const every = Math.round(step * FPS)
  run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `select='not(mod(n\\,${every}))',scale=640:360:flags=lanczos,drawtext=text='%{pts\\:hms}':x=8:y=8:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.55,tile=3x3:padding=4:color=white`, '-fps_mode', 'vfr', '-q:v', '3', join(dir, 'sheet-%02d.jpg')])
}

function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size,bit_rate:stream=index,codec_name,codec_type,width,height,r_frame_rate,nb_frames,pix_fmt,sample_rate,channels,duration,start_time,color_space', '-of', 'json', file], { quiet: true })
  return JSON.parse(r.stdout.toString())
}

/** Frame-step check: for every layer, how far its capture advances per output frame. */
function cadenceReport() {
  const steps = {}
  let prev = new Map()
  for (let n = 0; n < FRAMES; n++) {
    const cur = new Map()
    for (const v of frameState(n).views) for (const L of v.layers) cur.set(`${v.id}:${L.map}`, L.frame)
    for (const [key, f] of cur) {
      if (!prev.has(key)) continue
      const d = f - prev.get(key)
      const s = (steps[key] ||= {})
      s[d] = (s[d] || 0) + 1
    }
    prev = cur
  }
  return steps
}

/* ── main ───────────────────────────────────────────────────────────── */

const server = await serve()
const url = `http://127.0.0.1:${server.address().port}/promo/compose/index.html`
try {
  if (opt('--stills')) {
    const ts = opt('--stills').split(',').map(Number)
    const list = ts.map((t) => Math.round(t * FPS))
    extract(neededFrames(list))
    await renderFrames(list, STILLS, url)
    log(`stills → ${STILLS}`)
  } else {
    let list = Array.from({ length: FRAMES }, (_, n) => n)
    if (opt('--frames')) {
      const ranges = opt('--frames').split(',').map((r) => r.split('-').map(Number))
      list = list.filter((n) => ranges.some(([a, b = a]) => n >= a && n <= b))
    }
    if (!flag('--encode-only')) {
      log('1/5 extracting capture frames')
      extract(neededFrames(list))
      log(`2/5 rendering ${list.length} frames with ${JOBS} browsers`)
      await renderFrames(list, OUT_FRAMES, url)
    }
    log('3/5 mixing audio')
    const { mix, stats } = mixAudio()
    log('4/5 encoding')
    encode(mix)
    preview()
    poster()
    keyStills()
    log('5/5 QA')
    contactSheets(MP4, QA)
    const p = probe(MP4)
    const v = p.streams.find((s) => s.codec_type === 'video')
    const a = p.streams.find((s) => s.codec_type === 'audio')
    const cad = cadenceReport()
    const pv = probe(PREVIEW)
    const finalLoudness = loudness(MP4) // after AAC
    const report = {
      file: MP4,
      bytes: Number(p.format.size),
      duration: Number(p.format.duration),
      video: v,
      audio: a,
      loudness: stats,
      loudnessAfterAac: finalLoudness,
      preview: { file: PREVIEW, bytes: Number(pv.format.size), duration: Number(pv.format.duration), video: pv.streams.find((s) => s.codec_type === 'video') },
      poster: POSTER,
      cadence: cad,
      scenes: SCENES.map((s) => ({ ...s, from: +s.from.toFixed(3), to: +s.to.toFixed(3) })),
    }
    writeFileSync(join(WORK, 'report.json'), JSON.stringify(report, null, 2))
    log(`✓ ${MP4}: ${report.duration.toFixed(3)} s, ${(report.bytes / 1e6).toFixed(1)} MB, video ${v.width}×${v.height} ${v.r_frame_rate} ${v.nb_frames} frames, audio ${a.sample_rate} Hz ${a.channels} ch`)
    log(`  final audio (after AAC): ${finalLoudness.I} LUFS, ${finalLoudness.TP} dBTP`)
    log(`  preview → ${PREVIEW} (${(report.preview.bytes / 1e6).toFixed(1)} MB)`)
    log(`  poster → ${POSTER}; contact sheets → ${QA}; report → ${join(WORK, 'report.json')}`)
  }
} finally {
  server.close()
}
