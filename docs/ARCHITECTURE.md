# NinaOS — architecture & contracts

Stack: **Vite + React 19 + TypeScript**, `motion` (import from `motion/react`) for
animation, `zustand` for state. Plain CSS files co-located with components. Class names
are prefixed by module (`.dock__item`, `.win__titlebar`, `.chat__bubble`) so modules
never collide. **Don't add new npm dependencies.** If something seems to need one, write it
yourself or note it in your report.

```
src/
  main.tsx, App.tsx          root: Wallpaper → shell (desktop|mobile) → Toaster, EasterEggs, ClickBurst, BootScreen, Cursor
  styles/tokens.css          design tokens (+ moods)       — shared, don't edit casually
  styles/global.css          reset + utilities (.glass .btn .kicker .hand .reveal .sr-only)
  styles/os.css              root layout + AppHost states
  content/*.ts               ALL personal content (profile, projects, chat, music, links) + types.ts
  os/
    types.ts                 AppId, AppDef, AppProps, WindowState, OpenOptions, Rect
    apps.ts                  app registry (APPS, getApp) — order = icon order
    store.ts                 useWindows (window manager), openApp(), workArea(), clampRect(), fitRect(), MENUBAR_H, DOCK_H
    settings.ts              useSettings: mood, sound, sparkles, party, booted, secrets
    notify.ts                useNotify / notify() — toasts
    secrets.ts               SECRETS + discover(id) — easter eggs
    anchors.ts               registerAnchor/getAnchor — icon rects for open/minimize animations
    AppHost.tsx              <AppHost appId …/> lazy-loads an app with Suspense + error boundary
    preload.ts               preloadApp(appId): warm an app's chunk (icon hover, Projects warms 'project')
    useMedia.ts              useIsMobile, useReducedMotion, useFinePointer, useMedia
    sound.ts                 playSound(name), unlockAudio() (silent until the page's first user gesture)
  components/
    Reveal.tsx               scroll reveal wrapper
    CountUp.tsx              animated number
    AppIcon.tsx              <AppIcon appId size quiet?/> — the NinaOS icon set (quiet: a calm one-colour layer on top, see "The desktop's entrance")
    NinaLogo.tsx             rising-sun logo mark
    CoverArt.tsx             generated dreamy cover art for projects / tracks (or an <img>)
    LikeButton.tsx           the like button ♥ ('bar' | 'widget'), see "The arcade (Hoops, Flags), likes and the leaderboards"
    arcade/                  what the games share: Board, ScorePost, ScoreLine, usePageActive; arcade.css
    LangText.tsx             <LangText text/>: marks Korean / Chinese runs with lang for screen readers
  shell/desktop/             DesktopShell: intro (the welcome card first, then the rest), MenuBar, DesktopIcons, MapWidget (slot for the desktop globe), DecorLayer + deskDecor (Nina's arcade beside the globe; DeskArcade: the games' widget), WindowLayer/WindowFrame, Dock, context menu,
                             AboutDialog (About NinaOS: secrets tracker + privacy note; both shells render it, see "Privacy")
  shell/mobile/              MobileShell: StatusBar, HomeScreen (Greeting: the first screen; then, revealed on scroll, PlayRow: Hoops, Flags + likes, widgets, grid, "about & privacy" link; dock row), AppSheet stack
  shell/boot/                BootScreen (the sunrise) + ParticleWord (pastel specks that gather into "NinaOS")
  fx/                        Wallpaper (WebGL), Cursor, ClickBurst, EasterEggs, Toaster
  apps/<id>/index.tsx        one folder per app; default export = component(AppProps)
  apps/map/                  the travel map (see "Travel map" below)
    projection.ts            Equal Earth projection: project(lat, lon) for pins, outline, routes, fitView
    world.ts                 GENERATED pre-projected land / borders / country outlines (scripts/build-world-map.mjs)
    mapData.ts               pins, flight arcs (nearest home → place), country helpers, postcard colours
    camera.ts                pure camera maths: clamp / fit / zoomAround / lerp
    WorldMap.tsx             the shared flat map surface (app + the desktop's no-WebGL fallback); map.css
    PinParts.tsx             pin art (heart / star) + hello tooltip, shared by WorldMap and DeskGlobe
    Postcard.tsx             a place's postcard dialog; postcard.css
    Flag.tsx                 hand-drawn flags (flag emoji don't render on Windows)
    DeskMap.tsx              the desktop widget (lazy): the globe or the flat map, no title line; deskmap.css
    DeskGlobe.tsx            the desktop glass globe: loop, input, DOM pins; deskglobe.css
    globeGL.ts               its WebGL renderer (glass shader, land texture, arc ribbons)
    globeGeo.ts              its geometry: rotation, pins / arcs on the sphere, AIR, land rasteriser
    index.tsx                the Map app; mapapp.css
  apps/hoops/                the basketball game: engine.ts (game + canvas), Cabinet.tsx (screen, score bar, cards), index.tsx (the app),
                             HoopArt.tsx; hoops.css
  apps/flags/                the flag quiz: countries.ts (the list, tiers, look-alikes), quiz.ts (questions + scoring), FlagGame.tsx
                             (clock, flag, names), index.tsx (the app), flagUrl.ts, FlagFan.tsx; flags.css
  lib/                       non-UI helpers: supabase.ts (shared client), guestbook.ts, stats.ts, likes.ts, arcade.ts, names.ts,
                             windowStash, useBackDismiss
supabase/guestbook.sql  the guestbook table + RLS policies (docs/GUESTBOOK.md)
supabase/likes-arcade.sql  likes + the games' scores: tables, RLS and the functions that check every write
supabase/chat.sql     the chat AI's daily cap: one count per day of the replies asked for, nothing about visitors (docs/CHAT.md)
public/flags/              the quiz's flags (flag-icons 4:3 SVGs, MIT: LICENSE alongside)
scripts/resize-photos.py     strips photo metadata (lossless) + makes the -640 thumbnail copies and photoWidths.ts
```

## Window manager (`src/os/store.ts`)

`useWindows` (zustand) holds `windows: WindowState[]`, `focusedId` and `topZ`.

- `open(appId, { windowId?, title?, params?, origin? }) → id`. Singletons reuse the id
  `appId` (re-opening focuses, un-minimizes and increments `pokes`). The project app
  uses `windowId: 'project:' + projectId`, `params: { projectId }` and `title: project.title`.
- `close(id)`, `focus(id)`, `minimize(id)`, `restore(id)`, `toggleMaximize(id)`, `move(id,x,y)`
  (clamped), `resize(id, {x?,y?,width?,height?})` (min size enforced), `setTitle(id, t)`, `closeAll()`.
- `openApp(appId, opts)` is a non-hook shortcut.
- Window z-index = `100 + w.z`. `workArea()` = viewport minus menu bar (32px) and dock (78px).
- `clampRect(r)` keeps a dragged window reachable (its title bar stays on screen). `fitRect(r, headroom?)`
  keeps a rect fully inside the work area (shrinking it if needed, with `headroom` px free under the menu
  bar); new windows are placed with it.
- `WindowState.prefWidth` / `prefHeight` hold the size a window wants (its opening size, or the size the
  visitor last resized it to). A smaller viewport may squeeze `width`/`height` below it; when the viewport
  grows again the window grows back towards it.
- The desktop shell reports where its left icon columns end with `setDesktopIconsEdge(px)`, so the welcome
  card opens beside the icons instead of on top of them on narrow screens.
