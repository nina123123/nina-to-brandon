import type { Palette, RGB } from '../../fx/wallpaper/palette'
import { AIR, GLOBE_ARCS, rasterizeLand, rotate, type Vec3 } from './globeGeo'
import { CENTER_LON, EQUAL_EARTH, NORTH_LAT, SOUTH_LAT, VIEW_H } from './projection'

/*
 * The desktop globe's WebGL (1) renderer: a glass marble made of the same
 * pearly material as the wallpaper's blobs (fx/wallpaper/shader.ts: same light
 * L and bounce B, wrap diffuse with lavender shadows, sky reflections with a
 * thin-film shimmer, a softbox sheen + one soft glint, fresnel rim that turns
 * neon at night), but see-through: the canvas is transparent and the wallpaper
 * shows through the body (a whiter glass when the sky is warm, so a sunset
 * doesn't turn it into a pink plate). On it, frosted land with a coral blush
 * on Nina's countries; through it, the far side's land, mirrored and faint.
 *
 * Draw order per frame (premultiplied alpha): the far halves of the flight
 * arcs, the globe (one quad over the box: far land → glass → near land →
 * highlights inside the disc; outside it only a soft aura that is gone before
 * the box's edge), the near halves of the arcs. A route over the horizon comes
 * down to the surface and fades where it would hang off the limb in space.
 * Pins are DOM buttons on top (DeskGlobe).
 *
 * No frame loop here: DeskGlobe owns time, input and the loop, and calls
 * draw() with the pose. The land texture (world.ts rasterised, one channel:
 * ocean 0, land ½, Nina's countries 1) is built in an idle moment a little
 * after the first frame, so the desktop's entrance stays smooth: the marble
 * appears first and the continents frost in (landNow() moves that up to the
 * next idle moment, at 2048 first, for when the globe is uncovered before then).
 *
 * Needs highp floats in fragment shaders and OES_standard_derivatives (the
 * land's seam and the graticule): without them init fails and DeskMap shows
 * the flat map.
 */

export type GlobeColors = {
  pal: Palette
  night: number
  /** arc gradient: home end → place end */
  arcA: RGB
  arcB: RGB
  /** the dotted 🔗 between the homes */
  link: RGB
}

export type GlobeArcState = {
  /** 0 → 1: how much of the route has been drawn (the reveal) */
  progress: number
  /** 0 → 1: lit by a hovered / focused pin */
  lit: number
  /** the one arc being pointed at: dots flow along it */
  hot: boolean
  /** something else is lit, so this one steps back */
  dim: number
}

export type GlobeFrame = {
  /** globe → view rotation (globeGeo.viewMatrix) */
  m: Float32Array
  /** disc centre and radius, CSS px in the canvas */
  cx: number
  cy: number
  r: number
  colors: GlobeColors
  arcs: GlobeArcState[]
  /** seconds, for the shimmer and the flowing dots */
  time: number
  /** 0 → 1: the pointer is on the globe (the land brightens a touch) */
  hover: number
}

export type GlobeRenderer = {
  /** canvas size in CSS px and the device pixel ratio to render at */
  resize: (w: number, h: number, dpr: number) => void
  draw: (frame: GlobeFrame) => void
  /** the continents are fading in (for ~0.6 s once they're built): keep drawing */
  landFading: () => boolean
  /** build the land soon (the next idle moment) if it's still waiting (the globe was just uncovered) */
  landNow: () => void
  destroy: () => void
}

type Options = {
  /** ignore failIfMajorPerformanceCaveat (?gl=force: headless screenshots on software GL) */
  force: boolean
  /** the context is gone (the canvas is blank until restored) */
  onLost: () => void
  /** back after a loss: draw again */
  onRestored: () => void
  /** couldn't come back after a loss (shaders, textures): use the flat map */
  onFail: () => void
  /** the continents are in: draw (they fade in over ~0.6 s) */
  onLand: () => void
}

/* ── shaders ──────────────────────────────────────────────────────── */

const GLOBE_VERT = /* glsl */ `
attribute vec2 aPos;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uExtent;
void main() {
  vec2 p = uCenter + aPos * uExtent;
  gl_Position = vec4(p / uRes * 2.0 - 1.0, 0.0, 1.0);
}
`

const f8 = (n: number) => n.toFixed(8)

