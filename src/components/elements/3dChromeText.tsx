'use client'

/**
 * 3D Chrome Text: a word carved in 3D sunset chrome with three.js. Each letter is a solid ray-marched from its glyph's
 * distance field, with a gradient face, dark sides, a glowing bevel, a sky reflection, a sun glint and a sweeping shine.
 * Letters rise in one by one, bob and sway, lift and glow under the pointer, and a click knocks one into a spin; the
 * view turns with the pointer. Fills its container's width at the word's own aspect ratio; falls back to flat gradient
 * text without WebGL, and honours reduced motion.
 *
 * Dependencies: react, three.
 *
 * Usage: <ChromeText text="Heatwave" font={{ fontFamily: 'Bungee' }} />
 */

import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { ComponentProps } from 'react'

// Third-party Imports
import {
  Box3,
  BoxGeometry,
  DataTexture,
  Euler,
  Group,
  LinearFilter,
  LinearSRGBColorSpace,
  MathUtils,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Ray,
  Raycaster,
  RedFormat,
  Scene,
  ShaderMaterial,
  Spherical,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderer
} from 'three'
import type { Intersection } from 'three'

type ClassValue = string | false | null | undefined

/** Joins class names, skipping empty ones */
const cn = (...classes: ClassValue[]) => classes.filter(Boolean).join(' ')

/** How the letters come in: up out of the bottom edge one after another, or there from the start */
export type ChromeTextEntrance = 'rise' | 'none'

/** What the pointer does to a letter: lifts and lights it and a click knocks it into a spin, only the lift, or nothing */
export type ChromeTextInteraction = 'knock' | 'hover' | 'none'

/** The face the letters are carved from. The component does not load fonts: add the font to your app. */
export interface ChromeTextFont {
  /** CSS font family name. Empty carves the inherited font. */
  fontFamily?: string
  /** CSS font weight. Default 400. */
  fontWeight?: number
}

/** Props for ChromeText. It fills its container's width, at the word's own aspect ratio. */
export interface ChromeTextProps extends Omit< ComponentProps< 'div'>, 'children'> {
  /** The top of each letter's face. Default `#ffeab0`. */
  faceTopColor?: string

  /** The middle of each letter's face. Default `#ffa53d`. */
  faceMidColor?: string

  /** The foot of each letter's face. Default `#ff3a6e`. */
  faceBottomColor?: string

  /** The extruded sides, darker toward the foot. Default `#4a1260`. */
  sideColor?: string

  /** The light along the bevels, which also blooms on a hovered letter. Default `#ffe08a`. */
  edgeColor?: string

  /** The sky the chrome reflects, brightest at its horizon and deepening to dusk overhead. Default `#ff6b52`. */
  reflectionColor?: string

  /** How strongly the chrome reflects it, × (0 = none; up tints the whole word). Default `1`. */
  reflection?: number

  /** The sun's hot spot that glints off the letters' tops. Default `#ffdba8`. */
  glintColor?: string

  /** The band of light that sweeps across the word. Default `#fff2e6`. */
  shineColor?: string

  /** The word, on one line; screen readers read it too. Default `''`. */
  text?: string

  /** The display face the letters are carved from. Default: inherited font, weight 400. */
  font?: ChromeTextFont

  /** Sets the word in capitals. Default `true`. */
  uppercase?: boolean

  /** How thick the letters are, as a share of their height. Default `0.36`. */
  depth?: number

  /** How rounded their edges are, as a share of their height. Default `0.033`. */
  bevel?: number

  /** The gap between letters, as a share of their height. Default `0.06`. */
  tracking?: number

  /** How far the word bends back at its ends, × (0 = straight). Default `1`. */
  curve?: number

  /** How much each letter leans its own way, × (0 = all upright). Default `1`. */
  tilt?: number

  /** How the letters come in. Default `'rise'`. */
  entrance?: ChromeTextEntrance

  /** Seconds each letter takes to rise. Default `0.95`. */
  riseDuration?: number

  /** Seconds between one letter starting to rise and the next. Default `0.11`. */
  stagger?: number

  /** How much the letters bob and sway at rest, × (0 = still). Default `1`. */
  float?: number

  /** Seconds between the shines that sweep across the word. Default `6.5`. */
  shineEvery?: number

  /** How bright the shine is, × (0 = no shine). Default `1`. */
  shineStrength?: number

  /** What the pointer does to a letter. Default `'knock'`. */
  interaction?: ChromeTextInteraction

  /** How far the view turns with the pointer, in degrees (0 = fixed). Default `7`. */
  lookAngle?: number

  /** Seconds the view takes to follow the pointer; up = a heavier camera. Default `0.9`. */
  follow?: number

  /** Forces reduced motion on (`true`) or off (`false`). Default: follows `prefers-reduced-motion`. */
  reducedMotion?: boolean
}

type SettingsType = Required< Omit< ChromeTextProps, keyof ComponentProps< 'div'> | 'reducedMotion'>>

// One letter as a signed distance field, and its box in world units
type GlyphField = {
  data: Uint8Array
  columns: number
  rows: number
  width: number
  height: number
  spread: number
  texel: number

  // The ink's height, and how far its middle sits above the baseline, in world units
  inkHeight: number
  center: number
}

