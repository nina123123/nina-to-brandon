// Runs after `vite build` (npm run build, on Vercel too): strips hidden photo metadata (EXIF / GPS / XMP)
// from dist/, the safety net for photos committed without running scripts/resize-photos.py first.
// It needs Python 3 (nothing else); where there's none, it says so and the build carries on.
import { spawnSync } from 'node:child_process'

const run = spawnSync('python3', ['scripts/resize-photos.py', '--strip-only', 'dist'], { stdio: 'inherit' })
if (run.error && run.error.code === 'ENOENT') {
  console.warn('⚠ python3 not found: photo metadata in dist/ was not stripped. Run `python3 scripts/resize-photos.py` before committing photos.')
} else if (run.status !== 0) {
  process.exit(run.status ?? 1)
}