function globeFrag(lod: boolean) {
  const E = EQUAL_EARTH
  const RAD = Math.PI / 180
  return /* glsl */ `
#extension GL_OES_standard_derivatives : enable
${lod ? '#extension GL_EXT_shader_texture_lod : enable' : ''}
precision highp float;

uniform vec2 uCenter;
uniform float uR;
uniform float uPx;
uniform mat3 uRot;
uniform sampler2D uLand;
uniform float uLandOn;
uniform vec3 uSkyA;
uniform vec3 uSkyB;
uniform vec3 uSkyC;
uniform vec3 uSkyD;
uniform vec3 uSkyE;
uniform float uNight;
uniform float uTime;
uniform float uHover;

const float PI = 3.14159265358979;
/* the box around the disc, in radii (globeGeo AIR) */
const float AIR = ${f8(AIR)};
/* Equal Earth, from projection.ts (EQUAL_EARTH): the same numbers that drew world.ts */
const float A1 = ${f8(E.A1)};
const float A2 = ${f8(E.A2)};
const float A3 = ${f8(E.A3)};
const float A4 = ${f8(E.A4)};
const float EE_M = ${f8(E.M)};
const float HALF_W = ${f8(E.HALF_W)};
const float TOP = ${f8(E.TOP)};
const float KV = ${f8(E.K / VIEW_H)};
const float CLON = ${f8(CENTER_LON * RAD)};
const float NLAT = ${f8(NORTH_LAT * RAD)};
const float SLAT = ${f8(SOUTH_LAT * RAD)};

/* globe-space unit vector → the land texture's uv (Equal Earth, exactly as projection.ts) */
vec2 equalEarth(vec3 g, out float inside) {
  float lat = asin(clamp(g.y, -1.0, 1.0));
  float lon = atan(g.x, g.z + 1e-7);
  float rel = mod(lon - CLON + PI, 2.0 * PI) - PI;
  float th = asin(EE_M * sin(lat));
  float t2 = th * th;
  float t6 = t2 * t2 * t2;
  float x = rel * cos(th) / (EE_M * (A1 + 3.0 * A2 * t2 + t6 * (7.0 * A3 + 9.0 * A4 * t2)));
  float y = th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
  inside = step(SLAT, lat) * step(lat, NLAT);
  return vec2((x + HALF_W) / (2.0 * HALF_W), (TOP - y) * KV);
}

/* the land texture at uv. Where its left and right edges meet (the Pacific at 170°W) uv jumps
   most of the way across between neighbouring pixels, which the sampler takes for a footprint
   the width of the texture: the blurriest mip, and with anisotropic filtering an average along
   the whole row, a bright line down the ocean. Those pixels read the texture at an explicit
   level instead (no footprint at all), or, without that extension, skip the land (1-2 px) */
float landAt(vec2 uv, float bias) {
  float s = texture2D(uLand, uv, bias).r;
${lod ? '  return mix(s, texture2DLodEXT(uLand, uv, bias).r, step(0.25, fwidth(uv.x)));' : '  return s * (1.0 - step(0.25, fwidth(uv.x)));'}
}

/* ~1px lines along every 30th meridian and parallel */
float graticule(vec3 g) {
  float lat = asin(clamp(g.y, -1.0, 1.0));
  float lon = atan(g.x, g.z + 1e-7);
  vec2 u = vec2(lon, lat) / (PI / 6.0);
  vec2 d = abs(fract(u + 0.5) - 0.5);
  vec2 w = fwidth(u);
  vec2 l = 1.0 - smoothstep(0.4 * w, 1.4 * w, d);
  /* meridians crowd together towards the poles: let them go */
  return max(l.x * smoothstep(1.35, 1.0, abs(lat)), l.y);
}

/* the wallpaper's sky (fx/wallpaper/shader.ts), for reflections */
vec3 sky(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  vec3 top = mix(uSkyA, mix(uSkyA, uSkyE, 0.6 * (1.0 - uNight * 0.75)), smoothstep(0.15, 1.0, x));
  vec3 col = mix(uSkyC, uSkyB, smoothstep(-0.05, 0.5, y + 0.06 * sin(x * 3.1 + 0.6)));
  col = mix(col, top, smoothstep(0.38, 1.0, y));
  vec2 g = (uv - vec2(0.64, -0.08)) * vec2(0.85, 1.55);
  col = mix(col, uSkyD, exp(-dot(g, g) * 4.0) * (0.16 + 0.14 * uNight));
  return col;
}

vec4 over(vec4 top, vec4 under) {
  return top + under * (1.0 - top.a);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 q = (frag - uCenter) / uR;
  float r = length(q);
  /* dither: no banding in the soft gradients */
  float ign = fract(52.9829189 * fract(dot(frag, vec2(0.06711056, 0.00583715))));
  float dither = (ign - 0.5) * (1.5 / 255.0);

  /* glass tint: lavender sky by day, whiter where the sky is warm (sunset), violet glass at night */
  float warm = smoothstep(0.0, 0.12, uSkyA.r - uSkyA.b) * (1.0 - uNight);
  vec3 glass = mix(mix(uSkyA, uSkyE, 0.45), mix(uSkyE, uSkyB, 0.4), uNight);
  glass = mix(glass, vec3(1.0), 0.4 * warm);

  /* a soft aura on the wallpaper around it, like the blobs have, faded out well before
     the box's edge (no square outline) */
  float aura = exp(-max(r - 1.0, 0.0) * 11.0) * mix(0.12, 0.18, uNight) * (1.0 - smoothstep(AIR - 0.09, AIR - 0.015, r));
  vec3 auraCol = mix(glass, vec3(1.0), 0.45);

  /* outside the disc there is only the aura (2px out: a pixel block split by this test only
     carries on with pixels that are outside the silhouette too, so the derivatives the land
     and the graticule take below can't touch anything that shows) */
  if (r > 1.0 + 2.0 * uPx) {
    gl_FragColor = vec4(auraCol * aura + dither * aura, aura);
    return;
  }

  /* anti-aliased silhouette (~1 device px) */
  float cover = clamp((1.0 - r) / uPx + 0.5, 0.0, 1.0);
  vec2 qn = q / max(r, 1.0);
  float zf = sqrt(max(1.0 - dot(qn, qn), 0.0));
  vec3 n = vec3(qn, zf);

  /* ── material (the wallpaper blobs' pearly shading) ── */
  vec3 L = normalize(vec3(-0.55, 0.78, 0.6));
  vec3 B = normalize(vec3(0.7, -0.6, -0.15));
  float ndv = zf;
  float fres = pow(1.0 - ndv, 2.6);
  float ndl = dot(n, L);
  float wrap = clamp((ndl + 0.55) / 1.55, 0.0, 1.0);
  wrap = wrap * wrap * (3.0 - 2.0 * wrap);

  vec3 cool = mix(glass * vec3(0.84, 0.8, 0.98), uSkyE, 0.28 * (1.0 - warm * 0.5)) * mix(0.9, 0.42, uNight);
  vec3 lit = glass * mix(1.05, 0.8, uNight);
  vec3 body = mix(cool, lit, wrap);
  float bounce = pow(max(dot(n, B), 0.0), 1.4) * pow(1.0 - ndv, 1.1);
  body += mix(glass, uSkyD, 0.45) * bounce * mix(0.42, 1.0, uNight);
  vec3 rf = reflect(vec3(0.0, 0.0, -1.0), n);
  vec3 env = sky(rf.xy * 0.5 + 0.5);
  vec3 irid = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + 0.7 * fres + 0.22 * n.y - 0.12 * n.x + uTime * 0.012));
  irid = mix(vec3(1.0), irid, 0.34 + 0.1 * uNight);
  body = mix(body, env * irid * (1.0 + 0.6 * uNight), (0.14 + 0.42 * fres) * (1.0 - 0.35 * uNight));
  /* see-through in the middle (the wallpaper shows through), denser towards the rim
     (glass reflects more at grazing angles) and a touch on the shadow side, so it reads round */
  float aBody = mix(mix(0.12, 0.1, uNight), mix(0.6, 0.74, uNight), fres) + (1.0 - wrap) * mix(0.07, 0.04, uNight);

  /* ── land: near side frosted, far side faint through the glass ── */
  /* the texture packs ocean 0, land ½, Nina's countries 1 */
  float inF;
  vec3 gF = uRot * n;
  vec2 uvF = equalEarth(gF, inF);
  float sF = landAt(uvF, 0.0) * inF;
  float texF = clamp(sF * 2.0, 0.0, 1.0);
  float tintF = clamp(sF * 2.0 - 1.0, 0.0, 1.0);
  float landF = texF * uLandOn;
  float inB;
  vec2 uvB = equalEarth(uRot * vec3(qn, -zf), inB);
  /* (a blurrier mip: a soft hint of depth, not a second coastline) */
  float landB = clamp(landAt(uvB, 2.0) * 2.0, 0.0, 1.0) * inB * uLandOn;

  /* frosted white where the light falls, pale lavender in the shade (lavender light at night) */
  vec3 shade = mix(mix(uSkyA, uSkyE, 0.35), vec3(1.0), 0.3);
  vec3 frost = mix(shade, vec3(1.0, 0.995, 0.99), wrap);
  frost = mix(frost, mix(mix(uSkyE, vec3(1.0), 0.45), mix(uSkyE, vec3(1.0), 0.78), wrap), uNight);
  vec3 blush = mix(mix(uSkyD, uSkyB, 0.42), mix(uSkyD, uSkyE, 0.18), uNight);
  vec3 landCol = mix(frost, blush, tintF * mix(0.5, 0.62, uNight));
  /* a crisper, brighter hairline along the coasts, like the edge of frosted glass */
  float coast = clamp(1.0 - abs(texF - 0.5) * 2.0, 0.0, 1.0) * uLandOn;
  float aLand = landF * mix(0.6, 0.42, uNight) * (1.0 + 0.18 * uHover) * (1.0 - 0.65 * fres);
  aLand += landF * tintF * 0.1 + coast * 0.12 * (1.0 - fres);
  landCol = mix(landCol, vec3(1.0), coast * 0.4);

  /* faint meridians and parallels every 30°: the glass reads as a little Earth even over the sea */
  float grid = graticule(gF) * (1.0 - fres) * mix(0.16, 0.08, uNight);

  /* the far side's land: seen from behind, through the glass (mirrored, soft and faint; fainter
     at night, where the glass is darker and it would read as a landmass of its own) */
  vec3 farCol = mix(mix(cool, vec3(1.0), 0.2), mix(glass, vec3(1.0), 0.45), uNight);
  float aFar = landB * mix(0.2, 0.12, uNight) * (1.0 - 0.4 * fres);

  /* ── highlights ── */
  vec3 h = normalize(L + vec3(0.0, 0.0, 1.0));
  float ndh = max(dot(n, h), 0.0);
  /* a broad softbox sheen, and one soft glint (sized to the globe, not to the pixels) */
  float glint = exp(-(1.0 - ndh) / 0.0005);
  vec3 spec = vec3(1.0, 0.98, 0.96) * (pow(ndh, 16.0) * mix(0.13, 0.1, uNight) + glint * 0.5);
  vec3 rim = mix(vec3(1.0), mix(uSkyE, uSkyD, 0.2 + 0.3 * max(n.x, 0.0)), 0.25 + 0.7 * uNight);
  spec += rim * fres * mix(0.34, 0.95, uNight);
  /* glass: the window of light reflected along the lit edge, in the thin-film shimmer */
  vec2 ld = normalize(L.xy);
  float band = smoothstep(0.78, 0.93, r) * (1.0 - smoothstep(0.955, 0.995, r));
  float lightSide = smoothstep(0.15, 0.85, dot(qn / max(r, 1e-4), ld));
  vec3 film = mix(vec3(1.0), irid, 0.55);
  spec += film * band * lightSide * mix(0.2, 0.26, uNight);
  /* light focused through the marble: a warm glow inside, opposite the light */
  vec2 cq = qn - vec2(0.36, -0.48);
  spec += mix(uSkyD, uSkyC, 0.45) * exp(-dot(cq, cq) * 4.0) * (1.0 - fres) * mix(0.13, 0.12, uNight);

  vec4 acc = vec4(farCol * aFar, aFar);
  acc = over(vec4(body * aBody, aBody), acc);
  acc = over(vec4(frost * grid, grid), acc);
  acc = over(vec4(landCol * aLand, aLand), acc);
  acc.rgb += spec;
  acc.a = max(acc.a, min(1.0, max(acc.r, max(acc.g, acc.b))));
  acc *= cover;
  acc = over(acc, vec4(auraCol * aura, aura) * (1.0 - cover));
  acc.rgb += dither * acc.a;
  gl_FragColor = acc;
}
`
}

