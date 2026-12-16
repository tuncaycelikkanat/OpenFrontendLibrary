"use client"

import * as React from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

type Phase = "idle" | "warning" | "breaking" | "frozen"
type Rect = { x: number; y: number; w: number; h: number }

export interface FrozenSessionProps {
  /** Seconds without any activity before the warning opens. */
  idleAfter?: number
  /** Seconds the warning counts down before the session ends. */
  seconds?: number
  /** Open the warning as soon as the component mounts. */
  defaultOpen?: boolean
  /** Name of the signed-in person, shown on the card. */
  userName?: string
  /** Email or handle under the name. */
  userDetail?: string
  /** Product name used in the message. */
  appName?: string
  /** How long the product waits before it warns, in words. */
  idleLabel?: string
  /** Color of the ice. Any CSS color. */
  ice?: string
  /** Called when the person chooses to stay signed in. */
  onStay?: () => void
  /** Called when the session ends, by the button or by the countdown. */
  onSignOut?: (reason: "button" | "timeout") => void
  /** Called when the person signs in again after the session ended. */
  onSignIn?: () => void
  /** Called when the warning opens or closes, for example to make the page behind inert. */
  onOpenChange?: (open: boolean) => void
}

/* ------------------------------------------------------------------ */
/* Ice renderer: one WebGL layer that grows frost inside a rectangle   */
/* and breaks it into shards that fall with gravity.                   */
/* ------------------------------------------------------------------ */

const EDGE_A = 0.3 // when the edges start to freeze, in growth units
const EDGE_B = 0.85 // how fast frost creeps in from the edges

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Growth units at which the haze reaches a point (no noise). Same formula as the shader. */
function arrival(x: number, y: number, w: number, h: number) {
  const hd = Math.hypot(w, h) / 2
  const hm = Math.min(w, h) / 2
  const dc = Math.min(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y))
  const de = Math.max(0, Math.min(x, y, w - x, h - y))
  return Math.min(dc / hd, EDGE_A + (EDGE_B * de) / hm)
}

