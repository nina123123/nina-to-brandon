# NinaOS promo

A 36-second feature film for [NinaOS](https://nina123123.github.io/personalwebsite/), Nina's personal
website, to share with friends and classmates on Instagram and in group chats. It is made from real,
frame-exact captures of the site, composed on a 1920×1080 stage in the site's own brand: sunrise
pastels, coral, plum, Fraunces, frosted glass and soft springs. The music is an original bed at 105 BPM,
and every scene change lands on its beats.

| | |
|---|---|
| Video | `promo/out/ninaos-promo.mp4`: 1920×1080, 30 fps (1080 frames), 36.000 s, H.264 High@4.1 (crf 18, preset slow, yuv420p, BT.709, +faststart), 23.2 MB |
| Audio | AAC-LC 192 kb/s, 48 kHz stereo. −14.0 LUFS integrated, true peak −1.4 dBTP (after AAC) |
| Preview | `promo/out/ninaos-promo-preview.mp4`: 1280×720, crf 23, same audio, 5.8 MB. For chats |
| Poster | `promo/out/poster.jpg`: 1280×720, the finished end card (35.0 s). Use it as the Instagram cover |
| Stills | `promo/out/stills/`: six 1920×1080 frames (hello, projects, SIKAO stats, party mode, phone, end card) |

Both `promo/out/` and `promo/.cache/` are git-ignored. You can rebuild everything from the scripts below.

## The cut

| Scene | Time (s) | What you see | Caption |
|---|---|---|---|
| S1 | 0.00–2.29 | The real first-visit boot, full frame: the sun rises and "NinaOS" floats in. It blur-dissolves into S2 on the downbeat, while the boot is zooming away. | none |
| S2 | 2.29–6.86 | The desktop and welcome card. A push-in that eases out takes the dock out of frame before the caption lands. | "hi, i'm nina 👋", then "welcome to my little OS" |
| S3 | 6.86–11.43 | On the crash, the screen lifts off into a floating glass screen. The camera pushes in on the Projects icon for the double-click (7.53 s), then pulls back as the window zooms out of the icon. The cursor tilts the featured tile. | "16 projects · 4 ways i 🔗 connect" |
| S4 | 11.43–16.00 | SIKAO grows out of its tile and fills the screen. Scroll-dissolves show the stats counting up (4 · £10,000 · 22 · 3) and then the Nepal trip photo. | "every project tells its story" |
| S5 | 16.00–19.43 | A frosted glass pane wipes in the chat: tap "what's your superpower?", typing dots (3×), "to connect 🔗", "with my passion for change…". It hands off on the next typing dots. | "ask me anything (well, almost)" |
| S6 | 19.43–22.86 | Two taped scrapbook cards: the record player starts spinning, and a new note drops onto the guestbook wall. Both lean in with the build. | "my dance-floor playlist · a guestbook for friends" |
| S7 | 22.86–27.43 | A hard cut and flash on the drop. Light sweeps on the beats change the mood sunrise → sunset (24.0 s) → night (25.14 s), and a glass tab names it. The konami code starts party mode on the 26.29 s beat, and confetti spills out behind the screen. The whole desktop stays in frame. | "3 moods · 6 hidden secrets ✨" |
| S8 | 27.43–32.00 | The desktop swings away, and a phone swings in and lands. A tap on Projects in the dock (28.37 s) opens the Projects sheet. The grid scrolls (3×), then a tap opens the SIKAO sheet. | "made for your phone, too" (beside the phone) |
| S9 | 32.00–36.00 | End card: the sun mark rises, "NinaOS" floats in with the boot's shimmer, then the URL pill and a handwritten "come say hi ✨". The full card is up at 34.6 s and holds to the last frame, settling into a little more light as the music fades. | none |

Every capture plays at 1× unless noted above. The ramps use whole-frame steps (3×) and are placed on
static stretches, so no frame is held or blended. `report.json` lists the frame step of each layer.
All facts on screen come from the site itself (`src/content/*.ts`). The guestbook note in S6 is a
made-up visitor message typed during capture. Nina's own three notes on the wall are shown without
the demo-mode "sample" chip.

The video ends on the end card, not on a fade. A player that stops on the last frame shows the URL,
and a looping player cuts from the end card back to the boot sunrise. Group-chat thumbnails usually
come from the first frame, which is the dark dawn sky of the boot, so attach `poster.jpg` where an app
lets you choose a cover.

## Rebuild it

```sh
# 1. capture the site (≈55 min for all clips; one clip takes ≈7 min)
#    All takes in this cut were shot from commit ca633d0, so keep using it for re-shoots.
#    Since d0f69af the build talks to the live guestbook backend (.env.production). The recorder
#    blocks every non-local request, but build without that file anyway so the guestbook stays
#    in demo mode and a capture can never post to the real wall.
REV=ca633d0
SRC=$(mktemp -d) && git archive $REV | tar -x -C "$SRC" && rm -f "$SRC/.env.production" && ln -s "$PWD/node_modules" "$SRC/node_modules"
(cd "$SRC" && npx vite build --outDir "$SRC/dist" && npx vite preview --outDir "$SRC/dist" --port 5601 --strictPort &)
JOBS=3 node promo/capture/capture.mjs            # all clips → promo/.cache/captures/
node promo/capture/capture.mjs s6-guestbook      # …or just one
rm -rf promo/.cache/compose/frames/s6-guestbook  # then drop that clip's cached compose frames

# 2. the music bed and UI accents (≈15 s, deterministic)
node promo/audio/make-music.mjs                  # → promo/.cache/audio/

# 3. compose + render + mix + encode (≈8 min with 3 browsers)
node promo/render.mjs
```

Other render modes:

```sh
node promo/render.mjs --stills 9.5,24.0,35.0     # a few frames as PNGs → promo/.cache/compose/stills/
node promo/render.mjs --frames 600-720           # re-render a frame range, then re-mix and re-encode
node promo/render.mjs --encode-only              # re-mix the audio and re-encode the frames already on disk
JOBS=4 POSTER_T=9.6 node promo/render.mjs        # more browsers; a different poster frame
```

`render.mjs` runs these steps:

1. It extracts the capture frames the edit uses as JPEGs into `promo/.cache/compose/frames/`.
2. It serves the repo on localhost and renders every frame in headless Chromium to `promo/.cache/compose/out/%05d.png`.
3. It mixes `music.wav` with the UI accents.
4. It encodes the MP4, the 720p preview, the poster and the six stills.
5. For QA, it writes contact sheets (one tile every 0.5 s) to `promo/.cache/compose/qa/` and `report.json` (ffprobe, loudness before and after AAC, the frame step of each layer).

The render stops if the page logs an error, if a font fails to load, or if the mix's true peak goes above −1 dBTP.

## How it works

- **`compose/plan.js`** is the edit. All of it is a pure function of time:
  - the cut times (`CUT`, built on the 105 BPM grid);
  - which capture frame each layer shows (`MAP`, including the speed ramps);
  - the camera moves (`CAM`) and the layout (`FLOAT`, `MUSIC_CARD`, `GUEST_CARD`, `PHONE_SCREEN`…);
  - the captions (`CAPTIONS`), the mood tab (`MOOD_TAGS`) and the UI accents (`ACCENTS`).

  Camera keyframes are joined by a monotone cubic spline. The camera eases out of its first key and
  into its last, flows through the middle keys without stopping, and never overshoots. A key with its
  own `ease` uses that curve instead. `frameState(n)` describes frame n. `render.mjs` imports the same
  module, so it knows what to extract and mix.
- **`compose/index.html` + `compose.js` + `style.css`** form the stage. `window.renderFrame(t)` draws the frame
  for time t:
  - the sky backdrop, with mood layers and blobs that drift slowly;
  - the captures, drawn into rounded canvas "views" through a camera with high-quality resampling. The same code does the blur-dissolves, the light sweeps and the glass wipe. The boot frames get a fine seeded dither so the dawn gradient doesn't band.
  - the phone mockup, the caption pill (it unfolds, morphs and folds away, and its glass and ink follow the mood), the end card and the confetti.

  Nothing uses CSS animations or timers, and all randomness is seeded. Any frame renders the same on any worker, in any order.
- Fonts are the site's own: Fraunces with `'SOFT' 100, 'WONK' 1`, DM Sans, Caveat and DM Mono, loaded from `node_modules/@fontsource*`. Emoji use Noto Color Emoji.

To change the edit, adjust the numbers in `plan.js` and check them with `--stills` before a full render.

## Sound

- The bed is mastered to −14 LUFS for phone and social playback. The sub below ~90 Hz is shelved
  down 5 dB, and the bass and kick carry their pitch in harmonics between 100 and 350 Hz, so they
  still read on a phone speaker.
- The UI accents are the site's own sounds, rendered offline. The pop is pitched up about an octave
  (to ~0.6–1.3 kHz, plus a 2.6–2.8 kHz glint and tick) so it speaks on a phone. Clicks and pops sit
  about 3 dB higher against the bed than in the first cut. The click on "stick it on the wall" was
  dropped, because the button isn't in the shot.
- The end-card twinkle lands on 33.71 s, where "come say hi" starts writing on, and the fade runs
  from 34.8 s to silence at 36.0 s.
- All of this was checked with meters and spectrograms, never by ear. Give the final mix one real
  listen on a phone speaker and on headphones.

## Notes

- **Capture colours.** `promo/capture/lib.mjs` now converts RGB → YCbCr with the BT.709 matrix,
  which matches the file's tags, and the manifest records it (`colorMatrix: "bt709"`). Takes shot
  before that fix were BT.601-coded with BT.709 tags, and their manifest entries have no
  `colorMatrix`. `render.mjs` decodes every take with the matrix it was really encoded with, so old
  and new takes match. In this cut only `s6-guestbook` is BT.709-coded.
- **Guestbook.** The local build ran the guestbook in demo mode, and nothing was posted anywhere. The S6
  card crops out the "for now, notes you write here stay on your device" line, so the video doesn't
  claim anything about where notes are stored.