- **The desktop's entrance** (`shell/desktop/intro.ts`): after boot the welcome card has the desktop to
  itself. `useDeskShown()` (booted and the intro over) gates the icons (hidden and `inert`), the dock
  (down and `inert`), the globe (set up at boot, `.dmap-slot[data-intro]` keeps it out of sight and
  paused) and DecorLayer (the arcade). `useDeskIntroTriggers()` (run by DesktopShell) ends the intro
  when the welcome card is closed or minimized, another window opens, 6 s after the card opens, or
  1.2 s on if it never does; a desktop that first shows after boot (a window widened past the phone
  layout) skips it, and a restart plays it again. `.dshell[data-intro]` also holds the card's
  "psst: double-click the icons!" until there are icons.
- **Icons in their own colours**: the desktop icons and the dock show each app's own colours.
  `<AppIcon quiet>` (a calm copy in the mood's one colour, `--icon-quiet-*` in `shell.css`, that
  gives way to the coloured icon on hover) is still there but not used.
- **Mobile uses the same store.** The mobile shell shows open windows as a stack of
  full-screen sheets, ordered by `z`, with `minimized` ones hidden. Closing a sheet calls `close(id)`.
- `origin` is the screen rect of the icon that launched the window (`rectOf(el)` from `anchors.ts`). Animate from it.
- Shells call `registerAnchor(appId, () => rectOf(iconEl))` for dock / home icons so
  minimize can animate *into* the icon (`getAnchor(appId)`).

### Rendering apps

`<AppHost appId={w.appId} windowId={w.id} params={w.params} isMobile={…} />` renders an
app. Apps should:

- Fill their container (`height: 100%`) and **manage their own scrolling** (one scroll
  container, `overflow: auto`, `overscroll-behavior: contain`).
- Have a transparent background. The frame provides the glass. Use `--surface-strong` for cards.
- Be responsive from 320px wide (mobile sheet) to large maximized windows. Use container
  queries (`container-type: inline-size` on the app root) rather than viewport media queries.
- On mobile, the sheet header already shows the title and back button, so the app shouldn't duplicate them.
- Use `useWindows.getState().open(...)` to open other apps (e.g. a project from Projects).
- Chromeless apps (`welcome`) draw their own card. The frame provides a transparent body and
  a floating close button. Mark drag regions with `data-window-drag` (WindowFrame starts a
  drag on pointerdown inside `[data-window-drag]` unless the target is interactive).

## Travel map (`src/apps/map/`)

Data comes from `content/places.ts`; geometry from `world.ts` + `projection.ts` (one viewBox,
`0 0 4000 1739`). `mapData.ts` derives everything drawn: `PINS` (projected), `ARCS` (one per
visited place from the nearer home: a sampled great circle, lifted into a bow when it's short,
split in two where it crosses the Pacific edge), `HOME_LINK` (the dotted thread between the
homes) and `pointAlong()` for the paper plane.

**`<WorldMap variant="widget" | "app">`** is the flat map surface (the desktop shows a globe
instead, see "Desktop globe" below; `widget` is its fallback). Layers, bottom to top: the world
SVG (ocean lens, puffy land: offset shadow + white sticker edge + pastel fill + clipped light/shade
strokes, country tints, dotted borders), drifting clouds and paper grain (HTML, masked to the
world's outline), the arcs SVG (separate, so lighting an arc never repaints the land), the paper
plane, the "my homes ♥" doodle, the pins (real `<button>`s) and one tooltip. The widget variant
(`wm--widget`) floats on the desktop wallpaper, so it draws only a ghost of the world: one flat
see-through land path plus a soft blush on Nina's countries (no ocean, relief, borders, clouds or
grain), with thinner, softer arcs, and both SVGs carry a CSS mask that fades their left and right
edges into the wallpaper. Only the app draws the full illustration.

- **Camera** (`camera.ts`): `{ x, y, s }` = world point at the centre + px per unit. It lives in a
  ref; `apply()` writes both SVGs' `viewBox`, every pin's `transform` and the tooltip position
  straight to the DOM (no React render per frame). Flights use `animate(0, 1)` + `lerpCam`
  (log-space zoom); reduced motion jumps.
- **`--u`** (viewBox units per CSS px) is set on the root only when the scale changes; CSS
  multiplies it into stroke widths so lines keep their on-screen size at every zoom. Dot
  patterns that run along long paths (borders, graticule) use dash periods in *world* units, so
  zooming spreads dots instead of multiplying them (dashing is costly); close up
  (`data-near`) borders become plain lines. Don't put per-frame values on the root.
