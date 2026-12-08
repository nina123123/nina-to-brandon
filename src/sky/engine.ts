/*
 * The sky: one WebGL canvas of points behind the whole page.
 *
 * Every chapter owns a "shape": where each particle sits while that chapter is on
 * screen (a pair of rings, a record, a sea …). As the page scrolls from one chapter
 * to the next, each particle leaves the old shape and flies to its place in the new
 * one, a little later or earlier than its neighbours, so the shape seems to come
 * apart and build itself again. The first STAR_SHARE of the particles never join a
 * shape: they are the stars, and only drift a little with the scroll and the pointer.
 *
 * All of the moving is done in the vertex shader. The page only tells the sky how far
 * it has scrolled (in chapters), where the pointer is and what time it is.
 */

export type Shape = {
  /** x, y, z per particle, in stage units (the stage is about 2 units tall), y up */
  pos: Float32Array
  /** r, g, b, size (CSS px) per particle */
  col: Float32Array
  /** per particle: how much it follows the shape's spin (0 = stays put), and how much it rides the waves */
  aux: Float32Array
  /** the shape's lean, radians about x then z */
  tilt: [number, number]
  /** radians per second about the shape's own y axis */
  spin: number
  /** height of the waves (the sea), in stage units */
  wave: number
  /** how much the shape swells and settles, 0..1 */
  breath: number
}

export type Stage = {
  /** the stage's centre, CSS px from the top-left of the viewport */
  cx: number
  cy: number
  /** CSS px per stage unit */
  unit: number
}

export type Sky = {
  readonly count: number
  /** scroll position in chapters (0 = the first shape, 1.5 = half way from the second to the third) */
  setProgress(p: number): void
  /** pointer, -1..1 on both axes (0, 0 = the middle of the viewport) */
  setPointer(x: number, y: number): void
  setStage(stage: Stage): void
  /** a short swell of the shape on screen (the orb answering, a like) */
  kick(strength?: number): void
  /** 0..1: how bright the whole sky is (the door opening floods it) */
  setGlow(g: number): void
  resize(): void
  draw(time: number): void
  destroy(): void
}

/** the share of the particles that are plain stars */
export const STAR_SHARE = 0.34

