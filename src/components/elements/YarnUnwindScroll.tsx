"use client"

import { useEffect, useRef, useState } from "react"

/**
 * YarnUnwindScroll
 *
 * A ball of wool rolls in, threads itself over and under the letters of the
 * headline, then rolls down the page as you scroll. The ball gets smaller as the
 * yarn leaves it: the yarn underlines one line, loops into a row under the next,
 * and runs out exactly as it finishes writing the closing word.
 */
export interface YarnUnwindScrollProps {
  /** Headline, one entry per line. The yarn is woven through every line. */
  lines?: string[]
  /** One supporting line under the headline. */
  intro?: string
  /** The two statements on the way down. The yarn underlines the first and loops under the second. */
  steps?: [string, string]
  /** The word the yarn writes at the end. Letters a to z, three to nine look best. One unbroken line, so t has no bar and i no dot. */
  word?: string
  ctaLabel?: string
  ctaHref?: string
  /** Yarn colour, hex. */
  yarn?: string
  /** Height of one screen. The piece is four screens tall. A definite length. */
  height?: string | number
  className?: string
}

const FONT_HREF = "https://fonts.googleapis.com/css2?family=Caprasimo&family=Figtree:wght@500;600&display=swap"

const CSS =
  ".yus-root{--yus-field:#f7c43c;--yus-ink:#2b1650;--yus-on:#fff6dc;position:relative;box-sizing:border-box;width:100%;overflow:clip;container-type:inline-size;background:var(--yus-field);color:var(--yus-ink);font-family:Figtree,ui-sans-serif,system-ui,sans-serif;font-weight:500;-webkit-font-smoothing:antialiased}" +
  ":where(.dark) .yus-root{--yus-field:#21113f;--yus-ink:#f7c43c;--yus-on:#21113f}" +
  ".yus-root :where(*){box-sizing:border-box}" +
  ".yus-root canvas,.yus-root svg.yus-flat{position:absolute;left:0;top:0;max-width:none;pointer-events:none;z-index:2}" +
  ".yus-root svg.yus-flat{width:100%;height:100%;z-index:0}" +
  ".yus-sec{position:relative;z-index:1;padding:0 5cqw;height:var(--yus-h)}" +
  ".yus-hero{display:flex;flex-direction:column;justify-content:space-between;padding-top:calc(var(--yus-h)*.085);padding-bottom:calc(var(--yus-h)*.07)}" +
  ".yus-h1{margin:0;font-family:Caprasimo,Georgia,serif;font-weight:400;font-size:min(calc(var(--yus-w)*1cqw),calc(var(--yus-h)*.245));line-height:1;letter-spacing:-.012em;font-kerning:normal}" +
  ".yus-line{display:block;width:fit-content;white-space:nowrap}" +
  ".yus-line:nth-child(3n+2){margin-left:auto}" +
  ".yus-line:nth-child(3n){margin-left:9cqw}" +
  ".yus-ch{display:inline-block;white-space:pre}" +
  ".yus-ready .yus-ch{animation:yus-rise .9s cubic-bezier(.2,.75,.2,1) both;animation-delay:calc(var(--i)*34ms)}" +
  ".yus-wait .yus-ch,.yus-wait .yus-intro{opacity:0}" +
  ".yus-ready .yus-intro{animation:yus-fade .9s ease-out .9s both}" +
  "@keyframes yus-rise{from{opacity:0;translate:0 .32em}}" +
  "@keyframes yus-fade{from{opacity:0;translate:0 14px}}" +
  ".yus-intro{margin:0;max-width:25em;font-size:clamp(17px,1.5cqw,23px);line-height:1.42;text-wrap:pretty}" +
  ".yus-step{margin:0;font-family:Caprasimo,Georgia,serif;font-weight:400;font-size:clamp(40px,6.4cqw,112px);line-height:1.02;letter-spacing:-.01em;text-wrap:balance}" +
  ".yus-s1{display:flex;align-items:center;justify-content:flex-end}" +
  ".yus-s1 .yus-step{width:min(8em,100%)}" +
  ".yus-s2{padding-top:calc(var(--yus-h)*.2)}" +
  ".yus-s2 .yus-step{width:min(11.5em,100%)}" +
  ".yus-end{display:flex;align-items:flex-end;justify-content:center;padding-bottom:calc(var(--yus-h)*.13)}" +
  ".yus-cta{display:inline-flex;align-items:center;justify-content:center;min-height:60px;padding:0 34px;border-radius:999px;background:var(--yus-ink);color:var(--yus-on);font-size:clamp(17px,1.5cqw,23px);font-weight:600;text-decoration:none;transition:background-color .35s ease,color .35s ease,box-shadow .35s ease;box-shadow:inset 0 0 0 2px var(--yus-ink)}" +
  ".yus-cta:focus-visible{outline:3px solid var(--yus-ink);outline-offset:5px}" +
  "@media (hover:hover){.yus-cta:hover{background-color:transparent;color:var(--yus-ink)}}" +
  ".yus-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}" +
  "@container (max-width:640px){.yus-h1{font-size:min(calc(var(--yus-w)*1cqw),calc(var(--yus-h)*.2));line-height:1.3}.yus-intro{max-width:58cqw}.yus-step{font-size:36px}.yus-s1{justify-content:flex-start}.yus-end{padding-bottom:calc(var(--yus-h)*.24)}.yus-line:nth-child(3n){margin-left:5cqw}.yus-s2{padding-top:calc(var(--yus-h)*.14)}}" +
  "@media (prefers-reduced-motion:reduce){.yus-ready .yus-ch,.yus-ready .yus-intro{animation:none}.yus-cta{transition:none}}"

// #region path
type Pt = [number, number]
type Box = { l: number; t: number; r: number; b: number }