- The root is `overflow: clip` (not `hidden`): focusing an off-screen pin must never scroll it.
- **Size** comes from `clientWidth/clientHeight` (the layout box), never `getBoundingClientRect`:
  the map is often first measured while a parent plays a scale animation (a window growing out
  of its icon, the phone sheet zooming open, a maximize FLIP, the desktop map's entrance), and a scaled
  size would stick, with pins drifting off the land. Pointer positions are unscaled the same way.
- **Pins**: one tab stop for the group (roving `tabIndex`), arrow keys move spatially, Home/End,
  `+`/`-`/`0` zoom; a focused off-screen pin flies into view. Crowded pins are nudged apart with
  `spreadPoints` in screen space every frame (a thin tether points back to the true spot), and
  on touch they start smaller and grow with zoom (`--pin-k`). Only the button box is hit-testable.
- **Name labels** (app): `placeLabels()` puts each name right, left, above or below its pin
  (`data-label-side`), wherever it overlaps no other pin, no label already placed and none of the
  controls in the wider insets. Homes first, then the chosen country, then the loneliest pins; a
  label keeps its side while it still fits, so labels don't hop about while panning.
- **Home view**: the whole world, or the chosen country's places. On a tall, narrow map (a phone)
  it frames `NEAR_POINTS` (homes + every place reached without crossing the Pacific edge, i.e.
  Europe → Japan) as big as the free height allows; a "← usa" note jumps to the USA chip.
- **Interaction** (app only): drag (with a small glide), pinch, ctrl+wheel / trackpad pinch,
  mouse-wheel notches zoom, two-finger scroll pans, double-click zooms (shift: out). A drag that
  starts on a pin doesn't click it.
- **Motion**: twinkles, heart pulses, clouds (app only) and glints are CSS transform/opacity loops; the arc
  intro draws each line once (`pathLength=1`), and waits while `paused`, so closing the welcome
  card (or a postcard opened straight from the desktop) is what sets it off; only the hot arc
  (hovered, or its postcard open) has flowing dots, other lit arcs just glow; a paper plane flies a
  random arc every few seconds (rAF only while flying) and says hello in the local language when
  it lands (one reused bubble). All of it stops when `paused` (the widget is covered by windows),
  the tab is hidden, or the map is off-screen (IntersectionObserver), and none of it runs with
  reduced motion.
- `focus` (country code) highlights that country's pins, arcs and tint; the app also flies there.
  `apiRef` gives the app `zoomBy` / `reset`; `onCamera` reports `atMin` / `atMax` / `atHome`.

**Map app** (`index.tsx`, singleton): stats header (`CountUp`), country chips, the map (its pins
are a roving-focus button group, so it works by keyboard too), zoom controls, and the postcard. On the phone
the map is full width with a swipeable row of place cards; on a phone on its side (`mapp--flat`)
the cards and stats give way so the map gets the height. `open('map', { params })` steers it:
`{ place: id }` opens that postcard, `{ country: code }` starts filtered; re-opening with new
params follows them (no params = just focus the window).

**Postcard** (`Postcard.tsx`): rendered inside the app (the rest is `inert`), `role=dialog`,
focus trap, Esc / × / click outside, `useBackDismiss` on the phone. Focus goes back to the pin
or phone card that opened it, else (opened from the desktop map) to that place's pin (`data-place`) in
the app, else the window: never `<body>`. The layer is a size container (`pc`); the card is capped
to it and its message side is the one scroller, the picture shrinks first on short screens, and a
phone on its side gets the side-by-side layout. Related project chips call `openProject`.

**Desktop globe**: `shell/desktop/MapWidget.tsx` (main bundle, tiny; the sums are in `deskSlots.ts`) works out the free middle of
the desktop (right of the left icon columns, and from 1100px (`ARCADE_FROM`) left of a strip kept for the arcade,
and between the menu bar and the dock, with the same `EDGE` of 18px under the one and over the
other), prefetches `DeskMap` while the boot screen plays and renders it lazily after boot (out of
sight and paused until the desktop comes in, see "The desktop's entrance"), with
an error boundary that just leaves it out. It passes `paused` while windows cover more than a
third of it. The globe has no title line, so its slot is just a square box centred in that free
middle: the disc is as big as the free height and width allow, up to 760px (on most laptops the
free height decides; on a big monitor it stops short of a poster), and the box is `GLOBE_AIR`
(1.19, = `AIR` in `globeGeo.ts`) times the disc so the arcs flying above the limb fit. Under a
300px disc (a short, wide window) it uses the flat map's wide slot instead (`WorldMap
variant="widget"`, the see-through ghost map at the world's aspect ratio, centred the same way,
which hides under ~460px of room), and so it does when the globe can't run: `DeskGlobe` calls `onFail` → `DeskMap`'s `onNoGlobe` → MapWidget
re-plans with the flat shape (no WebGL or `?gl=off`; no `highp` floats in fragment shaders, which
the device-px and texel maths need, or no `OES_standard_derivatives`, which finds the texture's
seam and draws the graticule; a shader fails; software GL without `?gl=force`, like the
wallpaper; a lost context that isn't restored within 4 s).

There is no card and no title line: the globe floats on the wallpaper on its own, as if it were
part of it (the Map app has the title and the numbers). It is still a named region: a visually
hidden `<h2 class="sr-only">` ("places i've connected with") labels the `<section>`. The pointer's
way into the app is the globe itself (cursor label "open map"; a click that isn't a drag opens
Map) or, on the flat map, its land; the keyboard's way in without a postcard is an "open map"
button (`.dmap__open`, before the pins in the tab order) that is clipped out of sight like
`.sr-only` until it has keyboard focus (`:focus-visible`, the skip-link pattern). Then it shows
as a small solid pill (`--surface-solid` + `--ink`, the focus ring and a lift), centred in the
box's empty air 10px above the disc (its `top` is a percentage of the box: 7.98% is that air, see
`GLOBE_AIR`), or over the open sea at the bottom of the flat map, AA in every mood. Until it is
first uncovered the widget stays quiet (`data-quiet`: the globe softened, without pins or arcs,
while the welcome card covers it; the button is `visibility: hidden` then, so Tab skips it and no
pill turns up behind the card), and that first uncovering is the reveal (the globe brightens, arcs
fly out from home, pins pop in). The widget is painted under the icons (`.desk__icons` has
`z-index: 1`) and under every window. Only what's drawn takes the pointer: `.dmap-slot` and
`.dmap` are `pointer-events: none`; the globe's disc (`.dglobe__disc`, round through
`border-radius`), the pins and the focused pill opt back in, so the box around the disc is
wallpaper and clicks there reach the desktop.

- **Rendering** (`globeGL.ts`, WebGL 1, its own transparent canvas at `devicePixelRatio` ≤ 2,
  which follows a DPR change, e.g. a move to another screen): one quad over the box, shaded like
  the wallpaper's blobs (same light `L` and bounce `B`, wrap diffuse with lavender shadows, sky
  reflections with the thin-film shimmer, softbox sheen + one soft glint, fresnel rim that turns
  neon at night) but see-through: premultiplied alpha, about 0.1 in the middle (the wallpaper
  shows through) and denser towards the rim; where the sky is warm (sunset) the glass turns
  whiter, so it never reads as a pink plate. Outside the disc a pixel only draws the soft aura (an
  early out), which fades to nothing before the box's edge (no square outline at night). Inside,
  it intersects the sphere front and back, turns both normals into globe space, runs the Equal
  Earth forward projection (its constants are written into the shader from `EQUAL_EARTH` in
  `projection.ts`, the numbers that drew `world.ts`) and samples the land: frosted on the near
  side (a coral blush on Nina's countries, a brighter coast hairline, a faint 30° graticule),
  mirrored, soft and faint on the far side (a blurrier mip, and fainter at night, so it reads as
  depth rather than a second coastline). The land texture is `world.ts` rasterised with `Path2D` into
  one grey channel (ocean 0, land ½, Nina's countries 1): 4096×2048 when the disc is over about
  910 device px (a 2× screen with a disc over ~460px), else 2048×1024, so always at 1× and at
  1.25-1.5× (the disc is at most 760px; ~0.8 texel per device px there, which looks the same on the
  frosted land). Memory with mips: 2.8 MB or 11 MB, about 4× that where `LUMINANCE` is stored as
  RGBA (ANGLE on D3D11, i.e. Chrome and Edge on Windows), hence the high bar for 4096.
  Power-of-two so WebGL 1 can mipmap it (`LUMINANCE`, trilinear + anisotropic).
  It's built in an idle moment (`requestIdleCallback`) about a second after the first frame, so it
  never lands on the desktop's entrance (the glass shows first and the continents frost in). If the
  globe is uncovered before that, `landNow()` moves the build up to the next idle moment (at most
  ~120 ms late, never inside the reveal's layout effect) at 2048 first, and a 4096 one, where the
  globe wants it, follows a few seconds later; and again, sharper, if a resize makes the globe
  outgrow it. Where the texture's edges meet (170°W) the uv jumps most of the way across it
  between neighbouring pixels, which the sampler takes for a footprint as wide as the texture (the
  blurriest mip, and with anisotropic filtering an average along the whole row: a bright line down
  the Pacific). Those pixels (found with `fwidth`) read the texture at an explicit level
  (`EXT_shader_texture_lod`, no footprint), or skip the land (1-2 px) without that extension
  (without `OES_standard_derivatives` there's no `fwidth` to find them: the flat map instead).
  Colours: the wallpaper palette (`readPalette`) + the map's arc tokens (`--wm-arc-a/b`,
  `--wm-heart-b`, read off the `.wm` root), crossfaded on mood changes like the wallpaper, which
  does that with reduced motion and under windows too (MutationObserver on `<html>`; an attribute
  change that leaves the colours as they were, like a window drag's class, is ignored; a hidden
  tab just switches). Party mode sweeps the canvas through the hues (CSS
  `hue-rotate`).
- **Arcs**: `GLOBE_ARCS` are the flat map's `ARCS` + `HOME_LINK` as great circles with a bow off
  the surface (a sine, up to `MAX_LIFT` = 0.15 radii for long hauls). Each frame they're projected
  into screen-space ribbons (CPU, one dynamic buffer, a static index buffer; 5px each side, 10px
  while lit) and drawn twice: the far halves under the glass, the near halves over it. A route
  that goes round the back anywhere (an end, or the middle of a long haul) stays inside the
  globe's outline: its bow gives way to the room left near the horizon through a smooth min (a
  hard one would put an elbow in the line), and it ends at the horizon, fading as it gets there,
  instead of looping off the limb into space or folding back into a hook. Where the drawn line
  bends tighter than its ribbon (a route turning along the limb, seen edge on) the ribbon narrows,
  so it can't fold over itself into a little starburst, and the fragment shader clamps what it
  interpolates (always valid premultiplied colour). The reveal grows each arc from home; a hovered
  / focused pin lights its arc (with flowing dots), a home lights all of its arcs and the dotted 🔗
  to the other home, and the rest step back.
- **Pins** are WorldMap's (`PinParts` + the `.wm-pin*` / `.wm-tip*` / `.wm-doodle*` styles: the
  root is `.wm.wm--widget.dglobe`; 17px targets, 40px on touch via `.wm.dglobe.wm--touch`, which
  doesn't depend on the order the lazy CSS chunks load in), positioned every frame straight in the
  DOM (no React render per frame), a little smaller towards the edge (the mark only, through
  `--dglobe-k`: the hit area stays whole). Crowded ones are nudged apart with `spreadPoints` + a
  tether: 17px, 22px on touch (so the middle of every star you see is its own 40px target, not a
  neighbour's). Each frame's spread starts from the last one's nudges and a pin coming round the
  edge makes room gradually (`weights`), so a cluster never flips its arrangement mid-turn; while
  the globe holds still they stay put. A pin the spread pushes out towards the limb is pulled back
  in along the radius, to r − (its mark's half-size + 2px) (or its true spot's distance, if that
  is further out), and the spread runs again around it, so a star you can see never hangs off the
  globe on the wallpaper. Where crowded pins' hit areas still overlap (touch, the 40px targets),
  the later button would win the overlap, even over the middle of the star next to it: so a click
  or a tap opens the visible pin whose drawn middle is nearest the pointer when it's pressed
  (`nearestPin`, `clickedPin`: a wobble or the globe turning a little before the release doesn't
  swap it; Enter and Space open the focused one), and the mouse's hello goes the same way (it holds
  while a button's down, so it shows the star that will open). The hello points at
  the pin as drawn, above it, or below it where above would leave the box (the `.wm` root clips;
  the box's top edge is well clear of the menu bar). Near the limb
  (`data-side="limb"`) they fade and let the pointer through to the globe; round the back
  (`data-side="back"`) they're invisible and out of the pointer's way, but stay in the
  accessibility tree (`tabIndex` −1), so a screen reader's list doesn't change as the globe turns.
  One roving tab stop for the group, always on a pin you can see (it moves to the frontmost pin
  when its own turns away); ←/→ walk around the globe by longitude, ↑/↓ go to the nearest place
  north / south (nothing that way: stay put), Home/End go to the ends of the ←/→ walk (the
  westernmost and easternmost place), Enter opens the postcard; keyboard focus
  turns the globe to bring the pin to the front (and shows its hello) and holds it still while
  it's in the pins, and any focus landing on a pin round the back turns it too (a click, a tap or
  a postcard handing focus back doesn't hold the spin). A keyboard-focused (`:focus-visible`) pin
  always shows in full; one focused by a click, a tap or a mouse-closed postcard turns round the
  back like the rest (hidden, out of the pointer's way) until a key is pressed on it, which makes
  it keyboard focus (the browser shows its ring from then on): it holds the spin, comes to the
  front and says hello. The
  handwritten "my homes ♥" doodle points at the hearts while they face you (`fitDoodle`): its
  arrow's tip on a heart's edge, aimed at its middle, preferably Busan's lower right with the words
  out over the sea, where no flights go; where Japan's or China's pins (or the box's edge) are in
  the way it swings about its tip (up to 30° there, as at the rest pose, where Kobe and Osaka are
  nudged right under Busan), or is mirrored to point from above and/or at Qingdao from the left,
  with a smaller swing (Europe's flights cross the words up there, behind their halo). Its tip
  stays 12px from any other pin on a full-size globe (Jeju), its arrow and words clear of every
  visible pin, all of it inside the box; it keeps its spot while that still fits
  and fades in where it lands when it has to move. It's hidden only when the hearts near the limb
  or turn away, nothing around them fits, or a hello shows.
- **Motion & cost**: one slow turn every 140 s (`TURN`, about 2.6°/s; eastwards, like the Earth),
  starting 22° west of the homes (`REST_LON`: Europe's stars sit on the visible edge, so their
  flights land on them);
  pointing at the globe or keyboard focus on a pin eases the spin to a stop, a hovered pin stops
  it at once; dragging spins it, from the disc or from a pin (and tips it a little, which settles
  back once nothing's pointed at), with a short glide after a flick (a button released outside the
  window ends the drag too); a click that isn't a drag opens Map from the widget's rect and a pin
  opens its postcard. A press keeps the pointer (pointer capture) until it's let go, and a held
  mouse button keeps the hello where it is, so a crowded pin's click can't land on a neighbour the
  hello raised over it. The disc and the pins' group play their click sound themselves, on the
  click that opens the map or a postcard (`data-click-sound="self"` keeps ClickBurst from clicking
  on pointerdown, so a drag that only spins it is quiet). The loop caps
  at 30 fps (60 while dragging, gliding or turning to a pin), sleeps whenever nothing moves (so a
  hovered globe or a home's hello costs nothing: only a star's lit flight has dots flowing), and
  stops while `paused` (only a turn to a focused pin, a drag and its glide, or a mood's crossfade
  finish; the turn itself holds) and while the tab is hidden (the last frame stays). When the loop
  goes to sleep it draws once more, so a change that lands while a frame is on its way (reduced
  motion switched on: back to the rest pose) shows at once. The hello's size is measured when
  it changes, not per frame. Reduced motion: no turning, glide or reveal, just a still globe in
  the rest pose (a drag moves it and it stays where it's left; focus jumps). A lost context
  redraws when it's restored.

**Nina's arcade beside the globe**: the desktop keeps just two wallpaper widgets, the globe and
Nina's arcade (Hoops and Flags, playable right there, see "The arcade (Hoops, Flags), likes and the
leaderboards"). `shell/desktop/deskDecor.ts`'s `planDecor` places the arcade: from 1100px
(`ARCADE_FROM`; narrower, the globe has the middle to itself and the games are in the dock), halfway
down the strip the globe leaves on the right, tucked in beside the round disc; where that's too
tight, standing on the dock's edge (`DOCK_AIR`, 10px over it) left of the Trash, then the other
corners. It slides away from its spot's edge (8px steps, at most to the middle of the screen) to find
room, at the biggest scale that fits there (0.8 up to 1, or up to `vh / 790` on a tall screen, at
most 1.3). Where it fits nowhere (a short screen, or the wide flat map), a small card that opens the
games (`MINI`, `DeskArcadeMini.tsx`) takes its place. The box keeps clear of the globe's disc plus a
margin for the arcs over its limb (`deskSlots.ts`' `mapWidgetPlan`; not its square box), or 12px of
the flat map's box when the globe can't run (`useNoGlobe`, set through DeskMap's `onNoGlobe`), of
the icons, the dock and the menu bar (`TOP_AIR`, 18px under it).
`shell/desktop/DecorLayer.tsx` (main bundle, tiny) renders it: one slot (`.decor-slot`, the widget's
full-size box scaled about its anchor, `slot.origin`; `z-index: 0` like the map's: under the icons,
so a dragged icon stays on top, and every window), its code fetched while the boot screen plays and
rendered once the desktop comes in (after the welcome card's moment, `intro.ts`). It first shows
once no window touches its spot at all, so the welcome card never opens over a half-hidden one (once
per visit: a resize that drops and brings it back doesn't wait again, nor play its entrance again:
`data-again`). The game holds still while any window is in front (see below). In the tab order it
comes after the globe.

## The arcade (Hoops, Flags), likes and the leaderboards

Two games, each with its own leaderboard: **Hoops** (`src/apps/hoops/`), an arcade basketball
shootout that lasts until the third miss, and **Flags** (`src/apps/flags/`), a 60-second flag quiz. On the desktop they share one
widget, **Nina's arcade** (`shell/desktop/DeskArcade.tsx`), a tab each.

**Hoops**

- `engine.ts` is the game with no React in it: `new Hoops({ mood, reduced, emit, sound })`, then
  `start()`, `step(dt)` (fixed 1/120 s steps), `draw(ctx)` and `pointer()` / `key()` input on a
  360×480 canvas. The ball flies in real 3D (meters, gravity, a ring-shaped rim it can rattle on,
  a backboard to bank off, a cloth net that the ball pushes through); the court is drawn with a made-up perspective (`proj`, with a bent
  floor line `floorY`), because no real camera shows a big ball at the bottom of an upright phone
  and a big hoop you look into from above. A shot comes from the swipe: its length is the power
  (a little slack around perfect), its direction drawn from the ball is the aim. Rules: a basket
  2, a swish 3, three in a row and you're on fire (every basket ×2 until a miss); the third
  miss ends the round (`MISSES`), and balls still in the air then still count. The hoop stands
  still, then levels (`LEVELS`, by baskets made) make it slide, faster, zigzag and bob, each
  new level giving a lost ball back. A shot flies for about a second, so the hoop moves at an
  even speed (a softened triangle wave) that a player can learn to lead. Around
  it: an arena (crowd that jumps on big shots, LED ticker, marquee, spotlights, wood floor),
  pops, screen shake, flames when on fire and confetti on a new level. With reduced motion
  there's no confetti, flames, shake or jumping crowd (the ball and the hoop still move: it is
  the game). Its sounds are in `os/sound.ts` (`shoot`, `swish`, `rim`, `miss`, `cheer`,
  `levelup`, …).
- `Cabinet.tsx` is the cabinet round the game: the rAF loop (real time down to 10 fps, then slow
  motion rather than jumps), the score bar (score, balls left, level and on fire ×2), the intro /
  paused / game-over cards (the game-over card: the score, baskets out of shots, swishes, best
  streak and level, then the name form). A round goes `ready` → `countdown` (3, 2, 1) → `play` →
  `final` (the third miss: the balls still in the air land, and count) → `over`. A round holds
  still while it's out of sight (`hold`), the tab is hidden or the page loses focus, and resumes
  only when the visitor presses "keep playing". Between rounds it paints a third as often, and
  out of sight not at all. The canvas is sized to its box and drawn at the size it really shows (a
  CSS scale on the way counts, so it stays sharp in a scaled desk slot). Two looks: `window` and
  `desk` (compact: the score, the balls left and on fire sit on the court while a round is on).
- `index.tsx` is the app: the cabinet with the board beside it (below it when narrow). It holds
  while its window isn't the focused one. The court is sized to the height that's really there
  (`.hoops` is a size container), so the ball stays on screen on short phones. `HoopArt.tsx` is
  its picture on the phone's launcher.

**Flags**

- `countries.ts`: the 193 member states of the United Nations except Afghanistan (which flag
  stands for it is disputed), each with its English name, a `tier` (1: most people know the flag,
  3: a real test) and its region; `LOOKALIKES` (flags often confused: Chad and Romania, Ireland and
  Côte d’Ivoire, the Nordic crosses, …) and `TWINS` (near copies at 4:3, like Indonesia and
  Monaco: never offered together). The flags are flag-icons' 4:3 SVGs (MIT, `public/flags/`,
  unchanged, licence alongside), loaded one at a time as `<img>` from the site itself
  (`flagUrl.ts`); the next question's flag is fetched while the current one shows.
- `quiz.ts` is the quiz with no React in it: `new Quiz()`, then `next()` (a flag not asked yet this
  round, and four names) and `answer()`. The round is 60 seconds of thinking time: `tick()` is
  called only while a flag is up and waiting (not while it loads, nor while an answer shows). A
  right answer is 1 point, 2 once you're on fire (five in a row); a wrong one costs 3 seconds and
  the streak, and goes on the list of flags that got away. It starts with tier-1 flags and
  well-known names to choose from; tiers 2 and 3 come in as the round goes on, and the wrong
  answers get sneakier (look-alikes, then neighbours from the same region).
- `FlagGame.tsx` is the game round the quiz: the clock, the flag (a 4:3 card; the answer's colours
  fade in but never out, so the next flag never shows the last one's), the four names (keys 1–4),
  the countdown and the intro / paused / time's-up cards. Like the cabinet it has `window` and
  `desk` looks and holds while out of sight, and while it's paused the flag and the names are
  hidden (no free thinking time). The time's-up card takes the game's place in the flow, so a long
  one scrolls with the window; in the app it shows up to four flags that got away. The flag's
  `alt` is "Mystery flag 3" (naming it would give the answer away; WCAG's test exception), and a
  polite live region says each answer. `FlagFan.tsx` is its picture on the phone's launcher.
- `index.tsx` is the app: the game with the board beside it, holding while its window isn't the
  focused one.

**What they share** (`components/arcade/`): `Board.tsx` (a game's top 10, the world's or this
device's while not connected, its rules as children), `ScorePost.tsx` (the name form on a round's
end card, Hoops' game-over or Flags' time's-up, and where the score landed; it lives on the card,
so a new round drops a post still on its way), `ScoreLine.tsx` (a launcher's high-score line)
and `usePageActive.ts`; styles in `arcade.css` (`.hpost`, `.hboard`).

**Nina's arcade on the desktop** (`shell/desktop/DeskArcade.tsx`, slot `ARCADE`, 272 × 392, see
"Desktop decor"): a tab per game (`role="tablist"`, ← → between them; the last one picked is
remembered in `localStorage['ninaos-arcade-tab']`), each game in its compact look under it, and
a header button with the game's high score (the world's, or this device's best) that opens its
app, where the whole board is (so does "board ↗" after a round). A game is set up the first time
its tab shows (Flags' code loads then, or when the pointer heads for its tab) and kept, holding
while its tab is hidden. A round holds while any window is in front; clicking the widget (any of
the wallpaper) or keyboard focus landing in it puts the windows behind, as on a real desktop.
Where it doesn't fit, `DeskArcadeMini.tsx` (slot `MINI`, 248 × 100) is a small card with a button
per game (its high score) that opens it. Styles: `deskarcade.css`.

**The like button** (`components/LikeButton.tsx`, variants `bar` in the menu bar and `widget` on
the phone home screen) and **the leaderboards** keep their state in `lib/`:

- `lib/supabase.ts`: the shared fetch-only client (env, key headers, timeouts, `rpc()`); the
  guestbook uses its env and headers too.
- `lib/stats.ts`: `useStats` (`likes`, each game's top score: `hoops`, `flags`, and `status`; the
  `Game` type). `initLikes()` (called once by `App` after boot: when the page is idle, 3 s on at
  the latest) runs `loadStats()`: one `ninaos_stats` request, and nothing at all when not
  connected. A missing function (the SQL not run yet) turns everything to on-device mode for the
  visit (`status: 'off'`).
- `lib/likes.ts`: `useLike` + `toggleLike()`: one like per browser, shown at once and undone if
  the database says no. The browser makes up a random id on its first like and keeps it with the
  liked flag and whether the database has it (`localStorage['ninaos-like-v1']`; in memory when
  storage is blocked). Not connected: the like stays in the browser and no number shows (never a
  made-up one). It is never sent later by itself: once the counter is live the heart starts empty
  again, so the stats request stays the only one nobody pressed a button for.
- `lib/arcade.ts`, every function per game: `startRound(game)` (asks the database for a round id
  when a round starts), `postScore(game, run, name, score)`, `loadBoard(game)` /
  `useBoard(game, pick)`, the personal bests (`useLocalBest`) and this device's boards
  (`localStorage['ninaos-hoops-v1']`, `['ninaos-flags-v1']`), and `useHeadline(game)` (with
  `launcherLabel`) for the "high score 64 · NIN" lines on the launchers and the arcade's header.
  The field starts with the name used last in either game (a name saved as arcade initials,
  before names, carries over).
- `lib/names.ts`: what a name on a board may be, kept in step with the SQL: 1–20 characters,
  letters and numbers in any script, spaces and `. ' ’ - _ ·`; no links, emoji, symbols or
  invisible / direction-flipping characters; a short list of rude words (anywhere for the
  unmistakable ones, as whole words for short ones that hide inside names). `cleanName` tidies
  the field as you type (NFC, single spaces, 20 at most), `nameProblem` says what's wrong, and
  `readName` cleans names read back from the network or storage before they're shown (the board
  cuts long ones short with …, whole on hover).
