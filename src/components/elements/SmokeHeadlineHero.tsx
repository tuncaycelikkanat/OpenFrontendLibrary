"use client"

import * as React from "react"

/**
 * Smoke Headline Hero: a storybook spread. Something small in the picture breathes
 * smoke; the smoke crosses the fold, spreads over the paper as a night sky, and the
 * headline is written out of it stroke by stroke. Asking for the next story breathes
 * out a new smoke that hides the picture, changes it, and writes the next line.
 */

export type SmokeStory = {
  /** Portrait picture, 4:5, with no smoke in it. Needs CORS headers when it is on another origin. */
  image: string
  /** Describes the picture to screen readers. */
  alt: string
  /** Where the smoke leaves the picture: x and y as shares of the picture's width and height. */
  source: [number, number]
  /** Optional glowing eye: x, y and radius as shares of the picture's width and height (radius: of its width). */
  eye?: [number, number, number]
  /** One to three short lines; a line break starts the next. Latin letters, digits and basic punctuation. */
  headline: string
  /** A short paragraph on the paper. */
  text: string
  /** Small label at the foot of the page. */
  label: string
  colors: {
    sky: string
    /** Between the sky and the smoke. */
    dusk: string
    /** The body of the smoke. */
    heat: string
    /** The smoke where it leaves the picture. */
    light: string
    /** Lettering on paper. */
    ink: string
    /** Lettering on the sky. */
    glow: string
  }
}

export type SmokeHeadlineHeroProps = {
  stories?: SmokeStory[]
  /** Words on the one control. */
  nextLabel?: string
  /** False shows the finished spread at once. */
  intro?: boolean
  /** Milliseconds before the next story is told by itself; 0 turns it off. Stops once the visitor takes over. */
  autoplay?: number
  onChange?: (story: SmokeStory, index: number) => void
  /** Any CSS length. */
  height?: number | string
  className?: string
  style?: React.CSSProperties
}

const SITE = "https://kedhar-components.pages.dev/"
const STORIES: SmokeStory[] = [
  {
    image: SITE + "smoke-headline-hero/hare.webp",
    alt: "A giant hare in a blue cloak cups a small crimson teapot in its paws at night.",
    source: [0.147, 0.578],
    eye: [0.663, 0.284, 0.075],
    headline: "Kedhar\nwrites in\nsmoke",
    text: "Kedhareswer Naidu is a design engineer who builds an interface the way a story is told: one picture, one voice, and something in the room that keeps moving. Project 01 began with a pot of tea.",
    label: "Project 01",
    colors: { sky: "#15154c", dusk: "#4b1a5c", heat: "#a01a42", light: "#e274da", ink: "#2b50e4", glow: "#a9bcff" },
  },
  {
    image: SITE + "smoke-headline-hero/whale.webp",
    alt: "A giant whale rises from a dark green sea behind a small red paddle steamer.",
    source: [0.36, 0.571],
    eye: [0.745, 0.25, 0.11],
    headline: "then wakes\nthe page\nup",
    text: "Project 02 went to sea. Every wave was worked out by hand and then set moving in code, so the page answers slowly and keeps its voice down. The boat is small on purpose.",
    label: "Project 02",
    colors: { sky: "#052b33", dusk: "#4a2430", heat: "#c43a1d", light: "#ffa45c", ink: "#c2330f", glow: "#ffd9a8" },
  },
  {
    image: SITE + "smoke-headline-hero/tortoise.webp",
    alt: "A giant tortoise looks down at a tiny cottage with lit windows and a crooked chimney.",
    source: [0.272, 0.53],
    eye: [0.6, 0.237, 0.09],
    headline: "and lets\nit wander\noff",
    text: "Project 03 is still being told. The lights are on, the chimney is lit, and Kedhareswer is somewhere inside, taking out everything the story can do without.",
    label: "Project 03",
    colors: { sky: "#260a38", dusk: "#2b2f63", heat: "#0c7f8a", light: "#86efcb", ink: "#7a1fa8", glow: "#c9fbe6" },
  },
]

const N = 10
const K = 5
const M = 12
const Q = 9
/** How far the picture is lit before it wakes. */
const DIM = 0.4

const CSS =
  ".shh-root{position:relative;width:100%;overflow:hidden;container-type:size;box-sizing:border-box;background:#fff;color:#15131c;touch-action:pan-y}" +
  ".shh-root *,.shh-root *:before,.shh-root *:after{box-sizing:border-box}" +
  ".shh-in{position:absolute;inset:0;--shh-m:6.25cqw;--shh-f:clamp(12px,min(1.32cqw,2.15cqh),23px);font-family:'Palatino Linotype',Palatino,'URW Palladio L','Book Antiqua',Georgia,serif;-webkit-font-smoothing:antialiased}" +
  ".shh-pic{position:absolute;left:50%;top:0;width:50%;height:100%;overflow:hidden;background:#0a0920;cursor:pointer}" +
  ".shh-pic img{position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;object-fit:cover;display:block}" +
  ".shh-pic .shh-wake{opacity:.4}" +
  ".shh-gl,.shh-svg{position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;display:block;pointer-events:none}" +
  ".shh-h1{position:absolute;margin:0;color:transparent;font-size:12px;line-height:1.2;overflow:hidden;pointer-events:none;font-weight:400}" +
  ".shh-copy{position:absolute;left:var(--shh-m);width:37.5cqw;bottom:clamp(18px,5.6cqh,64px);font-size:var(--shh-f)}" +
  ".shh-text{margin:0;line-height:1.56;text-align:justify;hyphens:auto;-webkit-hyphens:auto;transition:opacity .7s ease}" +
  ".shh-text:first-letter{float:left;font-size:3.05em;line-height:.8;padding:.09em .08em 0 0;color:var(--shh-ink)}" +
  ".shh-foot{display:flex;align-items:center;justify-content:space-between;margin-top:1.1em;height:44px;transition:opacity .7s ease}" +
  ".shh-label{line-height:1;font-size:max(12px,.88em)}" +
  ".shh-next{position:relative;appearance:none;border:0;background:none;margin:0;padding:0;height:44px;font:inherit;font-weight:700;line-height:1;color:var(--shh-ink);cursor:pointer;border-radius:3px}" +
  ".shh-next svg{position:absolute;left:0;bottom:4px;width:100%;height:8px;overflow:visible;display:block}" +
  ".shh-next path{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;vector-effect:non-scaling-stroke;stroke-dasharray:1;stroke-dashoffset:0;transition:stroke-dashoffset .6s cubic-bezier(.3,.7,.2,1)}" +
  ".shh-next:active{translate:0 1px}" +
  ".shh-next:focus-visible{outline:2px solid var(--shh-ink);outline-offset:6px}" +
  "@media (hover:hover){.shh-next:hover path{animation:shh-draw .7s cubic-bezier(.4,0,.2,1)}}" +
  "@keyframes shh-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}" +
  ".shh-in[data-quiet=true] .shh-text,.shh-in[data-quiet=true] .shh-foot{opacity:0;transition-duration:.3s}" +
  "@container (max-aspect-ratio:4/5){.shh-in{--shh-m:7cqw;--shh-f:clamp(13px,3.6cqw,20px)}.shh-pic{left:0;top:auto;bottom:0;width:100%;height:clamp(40cqh,77.5cqw,52cqh)}.shh-copy{left:auto;right:var(--shh-m);width:57cqw;bottom:calc(clamp(40cqh,77.5cqw,52cqh) + .6cqh)}.shh-text{text-align:left;hyphens:manual;-webkit-hyphens:manual;line-height:1.42}.shh-foot{margin-top:.2em}}" +
  "@container (min-aspect-ratio:4/5) and (max-height:520px){.shh-in{--shh-f:12px}.shh-copy{bottom:12px}.shh-text{line-height:1.4}.shh-foot{margin-top:4px}}" +
  "@media (prefers-reduced-motion: reduce){.shh-pic .shh-wake{opacity:1}.shh-text,.shh-foot,.shh-next path{transition:none;animation:none!important}}"

// #region shape
type Box = [number, number, number, number]
type Bar = [number, number, number, number]
export type SmokeLayout = {
  W: number
  H: number
  tall: boolean
  /** Unit the smoke is sized with. */
  U: number
  /** Picture rectangle. */
  pic: Box
  /** x where the smoke enters the sky, and how far the sky reaches from there. */
  ex: number
  reach: number
  /** x the column of smoke leans to at the top. */
  topX: number
  /** The headline's box. */
  head: Box
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** A steady pseudo-random number in 0..1 for a whole number. */
const rnd = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}