// Joined-up letters drawn as one line. y is up: 0 baseline, 1 x-height, 2.2 ascender.
// Each glyph is [advance, ...points]; the first point follows the previous letter's exit at (0, .14).
const GLYPHS: Record<string, [number, ...Pt[]]> = {
  a: [1.14, [0.1, 0.62], [0.38, 1], [0.68, 0.72], [0.6, 0.16], [0.32, 0], [0.08, 0.36], [0.24, 0.88], [0.56, 0.98], [0.76, 0.62], [0.82, 0.14], [1, 0]],
  b: [1.12, [0.2, 0.9], [0.42, 1.8], [0.3, 2.2], [0.12, 1.8], [0.1, 0.8], [0.18, 0.12], [0.48, 0], [0.76, 0.32], [0.68, 0.8], [0.5, 0.86], [0.62, 0.62], [0.9, 0.62]],
  c: [0.94, [0.06, 0.6], [0.28, 1.02], [0.62, 1.06], [0.72, 0.88], [0.58, 0.82], [0.36, 0.93], [0.14, 0.56], [0.28, 0.08], [0.6, 0]],
  d: [1.2, [0.1, 0.62], [0.38, 1], [0.66, 0.72], [0.6, 0.16], [0.32, 0], [0.08, 0.36], [0.22, 0.86], [0.54, 0.96], [0.8, 1.4], [0.92, 1.95], [0.8, 2.2], [0.68, 1.9], [0.72, 0.9], [0.84, 0.14], [1.04, 0]],
  e: [0.9, [0.28, 0.4], [0.54, 0.74], [0.42, 1], [0.16, 0.8], [0.12, 0.34], [0.38, 0], [0.7, 0.04]],
  f: [0.95, [0.24, 0.8], [0.52, 1.8], [0.4, 2.2], [0.22, 1.8], [0.2, 0.5], [0.18, -0.6], [0.32, -0.85], [0.46, -0.5], [0.34, 0], [0.56, 0.18]],
  g: [1.12, [0.1, 0.62], [0.38, 1], [0.68, 0.72], [0.58, 0.18], [0.3, 0.06], [0.08, 0.42], [0.24, 0.9], [0.56, 0.98], [0.72, 0.5], [0.68, -0.5], [0.42, -0.85], [0.2, -0.6], [0.5, -0.14], [0.86, 0.06]],
  h: [1.24, [0.2, 0.9], [0.44, 1.8], [0.32, 2.2], [0.14, 1.8], [0.08, 0.9], [0.06, 0.12], [0.15, 0.02], [0.24, 0.52], [0.48, 0.98], [0.74, 0.8], [0.76, 0.3], [0.94, 0]],
  i: [0.78, [0.08, 0.6], [0.18, 0.94], [0.28, 0.98], [0.35, 0.7], [0.34, 0.3], [0.52, 0]],
  j: [0.8, [0.24, 0.6], [0.38, 1], [0.38, 0], [0.3, -0.7], [0.08, -0.8], [0.06, -0.5], [0.4, -0.06]],
  k: [1.18, [0.2, 0.9], [0.44, 1.8], [0.32, 2.2], [0.14, 1.8], [0.08, 0.9], [0.06, 0.12], [0.16, 0.02], [0.24, 0.5], [0.54, 1.02], [0.8, 0.84], [0.6, 0.54], [0.36, 0.5], [0.4, 0.42], [0.62, 0.34], [0.8, 0.04], [1, 0]],
  l: [0.76, [0.2, 0.8], [0.46, 1.8], [0.34, 2.2], [0.16, 1.8], [0.16, 0.6], [0.28, 0.06], [0.54, 0]],
  m: [1.9, [0.1, 0.6], [0.22, 0.98], [0.3, 0.6], [0.28, 0.1], [0.38, 0], [0.48, 0.5], [0.7, 0.98], [0.86, 0.7], [0.86, 0.1], [0.96, 0], [1.06, 0.5], [1.28, 0.98], [1.46, 0.74], [1.46, 0.26], [1.64, 0]],
  n: [1.34, [0.1, 0.6], [0.22, 0.98], [0.3, 0.6], [0.28, 0.1], [0.38, 0], [0.48, 0.5], [0.72, 0.98], [0.92, 0.74], [0.92, 0.26], [1.1, 0]],
  o: [1.02, [0.1, 0.6], [0.36, 1], [0.66, 0.7], [0.58, 0.16], [0.32, 0], [0.08, 0.36], [0.22, 0.86], [0.46, 0.9], [0.66, 0.72], [0.86, 0.72]],
  p: [1.12, [0.16, 0.7], [0.24, 1], [0.24, 0], [0.18, -0.8], [0.12, -0.5], [0.2, 0.5], [0.46, 1], [0.76, 0.7], [0.66, 0.14], [0.38, 0.02], [0.68, 0.02], [0.94, 0.06]],
  q: [1.12, [0.1, 0.62], [0.38, 1], [0.68, 0.72], [0.58, 0.18], [0.3, 0.06], [0.08, 0.42], [0.24, 0.9], [0.56, 0.98], [0.72, 0.5], [0.68, -0.6], [0.8, -0.8], [0.9, -0.5], [0.78, 0]],
  r: [1.1, [0.1, 0.6], [0.22, 0.98], [0.3, 0.6], [0.28, 0.1], [0.38, 0], [0.48, 0.5], [0.7, 0.97], [0.96, 0.9]],
  s: [1.08, [0.26, 0.6], [0.44, 1.1], [0.56, 0.74], [0.66, 0.34], [0.5, 0.02], [0.2, 0], [0.12, 0.2], [0.34, 0.27], [0.72, 0.1]],
  t: [0.86, [0.26, 0.9], [0.44, 1.55], [0.35, 1.8], [0.23, 1.5], [0.22, 0.5], [0.34, 0.06], [0.6, 0]],
  u: [1.32, [0.08, 0.6], [0.16, 0.94], [0.26, 0.98], [0.32, 0.7], [0.3, 0.3], [0.48, 0], [0.7, 0.32], [0.76, 0.9], [0.86, 1], [0.95, 0.86], [0.92, 0.34], [1.08, 0]],
  v: [1, [0.12, 0.8], [0.22, 0.98], [0.28, 0.4], [0.44, 0], [0.66, 0.5], [0.66, 0.92], [0.88, 0.86]],
  w: [1.6, [0.08, 0.6], [0.16, 0.94], [0.26, 0.98], [0.32, 0.7], [0.3, 0.3], [0.46, 0], [0.66, 0.34], [0.71, 0.9], [0.81, 1], [0.9, 0.86], [0.88, 0.34], [1.05, 0], [1.28, 0.5], [1.28, 0.92], [1.48, 0.86]],
  x: [1, [0.12, 0.86], [0.32, 0.9], [0.44, 0.5], [0.6, 0.04], [0.8, 0.2], [0.72, 0.4], [0.44, 0.44], [0.2, 0.1], [0.5, 0.06]],
  y: [1.12, [0.12, 0.7], [0.18, 0.98], [0.2, 0.4], [0.4, 0.06], [0.62, 0.36], [0.74, 0.98], [0.7, -0.4], [0.44, -0.85], [0.22, -0.6], [0.5, -0.14], [0.86, 0.06]],
  z: [1, [0.14, 0.8], [0.36, 0.98], [0.52, 0.72], [0.24, 0.3], [0.46, 0.2], [0.5, -0.4], [0.28, -0.8], [0.14, -0.55], [0.44, -0.12], [0.74, 0.06]],
}

function lettersOf(word: string) {
  return word.normalize("NFD").toLowerCase().replace(/[^a-z]/g, "")
}

/** The word as one line, scaled to fit a box and centred in it. */
function writeWord(word: string, box: Box): Pt[] {
  const text = lettersOf(word) || "a"
  const raw: Pt[] = []
  let x = 0
  for (const c of text) {
    const [adv, ...pts] = GLYPHS[c]
    for (const p of pts) raw.push([x + p[0], p[1]])
    x += adv
    raw.push([x, "borvw".includes(c) ? 0.7 : 0.14])
  }
  const xs = raw.map((p) => p[0])
  const ys = raw.map((p) => p[1])
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys)
  const k = Math.min((box.r - box.l) / (x1 - x0), (box.b - box.t) / (y1 - y0))
  const ox = (box.l + box.r - (x0 + x1) * k) / 2
  const oy = (box.t + box.b + (y0 + y1) * k) / 2
  return raw.map((p) => [ox + p[0] * k, oy - p[1] * k])
}

type Route = { pts: Pt[]; rest: number; word: number }