- `supabase/likes-arcade.sql`: the tables, row level security and the four functions
  (`ninaos_stats`, `ninaos_like`, `ninaos_arcade_start`, `ninaos_arcade_submit`) that do every
  write and check it (a round's score needs its id, once; Hoops, whose round lasts until the
  third miss: within 3 hours of the start, at least 3 s after it, at most 16 points a second since
  then, scores 0–100000; Flags: within 30 min, at least 10 s, at most 5 points a second, 400 in
  all; per-minute flood guards; the best 500 scores of each game kept). Re-running it upgrades an
  older copy in place (the `game`, name and score checks, the Hoops rules) and keeps what's there;
  a copy from the timed Hoops refuses Hoops rounds shorter than 40 s or over 520 points until it's
  re-run. Setup and upkeep: `docs/GUESTBOOK.md` → Likes and high scores.

Where they show: the like pill in the desktop menu bar (always on top); the games on the
desktop's arcade widget (or its small card), on the dock (no desktop icons: a 9th would spill into
a second column) and in the desktop's right-click menu, and on the phone the play row first under
the opening screen (`shell/mobile/PlayRow.tsx`: the Hoops widget and the like widget side by side, the
flag quiz across the row under them; no grid icons, which would leave Trash alone on a second
row).

## Cursor contract (`src/fx/Cursor.tsx`)