export function smokeLayout(W: number, H: number): SmokeLayout {
  const tall = W / H <= 0.8
  if (tall) {
    const U = Math.min(W * 1.15, H * 0.62)
    const m = W * 0.07
    // wide upright pages give the picture more of their height
    const ph = clamp(W * 0.775, H * 0.4, H * 0.52)
    return { W, H, tall, U, pic: [0, H - ph, W, ph], ex: W * 0.12, reach: W * 0.95, topX: W * 0.13, head: [m, H * 0.05, W - m * 2, (H - ph) * 0.417] }
  }
  const U = Math.min(H, W * 0.64)
  const g = W / 2
  // on a short page the headline gives way to the words under it
  const hh = Math.min(H * 0.565, Math.max(H * 0.36, H * 0.905 - 165))
  return { W, H, tall, U, pic: [g, 0, W - g, H], ex: g, reach: g, topX: g + U * 0.12, head: [W * 0.0625, H * 0.075, W * 0.375, hh] }
}

/** Where a point of the picture (shares of its width and height) is on the page. The picture covers its half and
    pans just far enough to keep `keep`, the x the smoke comes from, in view. */
export function onPage(l: SmokeLayout, u: number, v: number, keep = 0.5, breath = 0, ratio = 0.8): [number, number, number, number] {
  const [x, y, w, h] = l.pic
  const iw = Math.max(w, h * ratio) * 1.02 * (1 + breath)
  const ih = iw / ratio
  const cx = 0.5
  const cy = 0.5
  const at = 0.5 + ((keep - cx) * iw) / w
  const room = Math.max(0, (iw - w) / 2)
  const pan = clamp((clamp(at, 0.13, 0.87) - at) * w, -room, room)
  return [x + w * cx + pan + (u - cx) * iw, y + h * cy + (v - cy) * ih, iw, ih]
}

/** Centre line of the smoke; h runs from 0 at the source to 1 above the top edge. */
export function columnX(l: SmokeLayout, sx: number, h: number, t: number) {
  const c = clamp(h, 0, 1)
  return mix(sx, l.topX, sstep(0, l.tall ? 0.3 : 0.8, c)) + l.U * 0.034 * Math.sin(c * 11 - t * 0.5) * sstep(0, 0.35, c)
}

/** The lower edge of the sky at Q stops, from the far end to where the smoke comes in. */
export function skyline(l: SmokeLayout, t: number) {
  const a = l.tall ? [0.31, 0.3, 0.315, 0.325, 0.315, 0.305, 0.325, 0.37, 0.4] : [0.5, 0.455, 0.385, 0.4, 0.375, 0.3, 0.225, 0.2, 0.2]
  const k = l.tall ? l.pic[1] / 0.6 : l.H
  return a.map((v, i) => k * (v + 0.009 * Math.sin(t * 0.42 + i * 1.7) * (i ? 1 : 0.4)))
}

/** The rounded fingers the smoke is made of: [left, right, y, radius]. They climb, and each keeps its own shape. */
export function smokeBars(l: SmokeLayout, sx: number, sy: number, t: number, rise: number, back = false): Bar[] {
  const out: Bar[] = []
  const U = l.U
  const travel = sy + U * 0.1
  const sp = travel / N
  const phase = t * (back ? 0.1 : 0.13) + (back ? 0.5 : 0) + 40
  const f = phase - Math.floor(phase)
  for (let i = 0; i < N; i++) {
    const k = i + f
    const id = i - Math.floor(phase) + (back ? 577 : 0)
    const h = k / N
    const y = sy - k * sp
    const grown = sstep(0.05, 0.26, h)
    const s = grown * sstep(h, h + 0.2, rise * 1.25)
    const wide = l.tall ? l.W * 0.24 : U * 0.21
    const hw = wide * mix(l.tall ? 0.5 : 0.16, 1, sstep(0.08, 0.7, h)) * (back ? 1.12 : 1)
    const side = Math.abs(id) % 2 ? 1 : 0
    const sway = 0.16 * Math.sin(t * 0.37 + id * 2.1)
    const L = hw * (0.25 + 0.55 * rnd(id) + (side ? 0 : 0.55) + sway)
    const R = hw * (0.25 + 0.6 * rnd(id + 31) + (side ? 0.6 : 0) - sway)
    const c = columnX(l, sx, h, t)
    let x0 = c - L * s
    let x1 = c + R * s
    if (!l.tall) {
      const edge = l.pic[0]
      // near the top the fingers reach back into the sky; lower down they only just spill over the fold
      const into = sstep(l.H * 0.27, l.H * 0.16, y) * s
      x0 = Math.max(x0, edge - U * 0.02)
      x0 = mix(x0, Math.min(x0, edge - U * 0.1), into)
      if (back) x0 = Math.max(x0, edge + U * 0.03)
    }
    const r = Math.max(0, sp * (0.4 + 0.17 * rnd(id + 7)) * s * (back ? 1.08 : 1))
    if (l.tall && !back) {
      // beside the words the smoke hugs the page's edge and only its fingers reach in
      const by = sstep(l.pic[1] + l.H * 0.12, l.pic[1] + l.H * 0.05, y) * s
      const reach = l.W * (side ? 0.31 : 0.2 + 0.05 * rnd(id)) - r
      x0 = mix(x0, -l.W * 0.1, by)
      // the column leans into this bank, and only a finger wholly inside the picture may pass the words
      const near = Math.min(reach, l.W * 0.31 - r)
      const free = sstep(l.pic[1] + l.H * 0.008, l.pic[1] + l.H * 0.03, y - r)
      x1 = mix(x1, mix(near, Math.max(near, c + l.W * 0.05), free), by)
    }
    x1 = Math.max(x1, x0)
    out.push([x0, x1, y, r])
  }
  return out
}

/** Slits of night left open between the fingers. */
export function smokeSlits(l: SmokeLayout, sx: number, sy: number, t: number, rise: number): Bar[] {
  const out: Bar[] = []
  const sp = (sy + l.U * 0.1) / N
  const phase = t * 0.13 + 40
  const f = phase - Math.floor(phase)
  const first = Math.floor(phase) % 2
  for (let i = 0; i < K; i++) {
    const k = i * 2 + first + f + 0.5
    const id = i * 2 + first - Math.floor(phase)
    const h = k / N
    const s = sstep(0.2, 0.36, h) * sstep(0.92, 0.74, h) * sstep(h, h + 0.2, rise * 1.25 - 0.15)
    const c = columnX(l, sx, h, t) + l.U * 0.13 * (rnd(id + 3) - 0.35)
    const len = l.U * (0.025 + 0.05 * rnd(id + 19))
    out.push([c - len, c + len, sy - k * sp, s > 0.05 && !l.tall ? l.U * (0.007 + 0.007 * rnd(id + 5)) * s : 0])
  }
  return out
}

/** Fingers that swell from the source until they hide the whole picture (c = 1). */
export function coverBars(l: SmokeLayout, sx: number, sy: number, t: number, c: number, seed = 0): Bar[] {
  const [x, y, w, h] = l.pic
  const out: Bar[] = []
  const sp = h / M
  for (let j = 0; j < M; j++) {
    const cy = y + (j + 0.5) * sp
    const far = Math.abs(cy - sy) / h
    const a0 = clamp(c * 1.75 - far * 0.6 - rnd(j + seed) * 0.15, 0, 1)
    const a = a0 * a0 * (3 - 2 * a0)
    const from = columnX(l, sx, (sy - cy) / (sy + l.U * 0.1), t)
    out.push([mix(from, x, a), mix(from, x + w, a), cy, a > 0.002 ? sp * 0.74 * sstep(0, 0.22, a) : 0])
  }
  return out
}

/** The same cover lifting: from the foot upwards, fingers slip away to one side and the other (c = 1 to 0). */
export function liftBars(l: SmokeLayout, c: number, seed = 0): Bar[] {
  const [x, y, w, h] = l.pic
  const out: Bar[] = []
  const sp = h / M
  const r = sp * 0.74
  for (let j = 0; j < M; j++) {
    const wait = ((M - 1 - j) / (M - 1)) * 0.5 + rnd(j + seed) * 0.08
    const gone = sstep(0, 1, clamp(((1 - c) * 1.62 - wait) / 1, 0, 1))
    const run = gone * (w + r * 3)
    out.push([x + (j % 2 ? run : 0) - r, x + w - (j % 2 ? 0 : run) + r, y + (j + 0.5) * sp, gone > 0.995 ? 0 : r])
    const b = out[j]
    if (b[1] < b[0]) j % 2 ? (b[0] = b[1]) : (b[1] = b[0])
  }
  return out
}
// #endregion

// #region letters
type Pt = [number, number]
export type Stroke = {
  pts: Pt[]
  /** Half width. */
  w: number
  /** Seconds into the writing when the pen touches down and lifts. */
  t0: number
  t1: number
  /** Share of the stroke that thins out at its start (in eighths) and end. */
  f0: number
  f1: number
  /** 1 for the long strokes that come out of the smoke. */
  tail: number
}