/** Every point the yarn passes through, from the measured text boxes. rest and word index into pts. */
function routeOf(o: { R: number; W: number; H: number; T: number; rows: Box[]; em: number; s1: Box; s2: Box; cta: Box; word: string }): Route {
  const { R, W, H, T, rows, em, s1, s2 } = o
  const phone = W < 641
  const inL = R * (phone ? 0.86 : 0.95) + T * 0.6
  const inR = W - inL
  const pts: Pt[] = []
  const clampX = (x: number) => Math.max(T * 1.1, Math.min(W - T * 1.1, x))
  // Through the headline, one row at a time, turning round at each end.
  rows.forEach((r, i) => {
    const y = r.t + (r.b - r.t) * 0.6
    const right = i % 2 === 0
    const from = right ? r.l : r.r
    const to = right ? r.r : r.l
    if (i === 0) pts.push([-T * 5, y - em * 0.1], [from - em * 0.16, y + em * 0.02])
    const n = Math.max(3, Math.round(Math.abs(to - from) / (em * 0.62)))
    for (let k = 0; k <= n; k++) pts.push([from + ((to - from) * k) / n, y + (k % 2 ? -1 : 1) * em * 0.075])
    const next = rows[i + 1]
    if (next) {
      const ny = next.t + (next.b - next.t) * 0.6
      const edge = right ? Math.max(r.r, next.r) : Math.min(r.l, next.l)
      const out = clampX(edge + (right ? 1 : -1) * em * 0.3)
      pts.push([(out * 2 + to) / 3, y + (ny - y) * 0.12], [out, (y + ny) / 2], [(out * 2 + (right ? next.r : next.l)) / 3, ny - (ny - y) * 0.12])
    }
  })
  const last = rows[rows.length - 1]
  const right = rows.length % 2 === 1
  const lastY = last.t + (last.b - last.t) * 0.6
  const bx = right ? Math.min(W * (phone ? 0.8 : 0.86), Math.max(last.r + em * 0.7, W * 0.76)) : W * 0.8
  if (!right) pts.push([clampX(last.l - em * 0.25), lastY + em * 0.4], [W * 0.4, lastY + em * 0.72])
  if (phone) pts.push([inR + R * 0.3, lastY + em * 0.7], [W * 0.6, lastY + em * 1.5], [W * 0.34, Math.min(H * 0.68, lastY + em * 3)])
  else pts.push([(last.r + bx) / 2, lastY - em * 0.02], [bx, Math.min(H * 0.84, lastY + em * 0.62)])
  const rest = pts.length - 1
  // Down the left of the first statement, a curl, then along under it.
  const u1 = s1.b + R * 0.98
  const cr = phone ? W * 0.105 : Math.min(W * 0.075, H * 0.09)
  const cx = phone ? W * 0.32 : Math.max(cr + T * 2, s1.l * 0.42)
  const cy = phone ? s1.t - cr * 3.6 : (s1.t + s1.b) / 2 - cr * 0.4
  if (phone) pts.push([W * 0.62, H * 0.74], [inR, H * 0.85], [inR, H * 0.98], [W * 0.7, cy - cr * 1.3])
  else pts.push([W * 0.88, H * 1.03], [W * 0.62, H * 1.1], [cx + cr * 1.7, cy - cr * 1.25])
  const turns = phone ? 1.46 : 0.975
  for (let k = 0; k <= 12; k++) {
    const a = -Math.PI * 0.5 - (k / 12) * Math.PI * 2 * turns
    const g = cr * (1 + k * 0.024 * (phone ? 1.6 : 1))
    pts.push([cx + Math.cos(a) * g, cy + Math.sin(a) * g])
  }
  if (phone) {
    pts.push([inR - T, cy + cr * 1.9], [inR + T, (s1.t + u1) / 2])
    for (let k = 0; k <= 4; k++) pts.push([inR - R * 0.4 - ((inR - R * 0.4 - s1.l - T) * k) / 4, u1 + (k % 2 ? 1 : -1) * T * 0.35])
    pts.push([inL, u1 + R * 1.3], [W * 0.5, (u1 + H * 2.02) / 2])
  } else {
    pts.push([cx - cr * 1.5, cy + cr * 0.4], [cx - cr * 0.9, u1 - T], [(cx + s1.l) / 2, u1 + T * 0.7])
    for (let k = 0; k <= 4; k++) pts.push([s1.l + ((s1.r - s1.l) * k) / 5, u1 + (k % 2 ? 1 : -1) * T * 0.35])
    pts.push([inR, u1 + H * 0.12])
  }
  // Over to the right and down into a row of loops.
  const r = Math.min(W * (phone ? 0.115 : 0.062), H * 0.115)
  const ly = Math.min(s2.b + r * 1.06 + R * 0.95, H * 2.9 - r)
  pts.push([inR - (phone ? 0 : W * 0.06), H * 2.02], [inR, (H * 2 + ly) / 2 - r * 0.2])
  const n = phone ? 4 : 7
  const a0 = inR - r
  const step = (a0 - (inL + r)) / n
  for (let k = 0; k <= n * 10; k++) {
    const a = (k / 10) * Math.PI * 2
    pts.push([a0 - (k / 10) * step + Math.cos(a) * r, ly + Math.sin(a) * r * 1.06])
  }
  // Out at the left and into the word.
  const top = H * 3
  const word = writeWord(o.word, { l: W * (phone ? 0.08 : 0.1), r: W * (phone ? 0.92 : 0.9), t: top + H * 0.12, b: o.cta.t - H * 0.11 })
  pts.push([inL, ly + r * 1.5], [inL, (ly + r + word[0][1]) / 2], [Math.max(T, word[0][0] - W * 0.05), word[0][1] + T * 1.1])
  const at = pts.length
  pts.push(...word)
  return { pts, rest, word: at }
}

/** Centripetal Catmull-Rom through the points, resampled every `ds` px. marks[i] is the sample nearest pts[i]. */
function resample(pts: Pt[], ds: number) {
  const x: number[] = [pts[0][0]]
  const y: number[] = [pts[0][1]]
  const marks = [0]
  let px = pts[0][0]
  let py = pts[0][1]
  let carry = 0
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = at(i)
    const p2 = at(i + 1)
    const p0 = i ? at(i - 1) : ([2 * p1[0] - p2[0], 2 * p1[1] - p2[1]] as Pt)
    const p3 = i + 2 < pts.length ? at(i + 2) : ([2 * p2[0] - p1[0], 2 * p2[1] - p1[1]] as Pt)
    const knot = (a: Pt, b: Pt) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])))
    const d1 = knot(p0, p1)
    const d2 = knot(p1, p2)
    const d3 = knot(p2, p3)
    const tan = (k: 0 | 1, a: Pt, b: Pt, c: Pt, u: number, v: number) => d2 * ((b[k] - a[k]) / u - (c[k] - a[k]) / (u + v) + (c[k] - b[k]) / v)
    const m1: Pt = [tan(0, p0, p1, p2, d1, d2), tan(1, p0, p1, p2, d1, d2)]
    const m2: Pt = [tan(0, p1, p2, p3, d2, d3), tan(1, p1, p2, p3, d2, d3)]
    const n = Math.max(6, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2))
    for (let k = 1; k <= n; k++) {
      const u = k / n
      const u2 = u * u
      const u3 = u2 * u
      const a = 2 * u3 - 3 * u2 + 1
      const b = u3 - 2 * u2 + u
      const c = 3 * u2 - 2 * u3
      const d = u3 - u2
      const nx = a * p1[0] + b * m1[0] + c * p2[0] + d * m2[0]
      const ny = a * p1[1] + b * m1[1] + c * p2[1] + d * m2[1]
      const seg = Math.hypot(nx - px, ny - py)
      let need = ds - carry
      while (need <= seg && seg > 0) {
        x.push(px + ((nx - px) * need) / seg)
        y.push(py + ((ny - py) * need) / seg)
        need += ds
      }
      carry = seg - (need - ds)
      px = nx
      py = ny
    }
    marks.push(x.length - 1)
  }
  // Yarn can't fold sharper than its own thickness: relax the bends, keep the ends.
  for (let pass = 0; pass < 24; pass++)
    for (const v of [x, y]) {
      let prev = v[0]
      for (let i = 1; i < v.length - 1; i++) {
        const here = v[i]
        v[i] = here * 0.5 + (prev + v[i + 1]) * 0.25
        prev = here
      }
      // The loose end lies straight rather than being pinned into a hook.
      const z = v.length - 1
      if (z > 2) v[z] = 2 * v[z - 1] - v[z - 2]
    }
  // Relaxing bunches the samples up in the bends, so space them evenly again.
  const ex = [x[0]]
  const ey = [y[0]]
  const to = new Int32Array(x.length)
  let run = 0
  for (let i = 1; i < x.length; i++) {
    const seg = Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1])
    while (run + seg >= ex.length * ds) {
      const f = (ex.length * ds - run) / seg
      ex.push(x[i - 1] + (x[i] - x[i - 1]) * f)
      ey.push(y[i - 1] + (y[i] - y[i - 1]) * f)
    }
    run += seg
    to[i] = ex.length - 1
  }
  return { x: Float32Array.from(ex), y: Float32Array.from(ey), marks: marks.map((m) => to[m]) }
}