- Active only for fine pointers, and never in forced-colors (high contrast) mode, where the orb's
  gradients would vanish. When active it adds `html.has-custom-cursor`, which hides the native cursor.
- **Hover state** turns on automatically over `a, button, [role=button], [role=menuitem],
  [role=tab], [role=option], label, select, summary, [data-cursor]`.
- `data-cursor="drag" | "text" | "zoom" | "none"` changes the orb style. `none` hides the orb (e.g. canvas games).
- `data-cursor-label="open"` shows a tiny label pill beside the orb (e.g. on project tiles). It also
  works on non-interactive elements (the boot screen uses `data-cursor-label="skip"`); the nearest
  clickable element wins when both apply.
- `data-cursor="none"` also hands the native pointer back to the app and turns off click bursts there.
- ClickBurst plays the `click` sound on pointerdown over anything clickable (`[data-cursor]`
  included). Inside `[data-click-sound="self"]` it doesn't: that element plays it on its own real
  click (the desktop globe's disc and pins, where a press is often a drag that only spins it).
- Inputs, textareas and `[contenteditable]` keep the native text caret.
- The cursor plays the `hover` sound itself when it enters a clickable thing, so apps never call
  `playSound('hover')`. The shared "what is clickable" selector lives in `src/fx/interactive.ts`.

## Effects & secrets

- `playSound(name)` must be safe to call anywhere. It is a no-op while sound is off.
- `discover(secretId)` from `src/os/secrets.ts` records an easter egg and notifies the visitor.
  Shell owners call `discover('logo')` when the logo / status-bar name is tapped 5× within 2s.
  Chat calls `discover('chat-all')` when every question has been asked. The Trash app calls
  `discover('trash')`, and the Guestbook calls `discover('guestbook')` when a note is sent (or
  kept on the device). Konami, typed-nina and night are handled in `fx/EasterEggs.tsx`; on touch
  screens konami is swiped (↑↑↓↓←→←→ on the home screen) and "nina" is typed into any text box,
  and the trackers (Trash, About NinaOS) show each secret's `touchHint` there. The hints are
  meant to be easy: where to look plus a nudge.
- `notify({ title, body?, icon?, appId?, duration? })` shows a toast.

## Coral and the ink on it

- Text or glyphs on `--accent` (coral) use `--on-accent`. In sunrise and sunset that is plum
  (`--plum-900`, ≈5.7:1 on coral-500), at night a dark ink. Use the bright token coral (or a
  `--coral-400 → --accent` gradient) for primary buttons, chat bubbles, badges and the phone
  greeting buttons; don't darken coral to make white text pass.
- Selection highlights (desktop icon labels, Trash file names, the cursor label pill) are the deep
  `--accent-ink` with `--ink-inverse` text (white by day, plum at night).

## Shared DOM hooks (stable selectors other modules may rely on)

| Hook | Where | Meaning |
| --- | --- | --- |
| `[data-window-id="<id>"]`, `[data-app="<appId>"]` | desktop `.win` root (role=dialog) | One window. Projects' `/` search shortcut listens on `closest('[data-window-id], [role=dialog]')`. |
| `.win.is-focused`, `.win.is-max`, `.win--chromeless` | desktop window | Focused / maximized / chromeless. Chromeless frames and bodies use `overflow: visible` so the welcome card's avatar and stickers can poke out; normal windows clip and set `container-type: inline-size`. |
| `[data-window-drag]` | inside a chromeless app | Starts a window drag on pointerdown (not on buttons/links/inputs). Pair it with `data-cursor="drag"`. |
| `[data-dock-app="<appId>"]`, `[data-dock-window="<id>"]` | dock buttons | Dock icon of an app / tile of a minimized window without its own icon (e.g. a project). |
| `[data-desk-icon="<appId>"]` | desktop icon wrapper | The desktop icon (its `.dicon__btn` opens on double-click / Enter). |
| `.dmap-slot`, `.dmap`, `.dmap--globe` / `.dmap--flat`, `.dmap__open` | desktop map widget | The travel globe (or its flat fallback) floating in the middle of the desktop (slot placed by `MapWidget`, widget from `apps/map/DeskMap`), and its keyboard-only "open map" button (out of sight until it has keyboard focus). |
| `.decor-slot`, `.darcade-slot`, `.darcade-mini-slot` | desktop arcade | The arcade's slot (placed by `DecorLayer` from `deskDecor.ts`), or its small card's on a short screen. |
| `.like`, `.like--bar` / `.like--widget`, `.like[aria-pressed]` | the like button | One like button (menu bar pill, phone widget). Both share one state: `aria-pressed` is this browser's like, `data-busy` while it's on its way. |
| `.darcade`, `.darcade__tab[aria-selected]`, `.darcade__board`, `.darcade-mini`, `.mwidget--hoops`, `.mwidget--flags`, `.mplay` | desktop / phone home | Nina's arcade on the desktop (`.darcade-slot`): its tabs (one per game) and header button ("🏆 64 NIN ↗", opens the game's app); the small card that stands in for it on a short screen (`.darcade-mini-slot`, a `.darcade-mini__game` per game); the phone's game widgets; `.mplay` is the phone row under the greeting. |
| `.hoops__play[data-phase][data-paused]`, `.hoops__play--window` / `--desk`, `.hoops__canvas` | Hoops | The cabinet (`data-phase`: `ready` / `countdown` / `play` / `final` (after the third miss, while the last balls land) / `over`; in the app or on the desktop) and its court. |
| `.flags__play[data-phase][data-paused][data-fire]`, `.flags__play--window` / `--desk`, `.flags__img`, `.flags__choice[data-state]` | Flags | The game (`data-phase`: `ready` / `countdown` / `play` / `over`; `data-fire` while on fire), the flag showing (its `src` names the answer: tests read it), and the four names (`data-state` after an answer: `right` / `wrong` / `dim`). |
| `.hpost`, `.hpost__name`, `.hpost__posted`, `.hboard__row[data-mine]` | both games | The name form after a round (`data-compact` on a desk widget), the line saying where the score landed (with the name, `.hpost__who`), and the board row just posted (in the app). |
| `.dglobe`, `.dglobe__disc`, `.dglobe__canvas` | desktop globe | The globe's root (also `.wm.wm--widget`), its clickable / draggable disc and its WebGL canvas. Its pins are `.wm-pin[data-place]` with `data-side="front"`, `"limb"` (faint, no pointer) or `"back"` (invisible, no pointer, still in the accessibility tree). |
| `.wm`, `.wm-pin`, `[data-arc="<placeId>"]` | inside a WorldMap | The map surface, its pin buttons, and a place's flight arc (`.is-lit`, `.is-flying`). |
| `getAnchor(appId)` | `os/anchors.ts` | Screen rect of the dock icon (desktop) or home icon (phone). The guestbook anchor is the paper plane's landing target. |
| `.mshell`, `.mstatus`, `.msheet`, `--mshell-sb` | phone shell | `--mshell-sb` (44px + top safe area) is only defined inside `.mshell`; code outside the shell (the Toaster) uses `calc(44px + env(safe-area-inset-top))`. |
| `.mhome-wrap.is-lifting` | phone shell home layer | A sheet is being dragged down by its header. The wallpaper (which rests while a full-screen sheet covers it) wakes up while this is set. |
| `.mgreet`, `[data-reveal="card" \| "icons"][data-shown]` | phone home screen | The first screen (Greeting: `min-height: 100%` of the scroller, so status bar to dock). Below it, HomeScreen sets `data-shown` (and `--d`, a stagger) on what has been scrolled clear of the dock: a `card` rises in, an `icons` group pops its `[data-pop]` icons. |
| `.dshell[data-intro]`, `.dmap-slot[data-intro]` | desktop shell | The desktop is still to come (`intro.ts`): only the welcome card is out; the globe is set up but out of sight. |
| `html.has-custom-cursor`, `html[data-mood]`, `html[data-party]` | root | Custom cursor active / current mood / party mode. |