/* A one-stroke hand, original to this file. x and y are shares of the capital height, y down, the baseline at 1.
   Points are joined by a smooth curve; "|" lifts the pen; the number before ":" is the letter's width. */
const HAND: Record<string, string> = {
  a: ".48:.38,.5 .27,.4 .12,.5 .05,.74 .12,.96 .25,.96 .36,.74 .39,.42|.39,.42 .38,.8 .43,.98 .52,.94",
  b: ".44:.09,-.02 .06,.45 .07,.95|.07,.72 .18,.45 .32,.46 .38,.7 .3,.95 .17,1 .07,.92",
  c: ".42:.37,.52 .26,.4 .11,.5 .05,.74 .12,.96 .26,1 .4,.86",
  d: ".48:.37,.54 .26,.41 .11,.5 .05,.75 .12,.97 .25,.96 .36,.74|.4,-.04 .37,.45 .38,.84 .44,1 .52,.95",
  e: ".43:.06,.74 .22,.71 .36,.58 .29,.41 .15,.43 .05,.66 .09,.92 .23,1.01 .4,.87",
  f: ".34:.38,.07 .27,-.02 .17,.12 .15,.5 .14,1.02|.01,.45 .16,.41 .33,.42",
  g: ".46:.37,.5 .25,.4 .11,.5 .05,.72 .12,.93 .25,.92 .36,.7|.39,.42 .38,.9 .34,1.2 .2,1.31 .04,1.2",
  h: ".46:.09,-.02 .06,.45 .06,1|.06,.74 .17,.47 .29,.41 .36,.56 .36,.85 .41,1 .48,.95",
  i: ".17:.08,.42 .06,.75 .09,.98 .18,.94|.09,.16 .1,.19",
  j: ".2:.13,.42 .13,1 .08,1.25 -.06,1.28|.14,.16 .15,.19",
  k: ".43:.09,-.02 .06,.45 .06,1|.36,.42 .22,.62 .07,.73|.14,.69 .24,.8 .31,.96 .44,.98",
  l: ".18:.1,-.02 .06,.45 .07,.86 .12,1 .2,.94",
  m: ".66:.07,.42 .06,1|.06,.7 .16,.45 .25,.42 .31,.58 .31,.99|.31,.68 .41,.45 .5,.42 .56,.58 .56,.86 .6,1 .68,.95",
  n: ".46:.07,.42 .06,1|.06,.72 .17,.46 .29,.41 .36,.57 .36,.86 .4,1 .48,.95",
  o: ".44:.25,.4 .11,.48 .05,.73 .12,.96 .25,.99 .37,.82 .37,.55 .25,.4 .15,.44",
  p: ".44:.07,.42 .06,.9 .07,1.32|.07,.66 .18,.43 .32,.46 .38,.7 .3,.95 .17,.99 .07,.88",
  q: ".46:.37,.52 .26,.4 .11,.5 .05,.74 .12,.96 .25,.96 .36,.76|.39,.42 .38,.95 .39,1.3 .49,1.2",
  r: ".34:.07,.42 .06,1|.06,.76 .14,.5 .25,.41 .36,.47",
  s: ".37:.33,.5 .22,.4 .1,.46 .1,.6 .25,.74 .32,.88 .21,1 .03,.93",
  t: ".32:.16,.1 .13,.55 .15,.9 .24,1 .35,.9|.0,.43 .14,.4 .32,.41",
  u: ".48:.07,.42 .05,.75 .12,.97 .25,.96 .36,.74|.38,.42 .37,.84 .42,1 .5,.95",
  v: ".4:.04,.42 .1,.72 .18,.99|.18,.99 .27,.7 .36,.4",
  w: ".6:.06,.42 .05,.76 .13,.98 .24,.9 .29,.56|.29,.56 .3,.86 .39,.99 .5,.84 .54,.4",
  x: ".4:.03,.42 .18,.7 .37,1|.36,.41 .2,.7 .02,1",
  y: ".46:.07,.42 .05,.72 .12,.92 .25,.9 .36,.7|.39,.42 .38,.9 .33,1.2 .19,1.31 .03,1.2",
  z: ".41:.04,.46 .18,.41 .36,.43|.36,.43 .2,.68 .04,.98|.04,.98 .2,.95 .41,.99",
  A: ".54:.02,1 .14,.5 .28,0|.28,0 .39,.5 .5,1|.09,.68 .26,.62 .45,.66",
  B: ".49:.08,0 .06,.5 .07,1|.07,.05 .26,-.02 .38,.16 .3,.4 .09,.47|.09,.47 .32,.46 .44,.7 .32,.96 .07,.99",
  C: ".5:.45,.16 .33,0 .16,.08 .05,.38 .06,.74 .19,.98 .35,.98 .5,.82",
  D: ".53:.09,.01 .07,.5 .08,.99|.03,.04 .26,.01 .44,.24 .47,.58 .35,.88 .08,.99",
  E: ".45:.41,.03 .22,.02 .08,.05|.08,.05 .06,.5 .08,.97|.07,.49 .2,.46 .34,.48|.08,.97 .25,1 .44,.94",
  F: ".43:.07,.05 .06,.5 .07,1|.03,.06 .24,.01 .43,.04|.07,.5 .2,.46 .34,.48",
  G: ".54:.45,.16 .33,0 .16,.08 .05,.38 .06,.74 .19,.98 .34,.95 .46,.72|.27,.62 .38,.59 .5,.6|.47,.6 .46,.8 .46,1",
  H: ".53:.09,0 .06,.5 .07,1|.45,0 .43,.5 .45,1|.07,.52 .25,.47 .44,.5",
  I: ".18:.1,0 .08,.5 .09,1",
  J: ".38:.31,0 .3,.6 .24,.93 .11,1 .01,.86",
  K: ".5:.1,-.02 .07,.5 .08,1.02|.46,0 .3,.28 .1,.54|.17,.46 .29,.7 .4,.96 .56,1.03",
  L: ".43:.1,0 .07,.5 .08,.96|.08,.96 .25,1 .44,.94",
  M: ".68:.05,1 .08,.5 .12,.02|.12,.02 .22,.4 .33,.72|.33,.72 .44,.4 .54,.02|.54,.02 .58,.5 .61,1",
  N: ".55:.07,1 .06,.5 .08,.02|.08,.02 .25,.5 .46,.98|.46,.98 .47,.5 .47,0",
  O: ".56:.29,0 .13,.1 .05,.42 .1,.8 .25,1 .42,.88 .5,.52 .42,.14 .27,0 .17,.05",
  P: ".47:.08,.02 .06,.5 .07,1|.03,.06 .26,-.01 .42,.18 .36,.45 .09,.56",
  Q: ".58:.29,0 .13,.1 .05,.42 .1,.8 .25,1 .42,.88 .5,.52 .42,.14 .27,0|.32,.76 .42,.98 .58,1.08",
  R: ".5:.08,.02 .06,.5 .07,1|.03,.06 .26,-.01 .4,.16 .34,.41 .09,.52|.18,.5 .3,.72 .4,.96 .54,1.02",
  S: ".45:.41,.14 .28,0 .11,.08 .09,.3 .23,.46 .37,.62 .37,.86 .22,1 .02,.9",
  T: ".47:.01,.07 .22,.02 .47,.04|.25,.03 .23,.5 .24,1",
  U: ".54:.08,0 .05,.5 .1,.88 .25,1 .4,.86 .45,.5 .46,0",
  V: ".5:.03,0 .13,.5 .25,1|.25,1 .37,.5 .48,0",
  W: ".72:.03,0 .1,.5 .19,1|.19,1 .28,.6 .36,.2|.36,.2 .43,.6 .52,1|.52,1 .61,.5 .69,0",
  X: ".5:.04,0 .24,.5 .47,1|.46,0 .25,.5 .02,1",
  Y: ".48:.03,0 .12,.32 .24,.52|.46,0 .32,.4 .2,1",
  Z: ".5:.05,.06 .25,.01 .45,.04|.45,.04 .25,.5 .04,.97|.04,.97 .25,.93 .5,.99",
  "0": ".48:.25,0 .11,.12 .05,.5 .1,.86 .23,1 .37,.86 .42,.5 .36,.13 .23,0",
  "1": ".27:.04,.2 .16,0|.16,0 .15,.5 .16,1",
  "2": ".45:.05,.2 .17,0 .34,.07 .36,.32 .2,.65 .04,.97|.04,.97 .22,.94 .43,.98",
  "3": ".43:.06,.1 .22,-.01 .35,.16 .27,.42 .14,.47|.14,.47 .33,.52 .38,.78 .24,1 .04,.9",
  "4": ".48:.3,0 .16,.36 .04,.66|.04,.66 .25,.64 .46,.65|.34,.4 .33,.7 .34,1",
  "5": ".45:.38,.03 .24,.02 .1,.04|.1,.04 .08,.24 .07,.43|.07,.43 .26,.38 .39,.6 .34,.9 .18,1 .03,.9",
  "6": ".46:.34,.02 .15,.25 .05,.62 .11,.94 .26,.99 .38,.8 .33,.56 .18,.52 .06,.7",
  "7": ".43:.03,.05 .22,.02 .41,.04|.41,.04 .25,.45 .15,1",
  "8": ".46:.23,.46 .09,.3 .13,.06 .28,0 .38,.16 .3,.38 .12,.6 .07,.85 .21,1 .37,.9 .38,.66 .23,.46",
  "9": ".46:.38,.32 .26,.47 .11,.42 .06,.2 .17,.01 .33,.06 .39,.32 .35,.7 .24,1",
  ".": ".14:.06,.97 .07,.99",
  ",": ".14:.08,.94 .06,1.06 .01,1.14",
  "'": ".12:.08,0 .05,.2",
  "!": ".18:.1,0 .08,.4 .08,.72|.08,.96 .09,.98",
  "?": ".42:.05,.18 .18,0 .34,.08 .34,.3 .2,.48 .18,.72|.18,.96 .19,.98",
  "-": ".32:.04,.68 .16,.65 .28,.67",
  "&": ".56:.52,.98 .32,.7 .13,.3 .18,.04 .32,.06 .3,.28 .1,.56 .06,.84 .2,1 .38,.86 .47,.6",
  ":": ".14:.06,.58 .07,.6|.06,.96 .07,.98",
}