type Letter = {
  mesh: Mesh< BoxGeometry, ShaderMaterial>
  field: GlyphField
  bounds: Box3
  ink: number
  rest: Vector3
  restYaw: number

  // The letter's own lean, in radians
  lean: number
  order: number
  hover: number
  glow: number
  jump: number
}

const DEFAULT_FONT: ChromeTextFont = { fontWeight: 400 }

// Canvas resolution cap
const MAX_PIXEL_RATIO = 1.5

// The letters' height in world units; depth, bevel and tracking are shares of it
const LETTER_HEIGHT = 3.6
const SPACE = 0.32

/**
 * The scene the title was designed in: a low camera across a bay looking up at it, through a 16:9 window. The
 * component keeps that camera and crops the window down to the word, so the letters keep their perspective (the
 * curve, the undersides showing) at any size
 */
const VIEW_WIDTH = 1600
const VIEW_HEIGHT = 900
const FOV = 36
const EYE = new Vector3(0, 2.1, 16)
const TARGET = new Vector3(0, 6, -14)
const TITLE_Y = 10.4
const TITLE_Z = -12

// Room around the word, as shares of its projected size: the sides, above it, and below it where letters rise from
const PAD_X = 0.035
const PAD_TOP = 0.06
const PAD_BOTTOM = 0.1

// Motion, in world units and seconds: the first letter's start, the hover lift, the knock's lift and spin, the bob
const FIRST_DELAY = 0.15
const HOVER_LIFT = 0.35
const KNOCK_LIFT = 2.2
const KNOCK_TIME = 1.1
const BOB = 0.14

// The glyphs are drawn at this size to build their fields, with this much room for the field around the ink
const FONT_PX = 220
const SPREAD_PX = 22
const INF = 1e20

// How long the first carve waits for the page to declare the font, and for it to load, ms
const FONT_DECLARE_WAIT = 1000
const FONT_LOAD_WAIT = 3000

const VERTEX = /* glsl */ `
  varying vec3 vLocal;

  void main() {
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/**
 * One letter as a solid: its glyph's distance field extruded through the box and rounded at the edges, found by
 * marching the view ray through the box. The face carries a sunset chrome (the sky reflected in it), the sides go
 * dark, the bevel catches a hot edge, the sun behind glints off the top, and a shine sweeps across now and then. It
 * writes its real depth, so letters in front cover the ones behind
 */
const FRAGMENT = /* glsl */ `
  // three only declares these for the vertex stage; naming them here shares the same values
  uniform mat4 modelMatrix;
  uniform mat4 projectionMatrix;
  uniform sampler2D tField;
  uniform vec3 uBox;
  uniform float uSpread;
  uniform float uHalfDepth;
  uniform float uBevel;
  uniform float uTexel;
  uniform mat4 uInverseModel;
  uniform vec3 uFaceTop;
  uniform vec3 uFaceMid;
  uniform vec3 uFaceBottom;
  uniform vec3 uSide;
  uniform vec3 uEdge;
  uniform vec3 uSky;
  uniform float uReflection;
  uniform vec3 uGlint;
  uniform vec3 uShineColor;
  uniform float uShineStrength;
  uniform float uShine;
  uniform float uGlow;
  varying vec3 vLocal;

  float field(vec2 p) {
    vec2 uv = p / (uBox.xy * 2.0) + 0.5;
    return (texture2D(tField, uv).r - 0.5) * 2.0 * uSpread;
  }

  float solid(vec3 p) {
    vec2 w = vec2(field(p.xy) + uBevel, abs(p.z) - (uHalfDepth - uBevel));
    return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - uBevel;
  }

  // Sampled across a texel and a half, so the field's bilinear facets don't show as steps on the walls
  vec3 normalAt(vec3 p) {
    vec2 e = vec2(1.0, -1.0) * uTexel * 1.6;
    vec3 g = e.xyy * solid(p + e.xyy) + e.yyx * solid(p + e.yyx) + e.yxy * solid(p + e.yxy) + e.xxx * solid(p + e.xxx);
    return g / max(length(g), 1e-6);
  }

  vec3 sky(vec3 dir) {
    float up = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 top = mix(uSky, vec3(0.1, 0.05, 0.25), 0.7);
    vec3 col = mix(uSky, top, smoothstep(0.45, 0.95, up));
    return mix(uSky * 0.9, col, smoothstep(0.2, 0.5, up));
  }

  void main() {
    vec3 origin = (uInverseModel * vec4(cameraPosition, 1.0)).xyz;
    vec3 ray = normalize(vLocal - origin);
    vec3 p = vLocal;
    bool hit = false;

    for (int i = 0; i < 80; i++) {
      float d = solid(p);
      if (d < 0.003) { hit = true; break; }
      p += ray * max(d * 0.9, 0.006);
      if (any(greaterThan(abs(p), uBox + 0.02))) break;
    }

    if (!hit) discard;

    vec3 n = normalAt(p);
    vec3 world = (modelMatrix * vec4(p, 1.0)).xyz;
    vec3 nw = normalize(mat3(modelMatrix) * n);
    vec3 view = normalize(cameraPosition - world);
    float facing = smoothstep(0.55, 0.92, n.z);
    float height = clamp(p.y / uBox.y * 0.5 + 0.5, 0.0, 1.0);

    vec3 face = mix(uFaceBottom, uFaceMid, smoothstep(0.0, 0.55, height));
    face = mix(face, uFaceTop, smoothstep(0.5, 0.95, height));
    vec3 side = uSide * (0.45 + 0.55 * height);
    vec3 base = mix(side, face, facing);

    vec3 key = normalize(vec3(-0.45, 0.55, 0.7));
    float diffuse = max(dot(nw, key), 0.0);
    vec3 reflected = reflect(-view, nw);
    float fresnel = pow(clamp(1.0 - dot(nw, view), 0.0, 1.0), 3.0);
    float glint = pow(clamp(dot(reflected, normalize(vec3(0.15, 0.25, -1.0))), 0.0, 1.0), 28.0);
    float bevel = smoothstep(0.15, 0.55, abs(n.z)) * (1.0 - smoothstep(0.7, 0.96, abs(n.z)));

    // Faces stay under white so only the bevels, glints and the shine bloom
    vec3 col = base * (0.5 + 0.48 * diffuse);
    // At strength 1 the sky shows on the edges and undersides; stronger, it washes over the faces too
    col += sky(reflected) * (0.06 + fresnel * 0.42) * mix(0.5, 1.0, facing) * uReflection;
    col = mix(col, col * 0.55 + sky(reflected) * 0.6, clamp((uReflection - 1.0) * 0.3, 0.0, 0.6) * facing);
    col += uGlint * glint * 1.2;
    col += uEdge * bevel * (0.75 + uGlow);
    float sweep = (world.x * 0.07 + world.y * 0.09 - uShine) * 7.0;
    col += uShineColor * exp(-sweep * sweep) * facing * 0.75 * uShineStrength;
    col += uEdge * uGlow * 0.3 * (fresnel + facing * 0.3);

    // The section's grade: a slight warm lift
    col = pow(max(col, 0.0), vec3(0.96)) * 1.04;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);

    vec4 clip = projectionMatrix * viewMatrix * vec4(world, 1.0);
    gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  }