const ARC_VERT = /* glsl */ `
attribute vec2 aPos;
attribute vec4 aA;
attribute vec4 aB;
uniform vec2 uRes;
varying vec4 vA;
varying vec4 vB;
void main() {
  vec2 c = aPos / uRes * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  vA = aA;
  vB = aB;
}
`

/* vA: side (−1…1), t along the route, s (device px along the drawn line), how much is in front
   vB: lit (0…1), style (0 arc, 1 the hot arc, 2 the home link), alpha, the ribbon's half-width (device px) */
const ARC_FRAG = /* glsl */ `
precision highp float;
uniform float uDpr;
uniform float uPass;
uniform float uTime;
uniform float uNight;
uniform vec3 uArcA;
uniform vec3 uArcB;
uniform vec3 uLink;
varying vec4 vA;
varying vec4 vB;
void main() {
  float d = abs(vA.x) * vB.w;
  float lit = clamp(vB.x, 0.0, 1.0);
  float style = vB.y;
  /* (clamped: a sliver where the ribbon folds can extrapolate them past their range) */
  float fw = clamp(vA.w, 0.0, 1.0);
  float va = clamp(vB.z, 0.0, 1.0);
  float front = uPass > 0.5 ? fw : (1.0 - fw) * 0.7;
  vec3 col = mix(uArcA, uArcB, clamp(vA.y, 0.0, 1.0));
  float coreW = mix(0.5, 1.05, lit) * uDpr;
  float core = 1.0 - smoothstep(coreW - 0.6, coreW + 0.6, d);
  float glowW = mix(2.4, 3.4, lit) * uDpr;
  float glow = exp(-(d * d) / (glowW * glowW)) * mix(0.2, 0.36, lit) * mix(1.0, 1.35, uNight);
  float a = core * mix(0.55, 1.0, lit) + glow * (1.0 - core);
  vec3 c = col;
  if (style > 1.5) {
    /* the dotted thread between the homes */
    float p = 4.6 * uDpr;
    float dd = length(vec2(mod(vA.z, p) - 0.5 * p, d));
    float pd = 1.0 - smoothstep(0.95 * uDpr - 0.5, 0.95 * uDpr + 0.5, dd);
    c = uLink;
    a = pd * 0.95 + glow * mix(0.35, 0.9, lit) * (1.0 - pd);
  } else if (style > 0.5) {
    /* the hot arc: little dots flow from home to the place */
    float p = 9.0 * uDpr;
    float dd = length(vec2(mod(vA.z - uTime * 7.5 * uDpr, p) - 0.5 * p, d));
    float pd = 1.0 - smoothstep(1.1 * uDpr - 0.5, 1.1 * uDpr + 0.5, dd);
    c = mix(c, vec3(1.0), pd * 0.9);
    a = max(a, pd);
  }
  a = clamp(a * front * va, 0.0, 1.0);
  /* always valid premultiplied colour */
  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * a, a);
}
`