/** Points along a smooth curve through the given ones (centripetal-like Catmull-Rom). */
export function smooth(p: Pt[], per = 10): Pt[] {
  if (p.length < 3) {
    const out: Pt[] = []
    for (let i = 0; i <= per; i++) out.push([mix(p[0][0], p[1][0], i / per), mix(p[0][1], p[1][1], i / per)])
    return out
  }
  const out: Pt[] = []
  const at = (i: number) => p[clamp(i, 0, p.length - 1)]
  for (let i = 0; i < p.length - 1; i++) {
    const a = at(i - 1)
    const b = at(i)
    const c = at(i + 1)
    const d = at(i + 2)
    const len = Math.hypot(c[0] - b[0], c[1] - b[1])
    const m1 = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1
    const m2 = Math.hypot(d[0] - b[0], d[1] - b[1]) || 1
    for (let j = i ? 1 : 0; j <= per; j++) {
      const t = j / per
      const t2 = t * t
      const t3 = t2 * t
      const h1 = 2 * t3 - 3 * t2 + 1
      const h2 = -2 * t3 + 3 * t2
      const h3 = (t3 - 2 * t2 + t) * len
      const h4 = (t3 - t2) * len
      out.push([
        h1 * b[0] + h2 * c[0] + (h3 * (c[0] - a[0])) / m1 + (h4 * (d[0] - b[0])) / m2,
        h1 * b[1] + h2 * c[1] + (h3 * (c[1] - a[1])) / m1 + (h4 * (d[1] - b[1])) / m2,
      ])
    }
  }
  return out
}

/** Every pen stroke of the headline, in page pixels. */
export function writeHeadline(text: string, l: SmokeLayout): Stroke[] {
  const lines = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .split("\n")
    .slice(0, 3)
  const gap = 0.06
  const wide = 1
  const measure = (s: string) => {
    let w = 0
    for (const ch of s) w += ch === " " ? 0.34 : HAND[ch] ? parseFloat(HAND[ch]) * wide + gap : 0
    return w - gap
  }
  const [hx, hy, hw, hh] = l.head
  const pitch = 1.2
  const n = lines.length
  const shift = n > 1 ? [0.1, 0, 0.16] : [0]
  const size = Math.min(hh / (1 + pitch * (n - 1) + 0.12), ...lines.map((s, i) => hw / (measure(s) + shift[i] * 1.6 + 0.07)))
  // drawn tall: short lines are stretched upwards to fill their block
  const tallest = clamp(hh / (1 + pitch * (n - 1) + 0.12), size, size * 1.42)
  const out: Stroke[] = []
  const pen = size * 0.047
  const y0 = hy + Math.max(0, (hh - tallest * (1 + pitch * (n - 1) + 0.12)) * 0.5)
  let seed = 3
  lines.forEach((s, i) => {
    let x = hx + shift[i] * 1.6 * size
    const top = y0 + i * pitch * tallest
    const start = i * 0.42
    const total = measure(s)
    let done = 0
    for (const ch of s) {
      if (ch === " ") {
        x += 0.34 * size
        done += 0.34
        continue
      }
      const g = HAND[ch]
      if (!g) continue
      seed++
      const adv = parseFloat(g) * wide
      const lean = (rnd(seed) - 0.5) * 0.07
      const hop = (rnd(seed + 50) - 0.5) * 0.05 + 0.02 * Math.sin(done * 2.6 + i * 2)
      const grow = 1 + (rnd(seed + 90) - 0.5) * 0.07
      const parts = g.slice(g.indexOf(":") + 1).split("|")
      parts.forEach((q, k) => {
        const raw = q.split(" ").map((c) => c.split(",").map(Number) as Pt)
        // tall straight strokes lick upwards like a flame
        const points = raw.length
        const tip = raw[0]
        const lick = i ? 0.5 : 1
        const flame = tip[1] < 0.06 && raw[1][1] - tip[1] > 0.25 && Math.abs(raw[1][0] - tip[0]) < 0.12
        if (flame) {
          const curl = rnd(seed + 11) > 0.45 ? 1 : -1
          raw.unshift([tip[0] + curl * 0.1, tip[1] - 0.17 * lick], [tip[0] + curl * 0.015, tip[1] - 0.07 * lick])
        }
        const pts = smooth(raw).map(([a, b]): Pt => {
          const yy = 1 - (1 - b) * grow + hop
          const px = done + a * wide
          const wave = 0.034 * Math.sin(b * 5.2 + px * 1.9 + i * 1.3) + 0.02 * Math.sin(b * 9 - px * 2.7)
          return [x + (a * wide + (0.6 - b) * lean + wave) * size, top + (yy + 0.022 * Math.sin(px * 3.1 + i)) * tallest]
        })
        const t0 = start + (1.15 * (done + (adv * k) / parts.length)) / total
        // the last stroke of a letter trails off like a wisp when it ends in an open curve
        const open = points > 3 && !"obOQ089&".includes(ch)
        out.push({ pts, w: pen, t0, t1: t0 + 0.34, f0: flame ? 0.25 : 0, f1: open ? 0.3 : 0, tail: 0 })
      })
      x += (adv + gap) * size
      done += adv + gap
    }
  })
  // long strokes of smoke that run under the lines and hand the pen over from the picture
  const from = l.tall ? l.W * 0.1 : l.pic[0] + l.U * 0.03
  for (let i = 0; i < n - 1; i++) {
    const y = y0 + (i * pitch + 1.115) * tallest
    const left = hx + (i ? 0.02 : 0.5) * size
    const right = hx + hw
    const pts: Pt[] = l.tall
      ? [
          [left - size * 0.1, y + size * 0.02],
          [mix(left, right, 0.33), y - size * 0.03],
          [mix(left, right, 0.66), y + size * 0.05],
          [right, y - size * 0.02],
        ]
      : [
          [from, l.H * (i ? 0.335 : 0.24)],
          [mix(right, from, 0.55), y - size * (i ? 0.16 : 0.1)],
          [mix(left, right, 0.72), y + size * 0.05],
          [mix(left, right, 0.36), y - size * 0.035],
          [left, y + size * 0.05],
        ]
    out.push({ pts: smooth(pts, 22), w: pen * 0.62, t0: 0.1 + i * 0.4, t1: 1.2 + i * 0.4, f0: l.tall ? 0.25 : 0, f1: 0.45, tail: l.tall ? 0 : 1 })
  }
  return out
}

const STRIDE = 11
/** Turns strokes into triangles: x, y, normal x, normal y, side, distance, length, half width, written at, fades, tail. */
export function inkMesh(strokes: Stroke[]): Float32Array {
  const v: number[] = []
  for (const s of strokes) {
    const p = s.pts
    const d = [0]
    for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    const len = d[d.length - 1]
    const row = (x: number, y: number, nx: number, ny: number, side: number, at: number) =>
      v.push(x, y, nx, ny, side, at, len, s.w, mix(s.t0, s.t1, clamp(at / (len || 1), 0, 1)), Math.round(s.f0 * 8) + s.f1, s.tail)
    const ribs: number[][] = []
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)]
      const b = p[Math.min(p.length - 1, i + 1)]
      const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const tx = (b[0] - a[0]) / m
      const ty = (b[1] - a[1]) / m
      const e = s.w * 1.4
      if (!i) ribs.push([p[i][0] - tx * e, p[i][1] - ty * e, -ty, tx, -e])
      ribs.push([p[i][0], p[i][1], -ty, tx, d[i]])
      if (i === p.length - 1) ribs.push([p[i][0] + tx * e, p[i][1] + ty * e, -ty, tx, len + e])
    }
    for (let i = 1; i < ribs.length; i++) {
      const a = ribs[i - 1]
      const b = ribs[i]
      row(a[0], a[1], a[2], a[3], -1, a[4])
      row(a[0], a[1], a[2], a[3], 1, a[4])
      row(b[0], b[1], b[2], b[3], -1, b[4])
      row(b[0], b[1], b[2], b[3], -1, b[4])
      row(a[0], a[1], a[2], a[3], 1, a[4])
      row(b[0], b[1], b[2], b[3], 1, b[4])
    }
  }
  return new Float32Array(v)
}
// #endregion