## Shared helpers (reuse instead of re-implementing)

- `src/apps/projects/shared.ts`: `openProject(project, fromEl)` (the one way to open a project
  window: same `windowId`/`params`/`title` everywhere, animating from the clicked element),
  `bentoLayout()` / `bentoOrder()`, `PROJECT_ORDER`, `nextProject(id)`, `matches(project, query)`
  (accent-insensitive search), `categoryOf()`, `yearLabel()`.
- `src/apps/project/Lightbox.tsx`: `<Lightbox images index onIndex onClose label />`, an accessible
  in-app lightbox (keys, swipe, pinch, focus trap, focus return). Render it inside the app and make the
  scroller `inert` while it is open (About and Project do this). In a phone sheet it moves into the
  sheet's panel (covering the header) and the back gesture closes it first.
- `src/lib/useBackDismiss.ts`: `const close = useBackDismiss(onClose)` gives an in-app
  overlay its own phone history entry, so back closes the overlay, not the sheet (Lightbox, Trash preview).
- `src/lib/windowStash.ts`: `keepForWindow(windowId, key, value)` / `peekStash(windowId, key)` carry app
  state across the desktop ⇄ phone shell swap (which remounts every app) for as long as the window is
  open (Chat's conversation and unsent message, the Guestbook draft).
- `src/apps/project/nowPlaying.ts`: the one project video allowed to play across all windows.
- `src/apps/welcome/Stickers.tsx`: `<Sticker kind size bob tilt />` die-cut stickers,
  `<ConnectText text />` (highlights "🔗 connect"), `<DrawnAvatar initial />`, plus the `.wk-chip`
  and `.wk-draft` classes.
- `src/components/LangText.tsx`: `<LangText text />` wraps Korean / Chinese runs in
  `<span lang="ko|zh">` for screen readers. Use it for visible content text that may contain them.
- `src/apps/project/media.ts`: `ratioOf(src)` intrinsic aspect ratios of the photos in
  `public/media` (regenerate when photos change; unknown photos fall back to 4:3).
- Small photo copies: `python3 scripts/resize-photos.py` writes `<name>-640.webp` next to every
  photo and lists them in `src/components/photoWidths.ts`. Thumbnails pass their drawn width as
  `sizes` (`<CoverArt sizes="96px" …/>`, or `{...responsiveProps(src, sizes)}` from
  `src/components/responsiveImage.ts` on a plain `<img>`) to get a srcset; heroes and the lightbox
  leave it out and keep the full photo.
- `src/fx/fxEngine.ts`: one shared particle canvas. Call `acquire()` on mount and the returned
  release on unmount, then use the ready-made effects `sparkle`, `burst`, `tinyRing`,
  `confettiBurst`, `confettiRain`, `partySprinkle`, `heartsUp`, or `spawn()` a custom particle.
- `<Reveal>` toggles `data-revealed="true"` on its element straight in the DOM (no re-render), so
  CSS can hang reveal choreography off `.your-class[data-revealed='true']`. `<CountUp>` writes its
  digits in rAF and exposes only the final value to screen readers.

## Layers (z-index tokens)

wallpaper 0 · desktop 10 · windows 100+z · dock 5000 · menubar 5100 · menus 5200 ·
toasts 6000 · boot 9000 · fx 9500 · cursor 10000.

## Content

All personal content lives in `src/content/*.ts` and is typed in `src/content/types.ts`.
It is REAL content imported from Nina's old site (16 projects with photos, stats, stories and
YouTube videos; her profile; chat answers; a playlist of songs from her dance page). Things to know:

- **Categories** are Nina's own four ways to 🔗 connect: Explorations, Initiatives, Leadership,
  Long-Term Pursuits. Each has a `blurb` in her words, which works well as a folder/sidebar header.
- **Projects** may have `subtitle`, `coverAlt`, `role`, `stats` (count-up tiles), `story` sections
  (with optional `image`), `gallery` (photos, for a lightbox), `videos` (YouTube ids: show a
  thumbnail strip using `https://i.ytimg.com/vi/<id>/hqdefault.jpg` and swap in the
  `https://www.youtube-nocookie.com/embed/<id>?autoplay=1` iframe only on click), and `links`.
  `year` may be `''` and `sortDate` may be `0` (undated). The timeline puts those in an
  "along the way" group, never a fake date. `featured: true` marks the big bento tiles.
  Story `body` paragraphs are separated by `\n\n`.
- **Profile** has `aka`, `origin`, `superpower` ("to 🔗 connect…", which is her signature theme, so use it
  prominently), `intro` lines, `photos` (with captions) for About, `languages`, `funFacts` and `avatar`.
- **Chat** questions may have `openProjectId`, which opens that project's window (it wins over `openApp`).
- **Places** (`places.ts`) are the travel map's pins: 2 homes + visited places, each with a local-script
  name, country codes, lat/lon, `greetings` (hello in the local language, with a `lang` tag) and an empty
  `note` for Nina's postcard. `relatedProjects` / `photo` are set only where the content says it happened
  there. Use the derived `placeStats`, `placeCountries` and `homes` rather than counting in the UI.