/* ── renderer ─────────────────────────────────────────────────────── */

/** how softly an arc's bow gives way to the room left near the horizon (globe radii, a smooth min) */
const SMIN = 0.05
/** CSS px of half the ribbon each arc is drawn on (line + glow): wider while it's lit */
const RIBBON = 5
const RIBBON_LIT = 10
/** ms to wait after the first frame before looking for an idle moment to build the land in
    (the desktop's entrance: the welcome card springs open, the widget fades up) */
const LAND_DELAY = 1100
/** after a quick first build for a reveal (landNow), ms before the sharper one (the flights are out by then) */
const LAND_SHARPER = 5000

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

export function createGlobeRenderer(canvas: HTMLCanvasElement, opts: Options): GlobeRenderer | null {
  const attrs: WebGLContextAttributes = {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: !opts.force,
  }
  let gl: WebGLRenderingContext | null = null
  try {
    gl = canvas.getContext('webgl', attrs) as WebGLRenderingContext | null
  } catch {
    gl = null
  }
  if (!gl) return null
  const ctx = gl

  type Prog = { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
  let globe: Prog | null = null
  let arcs: Prog | null = null
  let quad: WebGLBuffer | null = null
  let arcBuf: WebGLBuffer | null = null
  let arcIdx: WebGLBuffer | null = null
  let landTex: WebGLTexture | null = null
  let aniso: EXT_texture_filter_anisotropic | null = null
  /** when the continents first came in (−1: not yet), and the width of the texture they're in */
  let landAt = -1
  let landW = 0
  let landTimer = 0
  let landIdle = 0
  /** the first build waits for the desktop's entrance; after a context loss it's back at once */
  let landDelay = LAND_DELAY
  /** the next build's width at most (0: as wide as the canvas wants): a reveal gets a quick 2048 first */
  let landCap = 0
  let lost = false
  let destroyed = false
  let W = 2
  let H = 2
  let dpr = 1

  function compile(type: number, src: string) {
    const sh = ctx.createShader(type)
    if (!sh) return null
    ctx.shaderSource(sh, src)
    ctx.compileShader(sh)
    if (!ctx.getShaderParameter(sh, ctx.COMPILE_STATUS) && !ctx.isContextLost()) {
      if (import.meta.env.DEV) console.warn('[globe] shader:', ctx.getShaderInfoLog(sh))
      ctx.deleteShader(sh)
      return null
    }
    return sh
  }

  function link(vsSrc: string, fsSrc: string, attribs: string[], uniforms: string[]): Prog | null {
    const vs = compile(ctx.VERTEX_SHADER, vsSrc)
    const fs = compile(ctx.FRAGMENT_SHADER, fsSrc)
    if (!vs || !fs) return null
    const prog = ctx.createProgram()
    if (!prog) return null
    ctx.attachShader(prog, vs)
    ctx.attachShader(prog, fs)
    attribs.forEach((name, i) => ctx.bindAttribLocation(prog, i, name))
    ctx.linkProgram(prog)
    ctx.deleteShader(vs)
    ctx.deleteShader(fs)
    if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
      if (import.meta.env.DEV) console.warn('[globe] link:', ctx.getProgramInfoLog(prog))
      ctx.deleteProgram(prog)
      return null
    }
    const u: Record<string, WebGLUniformLocation | null> = {}
    for (const name of uniforms) u[name] = ctx.getUniformLocation(prog, name)
    return { prog, u }
  }

  /* arc geometry: two vertices per sample (left / right of the line), 10 floats each */
  const FLOATS = 10
  const arcVerts = GLOBE_ARCS.reduce((n, a) => n + a.t.length * 2, 0)
  const arcData = new Float32Array(arcVerts * FLOATS)
  const most = GLOBE_ARCS.reduce((n, a) => Math.max(n, a.t.length), 0)
  const xs = new Float32Array(most)
  const ys = new Float32Array(most)
  const fr = new Float32Array(most)
  const vis = new Float32Array(most)
  const bend = new Float32Array(most)
  const arcIndexCount = GLOBE_ARCS.reduce((n, a) => n + (a.t.length - 1) * 6, 0)

  function init(): boolean {
    // the shaders work in device px and in uv across a texture up to 4096 texels wide, which mediump
    // floats (as little as fp16) can't hold: a GPU without highp in fragment shaders (some old
    // phones) gets the flat map
    const hp = ctx.getShaderPrecisionFormat(ctx.FRAGMENT_SHADER, ctx.HIGH_FLOAT)
    if (!hp || hp.precision <= 0) return false
    // fwidth finds the land texture's seam (without it, a dashed line down the Pacific) and draws the
    // graticule: practically every WebGL 1 has it, and the rare one that doesn't gets the flat map
    if (!ctx.getExtension('OES_standard_derivatives')) return false
    const lod = !!ctx.getExtension('EXT_shader_texture_lod')
    aniso = ctx.getExtension('EXT_texture_filter_anisotropic')
    globe = link(GLOBE_VERT, globeFrag(lod), ['aPos'], [
      'uRes', 'uCenter', 'uExtent', 'uR', 'uPx', 'uRot', 'uLand', 'uLandOn',
      'uSkyA', 'uSkyB', 'uSkyC', 'uSkyD', 'uSkyE', 'uNight', 'uTime', 'uHover',
    ])
    arcs = link(ARC_VERT, ARC_FRAG, ['aPos', 'aA', 'aB'], ['uRes', 'uDpr', 'uPass', 'uTime', 'uNight', 'uArcA', 'uArcB', 'uLink'])
    if (!globe || !arcs) return false

    quad = ctx.createBuffer()
    ctx.bindBuffer(ctx.ARRAY_BUFFER, quad)
    ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), ctx.STATIC_DRAW)

    arcBuf = ctx.createBuffer()
    ctx.bindBuffer(ctx.ARRAY_BUFFER, arcBuf)
    ctx.bufferData(ctx.ARRAY_BUFFER, arcData.byteLength, ctx.DYNAMIC_DRAW)
    const idx = new Uint16Array(arcIndexCount)
    let k = 0
    let base = 0
    for (const arc of GLOBE_ARCS) {
      for (let i = 0; i < arc.t.length - 1; i++) {
        const a = base + i * 2
        idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], k)
        k += 6
      }
      base += arc.t.length * 2
    }
    arcIdx = ctx.createBuffer()
    ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, arcIdx)
    ctx.bufferData(ctx.ELEMENT_ARRAY_BUFFER, idx, ctx.STATIC_DRAW)

    // until the continents are rasterised, the sampler reads a 1×1 black (all ocean) texture
    landTex = ctx.createTexture()
    ctx.activeTexture(ctx.TEXTURE0)
    ctx.bindTexture(ctx.TEXTURE_2D, landTex)
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.LUMINANCE, 1, 1, 0, ctx.LUMINANCE, ctx.UNSIGNED_BYTE, new Uint8Array([0]))
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE)
    landAt = -1
    landW = 0
    return true
  }

  /** The land texture's width for the current canvas: about a texel per device px along the equator at
      the front. 4096 (11 MB with mips, ~45 MB where LUMINANCE is kept as RGBA, like ANGLE on D3D11)
      only for a big disc on a 2× screen: at 1.25-1.5× 2048 is ~0.8 texel/px, which looks the same on
      the frosted land */
  function wantLandW() {
    const max = ctx.getParameter(ctx.MAX_TEXTURE_SIZE) as number
    const want = 2 * Math.PI * (Math.min(W, H) / (2 * AIR)) * 1.15
    return Math.min(max || 2048, want > 3300 ? 4096 : 2048)
  }

  /** Rasterise world.ts and upload it, mipmapped (once per context, again only if the globe outgrows it) */
  function buildLand() {
    cancelLand()
    if (lost || destroyed || !landTex) return
    const want = wantLandW()
    const width = landCap ? Math.min(landCap, want) : want
    landCap = 0
    if (width <= landW) return
    const t0 = performance.now()
    const art = rasterizeLand(width)
    // (no 2D canvas to draw it with: a globe without continents is no globe, use the flat map)
    if (!art) {
      opts.onFail()
      return
    }
    const t1 = performance.now()
    ctx.activeTexture(ctx.TEXTURE0)
    ctx.bindTexture(ctx.TEXTURE_2D, landTex)
    ctx.pixelStorei(ctx.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.LUMINANCE, ctx.LUMINANCE, ctx.UNSIGNED_BYTE, art)
    ctx.generateMipmap(ctx.TEXTURE_2D)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR_MIPMAP_LINEAR)
    if (aniso) ctx.texParameterf(ctx.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, ctx.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number))
    // free the canvas's pixels now, not whenever it's collected
    art.width = 0
    art.height = 0
    if (import.meta.env.DEV) console.debug(`[globe] land ${width}px (canvas ${W}px): drawn in ${Math.round(t1 - t0)} ms, uploaded in ${Math.round(performance.now() - t1)} ms`)
    landW = width
    landDelay = 30
    if (landAt < 0) landAt = performance.now()
    opts.onLand()
    // the quick one came first: the sharper one follows later
    if (want > width) scheduleLand(LAND_SHARPER)
  }

  /** Builds the land in an idle moment (at most `wait` ms late), `delay` ms from now (a no-op if one is
      already on its way) */
  function scheduleLand(delay: number, wait = 1500) {
    if (landTimer || landIdle || lost || destroyed) return
    landTimer = window.setTimeout(() => {
      landTimer = 0
      if (typeof window.requestIdleCallback === 'function') landIdle = window.requestIdleCallback(buildLand, { timeout: wait })
      else buildLand()
    }, delay)
  }

  function cancelLand() {
    window.clearTimeout(landTimer)
    landTimer = 0
    if (landIdle) window.cancelIdleCallback?.(landIdle)
    landIdle = 0
  }

  function release() {
    cancelLand()
    if (ctx.isContextLost()) return
    for (const b of [quad, arcBuf, arcIdx]) if (b) ctx.deleteBuffer(b)
    if (landTex) ctx.deleteTexture(landTex)
    for (const p of [globe, arcs]) if (p) ctx.deleteProgram(p.prog)
    quad = arcBuf = arcIdx = null
    landTex = null
    globe = arcs = null
  }

  if (!init()) {
    release()
    return null
  }

  /* ── per frame ── */
  const P: Vec3 = [0, 0, 0]

  /** Projects every arc into the ribbon buffer (device px); returns false if nothing is visible */
  function buildArcs(f: GlobeFrame): boolean {
    const { m, cx, cy, r } = f
    let o = 0
    let any = false
    for (let k = 0; k < GLOBE_ARCS.length; k++) {
      const arc = GLOBE_ARCS[k]
      const st = f.arcs[k]
      const n = arc.t.length
      const alpha = st ? 1 - st.dim * 0.55 : 0
      const prog = st ? st.progress : 0
      if (prog > 0 && alpha > 0) any = true
      // does any of the route go round the back (an end, or the middle of a long haul)? A full
      // bow would loop off the limb into space
      let zMin = Infinity
      for (let i = 0; i < n; i++) zMin = Math.min(zMin, m[6] * arc.pts[i * 3] + m[7] * arc.pts[i * 3 + 1] + m[8] * arc.pts[i * 3 + 2])
      const over = 1 - smooth(0, 0.15, zMin)
      // screen points, how much of each is in front of the globe, and how much shows at all
      for (let i = 0; i < n; i++) {
        rotate(m, arc.pts[i * 3], arc.pts[i * 3 + 1], arc.pts[i * 3 + 2], P)
        let h = 1 + arc.lift[i]
        let dip = 1
        if (over > 0) {
          // so it dips towards the horizon instead, staying inside the globe's outline (it meets
          // the edge right at the horizon, level with the surface): the lower of its bow and that
          // room, blended smoothly (a hard min would put a corner in the line where it takes over)
          const inside = P[2] > 0 ? 1 / Math.sqrt(Math.max(1e-4, 1 - P[2] * P[2])) - 1 : 0
          const room = inside * 0.6
          const blend = Math.max(SMIN - Math.abs(arc.lift[i] - room), 0) / SMIN
          const low = Math.max(0, Math.min(arc.lift[i], room) - blend * blend * SMIN * 0.25)
          h += (1 + low - h) * over
          // and it ends at the horizon, fading out there rather than carrying on round the back
          // (where it would fold back inwards into a hook)
          dip = 1 - over * (1 - smooth(0, 0.2, P[2]))
        }
        const vx = P[0] * h
        const vy = P[1] * h
        const vz = P[2] * h
        xs[i] = (cx + vx * r) * dpr
        ys[i] = (cy - vy * r) * dpr
        const outside = smooth(0.99, 1.03, Math.hypot(vx, vy))
        fr[i] = Math.max(smooth(-0.04, 0.04, vz), outside)
        // off the limb and behind it, a route would hang in space: it fades out there
        vis[i] = (1 - outside * smooth(0, 0.12, -vz)) * dip
      }
      // the reveal: everything past `prog` collapses onto the moving head
      const headAt = prog * (n - 1)
      const hi = Math.min(n - 2, Math.floor(headAt))
      const hu = headAt - hi
      const hx = xs[hi] + (xs[hi + 1] - xs[hi]) * hu
      const hy = ys[hi] + (ys[hi + 1] - ys[hi]) * hu
      const style = arc.link ? 2 : st?.hot ? 1 : 0
      const lit = st ? st.lit : 0
      const half = (RIBBON + (RIBBON_LIT - RIBBON) * lit) * dpr
      // how tightly the drawn line bends at each sample (the radius of the circle through it and its
      // neighbours, device px)
      for (let i = 0; i < n; i++) {
        bend[i] = Infinity
        if (i === 0 || i === n - 1) continue
        const ux = xs[i] - xs[i - 1]
        const uy = ys[i] - ys[i - 1]
        const vx = xs[i + 1] - xs[i]
        const vy = ys[i + 1] - ys[i]
        const cross = Math.abs(ux * vy - uy * vx)
        if (cross > 1e-6) bend[i] = (Math.hypot(ux, uy) * Math.hypot(vx, vy) * Math.hypot(ux + vx, uy + vy)) / (2 * cross)
      }
      let s = 0
      let px = xs[0]
      let py = ys[0]
      for (let i = 0; i < n; i++) {
        // the first sample past the head sits on the head; the rest fold onto it (zero area)
        const past = i > headAt
        const x = past ? hx : xs[i]
        const y = past ? hy : ys[i]
        s += Math.hypot(x - px, y - py)
        px = x
        py = y
        const a = Math.max(0, i - 1)
        const b = Math.min(n - 1, i + 1)
        let tx = xs[b] - xs[a]
        let ty = ys[b] - ys[a]
        const len = Math.hypot(tx, ty) || 1
        tx /= len
        ty /= len
        // a bend tighter than the ribbon (a route turning along the limb, seen edge on) would fold
        // the ribbon's inner edge over itself into a little starburst: it narrows there instead
        const w = Math.min(half, Math.max(dpr, Math.min(bend[a], bend[i], bend[b])))
        const nx = -ty * w
        const ny = tx * w
        const va = past && i > hi + 1 ? 0 : alpha * vis[i]
        for (let side = -1; side <= 1; side += 2) {
          arcData[o++] = x + nx * side
          arcData[o++] = y + ny * side
          arcData[o++] = side
          arcData[o++] = past ? prog : arc.t[i]
          arcData[o++] = s
          arcData[o++] = fr[i]
          arcData[o++] = lit
          arcData[o++] = style
          arcData[o++] = va
          arcData[o++] = w
        }
      }
    }
    return any
  }

  function drawArcs(f: GlobeFrame, pass: 0 | 1) {
    if (!arcs) return
    const c = f.colors
    ctx.useProgram(arcs.prog)
    ctx.uniform2f(arcs.u.uRes, W, H)
    ctx.uniform1f(arcs.u.uDpr, dpr)
    ctx.uniform1f(arcs.u.uPass, pass)
    ctx.uniform1f(arcs.u.uTime, f.time)
    ctx.uniform1f(arcs.u.uNight, c.night)
    ctx.uniform3fv(arcs.u.uArcA, c.arcA)
    ctx.uniform3fv(arcs.u.uArcB, c.arcB)
    ctx.uniform3fv(arcs.u.uLink, c.link)
    ctx.bindBuffer(ctx.ARRAY_BUFFER, arcBuf)
    ctx.bindBuffer(ctx.ELEMENT_ARRAY_BUFFER, arcIdx)
    const stride = FLOATS * 4
    ctx.enableVertexAttribArray(0)
    ctx.enableVertexAttribArray(1)
    ctx.enableVertexAttribArray(2)
    ctx.vertexAttribPointer(0, 2, ctx.FLOAT, false, stride, 0)
    ctx.vertexAttribPointer(1, 4, ctx.FLOAT, false, stride, 8)
    ctx.vertexAttribPointer(2, 4, ctx.FLOAT, false, stride, 24)
    ctx.drawElements(ctx.TRIANGLES, arcIndexCount, ctx.UNSIGNED_SHORT, 0)
  }

  function drawGlobe(f: GlobeFrame) {
    if (!globe) return
    const c = f.colors
    const u = globe.u
    const landOn = landAt < 0 ? 0 : Math.min(1, (performance.now() - landAt) / 600)
    ctx.useProgram(globe.prog)
    ctx.disableVertexAttribArray(1)
    ctx.disableVertexAttribArray(2)
    ctx.bindBuffer(ctx.ARRAY_BUFFER, quad)
    ctx.enableVertexAttribArray(0)
    ctx.vertexAttribPointer(0, 2, ctx.FLOAT, false, 0, 0)
    const R = f.r * dpr
    ctx.uniform2f(u.uRes, W, H)
    ctx.uniform2f(u.uCenter, f.cx * dpr, H - f.cy * dpr)
    // the quad covers the whole box (AIR radii from the centre) and a little more
    ctx.uniform1f(u.uExtent, R * (AIR + 0.02))
    ctx.uniform1f(u.uR, R)
    ctx.uniform1f(u.uPx, 1 / R)
    ctx.uniformMatrix3fv(u.uRot, false, f.m)
    ctx.uniform1i(u.uLand, 0)
    ctx.uniform1f(u.uLandOn, landOn * landOn * (3 - 2 * landOn))
    ctx.uniform3fv(u.uSkyA, c.pal.a)
    ctx.uniform3fv(u.uSkyB, c.pal.b)
    ctx.uniform3fv(u.uSkyC, c.pal.c)
    ctx.uniform3fv(u.uSkyD, c.pal.d)
    ctx.uniform3fv(u.uSkyE, c.pal.e)
    ctx.uniform1f(u.uNight, c.night)
    ctx.uniform1f(u.uTime, f.time)
    ctx.uniform1f(u.uHover, f.hover)
    ctx.activeTexture(ctx.TEXTURE0)
    ctx.bindTexture(ctx.TEXTURE_2D, landTex)
    ctx.drawArrays(ctx.TRIANGLES, 0, 6)
  }

  function draw(f: GlobeFrame) {
    if (lost || destroyed || !globe) return
    ctx.viewport(0, 0, W, H)
    ctx.clearColor(0, 0, 0, 0)
    ctx.clear(ctx.COLOR_BUFFER_BIT)
    ctx.enable(ctx.BLEND)
    ctx.blendFunc(ctx.ONE, ctx.ONE_MINUS_SRC_ALPHA)
    const anyArc = buildArcs(f)
    if (anyArc) {
      ctx.bindBuffer(ctx.ARRAY_BUFFER, arcBuf)
      ctx.bufferSubData(ctx.ARRAY_BUFFER, 0, arcData)
      drawArcs(f, 0)
    }
    drawGlobe(f)
    if (anyArc) drawArcs(f, 1)
    // the continents come once the desktop has settled (rasterising them takes a moment)
    if (landAt < 0) scheduleLand(landDelay)
  }

  /* ── context loss ── */
  const onLost = (e: Event) => {
    e.preventDefault()
    lost = true
    cancelLand()
    opts.onLost()
  }
  const onRestored = () => {
    lost = false
    if (!init()) {
      opts.onFail()
      return
    }
    opts.onRestored()
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  return {
    resize(w, h, ratio) {
      dpr = ratio
      const cw = Math.max(2, Math.round(w * ratio))
      const ch = Math.max(2, Math.round(h * ratio))
      W = cw
      H = ch
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw
        canvas.height = ch
      }
      // grown past what the land was drawn for: draw it again, sharper (the old one shows meanwhile)
      if (landAt >= 0 && wantLandW() > landW) scheduleLand(300)
    },
    draw,
    landFading: () => landAt >= 0 && performance.now() - landAt < 650,
    landNow() {
      // soon rather than right here (the caller is a layout effect on the reveal's first frame), and
      // the quick 2048 one: the land fades in anyway, so ~100 ms later doesn't show
      if (landAt >= 0 || lost || destroyed) return
      cancelLand()
      landCap = 2048
      scheduleLand(0, 120)
    },
    destroy() {
      destroyed = true
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      release()
    },
  }
}