const HEAD = [
  "precision highp float;",
  "uniform vec2 uR;uniform float uDpr,uU,uT,uRise,uSky,uTall,uEx,uReach,uTopX,uTravel,uTurn;",
  "uniform vec2 uS;uniform vec4 uPic;uniform vec4 uB[10];uniform vec4 uH[5];uniform float uL[9];",
  "uniform vec3 uA[4];uniform vec3 uN[4];",
  "float cap(vec2 p,vec4 b){if(b.w<.4)return 1e4;return length(vec2(p.x-clamp(p.x,b.x,b.y),p.y-b.z))-b.w;}",
  "float lens(vec2 p,vec4 b){if(b.w<.4)return 1e4;float q=clamp((p.x-b.x)/max(b.y-b.x,1.),0.,1.);float y=b.z+b.w*1.2*sin(q*3.2+b.x*.01);return length(vec2(p.x-clamp(p.x,b.x,b.y),p.y-y))-b.w*(.12+3.4*q*(1.-q));}",
  "float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}",
  "float smax(float a,float b,float k){return -smin(-a,-b,k);}",
  "float colx(float h){float c=clamp(h,0.,1.);return mix(uS.x,uTopX,smoothstep(0.,mix(.8,.3,uTall),c))+uU*.034*sin(c*11.-uT*.5)*smoothstep(0.,.35,c);}",
  "float far(vec2 p){return clamp((uTall>.5?p.x-uEx:uEx-p.x)/uReach,0.,1.);}",
  "float fing(float y,float s){float q=y/uU*7.+s;float i=floor(q),f=fract(q);f=smoothstep(.25,.75,f);float a=fract(sin(i*91.7+s)*437.5),b=fract(sin((i+1.)*91.7+s)*437.5);return mix(a,b,f);}",
  "float line(vec2 p){float e=(uTall>.5?1.-far(p):1.-far(p))*8.;float y=uL[8];for(int i=0;i<8;i++){float f=float(i);if(e>=f&&e<f+1.)y=mix(uL[i],uL[i+1],smoothstep(0.,1.,e-f));}return y;}",
  "float sky(vec2 p){float d=(p.y-line(p))*.86;if(uTall<.5)d=smax(d,p.x-(uEx+uU*.1),uU*.05);",
  " float e=(uTall>.5?p.x-uEx:uEx-p.x);float edge=mix(-uU*.35,uReach*1.12+uU*.2,uSky)+uU*.2*(fing(p.y,uT*.05)-.5);return smax(d,e-edge,uU*.05);}",
  "float body(vec2 p){float d=1e4;float k=uU*mix(.042,.075,uTall);for(int i=0;i<10;i++)d=smin(d,cap(p,uB[i]),k);",
  " float h=(uS.y-p.y)/uTravel;if(h>-.03&&h<.42){float w=uU*(.0032+.03*smoothstep(.02,.36,h))*smoothstep(0.,.13,uRise*1.2-h);float q=abs(p.x-colx(h))*.86-w;q=max(q,-h*uTravel-uU*.002);q=max(q,(h-uRise*1.2)*uTravel);if(uTall>.5)q=max(q,uPic.y+uU*.03-p.y);d=smin(d,q,uU*.02);}",
  " d=smin(d,sky(p),k);for(int i=0;i<5;i++)d=smax(d,-lens(p,uH[i]),uU*.012);return d;}",
  "float feather(vec2 p){float e=far(p);float s=smoothstep(.2,.42,e)*smoothstep(.86,.6,e)*.05;return uU*s*step(uTall,.5)+uU*uTall*.02*smoothstep(.35,.6,e);}",
  "float cover(vec2 p){float px=.75/uDpr;float s=feather(p);return 1.-smoothstep(-px-s*.35,px+s,body(p));}",
  "vec3 tone(vec2 p,vec3 a,vec3 b,vec3 c,vec3 d){float h=(uS.y-p.y)/max(uS.y,1.);if(uTall>.5)h*=1.25;vec3 q=mix(d,c,smoothstep(.12,.74,h));float e=far(p);if(uTall>.5)e*=1.-smoothstep(uPic.y*.6,uPic.y*.87,p.y);",
  " q=mix(q,b,smoothstep(.06,.46,e));q=mix(q,a,smoothstep(.4,.82,e+.12*(1.-smoothstep(0.,uU*.4,p.y))));return q;}",
  "float turned(vec2 p){float e=uTall>.5?length(p-uS)/length(uR):(uEx-p.x)/uReach;float q=uTurn*1.35-.12+.13*(fing(p.y,3.)-.5);return smoothstep(-.004,.004,q-e);}",
  "vec3 smoke(vec2 p){vec3 a=tone(p,uA[0],uA[1],uA[2],uA[3]);if(uTurn<=0.)return a;return mix(a,tone(p,uN[0],uN[1],uN[2],uN[3]),turned(p));}",
].join("\n")

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAG =
  HEAD +
  [
    "",
    "uniform sampler2D uTex;uniform vec4 uImg;uniform vec3 uEye;uniform float uLit,uGlow,uCover;uniform vec4 uK[10];uniform vec4 uC[12];uniform vec4 uD[12];",
    "float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    "float stars(vec2 p,float cell,float on){vec2 q=p/cell;vec2 i=floor(q);float r=hash(i);if(r>on)return 0.;vec2 c=i+.2+.6*vec2(hash(i+7.1),hash(i+3.7));float s=.55+.9*hash(i+1.3);float d=length(q-c)*cell;float tw=.6+.4*sin(uT*(.6+r*9.)+r*80.);return (1.-smoothstep(s*.5,s*.5+1.1,d))*tw;}",
    "float ply(vec2 p,float size,float speed,float s,float e){float c=uU*size;float y=p.y/c+uT*speed/size;float i=floor(y);float d=1e4;float x=(p.x-uPic.x-uPic.z*.5)*e;for(int k=-1;k<2;k++){float n=i+float(k);float len=uPic.z*(mod(n,2.)<1.?.62:.22)+uPic.z*.2*hash(vec2(mod(n,64.),s));d=smin(d,length(vec2(max(uPic.z*.5-len-x,0.),(y-n-.5)*c))-c*.5,c*.35);}return 1.-smoothstep(-.75/uDpr,.75/uDpr,d);}",
    "void main(){vec2 p=vec2(gl_FragCoord.x,uR.y*uDpr-gl_FragCoord.y)/uDpr;float px=.75/uDpr;vec3 col=vec3(1.);",
    " float inP=step(uPic.x,p.x)*step(uPic.y,p.y)*step(p.x,uPic.x+uPic.z)*step(p.y,uPic.y+uPic.w);",
    " float d=body(p);float s=feather(p);float al=1.-smoothstep(-px-s*.35,px+s,d);vec3 sm=smoke(p);",
    " if(inP>.5){vec2 uv=(p-uImg.xy)/uImg.zw;vec3 im=texture2D(uTex,uv).rgb;",
    "  vec2 q=(uv-uEye.xy)*vec2(1.,uImg.w/uImg.z);float r=length(q)/max(uEye.z,.001);float mx=max(im.r,max(im.g,im.b)),mn=min(im.r,min(im.g,im.b));float ey=(1.-smoothstep(.55,1.1,r))*smoothstep(.25,.6,mx-mn);",
    "  float ly=mix(uLit,1.,ey*uGlow);col=mix(vec3(.039,.035,.125),im,ly);col=mix(col,im*(1.+.45*uGlow),ey*uGlow);col+=im*uLit*uGlow*.35*exp(-r*r*.55)*step(.001,uEye.z);",
    "  float near=exp(-max(d,0.)/(uU*.09))*uRise;vec3 lt=mix(uA[3],uA[2],smoothstep(0.,.6,(uS.y-p.y)/uS.y));col+=(im*1.5+.05)*lt*near*.55;",
    "  float b=1e4;for(int i=0;i<10;i++)b=smin(b,cap(p,uK[i]),uU*.05);vec3 dk=mix(sm*.62,mix(uA[0],uA[1],.5),.45);float ba=1.-smoothstep(-px,px,b);col=mix(col,dk,ba*.96);",
    "  col*=1.-.22*(1.-al)*(1.-smoothstep(0.,uU*.03,d-uU*.002));}",
    " else{float under=1.-smoothstep(0.,uU*.12,max(d,0.));col=mix(vec3(1.),vec3(.93,.955,1.),under*smoothstep(.12,.4,far(p))*(1.-smoothstep(.6,.92,far(p)))*uSky);}",
    " float e=far(p);float grain=hash(floor(p*uDpr)+floor(uT*8.)*.37);sm+=(grain-.5)*.028*smoothstep(.0,.5,e);",
    " float st=stars(p,uU*.034,.3)+.8*stars(p+91.,uU*.019,.14);vec3 sc=mix(vec3(1.),sm,.25);sm=mix(sm,sc,clamp(st,0.,1.)*smoothstep(.22,.62,e)*.85*smoothstep(0.,uU*.03,-d));",
    " col=mix(col,sm,al);",
    " if(uCover>0.&&inP>.5){vec3 nw=tone(p,uN[0],uN[1],uN[2],uN[3]);float fo=smoothstep(0.,uU*.16,uTall>.5?p.y-uPic.y:p.x-uPic.x);nw=mix(nw,mix(nw,uN[2],.4)*.94,ply(p,.12,.14,2.,1.)*fo);nw=mix(nw,mix(nw,uN[2]*.78,.62),ply(p,.15,.24,9.,-1.)*fo);float c1=1e4,c2=1e4;for(int i=0;i<12;i++){c1=smin(c1,cap(p,uC[i]),uU*.05);c2=smin(c2,cap(p,uD[i]),uU*.05);}",
    "  col=mix(col,mix(nw*.66,uN[1],.35),1.-smoothstep(-px,px,c1));col=mix(col,nw,1.-smoothstep(-px,px,c2));}",
    " gl_FragColor=vec4(col,1.);}",
  ].join("\n")