- **Map geometry**: `world.ts` is generated by `node scripts/build-world-map.mjs` from Natural Earth via the
  `world-atlas` + `topojson-client` devDependencies (the one exception to "no new dependencies": only the
  generator imports them, the bundle ships plain path strings). The generator imports `projection.ts`, so
  pins and coastlines share the same math; re-run it after changing any projection constant
  (`world.BUILT_FOR` must equal `PROJECTION_KEY`). `world.ts` is ~65 KB: import it only from lazy map code.
- Photos are WebP in `public/media/<project-id>/`, referenced as `media/<id>/<file>.webp`. Always
  `loading="lazy"` + `decoding="async"`, with explicit aspect ratios to avoid layout shift.
UI must never hard-code personal facts. Items with `placeholder: true` are still waiting
for Nina's real content. The UI may show a subtle "draft" marker for them, but it must still look good.
Images live in `public/media/` and are referenced with relative paths (`media/x.jpg`), so the
site works at any path (`base: './'`): at the top of a domain (Vercel today) or in a sub-folder.

## The chat's AI

Typed Chat messages that aren't one of the questions go to `api/chat.js`, a Vercel Function
(the site's only server code; plain JavaScript, type-checked through JSDoc by
`tsconfig.api.json`). `src/lib/ninaChat.ts` asks it once whether it's on (`GET /api/chat` →
`{ on }`, true once `ANTHROPIC_API_KEY` is set on Vercel), then posts the conversation so far
(the newest bubbles, up to 80; the input takes 240 characters); it answers with 1–4 bubbles,
which the Chat app types out like any other answer. Off (no key, the dev server without
`.env.local`, any other host), the Chat app keeps to the pre-written FALLBACK and shows no AI
note; a reply that comes back "off" (an Anthropic error only the owner can fix) switches that
visitor's chat back to it too. The function turns away a post without the site's own Origin,
checks the conversation (a visitor's message is 300 characters at most; the last 24 turns, up to
6000 characters, reach Claude), counts the reply against the flood guards (per visitor and per
server instance) and the site's daily cap in Supabase (`ninaos_chat_ticket`,
`supabase/chat.sql`; until that's run, only the per-instance guards apply; it counts every
ticket asked for, and the public key can run it up, so it's a soft cap), then asks Claude
(`claude-opus-5-5` at low effort, or `CHAT_MODEL`) with a cached system prompt: `SITE_RULES` +
`api/_facts.js` (the site's content as text with campus clues taken out, generated from
`src/content/` by `scripts/chat-facts.mjs`, which `npm run build` runs first) + Nina's `PERSONA`.
A reply that still carries a clue (or a word from `CHAT_PRIVATE_WORDS`) is withheld. In dev,
`vite.config.ts` serves the same function at `/api/chat`. Setup, costs and limits:
[CHAT.md](CHAT.md).

## Privacy

The site is static and keeps what it sends to others to a minimum. Keep these true, and keep the
privacy note in `shell/desktop/AboutDialog.tsx` (`PrivacyList`) in step with them:

- **Where the note lives**: About NinaOS (`AboutDialog`) has a `<details>` privacy section. Both shells
  render the dialog; `useShellUI().openPrivacy()` opens it unfolded and focused on that section (the
  menu bar's **NinaOS → Privacy**, and the phone home screen's "about & privacy" link), `openAbout()`
  opens it folded.
- **No tracking**: no analytics, ads or cookies. `localStorage` holds only visitor settings
  (`os/settings.ts`), desktop icon spots, the guestbook's local bits, each game's best and this
  device's board (`ninaos-hoops-v1`, `ninaos-flags-v1`), the arcade widget's last tab
  (`ninaos-arcade-tab`), and the like (`ninaos-like-v1`: a random id and the liked flag, sent only
  with a like).
- **Third parties only on a visitor's action**: Supabase when the Guestbook opens or a note is sent
  (`lib/guestbook.ts`), when a game opens (its board), a round starts or a score or a like is sent
  (`lib/arcade.ts`, `lib/likes.ts`). The one exception: once Supabase is connected, `lib/stats.ts`
  asks it for the like count and the games' high scores in one request after boot, so everyone
  sees them (the quiz's flags are the site's own files, `public/flags/`); Spotify's iFrame API script and embed only on the first press of play
  (`os/spotify.ts`; opening Music loads nothing); YouTube thumbnails (`i.ytimg.com`, no referrer)
  when a project window with videos opens, and the `youtube-nocookie.com` player only on play
  (`apps/project/Videos.tsx`). Fonts are self-hosted. Don't add a script, font, image or iframe
  from another origin that loads on its own.
- **Chat**: the question chips stay pre-written (`content/chat.ts`) and send nothing anywhere. A
  typed message goes, with the chat so far, through the site's own Vercel Function
  (`api/chat.js`, same origin) to Anthropic's Claude for the AI reply; the function stores and logs
  none of it (its log lines say what went wrong, never what was said). The only thing kept is a
  count per day of the replies asked for in Supabase (`chat_usage_ninaos`: a date and a number, no
  messages or addresses). What the AI is told (`api/_facts.js`) has the campus clues taken out by
  `scripts/chat-facts.mjs`, and a reply that still names one, or a word from
  `CHAT_PRIVATE_WORDS` (set in Vercel, never in the repo), is withheld.
- **Photos**: `scripts/resize-photos.py` strips EXIF / XMP / IPTC / comments losslessly from every image
  in `public/` (orientation and colour profiles survive); the deploy workflow runs it again on `dist/`
  (`--strip-only dist`) so nothing slips onto the live site.
- **Content**: no personal contact details, and other people appear by role, not by name or
  recognisable face, unless they agreed (see `docs/DESIGN.md` → Privacy).

## Quality bar

- `npm run build` (tsc + vite) and `npm run lint` (oxlint) must pass.
- No console errors. Clean up every listener, rAF and observer on unmount.
- 60fps: animate only `transform` / `opacity` / `filter` and avoid layout thrash during drags
  (use motion values or rAF, and commit to the store on pointerup).
- Respect `prefers-reduced-motion`. Work without WebGL. Keyboard and screen-reader friendly.