/** For each sample from `rest` on, the scroll offset at which the ball should be there. Always increasing. */
function scheduleOf(y: Float32Array, rest: number, word: number, view: number, wordTop: number, end: number) {
  const n = y.length
  const p = new Float32Array(n)
  const y0 = y[rest]
  let max = 0
  for (let i = rest; i < n; i++) {
    const k = Math.max(0, Math.min(1, (y[i] - y0) / view))
    max = Math.max(max, y[i] - (y0 + (view * 0.6 - y0) * k))
    p[i] = max
  }
  // Loops hold the running maximum still, so spread each hold over its neighbours.
  const run = Math.max(1, Math.round((word - rest) / 26))
  for (let pass = 0; pass < 3; pass++) {
    const q = p.slice()
    let sum = 0
    const get = (i: number) => q[Math.max(rest, Math.min(word, i))]
    for (let i = rest - run; i <= rest + run; i++) sum += get(i)
    for (let i = rest; i <= word; i++) {
      p[i] = sum / (2 * run + 1)
      sum += get(i + run + 1) - get(i - run)
    }
  }
  const pw = Math.min(end * 0.9, wordTop - view * 0.72)
  const a = p[rest]
  const b = Math.max(a + 1, p[word])
  for (let i = rest; i <= word; i++) p[i] = ((p[i] - a) / (b - a)) * pw * 0.94 + ((i - rest) / (word - rest)) * pw * 0.06
  for (let i = word + 1; i < n; i++) p[i] = pw + ((end * 0.985 - pw) * (i - word)) / (n - 1 - word)
  for (let i = 0; i < rest; i++) p[i] = (i - rest) * 1e-3
  return p
}

/** The (fractional) sample whose scheduled offset is `v`. */
function lookup(p: Float32Array, rest: number, v: number) {
  let lo = rest
  let hi = p.length - 1
  if (v <= p[lo]) return lo
  if (v >= p[hi]) return hi
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (p[m] <= v) lo = m
    else hi = m
  }
  return lo + (v - p[lo]) / Math.max(1e-6, p[hi] - p[lo])
}

/** Alternate over and under at each run of ink the yarn crosses, switching only where the yarn is clear of ink. */
function weave(touch: Uint8Array) {
  const under = new Uint8Array(touch.length)
  let flag = 0
  for (let i = 0; i < touch.length; ) {
    let j = i
    while (j < touch.length && touch[j] === touch[i]) j++
    if (touch[i]) {
      if (flag) under.fill(1, i, j)
      flag ^= 1
    }
    i = j
  }
  return under
}

const STRIDE = 11
/** How many pieces ahead a shadow is drawn, so a later pass darkens the one it crosses but never itself. */
const LEAD = 18

/**
 * The whole yarn as quads, built once per layout: quad 2i is the shadow of piece i + LEAD, quad 2i + 1 is piece i.
 * On the inside of a bend an edge stops where it would meet its neighbours' edges, so pieces never fold over.
 */
function meshOf(X: Float32Array, Y: Float32Array, T: number, ds: number, grain: number, under: Uint8Array) {
  const n = X.length
  const tx = new Float32Array(n)
  const ty = new Float32Array(n)
  const bend = new Float32Array(n)
  const room = [new Float32Array(n), new Float32Array(n)]
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1)
    const b = Math.min(n - 1, i + 1)
    const l = Math.hypot(X[b] - X[a], Y[b] - Y[a]) || 1
    tx[i] = (X[b] - X[a]) / l
    ty[i] = (Y[b] - Y[a]) / l
  }
  const span = Math.ceil((T * 1.6) / ds)
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2)
    const b = Math.min(n - 1, i + 2)
    bend[i] = Math.atan2(tx[a] * ty[b] - ty[a] * tx[b], tx[a] * tx[b] + ty[a] * ty[b]) / ((b - a) * ds)
    // The largest circle that touches the yarn here, on each side, without holding any nearby part of it.
    let left = 1e6
    let right = 1e6
    for (let j = Math.max(0, i - span); j <= Math.min(n - 1, i + span); j++) {
      const dx = X[j] - X[i]
      const dy = Y[j] - Y[i]
      const side = dy * tx[i] - dx * ty[i]
      const c = (dx * dx + dy * dy) / (2 * Math.abs(side) + 1e-6)
      if (side > 1e-4) right = Math.min(right, c)
      else if (side < -1e-4) left = Math.min(left, c)
    }
    room[0][i] = left * 0.97
    room[1][i] = right * 0.97
  }
  const out = new Float32Array(Math.max(0, n - 1) * 2 * 4 * STRIDE)
  for (let q = 0; q < (n - 1) * 2; q++) {
    const kind = q & 1
    const i = (q >> 1) + (kind ? 0 : LEAD)
    if (i > n - 2) continue
    const half = T * (kind ? 0.77 : 1.02)
    const l = Math.hypot(X[i + 1] - X[i], Y[i + 1] - Y[i]) || 1
    let o = q * 4 * STRIDE
    for (let j = i; j <= i + 1; j++)
      for (let m = 0; m < 2; m++) {
        const w = Math.min(half, room[m][j]) * (m ? 1 : -1)
        out[o++] = X[j] - ty[j] * w + (kind ? 0 : T * 0.2)
        out[o++] = Y[j] + tx[j] * w + (kind ? 0 : T * 0.36)
        out[o++] = (i + 0.5) / grain
        out[o++] = (bend[i] + bend[i + 1]) / 2
        out[o++] = (X[i] + X[i + 1]) / 2
        out[o++] = (Y[i] + Y[i + 1]) / 2
        out[o++] = (X[i + 1] - X[i]) / l
        out[o++] = (Y[i + 1] - Y[i]) / l
        out[o++] = kind
        out[o++] = under[i] || 0
        out[o++] = w / half
      }
  }
  return out
}
// #endregion