const INK_VERT = [
  "attribute vec2 aP,aN;attribute vec4 aS;attribute vec3 aE;uniform vec2 uR;uniform float uU,uT,uIn,uOut;varying vec4 vS;varying vec3 vE;varying vec2 vP;varying float vW;",
  "void main(){float age=uIn-aE.x;float w=aS.w;float fx=aP.x/uU,fy=aP.y/uU;",
  " float o=clamp(uOut*1.5-(.45-fx*.42)*.9-fy*.25,0.,1.);",
  " float grow=smoothstep(-.02,.14,age);float fresh=exp(-max(age,0.)*3.6);",
  " w*=mix(.35,1.,grow)*(1.+fresh*.5)*(1.+o*1.6)*(1.-smoothstep(.45,1.,o));",
  " vec2 q=aP;q+=uU*.0032*vec2(sin(fy*17.+uT*.9),cos(fx*13.+uT*.7));",
  " q+=uU*fresh*vec2(.035+.03*sin(fy*30.),-.02+.03*sin(fx*24.+1.));",
  " q+=uU*o*o*vec2(-.16-.1*sin(fy*19.),-.3+.1*sin(fx*21.));q+=uU*.05*o*vec2(sin(fy*26.+uT*3.),cos(fx*22.+uT*2.4));",
  " vec2 pos=q+aN*aS.x*(w+1.2);vS=aS;vE=vec3(age,aE.yz);vP=pos;vW=w;gl_Position=vec4(pos.x/uR.x*2.-1.,1.-pos.y/uR.y*2.,0.,1.);}",
].join("\n")
const INK_FRAG =
  HEAD +
  [
    "",
    "uniform vec3 uInk,uGlowInk;uniform float uOut;varying vec4 vS;varying vec3 vE;varying vec2 vP;varying float vW;",
    "void main(){if(vE.x<0.||vW<.05)discard;float f0=floor(vE.y+.0001)/8.;float f1=vE.y-floor(vE.y+.0001);float L=vS.z;float s=vS.y;",
    " float wd=vW;float ends=1.;if(f1>.01){float q=clamp((L-s)/(L*f1),0.,1.);wd*=mix(.12,1.,smoothstep(0.,1.,q));}if(f0>.01){float q=clamp(s/(L*f0),0.,1.);wd*=mix(.1,1.,smoothstep(0.,1.,q));ends*=vE.z>.5?1.:mix(.5,1.,q);}",
    " float dd=length(vec2(max(max(-s,s-L),0.),vS.x*(vW+1.2)))-wd;float px=.75/uDpr;float a=(1.-smoothstep(-px,px,dd))*ends;",
    " float sk=cover(vP);vec3 c=mix(uInk,uGlowInk,sk);if(vE.z>.5)c=mix(c,smoke(vec2(uEx,vP.y)),smoothstep(.2,.02,(uEx-vP.x)/uReach));",
    " a*=smoothstep(0.,.1,vE.x);gl_FragColor=vec4(c*a,a);}",
  ].join("\n")

const rgb = (hex: string): number[] => {
  const h = hex.replace("#", "")
  const f = h.length === 3 ? h.replace(/./g, "$&$&") : h
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255)
}
const four = (c: SmokeStory["colors"]) => [c.sky, c.dusk, c.heat, c.light].flatMap(rgb)

type Engine = { go: (to: number) => void; stop: () => void }
type Hooks = {
  /** The paper's words should hide (true) or come back (false). */
  quiet: (v: boolean) => void
  /** The new story is in place. */
  arrive: (i: number) => void
  fail: () => void
}