/** Relative lightness (0 to 1) of any CSS color, read back through a 1 px canvas. */
function lightness(color: string) {
  const c = document.createElement("canvas").getContext("2d")
  if (!c) return 0
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

/**
 * Lays out fern frost as line segments: x0, y0, x1, y1, width, alpha, arrival time.
 * The GPU draws them into a texture (see IceLayer.bake).
 */
function frostSegments(w: number, h: number, seed: number) {
  const r = rng(seed)
  const hd = Math.hypot(w, h) / 2
  const hm = Math.min(w, h) / 2
  const k = 1.05 / hd // growth units per px along a branch
  const segs: number[] = []

  const add = (x0: number, y0: number, x1: number, y1: number, t: number, width: number, alpha: number) => {
    segs.push(x0, y0, x1, y1, width, alpha, Math.min(254 / 255, Math.max(0, t)))
  }

  // A fern: a wandering stem with feathers on both sides, and smaller feathers on those.
  const grow = (x: number, y: number, ang: number, len: number, depth: number, t0: number, w0: number, a0: number) => {
    const step = depth === 0 ? 2 : 1.5
    const curl = (r() - 0.5) * (depth === 0 ? 0.035 : 0.06)
    let t = t0
    let dist = 0
    let side = r() < 0.5 ? 1 : -1
    let next = 1.5 + r() * 3
    while (dist < len) {
      ang += curl + (r() - 0.5) * (depth === 0 ? 0.11 : 0.16)
      const nx = x + Math.cos(ang) * step
      const ny = y + Math.sin(ang) * step
      const f = 1 - dist / len
      add(x, y, nx, ny, t, w0 * (0.35 + 0.65 * f), a0 * (0.35 + 0.65 * f))
      x = nx
      y = ny
      dist += step
      t += step * k
      if (x < -6 || y < -6 || x > w + 6 || y > h + 6) break
      if (depth === 0 && r() < 0.01 && len - dist > 30) {
        grow(x, y, ang + (r() < 0.5 ? -1 : 1) * (0.3 + r() * 0.25), (len - dist) * 0.75, 0, t, w0 * 0.85, a0 * 0.9)
      }
      if (depth < 2 && dist >= next) {
        const rest = len - dist
        const both = r() < (depth === 0 ? 0.55 : 0.25)
        for (const s of both ? [side, -side] : [side]) {
          const sl = rest * (depth === 0 ? 0.3 : 0.42) * (0.45 + r() * 0.75)
          if (sl > 2) grow(x, y, ang + s * (0.85 + r() * 0.4), sl, depth + 1, t + 0.004, w0 * 0.62, a0 * 0.72)
        }
        side = -side
        next += (depth === 0 ? 2.2 : 1.7) + r() * (depth === 0 ? 3.4 : 2.4)
      }
    }
  }

  const size = Math.min(2.05, Math.max(0.65, hd / 230))
  const corners: [number, number, number][] = [
    [0, 0, Math.PI / 4],
    [w, 0, (3 * Math.PI) / 4],
    [0, h, -Math.PI / 4],
    [w, h, (-3 * Math.PI) / 4],
  ]
  for (const [cx, cy, bis] of corners) {
    const n = Math.round(8 * Math.sqrt(size))
    for (let i = 0; i < n; i++) {
      const a = bis + (r() - 0.5) * 1.5
      const off = r() * 8
      grow(cx + Math.cos(a) * off, cy + Math.sin(a) * off, a, hd * (0.14 + Math.pow(r(), 1.4) * 0.36), 0, 0.004 + r() * 0.06, 0.95, 0.8)
    }
  }
  const edges: [number, number, number, number, number][] = [
    [0, 0, w, 0, Math.PI / 2],
    [0, h, w, h, -Math.PI / 2],
    [0, 0, 0, h, 0],
    [w, 0, w, h, Math.PI],
  ]
  for (const [x0, y0, x1, y1, inward] of edges) {
    const len = Math.hypot(x1 - x0, y1 - y0)
    for (let d = 22 + r() * 16; d < len - 22; d += 14 + r() * 26) {
      const px = x0 + ((x1 - x0) * d) / len
      const py = y0 + ((y1 - y0) * d) / len
      grow(px, py, inward + (r() - 0.5) * 1.3, hm * (0.06 + Math.pow(r(), 1.6) * 0.26), 0, arrival(px, py, w, h) + r() * 0.05, 0.8, 0.65)
    }
  }
  // Short ferns all over, more of them near the edges, so thick frost is lace and not fog.
  const fill = Math.round((w * h) / 650)
  for (let i = 0; i < fill; i++) {
    const x = r() * w
    const y = r() * h
    const de = Math.min(x, y, w - x, h - y)
    const edge = 1 - de / hm
    if (edge < 0.35 || r() > edge * edge) continue
    // Point mostly inward, as frost grows away from the cold edge.
    const inward = Math.atan2(h / 2 - y, w / 2 - x) + (r() - 0.5) * 1.6
    grow(x, y, inward, 8 + Math.pow(r(), 2) * 30, 0, arrival(x, y, w, h) + 0.02 + r() * 0.1, 0.6, 0.45 + r() * 0.25)
  }
  // A few loose star crystals inside, as on a real window.
  const stars = Math.round((w * h) / 12000)
  for (let i = 0; i < stars; i++) {
    const x = 8 + r() * (w - 16)
    const y = 8 + r() * (h - 16)
    const t0 = arrival(x, y, w, h) + 0.03 + r() * 0.05
    const rot = r() * Math.PI
    const arm = 1.5 + r() * 3
    for (let j = 0; j < 6; j++) grow(x, y, rot + (j * Math.PI) / 3, arm, 1, t0, 0.6, 0.5)
  }

  return new Float32Array(segs)
}

type Pt = [number, number]

/** Keeps the part of a polygon that is closer to a than to b. */
function clipHalf(poly: Pt[], a: Pt, b: Pt) {
  const nx = b[0] - a[0]
  const ny = b[1] - a[1]
  const c = (nx * (a[0] + b[0])) / 2 + (ny * (a[1] + b[1])) / 2
  const side = (p: Pt) => p[0] * nx + p[1] * ny - c
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const sp = side(p)
    const sq = side(q)
    if (sp <= 0) out.push(p)
    if ((sp <= 0) !== (sq <= 0)) {
      const t = sp / (sp - sq)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  }
  return out
}

/** Cracks from the impact: small chips near it, bigger plates further out, laid on rings so the lines run outward. */
function shardPolygons(ix: number, iy: number, rect: Rect, seed: number) {
  const r = rng(seed)
  const far = Math.max(
    Math.hypot(rect.x - ix, rect.y - iy),
    Math.hypot(rect.x + rect.w - ix, rect.y - iy),
    Math.hypot(rect.x - ix, rect.y + rect.h - iy),
    Math.hypot(rect.x + rect.w - ix, rect.y + rect.h - iy),
  )
  const pts: Pt[] = [[ix + (r() - 0.5) * 3, iy + (r() - 0.5) * 3]]
  const pad = 40
  const inside = (p: Pt) => p[0] > rect.x - pad && p[1] > rect.y - pad && p[0] < rect.x + rect.w + pad && p[1] < rect.y + rect.h + pad
  // Radial cracks run along spokes picked once; rings between them grow wider further out.
  const base = r() * 6.3
  const n0 = 11 + Math.floor(r() * 5)
  let spokes = Array.from({ length: n0 }, (_, i) => base + ((i + (r() - 0.5) * 0.6) / n0) * Math.PI * 2)
  let rad = 11
  let split = false
  while (rad < far + 60) {
    if (!split && rad > 46) {
      // Further out the cracks fork, so the pieces get long and narrow.
      split = true
      spokes = spokes.flatMap((a, i) => {
        const b = spokes[(i + 1) % spokes.length] + (i === spokes.length - 1 ? Math.PI * 2 : 0)
        return [a, a + (b - a) * (0.35 + r() * 0.3)]
      })
    }
    for (const s of spokes) {
      if (rad > 30 && r() < 0.3) continue
      const a = s + (r() - 0.5) * 0.12
      const rr = rad * (0.86 + r() * 0.28)
      const p: Pt = [ix + Math.cos(a) * rr, iy + Math.sin(a) * rr]
      if (inside(p)) pts.push(p)
    }
    rad *= 1.55 + r() * 0.4
  }
  const box: Pt[] = [
    [rect.x, rect.y],
    [rect.x + rect.w, rect.y],
    [rect.x + rect.w, rect.y + rect.h],
    [rect.x, rect.y + rect.h],
  ]
  const polys: Pt[][] = []
  for (let i = 0; i < pts.length; i++) {
    let poly = box
    const a = pts[i]
    const near = pts
      .map((b, j) => [j, (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2] as const)
      .filter(([j]) => j !== i)
      .sort((x, y) => x[1] - y[1])
    for (const [j, d2] of near) {
      // Once a neighbour is twice as far as the cell is wide, nothing further can cut it.
      let reach = 0
      for (const p of poly) reach = Math.max(reach, (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2)
      if (d2 > 4 * reach) break
      poly = clipHalf(poly, a, pts[j])
      if (poly.length < 3) break
    }
    if (poly.length >= 3) polys.push(poly)
  }
  return polys
}

const VERT = `
attribute vec2 aPos; attribute vec2 aCen; attribute vec2 aEdge; attribute vec4 aShard; attribute vec4 aAxis;
uniform vec2 uView; uniform float uBreakT; uniform float uGravity;
varying vec2 vOrig; varying float vEdge; varying float vLight; varying float vSpec; varying float vMoving; varying float vFade; varying float vSheen; varying float vLit;
mat3 rot(vec3 a, float g){ float s=sin(g), c=cos(g), o=1.-c;
  return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s,
              o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s,
              o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
void main(){
  vOrig = aPos; vEdge = aEdge.x * aEdge.y;
  float t = max(0., uBreakT - aShard.x);
  vMoving = smoothstep(0., .1, t);
  mat3 R = rot(normalize(aAxis.xyz), aAxis.w * t * t / (t + .12));
  vec3 p = R * vec3(aPos - aCen, 0.);
  vec2 c = aCen + aShard.yz * t + vec2(0., .5 * uGravity * t * t);
  float persp = 900. / (900. - clamp(p.z, -350., 350.));
  vec2 pos = c + p.xy * persp;
  vec3 N = R * vec3(0., 0., 1.);
  vec3 L = normalize(vec3(-.45, -.7, .55));
  vLight = .82 + .3 * abs(dot(N, L));
  vSheen = vMoving * (.5 + .5 * sin((p.x - p.y) / 34. + aAxis.w * t * .8));
  vec3 H = normalize(L + vec3(0., 0., 1.));
  vSpec = pow(abs(dot(N, H)), 70.) * vMoving * .6;
  vFade = 1. - smoothstep(uView.y * 1., uView.y * 1.25, c.y);
  // Only the crack edges that face the light catch it.
  vLit = .2 + .8 * max(0., dot(vec2(cos(aShard.w), sin(aShard.w)), normalize(vec2(-.5, -.85))));
  gl_Position = vec4(pos / uView * 2. - 1., 0., 1.);
  gl_Position.y = -gl_Position.y;
}`

const FRAG = `
precision highp float;
uniform vec4 uRegion; uniform float uRadius; uniform float uT; uniform float uTime; uniform float uSeed;
uniform float uFreeze; uniform float uSlab; uniform float uBase; uniform float uAlpha; uniform float uSparkle;
uniform vec2 uImpact; uniform float uCrackR; uniform vec3 uIce; uniform sampler2D uTex; uniform float uBreakT; uniform float uGuard; uniform float uOnLight;
varying vec2 vOrig; varying float vEdge; varying float vLight; varying float vSpec; varying float vMoving; varying float vFade; varying float vSheen; varying float vLit;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return v; }
vec2 vor(vec2 p){ vec2 n = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = vec2(float(i), float(j));
    vec2 o = vec2(hash(n + g), hash(n + g + 19.7)); vec2 r = g + o - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2){ d2 = d; } }
  return vec2(sqrt(d1), sqrt(d2)); }
void main(){
  vec2 sz = uRegion.zw; vec2 q = vOrig - uRegion.xy;
  vec2 dq = abs(q - sz * .5) - (sz * .5 - uRadius);
  float sd = length(max(dq, 0.)) + min(max(dq.x, dq.y), 0.) - uRadius;
  float clip = 1. - smoothstep(-.8, .8, sd);
  if (clip <= 0.) discard;
  float hd = length(sz) * .5; float hm = min(sz.x, sz.y) * .5;
  vec2 e2 = min(q, sz - q); float de = max(0., min(e2.x, e2.y));
  float dc = min(min(length(q), length(q - vec2(sz.x, 0.))), min(length(q - vec2(0., sz.y)), length(q - sz)));
  float n1 = fbm(q * .011 + uSeed);
  float n2 = fbm(q * .05 + uSeed * 1.7);
  float arr = min(dc / hd, ${EDGE_A.toFixed(3)} + ${EDGE_B.toFixed(3)} * de / hm) + (n1 - .5) * .3 + (n2 - .5) * .16;
  float grow = uT - arr;
  float cover = smoothstep(-.02, .11, grow);
  float age = smoothstep(0., .5, grow);
  float near = 1. - smoothstep(0., hm * 1.15, de);
  float dens = (.13 + .58 * pow(near, 1.5)) * (.3 + 1.15 * pow(n2, 1.3));
  float light = .9 + .25 * (1. - (q.x / sz.x + q.y / sz.y) * .5);
  vec2 vr = vor(q / 15. + uSeed);
  float facet = 1. - smoothstep(0., .08, vr.y - vr.x);
  float haze = cover * dens * (.3 + .7 * age) * (.95 + .10 * vr.x);
  vec4 tx = texture2D(uTex, q / sz);
  float since = uT - tx.g;
  float on = smoothstep(-.003, .006, since) * step(tx.g, .995);
  float tip = on * (1. - smoothstep(0., .035, since));
  float fern = on * tx.r;
  float glow = on * tx.b;
  float front = cover * (1. - smoothstep(0., .035, grow)) * .22 * (.4 + near);
  vec2 sg = q / 14.; vec2 sid = floor(sg); float sh = hash(sid + uSeed);
  vec2 sp = .3 + .4 * vec2(hash(sid + 3.7), hash(sid + 9.1)); vec2 sv = (fract(sg) - sp) * 14.;
  float tw = pow(.5 + .5 * sin(uTime * (1.3 + 2.2 * sh) + sh * 50.), 8.);
  float arm = 2.5 + 2.5 * hash(sid + 5.3);
  vec2 av = abs(sv);
  float star = max((1. - smoothstep(0., arm, av.x)) * (1. - smoothstep(0., .8, av.y)), (1. - smoothstep(0., arm, av.y)) * (1. - smoothstep(0., .8, av.x)));
  star = max(star, 1. - smoothstep(0., 1.4, length(sv)));
  float sparkle = step(.96, sh) * tw * star * age * uSparkle;
  float a = haze * .40 + facet * cover * age * .015 + fern * .9 + glow * .5 + tip * .6 * tx.r + front;
  a = max(a, uBase * (.6 + .8 * n2));
  a = mix(a, max(a, uSlab * (.86 + .2 * n2) + fern * .1), uFreeze);
  a = clamp(a, 0., 1.);
  float bright = clamp(fern + glow * .6 + tip, 0., 1.);
  vec3 thin = uIce * vec3(.88, .94, 1.);
  vec3 col = mix(thin, uIce, smoothstep(.1, .6, a)) * light;
  // Frozen solid, the sheet turns blue-white and lighter toward the top left.
  vec3 slabCol = uIce * mix(vec3(.80, .89, 1.), vec3(.96, .98, 1.), clamp((light - .9) * 4., 0., 1.));
  col = mix(col, slabCol, uFreeze * uSlab);
  col = mix(col, vec3(1.), bright * .75);
  // On a light card white ferns vanish, so there they are drawn in a deeper ice blue.
  float ol = uOnLight * (1. - uFreeze);
  col = mix(col, uIce * vec3(.55, .68, .86) * (.85 + .3 * bright), ol);
  a = clamp(a + fern * .36 * ol, 0., 1.);
  // A broken piece is still a piece of ice, even where little frost had grown.
  a = max(a, vMoving * (.16 + .1 * n2));
  // On the card, the frost stays thin over the text until the session freezes.
  float inner = smoothstep(14., 34., -sd) * uGuard * (1. - uFreeze);
  a *= 1. - .55 * inner;
  vec3 pc = col * a;
  vec3 lift = uIce * (glow * .25 + haze * .08) * (1. - .55 * inner);
  float crack = smoothstep(0., 26., uCrackR - length(vOrig - uImpact));
  float rw = mix(.6, 1.3, vMoving);
  float rim = (1. - smoothstep(rw * .45, rw, vEdge)) * crack;
  float dark = smoothstep(rw * .75, rw * 1.3, vEdge) * (1. - smoothstep(rw * 1.6, rw * 3.6, vEdge)) * crack * (1. - vMoving);
  float body = smoothstep(.02, .35, a);
  float core = 1. - smoothstep(rw * .45, rw, vEdge);
  float da = (dark * .3 + core * crack * (1. - vLit) * .35) * body;
  pc = pc * (1. - da) + uIce * vec3(.25, .36, .5) * da; a = a + da * (1. - a);
  float ra = rim * vLit * (.1 + .85 * body);
  pc = pc * (1. - ra) + vec3(1.) * ra; a = a + ra * (1. - a);
  pc *= vLight * (.86 + .3 * vSheen);
  float s = vSpec * (.25 + .75 * body);
  pc = pc + vec3(1.) * s * .85; a = a + s * .5 * (1. - a);
  pc += vec3(sparkle) * .9; a = clamp(a + sparkle * .6, 0., 1.);
  // A short white flash where the ice was hit.
  float fl = step(0., uBreakT) * (1. - smoothstep(0., .12, uBreakT)) * (1. - smoothstep(0., 40., length(vOrig - uImpact)));
  pc += vec3(fl) * .9; a = clamp(a + fl * .7, 0., 1.);
  float k = vFade * clip * uAlpha;
  gl_FragColor = vec4((min(pc, vec3(a)) + lift) * k, a * k);
}`

type Uniforms = {
  T: number
  time: number
  freeze: number
  slab: number
  base: number
  alpha: number
  sparkle: number
  breakT: number
  crackR: number
  impact: [number, number]
  ice: [number, number, number]
}

// Draws the frost segments into the layer's texture on the GPU: one capsule per segment.
const BAKE_VERT = `
attribute vec2 aCorner; attribute vec4 aSeg; attribute vec3 aInfo;
uniform vec2 uSize; uniform float uK; uniform float uExtra; uniform float uPass;
varying vec2 vL; varying float vLen; varying vec3 vInfo;
void main(){
  vec2 a = aSeg.xy * uK, b = aSeg.zw * uK;
  vec2 d = b - a; float L = length(d);
  vec2 t = L > 0. ? d / L : vec2(1., 0.); vec2 n = vec2(-t.y, t.x);
  float rad = aInfo.x * uK * .5 + uExtra + 1.;
  // The ink pass has flat ends, so the short steps of one branch meet without overlapping.
  float cap = uPass < .5 ? 0. : rad;
  float u = mix(-cap, L + cap, aCorner.x); float v = aCorner.y * rad;
  vL = vec2(u, v); vLen = L; vInfo = vec3(aInfo.x * uK, aInfo.yz);
  gl_Position = vec4((a + t * u + n * v) / uSize * 2. - 1., 0., 1.);
}`
const BAKE_FRAG = `
precision highp float;
uniform float uPass; uniform float uK;
varying vec2 vL; varying float vLen; varying vec3 vInfo;
void main(){
  if (uPass < .5) {
    float dist = abs(vL.y);
    // A line thinner than a pixel is drawn one pixel wide and fainter, as a canvas would.
    float hw = max(vInfo.x * .5, .5);
    float core = vInfo.y * min(vInfo.x, 1.) * (1. - smoothstep(hw - .5, hw + .5, dist));
    float glow = vInfo.y * .16 * (1. - smoothstep(hw + 1.2 * uK - .5, hw + 1.2 * uK + .5, dist));
    gl_FragColor = vec4(core, 0., glow, 0.);
  } else {
    float dist = length(vec2(max(abs(vL.x - vLen * .5) - vLen * .5, 0.), vL.y));
    if (dist > 1.7 * uK) discard;
    gl_FragColor = vec4(0., vInfo.z, 0., 0.);
  }
}`

const STRIDE = 14

class IceLayer {
  gl: WebGLRenderingContext
  prog: WebGLProgram
  buf: WebGLBuffer
  tex: WebGLTexture
  count = 0
  rect: Rect = { x: 0, y: 0, w: 1, h: 1 }
  radius = 0
  seed = 1
  view: [number, number] = [1, 1]
  loc: Record<string, WebGLUniformLocation | null> = {}

  bakeProg: WebGLProgram
  inst: ANGLE_instanced_arrays
  minmax: EXT_blend_minmax | null

  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true })
    if (!gl) throw new Error("no webgl")
    this.gl = gl
    const inst = gl.getExtension("ANGLE_instanced_arrays")
    if (!inst) throw new Error("no instancing")
    this.inst = inst
    this.minmax = gl.getExtension("EXT_blend_minmax")
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader")
      return s
    }
    const link = (vs: string, fs: string) => {
      const p = gl.createProgram()!
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs))
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs))
      gl.linkProgram(p)
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link")
      return p
    }
    const p = link(VERT, FRAG)
    this.prog = p
    this.bakeProg = link(BAKE_VERT, BAKE_FRAG)
    this.buf = gl.createBuffer()!
    this.tex = gl.createTexture()!
    gl.useProgram(p)
    for (const u of ["uView", "uBreakT", "uGravity", "uRegion", "uRadius", "uT", "uTime", "uSeed", "uFreeze", "uSlab", "uBase", "uAlpha", "uSparkle", "uImpact", "uCrackR", "uIce", "uTex", "uGuard", "uOnLight"])
      this.loc[u] = gl.getUniformLocation(p, u)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  resize(w: number, h: number, dpr: number) {
    this.view = [w, h]
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height)
  }

  /** Points the main program's attributes at the shard buffer. */
  bindMain() {
    const { gl, prog, inst } = this
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    const attrs: [string, number, number][] = [
      ["aPos", 2, 0],
      ["aCen", 2, 2],
      ["aEdge", 2, 4],
      ["aShard", 4, 6],
      ["aAxis", 4, 10],
    ]
    for (const [name, size, off] of attrs) {
      const l = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(l)
      inst.vertexAttribDivisorANGLE(l, 0)
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, STRIDE * 4, off * 4)
    }
  }

  setRegion(rect: Rect, radius: number, seed: number, texScale: number) {
    this.rect = rect
    this.radius = radius
    this.seed = seed
    const { gl } = this
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
    const k = Math.min(texScale, max / rect.w, max / rect.h)
    const tw = Math.max(2, Math.round(rect.w * k))
    const th = Math.max(2, Math.round(rect.h * k))
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.bake(frostSegments(rect.w, rect.h, seed), tw, th, k)
    this.whole()
  }

  /** Draws the frost into the texture: R = crystal, G = when it grows there, B = soft glow. */
  bake(segs: Float32Array, tw: number, th: number, k: number) {
    const { gl, inst, bakeProg: p } = this
    const fb = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0)
    gl.viewport(0, 0, tw, th)
    gl.colorMask(true, true, true, true)
    gl.clearColor(0, 1, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(p)
    const quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, -1, 1, 1, 0, 1]), gl.STATIC_DRAW)
    const lc = gl.getAttribLocation(p, "aCorner")
    gl.enableVertexAttribArray(lc)
    gl.vertexAttribPointer(lc, 2, gl.FLOAT, false, 0, 0)
    inst.vertexAttribDivisorANGLE(lc, 0)
    const data = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, data)
    gl.bufferData(gl.ARRAY_BUFFER, segs, gl.STATIC_DRAW)
    const ls = gl.getAttribLocation(p, "aSeg")
    const li = gl.getAttribLocation(p, "aInfo")
    for (const [l, size, off] of [
      [ls, 4, 0],
      [li, 3, 4],
    ]) {
      gl.enableVertexAttribArray(l)
      gl.vertexAttribPointer(l, size, gl.FLOAT, false, 28, off * 4)
      inst.vertexAttribDivisorANGLE(l, 1)
    }
    gl.uniform2f(gl.getUniformLocation(p, "uSize"), tw, th)
    gl.uniform1f(gl.getUniformLocation(p, "uK"), k)
    const n = segs.length / 7
    // Crystal and glow add up where branches cross.
    gl.colorMask(true, false, true, false)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.uniform1f(gl.getUniformLocation(p, "uPass"), 0)
    gl.uniform1f(gl.getUniformLocation(p, "uExtra"), 1.2 * k)
    inst.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, n)
    // Each pixel keeps the earliest time a branch reaches it.
    gl.colorMask(false, true, false, false)
    if (this.minmax) gl.blendEquation(this.minmax.MIN_EXT)
    else gl.disable(gl.BLEND)
    gl.uniform1f(gl.getUniformLocation(p, "uPass"), 1)
    gl.uniform1f(gl.getUniformLocation(p, "uExtra"), 1.7 * k)
    inst.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, n)
    // Back to the main pass.
    for (const l of [ls, li]) {
      inst.vertexAttribDivisorANGLE(l, 0)
      gl.disableVertexAttribArray(l)
    }
    gl.disableVertexAttribArray(lc)
    gl.deleteBuffer(quad)
    gl.deleteBuffer(data)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(fb)
    gl.colorMask(true, true, true, true)
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
  }

  /** One unbroken sheet. */
  whole() {
    const { x, y, w, h } = this.rect
    const v = (px: number, py: number) => [px, py, px, py, 1, 1e4, 1e6, 0, 0, 0, 0, 0, 1, 0]
    const quad = [v(x, y), v(x + w, y), v(x, y + h), v(x + w, y), v(x + w, y + h), v(x, y + h)].flat()
    this.upload(quad)
  }

  /** Breaks the sheet at a point. Pieces near the point go first. */
  shatter(ix: number, iy: number, o: { hold: number; speed: number; push: number; seed: number }) {
    const r = rng(o.seed)
    const out: number[] = []
    for (const poly of shardPolygons(ix, iy, this.rect, o.seed)) {
      let cx = 0
      let cy = 0
      for (const p of poly) {
        cx += p[0]
        cy += p[1]
      }
      cx /= poly.length
      cy /= poly.length
      const dx = cx - ix
      const dy = cy - iy
      const dist = Math.hypot(dx, dy) || 1
      const delay = o.hold + dist / o.speed + r() * 0.06
      const push = o.push * (0.35 + r() * 0.65) * (1 - Math.min(0.7, dist / 900))
      const vx = (dx / dist) * push + (r() - 0.5) * 40
      const vy = (dy / dist) * push * 0.6 - r() * 50
      const spin = (r() < 0.5 ? -1 : 1) * (2 + r() * 3)
      const ax = [r() - 0.5, r() - 0.5, (r() - 0.5) * 0.5]
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i]
        const b = poly[(i + 1) % poly.length]
        const ex = b[0] - a[0]
        const ey = b[1] - a[1]
        const el = Math.hypot(ex, ey) || 1
        const hgt = Math.abs((cx - a[0]) * ey - (cy - a[1]) * ex) / el
        if (hgt < 0.01) continue
        // Outward normal of this edge, so the lit side of each crack can shine.
        let nx = ey / el
        let ny = -ex / el
        if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) {
          nx = -nx
          ny = -ny
        }
        const tail = [delay, vx, vy, Math.atan2(ny, nx), ax[0], ax[1], ax[2], spin]
        out.push(cx, cy, cx, cy, 1, hgt, ...tail, a[0], a[1], cx, cy, 0, hgt, ...tail, b[0], b[1], cx, cy, 0, hgt, ...tail)
      }
    }
    this.upload(out)
  }

  upload(arr: number[]) {
    const { gl } = this
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW)
    this.count = arr.length / STRIDE
  }

  draw(u: Uniforms, slabMax: number, guard = 0, onLight = 0) {
    const { gl, loc, rect } = this
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!this.count) return
    this.bindMain()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.uniform1i(loc.uTex, 0)
    gl.uniform2f(loc.uView, this.view[0], this.view[1])
    gl.uniform1f(loc.uBreakT, u.breakT)
    gl.uniform1f(loc.uGravity, 1900)
    gl.uniform1f(loc.uGuard, guard)
    gl.uniform1f(loc.uOnLight, onLight)
    gl.uniform4f(loc.uRegion, rect.x, rect.y, rect.w, rect.h)
    gl.uniform1f(loc.uRadius, this.radius)
    gl.uniform1f(loc.uT, u.T)
    gl.uniform1f(loc.uTime, u.time)
    gl.uniform1f(loc.uSeed, (this.seed % 97) * 0.37)
    gl.uniform1f(loc.uFreeze, u.freeze)
    gl.uniform1f(loc.uSlab, slabMax)
    gl.uniform1f(loc.uBase, u.base)
    gl.uniform1f(loc.uAlpha, u.alpha)
    gl.uniform1f(loc.uSparkle, u.sparkle)
    gl.uniform2f(loc.uImpact, u.impact[0], u.impact[1])
    gl.uniform1f(loc.uCrackR, u.crackR)
    gl.uniform3f(loc.uIce, u.ice[0], u.ice[1], u.ice[2])
    gl.drawArrays(gl.TRIANGLES, 0, this.count)
  }

  clear() {
    this.count = 0
    const { gl } = this
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  dispose() {
    const { gl } = this
    gl.deleteProgram(this.prog)
    gl.deleteProgram(this.bakeProg)
    gl.deleteBuffer(this.buf)
    gl.deleteTexture(this.tex)
    // Free the context only when the canvas is gone. StrictMode runs the cleanup on a canvas that stays,
    // and a lost context cannot be taken back.
    if (!this.canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext()
  }
}

/* ------------------------------------------------------------------ */

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)
/** Frost grows fast at first, so the first second already moves. */
const growth = (p: number) => {
  const x = Math.min(1, Math.max(0, p))
  return 0.08 + 0.92 * (0.75 * x + 0.25 * (1 - Math.pow(1 - x, 5)))
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`

function toRgb(color: string): [number, number, number] {
  if (typeof document === "undefined") return [0.92, 0.96, 1]
  // The element resolves CSS variables, the canvas turns any color space into sRGB bytes.
  const el = document.createElement("span")
  el.style.color = color
  el.style.display = "none"
  document.body.appendChild(el)
  const resolved = getComputedStyle(el).color
  el.remove()
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!c) return [0.92, 0.96, 1]
  c.fillStyle = "white"
  c.fillStyle = resolved
  c.fillRect(0, 0, 1, 1)
  const d = c.getImageData(0, 0, 1, 1).data
  return [d[0] / 255, d[1] / 255, d[2] / 255]
}

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"

export default function FrozenSession({
  idleAfter = 900,
  seconds = 30,
  defaultOpen = false,
  userName = "Lena Ortiz",
  userDetail = "lena@ortiz.studio",
  appName = "Your account",
  idleLabel = "15 minutes",
  ice = "color-mix(in oklab, var(--chart-2, var(--primary)) 7%, white)",
  onStay,
  onSignOut,
  onSignIn,
  onOpenChange,
}: FrozenSessionProps) {
  const reduced = useReducedMotion() ?? false
  const [phase, setPhase] = React.useState<Phase>(defaultOpen ? "warning" : "idle")
  const [left, setLeft] = React.useState(seconds)
  const [content, setContent] = React.useState<"warning" | "staying" | "welcome">("warning")
  const [leaving, setLeaving] = React.useState(false)
  const [rect, setRect] = React.useState<Rect | null>(null)
  const [signedOutShown, setSignedOutShown] = React.useState(false)

  const rootRef = React.useRef<HTMLDivElement>(null)
  const cardRef = React.useRef<HTMLDivElement>(null)
  const blurRef = React.useRef<HTMLDivElement>(null)
  const backRef = React.useRef<HTMLCanvasElement>(null)
  const frontRef = React.useRef<HTMLCanvasElement>(null)
  const stayRef = React.useRef<HTMLButtonElement>(null)
  const againRef = React.useRef<HTMLButtonElement>(null)
  const returnFocus = React.useRef<HTMLElement | null>(null)
  const titleId = React.useId()
  const descId = React.useId()

  const state = React.useRef({
    phase: phase as Phase,
    openedAt: 0,
    T: 0.045,
    freeze: 0,
    freezeFrom: 0,
    freezeStart: -1,
    breakAt: -1,
    impact: [0, 0] as [number, number],
    alpha: 1,
    seed: 1,
    ready: false,
    onLight: 0,
  })
  const layers = React.useRef<{ back: IceLayer; front: IceLayer } | null>(null)
  const iceRgb = React.useMemo(() => toRgb(ice), [ice])
  const props = React.useRef({ onStay, onSignOut, onSignIn, onOpenChange, seconds, reduced, iceRgb })
  props.current = { onStay, onSignOut, onSignIn, onOpenChange, seconds, reduced, iceRgb }

  const setP = React.useCallback((p: Phase) => {
    state.current.phase = p
    setPhase(p)
  }, [])

  const open = phase !== "idle"
  React.useEffect(() => {
    props.current.onOpenChange?.(open)
    if (open) {
      returnFocus.current = document.activeElement as HTMLElement | null
    } else {
      returnFocus.current?.focus?.({ preventScroll: true })
    }
  }, [open])

  // Idle timer: any activity starts it again.
  React.useEffect(() => {
    if (phase !== "idle") return
    let timer = window.setTimeout(start, idleAfter * 1000)
    function start() {
      const s = state.current
      s.openedAt = performance.now()
      s.T = growth(props.current.reduced ? 0.3 : 0)
      s.freeze = 0
      s.freezeStart = -1
      s.breakAt = -1
      s.alpha = 1
      s.seed = (s.seed * 7 + 13) % 9973
      setLeft(props.current.seconds)
      setContent("warning")
      setLeaving(false)
      setSignedOutShown(false)
      setP("warning")
    }
    let last = ""
    const poke = (e: Event) => {
      // A pointer that did not move is not activity: browsers send such moves after layout changes.
      if (e instanceof PointerEvent && e.type === "pointermove") {
        const at = `${e.clientX},${e.clientY}`
        if (at === last) return
        last = at
      }
      clearTimeout(timer)
      timer = window.setTimeout(start, idleAfter * 1000)
    }
    const evs = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const
    evs.forEach((e) => window.addEventListener(e, poke, { passive: true, capture: true }))
    return () => {
      clearTimeout(timer)
      evs.forEach((e) => window.removeEventListener(e, poke, { capture: true }))
    }
  }, [phase, idleAfter, setP])

  // First open on mount.
  React.useEffect(() => {
    if (defaultOpen) state.current.openedAt = performance.now()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Measure the card and build the ice when the card is on screen.
  React.useLayoutEffect(() => {
    if (!open) return
    const measure = () => {
      const card = cardRef.current
      const root = rootRef.current
      if (!card || !root) return
      const rr = root.getBoundingClientRect()
      const r: Rect = { x: card.offsetLeft, y: card.offsetTop, w: card.offsetWidth, h: card.offsetHeight }
      let el = card.offsetParent as HTMLElement | null
      while (el && el !== root) {
        r.x += el.offsetLeft
        r.y += el.offsetTop
        el = el.offsetParent as HTMLElement | null
      }
      setRect(r)
      const s = state.current
      s.onLight = lightness(getComputedStyle(card).backgroundColor) > 0.6 ? 1 : 0
      const back = backRef.current
      const front = frontRef.current
      if (!back || !front) return
      if (!layers.current) {
        try {
          layers.current = { back: new IceLayer(back), front: new IceLayer(front) }
        } catch {
          layers.current = null
          return
        }
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const { back: b, front: f } = layers.current
      b.resize(rr.width, rr.height, Math.min(1.5, dpr))
      f.resize(rr.width, rr.height, dpr)
      b.setRegion({ x: 0, y: 0, w: rr.width, h: rr.height }, 0, s.seed + 101, Math.min(1.5, dpr))
      f.setRegion(r, parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0, s.seed, dpr)
      s.ready = true
    }
    if (state.current.phase === "warning" && !state.current.ready) measure()
    let t = 0
    const onResize = () => {
      clearTimeout(t)
      t = window.setTimeout(() => {
        if (state.current.phase === "warning" || state.current.phase === "frozen") measure()
      }, 150)
    }
    window.addEventListener("resize", onResize)
    return () => {
      clearTimeout(t)
      window.removeEventListener("resize", onResize)
    }
  }, [open])

  React.useEffect(
    () => () => {
      const L = layers.current
      layers.current = null
      state.current.ready = false
      L?.back.dispose()
      L?.front.dispose()
    },
    [],
  )

  // The frame loop.
  React.useEffect(() => {
    if (!open) return
    let raf = 0
    let lastLeft = -1
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const s = state.current
      const P = props.current
      const total = P.seconds
      if (s.phase === "warning") {
        const el = (now - s.openedAt) / 1000
        const p = el / total
        // With reduced motion the frost stays still and only the clock counts.
        s.T = P.reduced ? growth(0.3) : growth(p)
        const l = Math.max(0, Math.ceil(total - el))
        if (l !== lastLeft) {
          lastLeft = l
          setLeft(l)
        }
        if (el >= total) freezeNow("timeout")
      }
      if (s.freezeStart >= 0) {
        const k = P.reduced ? 1 : ease((now - s.freezeStart) / 950)
        s.freeze = k
        s.T = s.freezeFrom + (1.4 - s.freezeFrom) * k
      }
      let breakT = -1
      let crackR = -1
      if (s.breakAt >= 0) {
        breakT = (now - s.breakAt) / 1000
        crackR = breakT * 1600
        if (P.reduced) s.alpha = 1 - ease(breakT / 0.3)
      }
      const L = layers.current
      if (L && s.ready) {
        const u: Uniforms = {
          T: s.T,
          time: now / 1000,
          freeze: s.freeze,
          slab: 0,
          base: Math.min(0.05, 0.015 + s.T * 0.04),
          alpha: s.alpha,
          sparkle: P.reduced ? 0 : 1,
          breakT: P.reduced ? -1 : breakT,
          crackR: P.reduced ? -1 : crackR,
          impact: s.impact,
          ice: P.iceRgb,
        }
        L.back.draw(u, 0.55)
        // The card is closer to the cold, so its corners start a little ahead.
        L.front.draw({ ...u, T: s.T + 0.08 * (1 - s.freeze) }, 0.97, 1, s.onLight)
      }
      // The page behind blurs where it is frozen, and comes back sharp where the ice has fallen.
      const bl = blurRef.current
      const root = rootRef.current
      if (bl && root) {
        const w = root.clientWidth
        const h = root.clientHeight
        const hd = Math.hypot(w, h) / 2
        const hm = Math.min(w, h) / 2
        const T = s.T
        const rc = Math.max(0, T * hd)
        const be = Math.max(0, ((T - EDGE_A) / EDGE_B) * hm)
        const f = 70
        const layersCss = [
          `radial-gradient(circle at 0 0, black ${rc}px, transparent ${rc + f}px)`,
          `radial-gradient(circle at 100% 0, black ${rc}px, transparent ${rc + f}px)`,
          `radial-gradient(circle at 0 100%, black ${rc}px, transparent ${rc + f}px)`,
          `radial-gradient(circle at 100% 100%, black ${rc}px, transparent ${rc + f}px)`,
          `linear-gradient(to bottom, black ${be}px, transparent ${be + f}px)`,
          `linear-gradient(to top, black ${be}px, transparent ${be + f}px)`,
          `linear-gradient(to right, black ${be}px, transparent ${be + f}px)`,
          `linear-gradient(to left, black ${be}px, transparent ${be + f}px)`,
        ]
        let comp = Array(layersCss.length).fill("add").join(",")
        if (breakT >= 0) {
          const hole = P.reduced ? 1e5 * ease(breakT / 0.3) : Math.max(0, breakT - 0.3) * 1500
          layersCss.unshift(`radial-gradient(circle at ${s.impact[0]}px ${s.impact[1]}px, transparent ${hole}px, black ${hole + 140}px)`)
          comp = "intersect," + comp
        }
        const m = s.freeze > 0.98 ? "none" : layersCss.join(",")
        bl.style.maskImage = m
        bl.style.webkitMaskImage = m
        bl.style.maskComposite = comp
        ;(bl.style as unknown as Record<string, string>).webkitMaskComposite = comp.replace(/add/g, "source-over").replace(/intersect/g, "source-in")
        if (s.freeze > 0.98 && breakT >= 0) {
          const hole = Math.max(0, breakT - 0.3) * 1500
          const hm2 = `radial-gradient(circle at ${s.impact[0]}px ${s.impact[1]}px, transparent ${hole}px, black ${hole + 140}px)`
          bl.style.maskImage = hm2
          bl.style.webkitMaskImage = hm2
        }
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const freezeNow = (reason: "button" | "timeout") => {
    const s = state.current
    if (s.phase !== "warning") return
    s.freezeFrom = s.T
    s.freezeStart = performance.now()
    setLeft(0)
    setP("frozen")
    props.current.onSignOut?.(reason)
    window.setTimeout(() => setSignedOutShown(true), props.current.reduced ? 0 : 650)
  }

  React.useEffect(() => {
    if (signedOutShown) againRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  }, [signedOutShown])
  React.useEffect(() => {
    // Focus moves to the main action, without a ring for people who did not use the keyboard.
    if (phase === "warning") stayRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  }, [phase])

  // While the dialog is open, Tab from anywhere on the page lands in it.
  React.useEffect(() => {
    if (phase !== "warning" && phase !== "frozen") return
    const onKey = (e: KeyboardEvent) => {
      const root = rootRef.current
      if (e.key !== "Tab" || !root || root.contains(document.activeElement)) return
      const items = root.querySelectorAll<HTMLElement>("button:not([disabled])")
      if (!items.length) return
      e.preventDefault()
      items[e.shiftKey ? items.length - 1 : 0].focus()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [phase])

  const breakIce = (x: number, y: number, kind: "stay" | "signin") => {
    const s = state.current
    if (s.phase !== "warning" && s.phase !== "frozen") return
    const root = rootRef.current!.getBoundingClientRect()
    const ix = x - root.left
    const iy = y - root.top
    s.impact = [ix, iy]
    s.breakAt = performance.now()
    const L = layers.current
    if (L) {
      L.front.shatter(ix, iy, { hold: 0.22, speed: 1500, push: 260, seed: s.seed + 7 })
      L.back.shatter(ix, iy, { hold: 0.28, speed: 1700, push: 180, seed: s.seed + 11 })
    }
    setSignedOutShown(false)
    setContent(kind === "stay" ? "staying" : "welcome")
    setP("breaking")
    if (kind === "stay") props.current.onStay?.()
    else props.current.onSignIn?.()
    const r = props.current.reduced
    window.setTimeout(() => setLeaving(true), r ? 200 : 450)
    window.setTimeout(() => {
      s.ready = false
      s.breakAt = -1
      s.freezeStart = -1
      s.freeze = 0
      layers.current?.back.clear()
      layers.current?.front.clear()
      setP("idle")
    }, r ? 500 : 2100)
  }

  const fromEvent = (e: React.MouseEvent<HTMLButtonElement>, kind: "stay" | "signin") => {
    const b = e.currentTarget.getBoundingClientRect()
    const keyboard = e.detail === 0
    breakIce(keyboard ? b.left + b.width * 0.5 : e.clientX, keyboard ? b.top + b.height * 0.5 : e.clientY, kind)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && phase === "warning" && stayRef.current) {
      e.preventDefault()
      const b = stayRef.current.getBoundingClientRect()
      breakIce(b.left + b.width / 2, b.top + b.height / 2, "stay")
    }
    if (e.key === "Tab") {
      const items = Array.from(rootRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]):not([tabindex='-1'])") ?? [])
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  // "15 minutes" becomes 15:00 for the clock after Stay; other labels leave the clock empty.
  const mins = /^(\d+)\s*min/i.exec(idleLabel)
  const renewed = mins ? `${mins[1]}:00` : ""
  const iceInk = `color-mix(in oklab, ${ice} 18%, oklch(0.27 0.05 245))`
  const frozen = phase === "frozen"
  const announce = phase === "warning" && (left === seconds || left === 20 || left === 10 || left <= 5) ? `Signing out in ${left} seconds.` : frozen ? "You have been signed out." : ""

  return (
    <div
      ref={rootRef}
      data-phase={phase}
      onKeyDown={onKeyDown}
      className={`fixed inset-0 z-50 overflow-hidden ${open ? "" : "pointer-events-none invisible"}`}
    >
      <div
        ref={blurRef}
        aria-hidden="true"
        style={{ ["--frost-ice" as string]: ice }}
        className="absolute inset-0 bg-[color-mix(in_oklab,var(--frost-ice)_5%,transparent)] [backdrop-filter:blur(12px)_saturate(1.35)_brightness(1.04)] [-webkit-backdrop-filter:blur(12px)_saturate(1.35)_brightness(1.04)]"
      />
      <canvas ref={backRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />

      <div className="absolute inset-0 grid place-items-center p-4">
        <AnimatePresence>
          {open && (
            <motion.div
              key="card"
              ref={cardRef}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={descId}
              initial={{ opacity: reduced ? 1 : 0 }}
              animate={{ opacity: leaving ? 0 : 1 }}
              exit={{ opacity: 0 }}
              style={{ background: frozen || content === "welcome" ? `color-mix(in oklab, ${ice} 25%, var(--card))` : "var(--card)" }}
              transition={{ duration: leaving ? 0.22 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-[min(23rem,100%)] overflow-hidden lg:w-[min(26rem,100%)] rounded-2xl border border-border p-6 transition-[background-color] duration-[600ms] text-card-foreground shadow-[0_24px_60px_-12px_color-mix(in_oklab,black_55%,transparent),0_2px_6px_color-mix(in_oklab,black_25%,transparent)]"
            >
              <motion.div
                initial={false}
                animate={frozen ? { opacity: 0, filter: "blur(5px)" } : { opacity: 1, filter: "blur(0px)" }}
                transition={{ duration: frozen ? 0.8 : 0.2, ease: "easeOut" }}
              >
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-secondary text-sm ring-1 ring-border font-semibold text-secondary-foreground">
                  {userName
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)}
                </span>
                <span className="min-w-0 text-sm leading-tight">
                  <span className="block font-medium">{userName}</span>
                  <span className="block truncate text-muted-foreground">{userDetail}</span>
                </span>
              </div>

              <h2 id={titleId} className="mt-6 text-[15px] font-medium text-muted-foreground">
                {content === "warning" ? (
                  <>
                    You&apos;ll be signed out in <span className="sr-only">{left} seconds</span>
                  </>
                ) : content === "staying" ? (
                  "You're still signed in"
                ) : (
                  `Welcome back, ${userName.split(" ")[0]}`
                )}
              </h2>
              {/* After Stay the clock shows the fresh session, so the card keeps its shape while the ice falls. */}
              <p aria-hidden="true" className="relative mt-1 text-[52px] leading-none font-semibold tracking-[-0.035em] tabular-nums">
                <span className={`block transition-opacity duration-200 ${content === "warning" ? "" : "opacity-0"}`}>
                  {/* With reduced motion the big clock steps every 5 seconds, then every second near the end. */}
                  {clock(reduced && left > 10 ? Math.ceil(left / 5) * 5 : left)}
                </span>
                {renewed && (
                  <span className={`absolute inset-0 transition-opacity duration-200 ${content === "warning" ? "opacity-0" : ""}`}>{renewed}</span>
                )}
              </p>
              <p id={descId} className="mt-4 text-sm leading-relaxed text-pretty text-muted-foreground">
                {appName} signs you out after {idleLabel} without activity, so no one else can open it.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-2.5 max-[22rem]:grid-cols-1">
                <button
                  type="button"
                  disabled={phase !== "warning"}
                  onClick={() => freezeNow("button")}
                  className={`h-11 rounded-xl whitespace-nowrap max-[22rem]:order-2 border border-input px-4 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground active:bg-accent/70 disabled:opacity-100 ${focusRing}`}
                >
                  Sign out
                </button>
                <button
                  ref={stayRef}
                  type="button"
                  disabled={phase !== "warning"}
                  onClick={(e) => fromEvent(e, "stay")}
                  className={`relative flex h-11 items-center justify-center gap-1.5 rounded-xl whitespace-nowrap bg-primary px-4 text-sm font-medium text-primary-foreground transition-[background-color,transform] hover:bg-primary/90 active:scale-[0.98] disabled:opacity-100 ${focusRing}`}
                >
                  {content === "warning" ? (
                    "Stay signed in"
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12.5l4.2 4.2L19 7" />
                      </svg>
                      Signed in
                    </>
                  )}
                </button>
              </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <canvas ref={frontRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />

      <AnimatePresence>
        {frozen && signedOutShown && rect && (
          <motion.div
            key="out"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: reduced ? 0 : 0.35 }}
            className="absolute flex flex-col justify-center p-6"
            style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, color: iceInk }}
          >
            <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="5" y="10.5" width="14" height="10" rx="2.2" />
              <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
            </svg>
            <p className="mt-4 text-2xl font-semibold tracking-[-0.02em]">You&apos;re signed out</p>
            <p className="mt-2 text-sm leading-relaxed text-pretty opacity-80">
              Your session froze after {seconds} seconds without an answer. Nothing was lost.
            </p>
            <button
              ref={againRef}
              type="button"
              onClick={(e) => fromEvent(e, "signin")}
              className="mt-6 h-11 w-full rounded-xl px-4 text-sm font-medium transition-[filter,transform] outline-none hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-current active:scale-[0.98]"
              style={{ background: iceInk, outlineColor: iceInk, color: ice }}
            >
              Sign in again
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  )
}