const VERT = `
precision highp float;
attribute vec3 aPosA;
attribute vec3 aPosB;
attribute vec4 aColA;
attribute vec4 aColB;
attribute vec2 aAuxA;
attribute vec2 aAuxB;
attribute vec4 aSeed;
attribute float aStar;

uniform float uMix;
uniform float uScroll;
uniform float uTime;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uUnit;
uniform float uPage;
uniform float uDpr;
uniform mat3 uTiltA;
uniform mat3 uTiltB;
uniform vec4 uMoveA; // spin angle, wave, breath, unused
uniform vec4 uMoveB;
uniform vec2 uPointer;
uniform float uGlow;

varying vec4 vCol;

vec3 place(vec3 p, vec2 aux, mat3 tilt, vec4 move) {
  float a = move.x * aux.x;
  float c = cos(a);
  float s = sin(a);
  vec3 q = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  q.y += move.y * aux.y * (sin(q.x * 4.2 + uTime * 0.62 + q.z * 1.7) * 0.6 + sin(q.z * 6.1 - uTime * 0.47 + q.x * 0.8) * 0.4);
  q *= 1.0 + move.z * (0.5 + 0.5 * sin(uTime * 0.9 + aSeed.x * 6.283)) ;
  return tilt * q;
}

void main() {
  vec3 P;
  vec4 col;
  float tw = 0.72 + 0.28 * sin(uTime * (0.6 + aSeed.y * 2.4) + aSeed.z * 6.283);
  if (aStar > 0.5) {
    // a star: its own slow drift up the page as the visitor scrolls down, wrapped
    float range = 5.2;
    float depth = 0.55 + aSeed.w * 0.9;
    float y = aPosA.y + uScroll * 0.34 * depth;
    y = mod(y + range * 0.5, range) - range * 0.5;
    P = vec3(aPosA.x, y, aPosA.z);
    P.xy += uPointer * vec2(-0.05, 0.035) * depth;
    col = aColA;
  } else {
    float delay = aSeed.x * 0.42;
    float t = smoothstep(delay, delay + 0.58, uMix);
    vec3 A = place(aPosA, aAuxA, uTiltA, uMoveA);
    vec3 B = place(aPosB, aAuxB, uTiltB, uMoveB);
    // a small turn towards the pointer
    float yaw = uPointer.x * 0.16;
    float pit = uPointer.y * 0.1;
    mat3 look = mat3(cos(yaw), 0.0, -sin(yaw), 0.0, 1.0, 0.0, sin(yaw), 0.0, cos(yaw)) *
                mat3(1.0, 0.0, 0.0, 0.0, cos(pit), sin(pit), 0.0, -sin(pit), cos(pit));
    A = look * A;
    B = look * B;
    A.y += uMix * uPage;
    B.y += (uMix - 1.0) * uPage;
    P = mix(A, B, t);
    float arc = sin(t * 3.14159);
    P += arc * (aSeed.yzw - 0.5) * vec3(1.5, 0.9, 1.3);
    P.x += arc * sin(aSeed.w * 40.0 + uTime * 0.7) * 0.12;
    col = mix(aColA, aColB, t);
    col.rgb *= 1.0 + arc * 0.5;
  }
  float cam = 5.0;
  float persp = cam / (cam - P.z);
  vec2 px = uCenter + vec2(P.x, -P.y) * uUnit * persp;
  vec2 clip = px / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  float size = col.a * persp * uDpr * 1.75;
  gl_PointSize = max(size, 1.0);
  float fade = clamp(0.35 + 0.65 * persp, 0.0, 1.4);
  // points smaller than a pixel keep their size and lose light instead
  float small = min(size, 1.0);
  vCol = vec4(col.rgb, tw * fade * small * uGlow);
}
`

const FRAG = `
precision mediump float;
varying vec4 vCol;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  a = a * (0.35 + 0.65 * a * a);
  gl_FragColor = vec4(vCol.rgb * vCol.a * a * 1.3, 1.0);
}
`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)
  if (!sh) return null
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('sky shader:', gl.getShaderInfoLog(sh))
    gl.deleteShader(sh)
    return null
  }
  return sh
}

const tiltMatrix = ([ax, az]: [number, number]) => {
  const cx = Math.cos(ax)
  const sx = Math.sin(ax)
  const cz = Math.cos(az)
  const sz = Math.sin(az)
  // Rz * Rx, column-major for the shader
  return new Float32Array([cz, sz, 0, -sz * cx, cz * cx, sx, sz * sx, -cz * sx, cx])
}

/**
 * Start the sky on a canvas. `shapes` all hold the same number of particles, whose first
 * STAR_SHARE are the stars (the same in every shape). Returns null without WebGL.
 */