function start(root: HTMLElement, canvas: HTMLCanvasElement, stories: SmokeStory[], first: number, intro: boolean, hooks: Hooks): Engine | null {
  let still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" }) as WebGLRenderingContext | null
  if (!gl) return null
  const make = (v: string, f: string) => {
    const pr = gl.createProgram() as WebGLProgram
    for (const [type, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as [number, string][]) {
      const s = gl.createShader(type) as WebGLShader
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(pr, s)
    }
    gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null
    const at: Record<string, WebGLUniformLocation | null> = {}
    const u = (n: string) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(pr, n)))
    return { pr, u }
  }
  const page = make(VERT, FRAG)
  const ink = make(INK_VERT, INK_FRAG)
  if (!page || !ink) return null
  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const mesh = gl.createBuffer()

  const tex: (WebGLTexture | null)[] = stories.map(() => null)
  const asked: boolean[] = stories.map(() => false)
  const load = (i: number) => {
    if (asked[i]) return
    asked[i] = true
    const im = new Image()
    im.crossOrigin = "anonymous"
    im.onload = () => {
      if (dead) return
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      tex[i] = t
      ratio[i] = im.naturalWidth / im.naturalHeight || 0.8
      if (i === cur) stories.forEach((_, k) => load(k))
      kick()
    }
    im.onerror = () => {
      if (i === cur && mode !== "turn") hooks.fail()
      else bad[i] = true
    }
    im.src = stories[i].image
  }
  const ratio = stories.map(() => 0.8)
  const bad = stories.map(() => false)

  let dead = false
  let cur = first
  let next = first
  let mode = intro && !still ? "wait" : "rest"
  let written = -1
  let count = 0
  let raf = 0
  let last = 0
  let clock = 8
  let at = 0
  let on = true
  let swapped = false
  let told = false
  let queued = -1
  let dpr = 1
  let sharp = 1
  let crawl = 0
  let late = 0
  let seen = 0
  let size = ""
  let l = smokeLayout(1, 1)

  const write = (i: number) => {
    const m = inkMesh(writeHeadline(stories[i].headline, l))
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh)
    gl.bufferData(gl.ARRAY_BUFFER, m, gl.STATIC_DRAW)
    count = m.length / STRIDE
    written = i
  }
  const fit = () => {
    const W = root.clientWidth
    const H = root.clientHeight
    const now = [W, H, sharp, window.devicePixelRatio].join()
    if (!W || !H || now === size) return
    size = now
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (W * H))) * sharp
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    l = smokeLayout(W, H)
    write(written < 0 ? cur : written)
    // resizing clears the canvas, so paint again before the browser shows it
    draw()
    kick()
  }

  const draw = () => {
    if (!tex[cur] || l.W < 2) return
    // what the clock means for each part
    let rise = 1
    let sky = 1
    let lit = 1
    let glow = 0.5 + 0.5 * Math.sin(clock * 0.9)
    let inn = 99
    let out = 0
    let cov = 0
    let turn = 0
    const a = stories[cur]
    const b = stories[next]
    const ease = (x: number) => sstep(0, 1, x)
    canvas.style.opacity = "1"
    if (mode === "wait") {
      rise = sky = 0
      lit = DIM
      inn = -1
      glow = 0
    } else if (mode === "intro") {
      glow = sstep(0, 0.4, at) * mix(1.3, 0.5, sstep(0.8, 2.2, at))
      lit = mix(DIM, 1, sstep(0.1, 0.8, at))
      rise = sstep(0.1, 1.45, at)
      sky = sstep(0.6, 1.7, at)
      inn = at - 1.1
    } else if (mode === "turn") {
      cov = swapped ? clamp(1 - (at - 0.78) / 1.25, 0, 1) : clamp(at / 0.76, 0, 1)
      turn = swapped ? 0 : ease((at - 0.14) / 0.62)
      out = at / 0.88
      inn = swapped ? at - 1.15 : 99
      if (swapped) {
        out = 0
        glow = sstep(1.3, 1.9, at) * mix(1.3, 0.5, sstep(2, 3.2, at))
      } else glow = mix(glow, 1.4, sstep(0, 0.3, at))
    }
    const breath = still ? 0 : 0.006 * Math.sin(clock * 0.8)
    const q = onPage(l, 0, 0, a.source[0], breath, ratio[cur])
    const sA = onPage(l, a.source[0], a.source[1], a.source[0], breath, ratio[cur])
    const sB = onPage(l, b.source[0], b.source[1], b.source[0], breath, ratio[next])
    const S = sA
    // the old source hands over to the new one while the picture is hidden
    const slide = mode === "turn" ? (swapped ? 1 : sstep(0.45, 0.76, at)) : 0
    const from = mode === "turn" && swapped ? sA : [mix(sA[0], sB[0], slide), mix(sA[1], sB[1], slide)]
    const sx = mode === "turn" ? from[0] : S[0]
    const sy = mode === "turn" ? from[1] : S[1]
    const cA = four(a.colors)
    const cB = four(mode === "turn" ? b.colors : a.colors)
    const flat = (v: number[][]) => new Float32Array(v.flat())

    const shared = (p: NonNullable<typeof page>) => {
      gl.useProgram(p.pr)
      const f = (n: string, v: number) => gl.uniform1f(p.u(n), v)
      gl.uniform2f(p.u("uR"), l.W, l.H)
      f("uDpr", canvas.width / l.W)
      f("uU", l.U)
      f("uT", clock)
      f("uRise", rise)
      f("uSky", sky)
      f("uTall", l.tall ? 1 : 0)
      f("uEx", l.ex)
      f("uReach", l.reach)
      f("uTopX", l.topX)
      f("uTravel", sy + l.U * 0.1)
      f("uTurn", turn)
      gl.uniform2f(p.u("uS"), sx, sy)
      gl.uniform4f(p.u("uPic"), l.pic[0], l.pic[1], l.pic[2], l.pic[3])
      gl.uniform4fv(p.u("uB[0]"), flat(smokeBars(l, sx, sy, clock, rise)))
      gl.uniform4fv(p.u("uH[0]"), flat(smokeSlits(l, sx, sy, clock, rise)))
      const sl = skyline(l, clock)
      gl.uniform1fv(p.u("uL[0]"), new Float32Array(l.tall ? sl : sl))
      gl.uniform3fv(p.u("uA[0]"), new Float32Array(cA))
      gl.uniform3fv(p.u("uN[0]"), new Float32Array(cB))
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.disable(gl.BLEND)
    shared(page)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, tex[cur])
    gl.uniform1i(page.u("uTex"), 0)
    gl.uniform4f(page.u("uImg"), q[0], q[1], q[2], q[3])
    gl.uniform3f(page.u("uEye"), a.eye ? a.eye[0] : 0, a.eye ? a.eye[1] : 0, a.eye ? a.eye[2] : 0)
    gl.uniform1f(page.u("uLit"), lit)
    gl.uniform1f(page.u("uGlow"), glow)
    gl.uniform1f(page.u("uCover"), cov)
    gl.uniform4fv(page.u("uK[0]"), flat(smokeBars(l, sx, sy, clock, rise, true)))
    gl.uniform4fv(page.u("uC[0]"), flat(swapped ? liftBars(l, clamp(cov * 1.1, 0, 1), 5) : coverBars(l, sx, sy, clock, clamp(cov * 1.12, 0, 1), 5)))
    gl.uniform4fv(page.u("uD[0]"), flat(swapped ? liftBars(l, clamp(cov * 1.1 - 0.1, 0, 1), 5) : coverBars(l, sx, sy, clock, clamp(cov * 1.12 - 0.12, 0, 1), 60)))
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    const ap = gl.getAttribLocation(page.pr, "p")
    gl.enableVertexAttribArray(ap)
    gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.disableVertexAttribArray(ap)

    if (out < 1.25 && inn > 0) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      shared(ink)
      gl.uniform1f(ink.u("uIn"), inn)
      gl.uniform1f(ink.u("uOut"), out)
      const col = stories[written].colors
      gl.uniform3fv(ink.u("uInk"), new Float32Array(rgb(col.ink)))
      gl.uniform3fv(ink.u("uGlowInk"), new Float32Array(rgb(col.glow)))
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh)
      const spec: [string, number, number][] = [
        ["aP", 2, 0],
        ["aN", 2, 2],
        ["aS", 4, 4],
        ["aE", 3, 8],
      ]
      const locs = spec.map(([n, size, off]) => {
        const loc = gl.getAttribLocation(ink.pr, n)
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, off * 4)
        return loc
      })
      gl.drawArrays(gl.TRIANGLES, 0, count)
      locs.forEach((v) => gl.disableVertexAttribArray(v))
    }
  }

  /** Slow machines get fewer pixels first; without a graphics card the finished spread is shown instead. */
  const steady = (ms: number) => {
    if (still || ms > 2500) return
    // one hitch is not a slow machine: only a run of slow frames counts
    crawl = ms > 110 ? crawl + 1 : 0
    seen++
    if (ms > 38) late++
    if (crawl >= 6) {
      still = true
      sharp = 1
      if (mode === "turn" && !swapped) {
        cur = tex[next] ? next : cur
        written = next
        hooks.arrive(next)
      }
      mode = "rest"
      hooks.quiet(false)
      fit()
      drain()
    } else if (seen >= 40) {
      if (late > 28 && sharp > 0.55) {
        sharp *= 0.75
        fit()
      }
      seen = late = 0
    }
  }

  const frame = (now: number) => {
    raf = 0
    if (dead) return
    if (tex[cur] && last && mode !== "wait") steady(now - last)
    const dt = clamp((now - last) / 1000, 0, 0.05)
    last = now
    clock += still ? 0 : dt
    if (tex[cur]) {
      if (mode === "wait") {
        mode = "intro"
        at = 0
      } else if (mode === "intro") {
        at += dt
        if (at > 2.1 && !told) {
          told = true
          hooks.quiet(false)
        }
        if (at > 2.8) drain()
        if (at > 4.6) mode = "rest"
      } else if (mode === "turn") {
        // hold the cover shut until the next picture has arrived
        if (swapped || at < 0.78 || tex[next] || bad[next]) at += dt
        if (!swapped && at >= 0.78) {
          swapped = true
          if (tex[next]) cur = next
          write(next)
          hooks.arrive(next)
        }
        if (swapped && at > 2.3 && !told) {
          told = true
          hooks.quiet(false)
        }
        if (at > 3.2) drain()
        if (at > 4.6) mode = "rest"
      }
      draw()
    }
    if (on && !still && !raf) raf = requestAnimationFrame(frame)
  }
  const kick = () => {
    if (!raf && on && !dead) {
      last = performance.now()
      seen = late = crawl = 0
      raf = requestAnimationFrame(frame)
    }
  }
  const drain = () => {
    if (queued < 0) return
    const q = queued
    queued = -1
    go(q)
  }
  const go = (to: number) => {
    // a press that comes too early waits its turn; the last one wins
    if (mode === "wait" || (mode === "intro" && at < 2.8)) {
      queued = to === cur ? -1 : to
      return
    }
    if (to === (mode === "turn" ? next : cur)) {
      queued = -1
      return
    }
    if (still) {
      load(to)
      if (!tex[to]) {
        window.setTimeout(() => !dead && !bad[to] && go(to), 120)
        return
      }
      cur = next = to
      write(to)
      hooks.arrive(to)
      kick()
      return
    }
    if (mode === "turn" && at < 3.2) {
      queued = to
      return
    }
    load(to)
    next = to
    at = 0
    swapped = false
    told = false
    mode = "turn"
    hooks.quiet(true)
    kick()
  }

  const ro = new ResizeObserver(fit)
  ro.observe(root)
  const io = new IntersectionObserver((e) => {
    on = e[e.length - 1].isIntersecting
    kick()
  })
  io.observe(root)
  const lost = (e: Event) => {
    e.preventDefault()
    hooks.fail()
  }
  canvas.addEventListener("webglcontextlost", lost)
  if (mode === "rest") hooks.quiet(false)
  load(cur)
  fit()

  return {
    go,
    stop: () => {
      dead = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      canvas.removeEventListener("webglcontextlost", lost)
      tex.forEach((t) => t && gl.deleteTexture(t))
      gl.deleteBuffer(quad)
      gl.deleteBuffer(mesh)
      gl.deleteProgram(page.pr)
      gl.deleteProgram(ink.pr)
    },
  }
}