`

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const subscribeReducedMotion = (onChange: () => void) => {
  const list = window.matchMedia(REDUCED_MOTION)

  list.addEventListener('change', onChange)

  return () => list.removeEventListener('change', onChange)
}

const getReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches

// False on the server and during hydration, so the markup always matches
const getServerReducedMotion = () => false

const easeOutBack = (p: number) => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2)
const clamp01 = (p: number) => Math.min(1, Math.max(0, p))

// The highest an easeOutBack rise overshoots its rest, as a share of the distance
const OVERSHOOT = 0.072

// Hands the main thread back between letters: carving a field is the heaviest part of the setup
const nextTask = () => new Promise< void>(resolve => window.setTimeout(resolve, 0))

// Felzenszwalb's exact distance transform along one line: squared distance to the nearest zero
const transform1d = (f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) => {
  let k = 0

  v[0] = 0
  z[0] = -INF
  z[1] = INF

  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])

    while (s <= z[k]) {
      k--
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }

    k++
    v[k] = q
    z[k] = s
    z[k + 1] = INF
  }

  k = 0

  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]
  }
}

// Squared distance from every pixel to the nearest pixel where `isTarget` holds
const distanceTo = (mask: Uint8Array, width: number, height: number, isTarget: (value: number) => boolean) => {
  const grid = new Float64Array(width * height)
  const size = Math.max(width, height)
  const f = new Float64Array(size)
  const d = new Float64Array(size)
  const v = new Int32Array(size)
  const z = new Float64Array(size + 1)

  for (let i = 0; i < grid.length; i++) grid[i] = isTarget(mask[i]) ? 0 : INF

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) f[y] = grid[y * width + x]
    transform1d(f, height, d, v, z)
    for (let y = 0; y < height; y++) grid[y * width + x] = d[y]
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) f[x] = grid[y * width + x]
    transform1d(f, width, d, v, z)
    for (let x = 0; x < width; x++) grid[y * width + x] = d[x]
  }

  return grid
}

/**
 * One letter as a signed distance field: drawn on a canvas, then every pixel learns how far it is from the edge,
 * inside or out. Scaled so the font's cap height stands LETTER_HEIGHT world units tall. Null for a letter with no ink
 */
const glyphField = (context: CanvasRenderingContext2D, char: string, font: string, capHeight: number) => {
  const canvas = context.canvas

  context.font = font

  const metrics = context.measureText(char)
  const inkWidth = Math.ceil(metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight)
  const inkHeight = Math.ceil(metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent)

  if (inkWidth <= 0 || inkHeight <= 0) return null

  const width = inkWidth + SPREAD_PX * 2
  const height = inkHeight + SPREAD_PX * 2

  canvas.width = width
  canvas.height = height
  context.font = font
  context.fillStyle = '#fff'
  context.fillText(char, SPREAD_PX + metrics.actualBoundingBoxLeft, SPREAD_PX + metrics.actualBoundingBoxAscent)

  const pixels = context.getImageData(0, 0, width, height).data
  const mask = new Uint8Array(width * height)

  for (let i = 0; i < mask.length; i++) mask[i] = pixels[i * 4 + 3] > 127 ? 1 : 0

  const toInside = distanceTo(mask, width, height, value => value === 1)
  const toOutside = distanceTo(mask, width, height, value => value === 0)
  const data = new Uint8Array(width * height)

  // Rows are flipped so the texture's v runs bottom to top, as the shader expects
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const signed = Math.sqrt(toInside[i]) - Math.sqrt(toOutside[i])
      const value = Math.min(1, Math.max(0, 0.5 + signed / (SPREAD_PX * 2)))

      data[(height - 1 - y) * width + x] = Math.round(value * 255)
    }
  }

  const scale = LETTER_HEIGHT / capHeight

  return {
    data,
    columns: width,
    rows: height,
    width: width * scale,
    height: height * scale,
    spread: SPREAD_PX * scale,
    texel: scale,
    inkHeight: inkHeight * scale,
    center: (metrics.actualBoundingBoxAscent - inkHeight / 2) * scale
  }
}

// Reads any CSS color through a 1px canvas, as display values
const createColorReader = () => {
  const canvas = document.createElement('canvas')

  canvas.width = 1
  canvas.height = 1

  const context = canvas.getContext('2d', { willReadFrequently: true })

  return (value: string, target: Vector3) => {
    if (!context) return target

    context.clearRect(0, 0, 1, 1)
    context.fillStyle = '#000000'
    context.fillStyle = value
    context.fillRect(0, 0, 1, 1)

    const [r, g, b] = context.getImageData(0, 0, 1, 1).data

    return target.set(r / 255, g / 255, b / 255)
  }
}

const familyOf = (font: ChromeTextFont) => font.fontFamily?.trim() ?? ''

const isFontDeclared = (family: string) =>
  Array.from(document.fonts).some(face => face.family.replace(/['"]/g, '').trim() === family)

function ChromeText({
  faceTopColor = '#ffeab0',
  faceMidColor = '#ffa53d',
  faceBottomColor = '#ff3a6e',
  sideColor = '#4a1260',
  edgeColor = '#ffe08a',
  reflectionColor = '#ff6b52',
  reflection = 1,
  glintColor = '#ffdba8',
  shineColor = '#fff2e6',
  text = '',
  font = DEFAULT_FONT,
  uppercase = true,
  depth = 0.36,
  bevel = 0.033,
  tracking = 0.06,
  curve = 1,
  tilt = 1,
  entrance = 'rise',
  riseDuration = 0.95,
  stagger = 0.11,
  float = 1,
  shineEvery = 6.5,
  shineStrength = 1,
  interaction = 'knock',
  lookAngle = 7,
  follow = 0.9,
  reducedMotion,
  className,
  style,
  ...props
}: ChromeTextProps) {
  // Refs
  const rootRef = useRef< HTMLDivElement>(null)
  const canvasRef = useRef< HTMLCanvasElement>(null)
  const fallbackRef = useRef< HTMLSpanElement>(null)
  const settingsRef = useRef< SettingsType | null>(null)
  const updateRef = useRef< (() => void) | null>(null)

  // Hooks
  const prefersReduced = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion)
  const reduce = reducedMotion ?? prefersReduced

  useEffect(() => {
    settingsRef.current = {
      faceTopColor,
      faceMidColor,
      faceBottomColor,
      sideColor,
      edgeColor,
      reflectionColor,
      reflection,
      glintColor,
      shineColor,
      text,
      font,
      uppercase,
      depth,
      bevel,
      tracking,
      curve,
      tilt,
      entrance,
      riseDuration,
      stagger,
      float,
      shineEvery,
      shineStrength,
      interaction,
      lookAngle,
      follow
    }
    updateRef.current?.()
  }, [
    faceTopColor,
    faceMidColor,
    faceBottomColor,
    sideColor,
    edgeColor,
    reflectionColor,
    reflection,
    glintColor,
    shineColor,
    text,
    font,
    uppercase,
    depth,
    bevel,
    tracking,
    curve,
    tilt,
    entrance,
    riseDuration,
    stagger,
    float,
    shineEvery,
    shineStrength,
    interaction,
    lookAngle,
    follow
  ])

  useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current

    if (!root || !canvas || !settingsRef.current) return

    let renderer: WebGLRenderer | null = null

    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true })
    } catch {
      renderer = null
    }

    // No WebGL: the word stays in the flat gradient text under the canvas
    if (!renderer) {
      if (fallbackRef.current) fallbackRef.current.hidden = false

      return
    }

    const gl = renderer
    const readColor = createColorReader()
    const carver = document.createElement('canvas').getContext('2d', { willReadFrequently: true })

    gl.outputColorSpace = LinearSRGBColorSpace
    gl.setClearColor(0x000000, 0)

    const scene = new Scene()
    const camera = new PerspectiveCamera(FOV, VIEW_WIDTH / VIEW_HEIGHT, 0.1, 200)
    const title = new Group()

    title.position.set(0, TITLE_Y, TITLE_Z)
    scene.add(title)

    // Shared by every letter, so one change reaches them all
    const colors = {
      uFaceTop: { value: new Vector3() },
      uFaceMid: { value: new Vector3() },
      uFaceBottom: { value: new Vector3() },
      uSide: { value: new Vector3() },
      uEdge: { value: new Vector3() },
      uSky: { value: new Vector3() },
      uReflection: { value: 1 },
      uGlint: { value: new Vector3() },
      uShineColor: { value: new Vector3() },
      uShineStrength: { value: 1 }
    }

    const shine = { value: -9 }

    let letters: Letter[] = []
    let meshes: Mesh[] = []
    let riseDepth = 30
    let time = 0
    let generation = 0
    let builtKey = ''
    let fontMissing = false
    let isBuilt = false
    let isNear = false
    let isVisible = false
    let isDisposed = false
    let frameId = 0
    let last = 0
    let dirty = 60
    let rebuildTimer = 0
    let hovered: Letter | null = null
    let entranceKey = ''

    // The pointer's look (-1..1 each way) and the view easing after it
    const lookTarget = new Vector2()
    const look = new Vector2()

    // Scratch, so the frame and the pointer never allocate
    const offset = new Vector3()
    const spherical = new Spherical()
    const inverse = new Matrix4()
    const matrix = new Matrix4()
    const quaternion = new Quaternion()
    const euler = new Euler()
    const corner = new Vector3()
    const unit = new Vector3(1, 1, 1)
    const ndc = new Vector2()
    const raycaster = new Raycaster()
    const localRay = new Ray()
    const entry = new Vector3()
    const probe = new Vector3()
    const hits: Intersection[] = []

    const pushColors = () => {
      const settings = settingsRef.current

      if (!settings) return

      readColor(settings.faceTopColor, colors.uFaceTop.value)
      readColor(settings.faceMidColor, colors.uFaceMid.value)
      readColor(settings.faceBottomColor, colors.uFaceBottom.value)
      readColor(settings.sideColor, colors.uSide.value)
      readColor(settings.edgeColor, colors.uEdge.value)
      readColor(settings.reflectionColor, colors.uSky.value)
      colors.uReflection.value = Math.max(0, settings.reflection)
      readColor(settings.glintColor, colors.uGlint.value)
      readColor(settings.shineColor, colors.uShineColor.value)
      colors.uShineStrength.value = Math.max(0, settings.shineStrength)
    }

    const shapeKey = (settings: SettingsType) =>
      [
        settings.text,
        settings.uppercase,
        familyOf(settings.font),
        settings.font.fontWeight ?? DEFAULT_FONT.fontWeight,
        settings.depth,
        settings.bevel,
        settings.tracking,
        settings.curve,
        settings.tilt
      ].join('|')

    const timingKey = (settings: SettingsType) => [settings.entrance, settings.riseDuration, settings.stagger].join('|')

    const disposeLetters = (list: Letter[]) => {
      for (const letter of list) {
        title.remove(letter.mesh)
        letter.mesh.geometry.dispose()
        letter.mesh.material.uniforms.tField.value.dispose()
        letter.mesh.material.dispose()
      }
    }

    /**
     * Frames the word: the camera at rest projects every letter's box, and the window is cropped to them with room at
     * the sides and below. The canvas reaches above the component by the height a letter can jump, so a knocked or
     * overshooting letter is never cut off, while the bottom edge stays where the letters rise from
     */
    const frameTitle = () => {
      camera.clearViewOffset()
      camera.position.copy(EYE)
      camera.lookAt(TARGET)
      camera.updateMatrixWorld()
      title.updateMatrix()

      let left = Infinity
      let right = -Infinity
      let top = Infinity
      let bottom = -Infinity
      let raised = Infinity
      const lift = KNOCK_LIFT + HOVER_LIFT + BOB * 2 + OVERSHOOT * riseDepth

      for (const letter of letters) {
        const box = letter.bounds.max

        quaternion.setFromEuler(euler.set(0, letter.restYaw, letter.lean))
        matrix.compose(letter.rest, quaternion, unit).premultiply(title.matrix)

        for (let i = 0; i < 16; i++) {
          const x = (i & 1 ? 1 : -1) * letter.ink * 0.5
          const y = (i & 2 ? 1 : -1) * letter.field.inkHeight * 0.5 + (i & 8 ? lift : 0)

          corner
            .set(x, y, (i & 4 ? 1 : -1) * box.z)
            .applyMatrix4(matrix)
            .project(camera)

          const px = ((corner.x + 1) / 2) * VIEW_WIDTH
          const py = ((1 - corner.y) / 2) * VIEW_HEIGHT

          if (i & 8) {
            raised = Math.min(raised, py)
          } else {
            left = Math.min(left, px)
            right = Math.max(right, px)
            top = Math.min(top, py)
            bottom = Math.max(bottom, py)
          }
        }
      }

      if (!letters.length) return

      const width = right - left
      const height = bottom - top
      const cropLeft = left - width * PAD_X
      const cropWidth = width * (1 + PAD_X * 2)
      const cropTop = top - height * PAD_TOP
      const cropHeight = height * (1 + PAD_TOP + PAD_BOTTOM)
      const head = Math.max(0, cropTop - raised + height * 0.04)

      camera.setViewOffset(VIEW_WIDTH, VIEW_HEIGHT, cropLeft, cropTop - head, cropWidth, cropHeight + head)
      root.style.aspectRatio = `${cropWidth / cropHeight}`
      canvas.style.top = `${(-head / cropHeight) * 100}%`
      canvas.style.height = `${((cropHeight + head) / cropHeight) * 100}%`
      resize()
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()

      gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
      gl.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false)
      dirty = 60
    }

    // Carves the word letter by letter, then swaps it in for the old one and frames it
    const build = async () => {
      const settings = settingsRef.current

      if (!settings || !carver || isDisposed) return

      const id = ++generation
      const family = familyOf(settings.font)
      const weight = settings.font.fontWeight ?? DEFAULT_FONT.fontWeight
      // Without a family the letters are carved from the font the component inherits
      const fallback = getComputedStyle(root).fontFamily || 'sans-serif'
      const cssFont = family
        ? `${weight} ${FONT_PX}px "${family}", "Arial Black", sans-serif`
        : `${weight} ${FONT_PX}px ${fallback}`
      const from = performance.now()

      if (family) {
        // A reload declares the font a moment after the first paint; until then the word would be cut in the fallback
        while (!isBuilt && !isFontDeclared(family) && performance.now() - from < FONT_DECLARE_WAIT) {
          await new Promise(resolve => window.setTimeout(resolve, 100))
        }

        await Promise.race([
          document.fonts.load(`${weight} ${FONT_PX}px "${family}"`),
          new Promise(resolve => window.setTimeout(resolve, FONT_LOAD_WAIT))
        ]).catch(() => undefined)
      }

      if (id !== generation || isDisposed) return

      fontMissing = !!family && !(isFontDeclared(family) && document.fonts.check(`${weight} ${FONT_PX}px "${family}"`))

      // Every letter is scaled by the same cap height, so their feet and tops line up
      carver.font = cssFont

      const capMetrics = carver.measureText('H')
      const capHeight = Math.max(1, capMetrics.actualBoundingBoxAscent + capMetrics.actualBoundingBoxDescent)
      const thickness = Math.max(0.05, settings.depth) * LETTER_HEIGHT
      const edge = Math.min(Math.max(0.002, settings.bevel) * LETTER_HEIGHT, thickness * 0.45)
      const gap = Math.max(0, settings.tracking) * LETTER_HEIGHT
      const word = (settings.uppercase ? settings.text.toUpperCase() : settings.text).trim()
      const next: Letter[] = []
      let x = 0

      for (const char of Array.from(word)) {
        const field = char.trim() ? glyphField(carver, char, cssFont, capHeight) : null

        if (!field) {
          x += LETTER_HEIGHT * SPACE

          continue
        }

        const texture = new DataTexture(field.data, field.columns, field.rows, RedFormat, UnsignedByteType)

        texture.minFilter = LinearFilter
        texture.magFilter = LinearFilter
        texture.needsUpdate = true

        const half = new Vector3(field.width / 2, field.height / 2, thickness / 2)

        const material = new ShaderMaterial({
          uniforms: {
            tField: { value: texture },
            uBox: { value: half },
            uSpread: { value: field.spread },
            uHalfDepth: { value: thickness / 2 },
            uBevel: { value: edge },
            uTexel: { value: field.texel },
            uInverseModel: { value: new Matrix4() },
            ...colors,
            uShine: shine,
            uGlow: { value: 0 }
          },
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT
        })

        const mesh = new Mesh(new BoxGeometry(field.width, field.height, thickness), material)
        const ink = field.width - field.spread * 2

        mesh.onBeforeRender = () => {
          material.uniforms.uInverseModel.value.copy(mesh.matrixWorld).invert()
        }

        next.push({
          mesh,
          field,
          bounds: new Box3(half.clone().negate(), half),
          ink,

          // Every letter on one baseline, the caps' foot at -LETTER_HEIGHT / 2 (a Q's tail hangs under it)
          rest: new Vector3(x + ink / 2, field.center - LETTER_HEIGHT / 2, 0),
          restYaw: 0,
          lean: (((next.length * 37) % 7) / 7 - 0.5) * 0.06 * Math.max(0, settings.tilt),
          order: next.length,
          hover: 0,
          glow: 0,
          jump: -9
        })
        x += ink + gap
        await nextTask()

        if (id !== generation || isDisposed) {
          disposeLetters(next)

          return
        }
      }

      // Centred, and curved back at the ends like the section's title
      const rowWidth = Math.max(LETTER_HEIGHT, x - gap)
      const bend = Math.max(0, settings.curve)

      for (const letter of next) {
        letter.rest.x -= rowWidth / 2
        letter.rest.z = -Math.pow(letter.rest.x / 10, 2) * 2 * bend
        letter.restYaw = -letter.rest.x * 0.012 * bend
      }

      // The same fit as the section's wide layout: the word spans 62% of the window's width at its depth
      const halfWidth = Math.tan(MathUtils.degToRad(FOV / 2)) * (EYE.z - TITLE_Z) * (VIEW_WIDTH / VIEW_HEIGHT)
      const scale = Math.min(1.25, (0.62 * 2 * halfWidth) / rowWidth)

      // Far enough below that every letter starts out of sight, at the section's speed
      riseDepth = (TITLE_Y + LETTER_HEIGHT * 2.6) / scale

      disposeLetters(letters)
      title.scale.setScalar(scale)

      for (const letter of next) title.add(letter.mesh)

      letters = next
      meshes = next.map(letter => letter.mesh)
      hovered = null
      builtKey = shapeKey(settings)
      isBuilt = true
      frameTitle()
      start()
    }

    const scheduleBuild = (delay: number) => {
      window.clearTimeout(rebuildTimer)
      rebuildTimer = window.setTimeout(() => void build(), delay)
    }

    const update = (dt: number, settings: SettingsType) => {
      // The view turns around its target with the pointer, as the section's camera does
      const lag = 1 / Math.max(0.05, settings.follow)
      const angle = reduce ? 0 : MathUtils.degToRad(settings.lookAngle)

      look.x = MathUtils.damp(look.x, lookTarget.x, lag, dt)
      look.y = MathUtils.damp(look.y, lookTarget.y, lag, dt)
      offset.copy(EYE).sub(TARGET)
      spherical.setFromVector3(offset)
      spherical.theta += angle * look.x
      spherical.phi += angle * 0.5 * look.y
      offset.setFromSpherical(spherical)
      camera.position.copy(TARGET).add(offset)
      camera.lookAt(TARGET)

      const rises = !reduce && settings.entrance === 'rise'
      const sway = reduce ? 0 : Math.max(0, settings.float)

      // Out of the bottom edge one by one; then bob, lift under the pointer, and a knock's hop and spin
      for (let i = 0; i < letters.length; i++) {
        const letter = letters[i]

        const p = rises
          ? clamp01((time - FIRST_DELAY - i * settings.stagger) / Math.max(0.1, settings.riseDuration))
          : 1

        const isHovered = hovered === letter && p >= 1 && settings.interaction !== 'none'
        const jumpAge = time - letter.jump
        const jump = jumpAge < KNOCK_TIME ? Math.sin((jumpAge / KNOCK_TIME) * Math.PI) : 0
        const mesh = letter.mesh

        letter.hover = MathUtils.damp(letter.hover, isHovered ? 1 : 0, 8, dt)
        letter.glow = MathUtils.damp(letter.glow, (isHovered ? 1 : 0) + jump, 6, dt)

        const rise = 1 - easeOutBack(p)
        const bob = Math.sin(time * 1.15 + i * 0.7) * BOB * sway
        const lift = reduce ? 0 : letter.hover * HOVER_LIFT

        mesh.visible = p > 0
        mesh.position.set(
          letter.rest.x,
          letter.rest.y - rise * riseDepth + bob + lift + jump * KNOCK_LIFT,
          letter.rest.z
        )
        mesh.rotation.set(
          0,
          letter.restYaw + (jumpAge < KNOCK_TIME ? (jumpAge / KNOCK_TIME) * Math.PI * 2 : 0),
          letter.lean + Math.sin(time * 0.8 + i) * 0.015 * sway
        )
        mesh.material.uniforms.uGlow.value = letter.glow
      }

      // One quick shine across the word, then a rest
      const every = Math.max(1.6, settings.shineEvery)

      shine.value = reduce ? -9 : ((time % every) / 1.6) * 6 - 4
    }

    const step = (now: number) => {
      frameId = 0

      const settings = settingsRef.current

      if (!isVisible || document.hidden || !settings) return

      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60

      last = now

      // The clock runs once the word is carved, so the entrance plays when it is first seen
      if (isBuilt && !reduce) time += dt

      update(dt, settings)
      gl.render(scene, camera)

      // Reduced motion: the still frame is drawn until hover glows settle, then the loop rests until something changes
      if (reduce && --dirty <= 0) return

      frameId = requestAnimationFrame(step)
    }

    const start = () => {
      dirty = 60

      if (!frameId && isVisible && !document.hidden && !isDisposed) {
        last = 0
        frameId = requestAnimationFrame(step)
      }
    }

    // March the pointer's ray through a letter's box against its field, so only the letter itself is hit
    const isOnLetter = (letter: Letter) => {
      const { field, bounds } = letter
      const half = bounds.max

      inverse.copy(letter.mesh.matrixWorld).invert()
      localRay.copy(raycaster.ray).applyMatrix4(inverse)

      if (!localRay.intersectBox(bounds, entry)) return false

      const reach = half.length() * 2

      for (let i = 0; i < 64; i++) {
        probe
          .copy(localRay.direction)
          .multiplyScalar((i / 63) * reach)
          .add(entry)

        // The entry point lies on the box's surface, so the test allows for rounding there
        if (
          Math.abs(probe.x) > half.x + 1e-3 ||
          Math.abs(probe.y) > half.y + 1e-3 ||
          Math.abs(probe.z) > half.z + 1e-3
        ) {
          break
        }

        const u = probe.x / (half.x * 2) + 0.5
        const v = probe.y / (half.y * 2) + 0.5
        const column = Math.round(u * (field.columns - 1))
        const row = Math.round(v * (field.rows - 1))

        if (field.data[row * field.columns + column] < 128) return true
      }

      return false
    }

    const pick = (event: PointerEvent | MouseEvent) => {
      const rect = canvas.getBoundingClientRect()

      ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      hits.length = 0
      raycaster.intersectObjects(meshes, false, hits)

      for (const hit of hits) {
        const letter = letters.find(item => item.mesh === hit.object)

        if (letter && isOnLetter(letter)) return letter
      }

      return null
    }

    // Tracked on the window, so the view turns as the pointer comes toward the word
    const handlePointerMove = (event: PointerEvent) => {
      const settings = settingsRef.current

      if (!settings) return

      const rect = root.getBoundingClientRect()

      lookTarget.set(
        MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
        MathUtils.clamp(-(event.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height * 1.5, 1), -1, 1)
      )

      const isOver =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top - rect.height &&
        event.clientY <= rect.bottom

      hovered = isOver && settings.interaction !== 'none' && isBuilt ? pick(event) : null
      root.style.cursor = hovered && settings.interaction === 'knock' && !reduce ? 'pointer' : ''
      start()
    }

    const handlePointerLeave = () => {
      lookTarget.set(0, 0)
      hovered = null
      root.style.cursor = ''
      start()
    }

    const handleClick = (event: MouseEvent) => {
      if (reduce || settingsRef.current?.interaction !== 'knock' || !isBuilt) return

      const letter = pick(event)

      if (!letter) return

      letter.jump = time
      start()
    }

    // A font that arrives after the word was carved in the fallback carves it again
    const handleFontsLoaded = () => {
      if (fontMissing && isBuilt) scheduleBuild(0)
    }

    // A new color or timing only needs a frame; a new word, font or shape carves the letters again
    updateRef.current = () => {
      const settings = settingsRef.current

      if (!settings) return

      pushColors()

      if (settings.interaction === 'none') hovered = null

      // A new entrance timing plays the entrance again, so its effect can be seen
      const nextEntrance = timingKey(settings)

      if (nextEntrance !== entranceKey) {
        entranceKey = nextEntrance
        time = 0
      }

      if (isNear && shapeKey(settings) !== builtKey) scheduleBuild(isBuilt ? 150 : 0)

      start()
    }

    // The letters are carved only once the word comes near
    const nearObserver = new IntersectionObserver(
      ([item]) => {
        if (!item.isIntersecting) return

        nearObserver.disconnect()
        isNear = true
        void build()
      },
      { rootMargin: '100% 0px' }
    )

    const onScreen = new IntersectionObserver(([item]) => {
      isVisible = item.isIntersecting
      start()
    })

    const handleVisibility = () => start()

    const resizeObserver = new ResizeObserver(() => {
      resize()
      start()
    })

    entranceKey = timingKey(settingsRef.current)
    pushColors()
    resize()
    nearObserver.observe(root)
    onScreen.observe(canvas)
    resizeObserver.observe(canvas)
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', handlePointerLeave)
    root.addEventListener('click', handleClick)
    document.addEventListener('visibilitychange', handleVisibility)
    document.fonts.addEventListener('loadingdone', handleFontsLoaded)

    return () => {
      isDisposed = true
      generation++
      cancelAnimationFrame(frameId)
      window.clearTimeout(rebuildTimer)
      nearObserver.disconnect()
      onScreen.disconnect()
      resizeObserver.disconnect()
      window.removeEventListener('pointermove', handlePointerMove)
      document.documentElement.removeEventListener('pointerleave', handlePointerLeave)
      root.removeEventListener('click', handleClick)
      document.removeEventListener('visibilitychange', handleVisibility)
      document.fonts.removeEventListener('loadingdone', handleFontsLoaded)
      updateRef.current = null
      disposeLetters(letters)
      gl.dispose()
    }
  }, [reduce])

  const family = familyOf(font)

  return (
    <div
      {...props}
      ref={rootRef}
      data-slot='chrome-text'
      role='img'
      aria-label={text || undefined}
      className={cn('@container relative aspect-[5.6] w-full select-none', className)}
      style={style}
    >
      <span
        ref={fallbackRef}
        hidden
        aria-hidden
        className='absolute inset-0 flex items-center justify-center bg-clip-text text-[13cqw] leading-none whitespace-nowrap text-transparent'
        style={{
          fontFamily: family ? `"${family}", "Arial Black", sans-serif` : undefined,
          fontWeight: font.fontWeight ?? DEFAULT_FONT.fontWeight,
          textTransform: uppercase ? 'uppercase' : 'none',
          backgroundImage: `linear-gradient(180deg, ${faceTopColor} 15%, ${faceMidColor} 50%, ${faceBottomColor} 90%)`
        }}
      >
        {text}
      </span>
      <canvas ref={canvasRef} aria-hidden='true' className='pointer-events-none absolute top-0 left-0 block h-full w-full' />
    </div>
  )
}

export { ChromeText }
export default ChromeText