export function createSky(canvas: HTMLCanvasElement, shapes: Shape[], seeds: Float32Array): Sky | null {
  const count = seeds.length / 4
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const vs = compile(gl, gl.VERTEX_SHADER, VERT)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
  const prog = gl.createProgram()
  if (!vs || !fs || !prog) return null
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('sky program:', gl.getProgramInfoLog(prog))
    return null
  }
  gl.useProgram(prog)

  const buffer = (data: Float32Array) => {
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    return b
  }
  const bufs = shapes.map((s) => ({ pos: buffer(s.pos), col: buffer(s.col), aux: buffer(s.aux) }))
  const tilts = shapes.map((s) => tiltMatrix(s.tilt))

  const stars = new Float32Array(count)
  const nStars = Math.floor(count * STAR_SHARE)
  stars.fill(1, 0, nStars)
  const loc = (name: string) => gl.getAttribLocation(prog, name)
  const attr = (name: string, buf: WebGLBuffer | null, size: number) => {
    const l = loc(name)
    if (l < 0) return
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.enableVertexAttribArray(l)
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0)
  }
  attr('aSeed', buffer(seeds), 4)
  attr('aStar', buffer(stars), 1)

  const u = (name: string) => gl.getUniformLocation(prog, name)
  const U = {
    mix: u('uMix'),
    scroll: u('uScroll'),
    time: u('uTime'),
    res: u('uRes'),
    center: u('uCenter'),
    unit: u('uUnit'),
    page: u('uPage'),
    dpr: u('uDpr'),
    tiltA: u('uTiltA'),
    tiltB: u('uTiltB'),
    moveA: u('uMoveA'),
    moveB: u('uMoveB'),
    pointer: u('uPointer'),
    glow: u('uGlow'),
  }

  gl.disable(gl.DEPTH_TEST)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  gl.clearColor(0, 0, 0, 1)

  let progress = 0
  let bound = -1
  let dpr = 1
  let cssW = 1
  let cssH = 1
  let stage: Stage = { cx: 0, cy: 0, unit: 300 }
  // the pointer and the kick are eased here, so a jump in either never jerks the sky
  const want = { x: 0, y: 0 }
  const at = { x: 0, y: 0 }
  let kick = 0
  let glow = 1
  let last = 0

  const bind = (i: number) => {
    if (i === bound) return
    bound = i
    const a = bufs[i]
    const b = bufs[Math.min(i + 1, bufs.length - 1)]
    attr('aPosA', a.pos, 3)
    attr('aColA', a.col, 4)
    attr('aAuxA', a.aux, 2)
    attr('aPosB', b.pos, 3)
    attr('aColB', b.col, 4)
    attr('aAuxB', b.aux, 2)
  }

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    cssW = canvas.clientWidth || window.innerWidth
    cssH = canvas.clientHeight || window.innerHeight
    const w = Math.max(1, Math.round(cssW * dpr))
    const h = Math.max(1, Math.round(cssH * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
  }
  resize()

  return {
    count,
    setProgress(p) {
      progress = Math.max(0, Math.min(shapes.length - 1, p))
    },
    setPointer(x, y) {
      want.x = x
      want.y = y
    },
    setStage(s) {
      stage = s
    },
    kick(strength = 1) {
      kick = Math.min(1.6, kick + strength)
    },
    setGlow(g) {
      glow = g
    },
    resize,
    draw(time) {
      const dt = Math.min(0.1, last ? time - last : 0.016)
      last = time
      at.x += (want.x - at.x) * Math.min(1, dt * 3)
      at.y += (want.y - at.y) * Math.min(1, dt * 3)
      kick *= Math.exp(-dt * 2.2)

      const i = Math.min(Math.floor(progress), shapes.length - 1)
      const j = Math.min(i + 1, shapes.length - 1)
      bind(i)
      const A = shapes[i]
      const B = shapes[j]
      gl.uniform1f(U.mix, progress - i)
      gl.uniform1f(U.scroll, progress * (cssH / stage.unit))
      gl.uniform1f(U.time, time)
      gl.uniform2f(U.res, cssW, cssH)
      gl.uniform2f(U.center, stage.cx, stage.cy)
      gl.uniform1f(U.unit, stage.unit)
      gl.uniform1f(U.page, cssH / stage.unit)
      gl.uniform1f(U.dpr, dpr)
      gl.uniformMatrix3fv(U.tiltA, false, tilts[i])
      gl.uniformMatrix3fv(U.tiltB, false, tilts[j])
      gl.uniform4f(U.moveA, A.spin * time, A.wave, A.breath * 0.05 + (A.breath > 0 ? kick * 0.09 : 0), 0)
      gl.uniform4f(U.moveB, B.spin * time, B.wave, B.breath * 0.05 + (B.breath > 0 ? kick * 0.09 : 0), 0)
      gl.uniform2f(U.pointer, at.x, at.y)
      gl.uniform1f(U.glow, glow)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, count)
    },
    destroy() {
      for (const b of bufs) {
        gl.deleteBuffer(b.pos)
        gl.deleteBuffer(b.col)
        gl.deleteBuffer(b.aux)
      }
      gl.deleteProgram(prog)
    },
  }
}