/** The finished spread as plain SVG, for browsers without WebGL. */
function StillSmoke({ l, story, id }: { l: SmokeLayout; story: SmokeStory; id: string }) {
  const s = onPage(l, story.source[0], story.source[1], story.source[0])
  const c = story.colors
  const line = skyline(l, 8)
  const step = l.reach / (Q - 1)
  const dir = l.tall ? -1 : 1
  const x0 = l.tall ? l.ex + l.reach : l.ex - l.reach
  let sky = "M" + x0 + " 0V" + line[0]
  for (let i = 1; i < Q; i++) {
    const a = x0 + dir * step * (i - 1)
    const b = x0 + dir * step * i
    sky += "C" + (a + b) / 2 + " " + line[i - 1] + " " + (a + b) / 2 + " " + line[i] + " " + b + " " + line[i]
  }
  sky += l.tall ? "H0V0Z" : "h" + l.U * 0.06 + "V0Z"
  const f = (v: number) => v.toFixed(1)
  const bars = smokeBars(l, s[0], s[1], 8, 1)
    .filter((b) => b[3] > 1)
    .map((b): Bar => [b[0], b[1], b[2], Math.max(b[3], ((s[1] + l.U * 0.1) / N) * 0.53)])
  const strokes = writeHeadline(story.headline, l).filter((k) => !k.tail)
  const pen = strokes.map((k) => "M" + k.pts.map((p) => f(p[0]) + " " + f(p[1])).join("L")).join("")
  const wide = strokes.length ? strokes[0].w * 1.8 : 0
  let wisp = ""
  for (let i = 0; i <= 12; i++) wisp += (i ? "L" : "M") + f(columnX(l, s[0], i / 30, 8)) + " " + f(s[1] - (i / 30) * (s[1] + l.U * 0.1))
  return (
    <svg className="shh-svg" viewBox={"0 0 " + l.W + " " + l.H} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={id + "c"}>
          <path d={sky} />
        </clipPath>
        <linearGradient id={id + "v"} gradientUnits="userSpaceOnUse" x1="0" y1={s[1]} x2="0" y2="0">
          <stop offset="0.1" stopColor={c.light} />
          <stop offset="0.74" stopColor={c.heat} />
        </linearGradient>
        <linearGradient id={id + "h"} gradientUnits="userSpaceOnUse" x1={l.ex} y1="0" x2={l.tall ? l.ex + l.reach : 0} y2="0">
          <stop offset="0" stopColor={c.heat} />
          <stop offset="0.45" stopColor={c.dusk} />
          <stop offset="0.85" stopColor={c.sky} />
        </linearGradient>
      </defs>
      <path d={sky} fill={"url(#" + id + "h)"} />
      <path d={wisp} fill="none" stroke={"url(#" + id + "v)"} strokeWidth={l.U * 0.03} strokeLinecap="round" />
      {bars.map((b, i) => (
        <rect key={i} x={b[0] - b[3]} y={b[2] - b[3]} width={b[1] - b[0] + b[3] * 2} height={b[3] * 2} rx={b[3]} fill={"url(#" + id + "v)"} />
      ))}
      <path d={pen} fill="none" stroke={c.ink} strokeWidth={wide} strokeLinecap="round" strokeLinejoin="round" />
      <g clipPath={"url(#" + id + "c)"}>
        <path d={pen} fill="none" stroke={c.glow} strokeWidth={wide} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

export default function SmokeHeadlineHero({
  stories = STORIES,
  nextLabel = "Next story",
  intro = true,
  autoplay = 14000,
  onChange,
  height = "100svh",
  className,
  style,
}: SmokeHeadlineHeroProps) {
  const root = React.useRef(null as HTMLElement | null)
  const canvas = React.useRef(null as HTMLCanvasElement | null)
  const engine = React.useRef(null as Engine | null)
  const target = React.useRef(0)
  const taken = React.useRef(false)
  const hold = React.useRef(false)
  const down = React.useRef(null as [number, number] | null)
  const changed = React.useRef(onChange)
  changed.current = onChange
  const [cur, setCur] = React.useState(0)
  const [quiet, setQuiet] = React.useState(intro)
  const [plain, setPlain] = React.useState(false)
  const [box, setBox] = React.useState(null as SmokeLayout | null)
  const id = "shh" + React.useId().replace(/[^a-zA-Z0-9]/g, "")
  const n = stories.length
  const key = stories.map((s) => s.image + s.headline).join("|")

  React.useEffect(() => {
    const el = root.current
    const cv = canvas.current
    if (!el || !cv || !n) return
    const arrive = (i: number) => {
      setCur(i)
      if (changed.current && stories[i]) changed.current(stories[i], i)
    }
    const fail = () => {
      setPlain(true)
      setQuiet(false)
      if (engine.current) engine.current.stop()
      engine.current = null
    }
    target.current = 0
    setCur(0)
    const e = start(el, cv, stories, 0, intro, { quiet: setQuiet, arrive, fail })
    engine.current = e
    if (!e) fail()
    const measure = () => setBox(smokeLayout(el.clientWidth, el.clientHeight))
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
      if (engine.current) engine.current.stop()
      engine.current = null
    }
    // the stories are compared by content, so an inline array does not restart the scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, intro])

  const turn = React.useCallback(
    (by: number, mine = true) => {
      if (n < 2) return
      if (mine) taken.current = true
      target.current = (((target.current + by) % n) + n) % n
      if (engine.current) engine.current.go(target.current)
      else {
        setCur(target.current)
        if (changed.current) changed.current(stories[target.current], target.current)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [n, key],
  )

  React.useEffect(() => {
    if (!autoplay || n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const t = window.setTimeout(function tick() {
      const el = root.current
      if (!el || taken.current) return
      if (hold.current || document.hidden || el.contains(document.activeElement)) again = window.setTimeout(tick, 1500)
      else turn(1, false)
    }, autoplay)
    let again = 0
    return () => {
      window.clearTimeout(t)
      window.clearTimeout(again)
    }
  }, [autoplay, cur, n, turn])

  const story = stories[cur] || stories[0]
  if (!story) return null
  // the plain picture sits exactly where the canvas draws it
  const place = box && onPage(box, 0, 0, story.source[0])
  const shot = box && place && [place[0] - box.pic[0], place[1] - box.pic[1], place[2], place[3]]

  return (
    <section
      ref={root}
      className={"shh-root" + (className ? " " + className : "")}
      style={{ height, ...style }}
      aria-roledescription="storybook"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") turn(1)
        else if (e.key === "ArrowLeft") turn(-1)
      }}
      onPointerDown={(e) => {
        down.current = e.pointerType === "mouse" ? null : [e.clientX, e.clientY]
      }}
      onPointerUp={(e) => {
        const d = down.current
        down.current = null
        if (d && Math.abs(e.clientX - d[0]) > 48 && Math.abs(e.clientX - d[0]) > Math.abs(e.clientY - d[1]) * 1.5) turn(e.clientX < d[0] ? 1 : -1)
      }}
    >
      <style>{CSS}</style>
      <div className="shh-in" data-quiet={quiet} style={{ ["--shh-ink" as string]: story.colors.ink }}>
        <div className="shh-pic" onClick={() => turn(1)}>
          <img className={intro && !plain ? "shh-wake" : undefined} src={story.image} alt={story.alt} width={1122} height={1402} draggable={false} decoding="async" style={shot ? { maxWidth: "none", left: shot[0], top: shot[1], width: shot[2], height: shot[3] } : { maxWidth: "none" }} />
        </div>
        {plain ? box && <StillSmoke l={box} story={story} id={id} /> : <canvas ref={canvas} className="shh-gl" aria-hidden="true" style={{ opacity: 0 }} />}
        <h1
          className="shh-h1"
          style={box ? { left: box.head[0], top: box.head[1], width: box.head[2], height: box.head[3] } : { left: 0, top: 0, width: 1, height: 1 }}
        >
          {story.headline.split("\n").join(" ")}
        </h1>
        <div
          className="shh-copy"
          onPointerEnter={(e) => {
            hold.current = e.pointerType === "mouse"
          }}
          onPointerLeave={() => {
            hold.current = false
          }}
        >
          <p className="shh-text" lang="en">
            {story.text}
          </p>
          <div className="shh-foot">
            <span className="shh-label">{story.label}</span>
            {n > 1 ? (
              <button type="button" className="shh-next" onClick={() => turn(1)}>
                {nextLabel}
                <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path pathLength={1} d="M1 5C14 1 24 1 36 4S62 8 76 4 92 2 99 4" />
                </svg>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