const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
// Loose fibres standing off the edge: d is how far out (0 at the edge, 1 at the tips), u runs along it.
float fuzz(float u,float d,float k){
  float bend=(vn(vec2(u*1.7,k))-.5)*3.2+(vn(vec2(u*5.,k+9.))-.5)*1.1;
  float a=1.-abs(vn(vec2(u*9.+d*bend*2.4,k+3.+d*.6))*2.-1.);
  float b=1.-abs(vn(vec2(u*15.-d*bend*3.6,k+31.-d*.8))*2.-1.);
  float len=.35+.65*vn(vec2(u*3.3,k+60.));
  float f=smoothstep(.86,1.,a)*.6+smoothstep(.88,1.,b)*.5;
  return (f+.3*(1.-d))*smoothstep(len,len*.25,d);
}
const vec3 L=vec3(-.46,-.62,.635);
uniform vec3 uYarn;
// t: -1..1 across the strand, S: length along it in strand widths. Returns ply coordinates.
vec3 ply(float t,float S){
  float th=asin(clamp(t,-1.,1.));
  float a=th*.6366-S*1.55;
  float v=fract(a);
  return vec3(v,floor(a),sqrt(max(0.,1.-(2.*v-1.)*(2.*v-1.))));
}
vec3 wool(vec3 n,vec3 pl,float S,float t,float ao){
  float fib=vn(vec2(pl.x*8.+pl.y*17.,S*2.2+pl.x*2.2))*.45+vn(vec2(pl.x*19.+pl.y*7.,S*5.+pl.x*4.))*.35+vn(vec2(pl.x*41.+pl.y*3.,S*11.+pl.x*9.))*.2;
  float d=dot(n,L)+(fib-.5)*.5;
  float w=clamp(d*.62+.4,0.,1.);
  float cre=smoothstep(.0,.8,pl.z);
  vec3 deep=uYarn*uYarn*.5+uYarn*.12;
  vec3 pale=mix(uYarn,vec3(1.,.95,.92),.42);
  vec3 c=mix(deep,uYarn,smoothstep(.05,.68,w)*mix(.5,1.,cre));
  c=mix(c,pale,smoothstep(.6,1.1,w)*.7*cre);
  c*=mix(.86,1.1,fib);
  return c*ao;
}`

const VERT = `#version 300 es
layout(location=0) in vec4 aP;layout(location=1) in vec4 aArc;layout(location=2) in vec3 aK;
uniform vec2 uView;uniform float uTop;
out vec2 vP;out float vT;flat out vec2 vSC;flat out vec4 vArc;flat out vec2 vK;
void main(){vP=aP.xy;vSC=aP.zw;vArc=aArc;vK=aK.xy;vT=aK.z;gl_Position=vec4(aP.x/uView.x*2.-1.,1.-(aP.y-uTop)/uView.y*2.,0.,1.);}`

const FRAG = `#version 300 es
precision highp float;
in vec2 vP;in float vT;flat in vec2 vSC;flat in vec4 vArc;flat in vec2 vK;out vec4 o;
uniform sampler2D uInk;uniform vec4 uInkBox;uniform float uEnd;uniform float uT;uniform float uShade;uniform float uPix;
${NOISE}
float ink(vec2 p){vec2 q=(p-uInkBox.xy)/uInkBox.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 0.;return texture(uInk,q).a;}
void main(){
  float under=step(.5,vK.y);
  if(vK.x<.5){
    // Shadow: blended from the shared edges, so neighbouring pieces always meet without a seam.
    float a=pow(clamp(1.-smoothstep(0.,1.,abs(vT)),1e-5,1.),1.35)*uShade*smoothstep(.1,1.2,uEnd-vSC.x-dot(vP-vArc.xy-vec2(.2,.36)*uT,vArc.zw)/uT);
    if(under>.5)a*=1.-ink(vP);
    o=vec4(vec3(.1,.02,.13)*a,a);return;
  }
  // Each piece knows the arc it sits on, so twist and width stay true round tight bends.
  vec2 rel=vP-vArc.xy;
  vec2 vD=vArc.zw,vN=vec2(-vD.y,vD.x);
  float ax=dot(rel,vD),ay=dot(rel,vN),k=vSC.y;
  if(abs(k)*uT>.004){float rad=1./k,sg=sign(k);float q=length(vec2(ax,ay-rad));ay=rad-sg*q;ax=rad*atan(ax*sg,max(1e-3,(rad-dot(rel,vN))*sg));}
  float S=vSC.x+ax/uT,t=ay/(uT*.5);
  float left=uEnd-S;
  // The loose end: rounded, with fibres of uneven length.
  vec3 pl=ply(t,S);
  float at=abs(t);
  float cut=smoothstep(-.02,.1,left-.3*(1.-sqrt(max(0.,1.-at*at)))-.34*vn(vec2(t*6.,3.))-.3*vn(vec2(t*19.,5.)));
  float rim=.9+.1*pl.z+(vn(vec2(S*16.,t>0.?3.:9.))-.5)*.07;
  float px=1.7*uPix/uT;
  float body=smoothstep(rim+px,rim-px,at);
  float hair=at>.86?fuzz(S,clamp((at-.92)/.62,0.,1.),t>0.?2.:40.)*.75:0.;
  float a=max(body,hair*(1.-body));
  a*=cut;
  if(a<.004)discard;
  float tt=clamp(t,-.999,.999);
  vec2 tg=vec2(vN.y,-vN.x);
  float b=(2.*pl.x-1.)*.62;
  vec3 n=vec3(vN*(tt+b*.72)+tg*(-b*.7),sqrt(1.-tt*tt)+.18);
  n=normalize(n);
  float ao=mix(.66,1.,smoothstep(0.,.7,pl.z))*mix(.8,1.,sqrt(max(0.,1.-tt*tt)));
  vec3 c=mix(mix(uYarn,vec3(1.,.95,.92),.22),wool(n,pl,S,tt,ao),body);
  if(under>.5){
    a*=1.-ink(vP);
    float sh=0.;
    for(int i=1;i<=4;i++)sh+=ink(vP-vec2(.1,.17)*uT*float(i)*.9);
    c*=mix(1.,.42,clamp(sh*.32,0.,1.));
  }
  o=vec4(c*a,a);
}`

const BALL_VERT = `#version 300 es
in vec2 aQ;uniform vec2 uView;uniform float uTop;uniform vec3 uBall;uniform vec2 uOff;uniform float uGrow;out vec2 vQ;
void main(){vQ=aQ*uGrow;vec2 p=uBall.xy+uOff+vQ*uBall.z;gl_Position=vec4(p.x/uView.x*2.-1.,1.-(p.y-uTop)/uView.y*2.,0.,1.);}`

const BALL_FRAG = `#version 300 es
precision highp float;
in vec2 vQ;out vec4 o;uniform mat3 uRot;uniform vec3 uBall;uniform float uT;uniform float uShade;uniform float uMode;
${NOISE}
vec3 axis(float i){float z=fract(i*.6180339+.21)*2.-1.;float a=i*2.39996+.7;float r=sqrt(1.-z*z);return vec3(r*cos(a),r*sin(a),z);}
vec4 look(vec2 vQ,float px){
  float r=length(vQ);
  float ang=atan(vQ.y,vQ.x);
  float w=uT/uBall.z*1.02;
  float q=min(r,.9995);
  vec3 p=vec3(vQ/max(r,1e-4)*q,sqrt(1.-q*q));
  vec3 ob=p*uRot;
  float ao=1.;vec3 a=axis(0.);float lat=0.;
  for(int i=0;i<17;i++){
    a=axis(float(i));lat=asin(clamp(dot(ob,a),-1.,1.));
    float half_=i>15?9.:(.15+.2*fract(float(i)*.37));
    half_=max(w*1.5,floor(half_/w)*w);
    float e=abs(lat+sin(float(i)*4.)*.12)-half_;
    if(e<0.)break;
    ao*=mix(.55,1.,smoothstep(0.,w*.85,e));
  }
  float c=(lat+3.)/w;
  float t=(fract(c)-.5)*2.;
  vec3 north=normalize(a-ob*dot(a,ob)+1e-5);
  vec3 east=cross(north,ob);
  vec3 ref=normalize(cross(a,abs(a.z)<.8?vec3(0,0,1):vec3(1,0,0)));
  float lon=atan(dot(ob,cross(a,ref)),dot(ob,ref));
  float S=lon*cos(lat)/w+floor(c)*3.7;
  vec3 pl=ply(t,S);
  float b=(2.*pl.x-1.)*.55;
  vec3 n=ob*(sqrt(max(0.,1.-t*t))+.35)+north*(t*.82+b*.6)+east*(-b*.6);
  n=normalize(uRot*n);
  ao*=mix(.42,1.,smoothstep(0.,.6,sqrt(max(0.,1.-t*t))))*mix(.72,1.,smoothstep(0.,.6,pl.z));
  ao*=mix(.62,1.,smoothstep(0.,.75,p.z));
  ao*=1.-.3*smoothstep(-.1,1.,dot(p.xy,vec2(.55,.8)));
  vec3 col=wool(n,pl,S,t,ao);
  float rim=.985-.035*abs(t)*smoothstep(.75,1.,r);
  float body=smoothstep(rim+px,rim-px,r);
  float hair=r>.95?fuzz((ang+3.2)/w,clamp((r-.96)/(.42*w),0.,1.),5.)*.75:0.;
  float al=max(body,hair*(1.-body));
  col=mix(mix(uYarn,vec3(1.,.95,.92),.18),col,body);
  return vec4(col*al,al);
}
void main(){
  float r=length(vQ);
  if(uMode<.5){float a=pow(smoothstep(1.3,.35,r),1.6)*uShade*1.25;o=vec4(vec3(.1,.02,.13)*a,a);return;}
  if(r>1.4)discard;
  vec2 dx=dFdx(vQ),dy=dFdy(vQ);
  float px=length(dx)*.8;
  o=(look(vQ+dx*.125+dy*.375,px)+look(vQ-dx*.125-dy*.375,px)+look(vQ+dx*.375-dy*.125,px)+look(vQ-dx*.375+dy*.125,px))*.25;
}`

/** Samples per strand width. */
const GRAIN = 7
const REDUCE = "(prefers-reduced-motion: reduce)"

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "")
  const f = h.length === 3 ? h.replace(/./g, "$&$&") : h
  const n = parseInt(f, 16)
  return Number.isFinite(n) ? [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] : [0.92, 0.2, 0.42]
}

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const build = (vs: string, fs: string) => {
    const pr = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as [number, string][]) {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        if (!gl.isContextLost()) console.warn("YarnUnwindScroll shader:", gl.getShaderInfoLog(sh))
        return null
      }
      gl.attachShader(pr, sh)
    }
    gl.linkProgram(pr)
    const names: Record<string, WebGLUniformLocation | null> = {}
    const count = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS) || 0
    for (let i = 0; i < count; i++) {
      const u = gl.getActiveUniform(pr, i)!
      names[u.name] = gl.getUniformLocation(pr, u.name)
    }
    return { pr, u: names }
  }
  const strand = build(VERT, FRAG)
  const ball = build(BALL_VERT, BALL_FRAG)
  if (!strand || !ball) return null

  const vao = gl.createVertexArray()
  const vbo = gl.createBuffer()
  const ibo = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo)
  for (const [i, size, from] of [[0, 4, 0], [1, 4, 4], [2, 3, 8]]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, from * 4)
  }
  const quadVao = gl.createVertexArray()
  const quad = gl.createBuffer()
  gl.bindVertexArray(quadVao)
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const q = gl.getAttribLocation(ball.pr, "aQ")
  gl.enableVertexAttribArray(q)
  gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))

  return {
    gl,
    setInk(src: HTMLCanvasElement) {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    },
    setYarn(verts: Float32Array) {
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW)
      const quads = verts.length / 4 / STRIDE
      const idx = new Uint32Array(quads * 6)
      for (let i = 0; i < quads; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW)
    },
    /** Draws pieces from..to; `last` is the newest piece laid, so shadows stop there too. */
    draw(f: { from: number; to: number; last: number; end: number; w: number; h: number; top: number; T: number; yarn: [number, number, number]; shade: number; inkBox: number[]; ball: { x: number; y: number; r: number; rot: Float32Array } | null }) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      if (f.to >= f.from) {
        gl.bindVertexArray(vao)
        gl.useProgram(strand.pr)
        gl.uniform2f(strand.u.uView, f.w, f.h)
        gl.uniform1f(strand.u.uTop, f.top)
        gl.uniform1f(strand.u.uEnd, f.end)
        gl.uniform1f(strand.u.uT, f.T)
        gl.uniform1f(strand.u.uPix, f.w / canvas.width)
        gl.uniform1f(strand.u.uShade, f.shade)
        gl.uniform3fv(strand.u.uYarn, f.yarn)
        gl.uniform4fv(strand.u.uInkBox, f.inkBox)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        const run = (a: number, b: number) => gl.drawElements(gl.TRIANGLES, (b - a) * 6, gl.UNSIGNED_INT, a * 24)
        const from = Math.max(0, f.from - LEAD)
        const both = Math.min(f.to, f.last - LEAD)
        if (both >= from) run(from * 2, both * 2 + 2)
        for (let i = Math.max(from, both + 1); i <= f.to; i++) run(i * 2 + 1, i * 2 + 2)
      }
      if (f.ball) {
        gl.bindVertexArray(quadVao)
        gl.useProgram(ball.pr)
        gl.uniform2f(ball.u.uView, f.w, f.h)
        gl.uniform1f(ball.u.uTop, f.top)
        gl.uniform1f(ball.u.uT, f.T)
        gl.uniform1f(ball.u.uShade, f.shade)
        gl.uniform3fv(ball.u.uYarn, f.yarn)
        gl.uniform3f(ball.u.uBall, f.ball.x, f.ball.y, f.ball.r)
        gl.uniformMatrix3fv(ball.u.uRot, false, f.ball.rot)
        gl.uniform1f(ball.u.uGrow, 1.42)
        for (const mode of [0, 1]) {
          gl.uniform1f(ball.u.uMode, mode)
          gl.uniform2f(ball.u.uOff, mode ? 0 : f.ball.r * 0.2, mode ? 0 : f.ball.r * 0.36)
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        }
      }
    },
  }
}

export function YarnUnwindScroll({
  lines = ["Everything", "hangs by", "a thread"],
  intro = "I'm Kedhareswer. I design and build interfaces, and I follow one idea all the way to its end.",
  steps = ["First I find the loose end.", "Then I loop it, row by row, until it holds."],
  word = "kedhar",
  ctaLabel = "Write to me",
  ctaHref = "mailto:kedhareswer.12110626@gmail.com",
  yarn = "#ee2f6b",
  height = "100svh",
  className = "",
}: YarnUnwindScrollProps) {
  const rootRef = useRef(null as HTMLElement | null)
  const canvasRef = useRef(null as HTMLCanvasElement | null)
  const h1Ref = useRef(null as HTMLHeadingElement | null)
  const s1Ref = useRef(null as HTMLParagraphElement | null)
  const s2Ref = useRef(null as HTMLParagraphElement | null)
  const ctaRef = useRef(null as HTMLAnchorElement | null)
  const [phase, setPhase] = useState("wait" as "wait" | "ready")
  const [flat, setFlat] = useState(null as { d: string; w: number; h: number; t: number } | null)
  const key = lines.join("\n") + "|" + steps.join("\n") + "|" + word + "|" + intro + "|" + height

  useEffect(() => {
    const root = rootRef.current!
    const canvas = canvasRef.current!
    const h1 = h1Ref.current!
    const still = window.matchMedia(REDUCE)
    let gpu = createRenderer(canvas)
    let dead = false
    let raf = 0
    let seen = true
    const color = hexToRgb(yarn)

    // Geometry, rebuilt on layout.
    let W = 0
    let rootH = 0
    let view = 0
    let cvH = 0
    let T = 20
    let ds = 5
    let n = 0
    let rest = 0
    let R0 = 80
    let X = new Float32Array(0)
    let Y = X
    let plan = X
    let inkBox = [0, 0, 1, 1]

    // Motion.
    let tip = 0
    let started = 0
    let last = 0
    let dirty = true
    let rolled = -1
    const rot = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])

    const spin = (dx: number, dy: number, r: number) => {
      const d = Math.hypot(dx, dy)
      if (d < 1e-4) return
      // Rolling towards (dx, dy): the face we see travels that way, about the axis across it.
      const ang = d / r
      const ax = -dy / d
      const ay = dx / d
      const c = Math.cos(ang)
      const s = Math.sin(ang)
      const k = 1 - c
      // Column-major rotation about (ax, ay, 0).
      const m = [c + ax * ax * k, ax * ay * k, -ay * s, ax * ay * k, c + ay * ay * k, ax * s, ay * s, -ax * s, c]
      const o = rot.slice()
      for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) rot[col * 3 + row] = m[row] * o[col * 3] + m[3 + row] * o[col * 3 + 1] + m[6 + row] * o[col * 3 + 2]
      // Keep it a rotation: tiny errors add up over a long scroll.
      for (const [a, b] of [[0, -1], [1, 0], [2, 1]]) {
        if (b >= 0) for (let p = 0; p <= b; p++) {
          const dot = rot[a * 3] * rot[p * 3] + rot[a * 3 + 1] * rot[p * 3 + 1] + rot[a * 3 + 2] * rot[p * 3 + 2]
          for (let i = 0; i < 3; i++) rot[a * 3 + i] -= dot * rot[p * 3 + i]
        }
        const len = Math.hypot(rot[a * 3], rot[a * 3 + 1], rot[a * 3 + 2]) || 1
        for (let i = 0; i < 3; i++) rot[a * 3 + i] /= len
      }
    }

    const radiusAt = (i: number) => {
      const left = Math.max(0, Math.min(1, (n - 1 - i) / Math.max(1, n - 1 - rest)))
      return T * 0.42 + (R0 - T * 0.42) * Math.cbrt(left)
    }

    const layout = () => {
      const rr = root.getBoundingClientRect()
      W = root.clientWidth
      rootH = root.offsetHeight
      if (!W || !rootH) return
      view = Math.min(window.innerHeight, rootH)
      const box = (e: Element): Box => {
        const b = e.getBoundingClientRect()
        return { l: b.left - rr.left, t: b.top - rr.top, r: b.right - rr.left, b: b.bottom - rr.top }
      }
      // offset boxes, not rects: the letters may still be rising.
      const rows = [...h1.querySelectorAll<HTMLElement>(".yus-line")].map((e) => box(e))
      const em = parseFloat(getComputedStyle(h1).fontSize)
      T = Math.max(8, Math.min(38, em * (W < 641 ? 0.136 : 0.152)))
      ds = T / GRAIN
      R0 = Math.max(T * 2.4, Math.min(em * 0.45, W * 0.12), W < 641 ? Math.min(W * 0.17, rootH * 0.025) : 0)
      const tight = (e: HTMLElement): Box => {
        const rg = document.createRange()
        rg.selectNodeContents(e)
        return box(rg as unknown as Element)
      }
      const route = routeOf({ R: R0, W, H: rootH / 4, T, rows, em, s1: tight(s1Ref.current!), s2: tight(s2Ref.current!), cta: box(ctaRef.current!), word })
      const line = resample(route.pts, ds)
      const was = n ? tip / (n - 1) : 0
      X = line.x
      Y = line.y
      n = X.length
      rest = line.marks[route.rest]
      plan = scheduleOf(Y, rest, line.marks[route.word], view, (rootH * 3) / 4, Math.max(1, rootH - view))
      tip = Math.min(n - 1, was * (n - 1))
      rolled = -1

      if (!gpu) {
        let d = ""
        for (let i = 0; i < n; i += 3) d += (i ? "L" : "M") + X[i].toFixed(1) + " " + Y[i].toFixed(1)
        setFlat({ d, w: W, h: rootH, t: T })
        return
      }

      // The headline's ink, so the yarn can go behind letters that are ordinary page text.
      const hb = box(h1)
      const pad = em * 0.3
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const mask = document.createElement("canvas")
      inkBox = [0, Math.floor(hb.t - pad), W, Math.ceil(hb.b - hb.t + pad * 2)]
      mask.width = Math.round(inkBox[2] * dpr)
      mask.height = Math.round(inkBox[3] * dpr)
      const g = mask.getContext("2d", { willReadFrequently: true })!
      g.scale(mask.width / inkBox[2], mask.height / inkBox[3])
      const cs = getComputedStyle(h1)
      g.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily
      g.textBaseline = "alphabetic"
      const met = g.measureText("x")
      h1.querySelectorAll<HTMLElement>(".yus-line").forEach((el, i) => {
        const lb = rows[i]
        // Baseline inside a line box: the font's own box centred in the line height.
        const base = (lb.t + lb.b) / 2 + (met.fontBoundingBoxAscent - met.fontBoundingBoxDescent) / 2
        el.querySelectorAll<HTMLElement>(".yus-ch").forEach((ch) => g.fillText(ch.textContent || "", lb.l + ch.offsetLeft - el.offsetLeft, base - inkBox[1]))
      })
      gpu.setInk(mask)
      const px = g.getImageData(0, 0, mask.width, mask.height).data
      const inkAt = (x: number, y: number) => {
        const a = Math.round(x * dpr)
        const b = Math.round((y - inkBox[1]) * dpr)
        return a >= 0 && b >= 0 && a < mask.width && b < mask.height ? px[(b * mask.width + a) * 4 + 3] : 0
      }
      const touch = new Uint8Array(n)
      for (let i = 1; i < Math.min(n - 1, rest + 1); i++) {
        const dx = X[i + 1] - X[i - 1]
        const dy = Y[i + 1] - Y[i - 1]
        const l = Math.hypot(dx, dy) || 1
        for (let k = -3; k <= 3 && !touch[i]; k++) if (inkAt(X[i] - (dy / l) * k * T * 0.19, Y[i] + (dx / l) * k * T * 0.19) > 60) touch[i] = 1
      }
      gpu.setYarn(meshOf(X, Y, T, ds, GRAIN, weave(touch)))
      cvH = Math.min(rootH, Math.ceil(view * 1.4))
      const q = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(W * q)
      canvas.height = Math.round(cvH * q)
      canvas.style.width = W + "px"
      canvas.style.height = cvH + "px"
      dirty = true
    }

    const frame = (now: number) => {
      raf = 0
      if (dead || !gpu || !n) return
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
      last = now
      const rr = root.getBoundingClientRect()
      const scroll = Math.max(0, Math.min(rootH - view, -rr.top))
      const calm = still.matches
      let moving = false

      // Where the ball should be, and how it gets there.
      if (calm) tip = n - 1
      else if (started) {
        const t = Math.max(0, Math.min(1, (now - started - 650) / 3600))
        const e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
        const want = e < 1 ? e * lookup(plan, rest, scroll) : lookup(plan, rest, scroll)
        // The nearer the ball is to an edge of the screen, the faster it catches up.
        const spot = (Y[Math.min(n - 1, Math.round(tip))] - scroll) / view
        const rush = e < 1 ? 0 : Math.max(0, Math.min(1, Math.max((spot - 0.72) / 0.2, (0.24 - spot) / 0.2)))
        let step = (want - tip) * (1 - Math.exp(-dt / (e < 1 ? 0.12 : 0.42 - 0.37 * rush)))
        const cap = (Math.max(2600, W * 2.6) * (1 + 4 * rush) * dt) / ds
        step = Math.max(-cap * 1.6, Math.min(cap, step))
        tip += step
        // Never let a fast flick leave the ball behind, off either edge of the screen.
        if (e >= 1) {
          tip = Math.max(tip, lookup(plan, rest, scroll - view * 0.42))
          tip = Math.min(tip, lookup(plan, rest, scroll + view * 0.16))
        }
        if (Math.abs(want - tip) < 0.05) tip = want
        else moving = true
        if (e < 1) moving = true
      }

      const top = Math.round(Math.max(0, Math.min(rootH - cvH, -rr.top - (cvH - view) / 2)))
      const lo = top - T * 4
      const hi = top + cvH + T * 4
      const end = Math.min(n - 2, Math.floor(tip))
      const f = Math.max(0, tip - end)
      let a = n
      let b = 0
      for (let i = 0; i <= end; i += 4) if (Y[i] > lo && Y[i] < hi) { if (i < a) a = i; b = i }
      a = Math.max(0, a - 4)
      b = Math.min(end + 1, b + 4)

      const r = radiusAt(tip)
      const bx = X[end] + (X[end + 1] - X[end]) * f
      const by = Y[end] + (Y[end + 1] - Y[end]) * f
      if (rolled >= 0 && rolled !== tip) {
        // Roll along the yarn that was laid (or taken back) this frame, in short steps.
        const dir = Math.sign(tip - rolled)
        let i = rolled
        for (let guard = 0; guard < 80 && (tip - i) * dir > 1e-4; guard++) {
          const j = dir > 0 ? Math.min(tip, i + Math.max(2, (tip - rolled) / 40)) : Math.max(tip, i - Math.max(2, (rolled - tip) / 40))
          const p = Math.min(n - 1, Math.round(i))
          const q = Math.min(n - 1, Math.round(j))
          spin(X[q] - X[p], Y[q] - Y[p], r)
          i = j
        }
      }
      rolled = tip
      if (moving || dirty || rr.top !== lastTop) {
        dirty = false
        lastTop = rr.top
        canvas.style.transform = "translateY(" + top + "px)"
        const gone = tip >= n - 1.5
        gpu.draw({ from: a, to: tip > 0 ? Math.min(b, end) : -1, last: end, end: gone ? tip / GRAIN : 1e6, w: W, h: cvH, top, T, yarn: color, shade: 0.5, inkBox, ball: !gone && (started || calm) ? { x: bx, y: by, r, rot } : null })
      }
      if (moving && seen) raf = requestAnimationFrame(frame)
      else last = 0
    }
    let lastTop = NaN
    const wake = () => {
      if (!raf && !dead && seen) raf = requestAnimationFrame(frame)
    }

    const onLost = (e: Event) => e.preventDefault()
    const onBack = () => {
      gpu = createRenderer(canvas)
      layout()
      wake()
    }
    let ro: ResizeObserver | null = null
    let io: IntersectionObserver | null = null

    const begin = () => {
      if (dead) return
      setPhase("ready")
      layout()
      started = performance.now()
      wake()
      let first = true
      ro = new ResizeObserver(() => {
        if (first) { first = false; return }
        layout()
        wake()
      })
      ro.observe(root)
    }
    io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (seen) { dirty = true; wake() }
    }, { rootMargin: "20%" })
    io.observe(root)
    // Weaving needs the real letters, so wait for the font, but not for long.
    let gate = false
    const go = () => {
      if (!gate) { gate = true; begin() }
    }
    const late = window.setTimeout(go, 1800)
    const fontReady = async () => {
      // fonts.check() says yes while the stylesheet is still on its way, so look for the face itself.
      for (let i = 0; i < 30; i++) {
        await document.fonts.load("20px Caprasimo").catch(() => null)
        if ([...document.fonts].some((f) => /Caprasimo/.test(f.family) && f.status === "loaded")) break
        await new Promise((r) => setTimeout(r, 60))
      }
    }
    fontReady().then(go)
    const relayout = () => { if (gate) { layout(); wake() } }
    document.fonts.addEventListener("loadingdone", relayout)

    window.addEventListener("scroll", wake, { passive: true, capture: true })
    window.addEventListener("resize", relayout)
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onBack)
    still.addEventListener("change", relayout)
    return () => {
      dead = true
      cancelAnimationFrame(raf)
      clearTimeout(late)
      ro?.disconnect()
      io?.disconnect()
      document.fonts.removeEventListener("loadingdone", relayout)
      window.removeEventListener("scroll", wake, { capture: true })
      window.removeEventListener("resize", relayout)
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onBack)
      still.removeEventListener("change", relayout)
    }
  }, [key, yarn])

  const h = typeof height === "number" ? height + "px" : height
  const fit = (86 / (Math.max(4, ...lines.map((l) => l.length)) * 0.565)).toFixed(2)
  let count = 0
  return (
    <section ref={rootRef} className={"yus-root yus-" + phase + " " + className} style={{ "--yus-h": h, "--yus-w": fit } as React.CSSProperties}>
      <link rel="stylesheet" href={FONT_HREF} />
      <style>{CSS}</style>
      {flat && (
        <svg className="yus-flat" viewBox={"0 0 " + flat.w + " " + flat.h} aria-hidden="true">
          <path d={flat.d} fill="none" stroke={yarn} strokeWidth={flat.t} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      <canvas ref={canvasRef} aria-hidden="true" />
      <div className="yus-sec yus-hero">
        <h1 ref={h1Ref} className="yus-h1" aria-label={lines.join(" ")}>
          {lines.map((line, i) => (
            <span key={i} className="yus-line" aria-hidden="true">
              {[...line].map((c, j) => (
                <span key={j} className="yus-ch" style={{ "--i": count++ } as React.CSSProperties}>
                  {c}
                </span>
              ))}
            </span>
          ))}
        </h1>
        <p className="yus-intro">{intro}</p>
      </div>
      <div className="yus-sec yus-s1">
        <p ref={s1Ref} className="yus-step">{steps[0]}</p>
      </div>
      <div className="yus-sec yus-s2">
        <p ref={s2Ref} className="yus-step">{steps[1]}</p>
      </div>
      <div className="yus-sec yus-end">
        <h2 className="yus-sr">{word}</h2>
        <a ref={ctaRef} className="yus-cta" href={ctaHref}>{ctaLabel}</a>
      </div>
    </section>
  )
}

export default YarnUnwindScroll
