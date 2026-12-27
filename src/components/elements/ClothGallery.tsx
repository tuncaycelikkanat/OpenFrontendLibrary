'use client'

/**
 * ClothGallery: pictures printed on cloth that you can drag, throw and scroll.
 *
 * Every picture is a small cloth simulation drawn in WebGL2 (no 3D library), so it trails, flaps and folds as it moves.
 * It hangs in one of four arrangements (row, carousel, flag, veils) and can lay all pictures out as an index.
 * Without WebGL2 it shows a plain, scrollable row of pictures.
 *
 * Dependencies: react, cn (class-name merging by shadcn).
 *
 * It fills its nearest positioned parent, so give that parent a height:
 *
 *   <div className="relative h-[600px]">
 *     <ClothGallery items={[{ image: "https://…/wave.webp", title: "The Great Wave" }]} />
 *   </div>
 *
 * Pictures from another site must be served with an `Access-Control-Allow-Origin` header, which WebGL requires.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComponentProps, CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { cn } from "@/lib/utils"

/** One picture printed on cloth, and what its label says. */
export interface ClothGalleryItem {
  /** Picture URL, shown whole in its own shape. About 960px on the longer side is plenty. */
  image: string
  /** Name on the label under the picture. */
  title?: string
  /** Line under the name, such as the artist and year. */
  subtitle?: string
}

/** The moving gallery, or every picture laid out at once. */
export type ClothGalleryView = 'gallery' | 'index'

/** How the cloths hang. */
export type ClothGalleryArrangement = 'row' | 'carousel' | 'flag' | 'veils'

/** A font that is already loaded by your app. */
export interface ClothGalleryFont {
  /** One family name, without quotes. Falls back to the theme's sans font. */
  fontFamily?: string
  /** Any CSS font weight. */
  fontWeight?: number | string
}

export interface ClothGalleryProps extends Omit< ComponentProps< 'div'>, 'children' | 'onSelect'> {
  /** The pictures, repeated in order. Nothing is drawn while it is empty. Default `[]`. */
  items?: ClothGalleryItem[]
  /** How the cloths hang: side by side, round a 3D rail, one at a time from a pole, or one behind another. Default `"row"`. */
  arrangement?: ClothGalleryArrangement
  /** The moving gallery, or all pictures laid out. The cloths fly between the two when it changes. Default `"gallery"`. */
  view?: ClothGalleryView
  /** Called with the picture and its index when one is clicked, or chosen with Enter or Space. */
  onSelect?: (item: ClothGalleryItem, index: number) => void
  /** Surface behind the cloths, any opaque CSS color. Default: the theme's background. */
  backgroundColor?: string
  /** Color of the names. Default: the theme's foreground. */
  textColor?: string
  /** Color of the lines under the names. Default: the theme's muted foreground. */
  mutedColor?: string
  /** Unprinted back of the cloth, seen where it folds over. Default: the theme's muted color. */
  backColor?: string
  /** The carousel's rail and the flag's pole. Default: the theme's muted foreground. */
  railColor?: string
  /** Keyboard focus ring. Default: the theme's ring color. */
  accentColor?: string
  /** Font of the names. Default: inherited. */
  titleFont?: ClothGalleryFont
  /** Font of everything else. Default: inherited. */
  bodyFont?: ClothGalleryFont
  /** Largest size of a name, in px. It shrinks on narrow frames and in the index. Default `34`. */
  titleSize?: number
  /** Height of a cloth, % of the frame's height. Default `46`. */
  size?: number
  /** Width of a cloth, % of its height, cropping the picture to fill it. 0 keeps each picture's own shape. Default `0`. */
  clothWidth?: number
  /** Space between the cloths, % of a cloth's height. Default `7`. */
  gap?: number
  /** How far the cloths of the row are turned, in degrees, to either side. Default `4`. */
  tilt?: number
  /** How far the cloths of the row sit off the line, % of a cloth's height. Default `4`. */
  scatter?: number
  /**
   * How fast the cloths drift by themselves, in px per second; negative goes the other way. Flags and veils change every
   * few seconds instead, unless this is 0. Default `45`.
   */
  speed?: number
  /** How long the cloths keep moving after a throw, in seconds. Default `0.9`. */
  glide?: number
  /** How loosely the cloth trails when it moves, 0 to 100. Default `60`. */
  softness?: number
  /** How much the cloth flaps as it moves, 0 to 100. Default `55`. */
  flutter?: number
  /** How much the cloth stirs at rest, 0 to 100. Default `12`. */
  breeze?: number
  /** How strongly the pointer pushes the cloth, 0 to 100. Default `60`. */
  touch?: number
  /** How deep the folds are shaded, 0 to 100. Default `75`. */
  shading?: number
  /** Scrolling over the gallery moves the cloths and keeps the page still. Off leaves scrolling to the page. Default `true`. */
  captureScroll?: boolean
  /** Turns drifting and cloth motion off (`true`) or on (`false`). Default: follows the visitor's system setting. */
  reducedMotion?: boolean
}

const NO_ITEMS: ClothGalleryItem[] = []
const NO_FONT: ClothGalleryFont = {}

// Threads down a cloth; across it has as many as its shape needs
const THREADS = 18

// Length of one step of the simulation in seconds, the most steps in a frame, and rounds of pulling threads to length
const STEP = 1 / 120
const MAX_STEPS = 4
const ROUNDS = 3

const MAX_PIXEL_RATIO = 2

// Stiffness of moving to a chosen cloth and of flying between the row and the index, per second
const TRAVEL = 5
const FLIGHT = 5.5

// Seconds between one cloth setting off for the index and the next
const STAGGER = 0.035

// Share of its drift the row keeps while the pointer is on a cloth, and seconds it waits after a choice
const HOVER_PACE = 0.3
const REST = 2.4

// px the pointer moves before a press becomes a drag
const DRAG_START = 5

// Seconds one flag or veil is shown before the next
const SHOWN = 4.6

// How far apart the veils hang, in cloth heights, and how far the last of them fades
const APART = 1.35
const MIST = 0.86

// How much higher the far side of the carousel hangs, as a share of its depth, how far away the eye is in its radii, and
// how far the far side fades. The same in every frame, so the carousel only changes its size, never its angle
const RISE = 0.3
const RING_EYE = 2.56
const HAZE = 0.34

// On a narrow frame the carousel's wide pictures are cropped to this shape, so all of them fit round it and stay large;
// with very many pictures its radius stops growing at this many cloth heights, and the rest wait behind its far side
const RING_SHAPE = 0.8
const RING_MOST = 2.3

// How long the page has to stand still before scrolling over the gallery is the gallery's, in ms
const SCROLL_PAUSE = 180

// Longest wait for the pictures before the cloths come in anyway, in ms
const PATIENCE = 2500

// How often the theme's colors are read again, in ms
const COLOR_CHECK = 250

const RAD = Math.PI / 180

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const mix = (from: number, to: number, share: number) => from + (to - from) * share
const wrap = (value: number, length: number) => ((value % length) + length) % length

// The same distance along a loop of this length, the short way
const around = (value: number, length: number) => wrap(value + length / 2, length) - length / 2

// The same pattern of slants and offsets every time, between -1 and 1
const scattered = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453

  return (value - Math.floor(value)) * 2 - 1
}

// A critically damped spring, stepped exactly so it never overshoots or depends on the frame rate
type SpringType = { value: number; speed: number }

const settle = (spring: SpringType, target: number, stiffness: number, dt: number) => {
  const gap = spring.value - target
  const push = spring.speed + stiffness * gap
  const decay = Math.exp(-stiffness * dt)

  spring.value = target + (gap + push * dt) * decay
  spring.speed = (spring.speed - stiffness * push * dt) * decay
}

const VERTEX = `#version 300 es
layout(location = 0) in vec3 aPoint;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aPrint;

uniform vec4 uPlace;   // where the cloth is in px from the middle of the frame, its size and its turn
uniform vec3 uFrame;   // the frame's size and how far away the eye is
uniform vec3 uDepth;   // how far back it hangs, how far it is turned round, and a nudge in front of its neighbours

out vec3 vNormal;
out vec2 vPrint;

void main() {
  float c = cos(uPlace.w);
  float s = sin(uPlace.w);
  mat2 turn = mat2(c, s, -s, c);
  float rc = cos(uDepth.y);
  float rs = sin(uDepth.y);
  vec3 at = vec3(turn * aPoint.xy, aPoint.z) * uPlace.z;
  vec3 facing = vec3(turn * aNormal.xy, aNormal.z);

  at = vec3(at.x * rc + at.z * rs, at.y, at.z * rc - at.x * rs) + vec3(uPlace.xy, uDepth.x);
  vNormal = vec3(facing.x * rc + facing.z * rs, facing.y, facing.z * rc - facing.x * rs);
  vPrint = aPrint;
  gl_Position = vec4(at.xy * 2.0 * uFrame.z / uFrame.xy, -(at.z + uDepth.z) / 8000.0 * uFrame.z, uFrame.z - at.z);
}`

const FRAGMENT = `#version 300 es
precision highp float;

in vec3 vNormal;
in vec2 vPrint;

uniform sampler2D uPicture;
uniform vec3 uBack;
uniform vec3 uLook;    // how deep folds are shaded, how much of the print comes through the back, opacity
uniform vec4 uHaze;    // the surface behind, and how far this cloth has faded into it

out vec4 color;

void main() {
  vec3 normal = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);

  // Light from the upper left, set so that flat cloth shows the picture exactly as it is
  vec3 light = normalize(vec3(-0.5, 0.55, 0.85));
  float lit = dot(normal, light) / light.z - 1.0;
  float shade = 1.0 + uLook.x * clamp(lit, -0.62, 0.32);

  vec3 print = texture(uPicture, vPrint).rgb;

  if (!gl_FrontFacing) print = mix(uBack, print, uLook.y);

  // A soft sheen where a fold turns toward the light
  print += pow(max(dot(normal, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), 24.0) * 0.1 * uLook.x * smoothstep(0.02, 0.3, length(normal.xy));
  color = vec4(mix(clamp(print * shade, 0.0, 1.0), uHaze.rgb, uHaze.a), 1.0) * uLook.z;
}`

type LayoutType = ReturnType< typeof measure>

// Every size and place for a frame of this size, in px
const measure = (
  width: number,
  height: number,
  size: number,
  cut: number,
  titleSize: number,
  arrangement: ClothGalleryArrangement
) => {
  const wide = width >= 900
  const pad = clamp(width * 0.03, 20, 44)
  const name = Math.round(Math.min(titleSize, Math.max(20, width * 0.07)))

  const unit = Math.min(
    (height * size) / 100,
    cut || arrangement === 'flag' ? (width * 0.76) / (cut || 1.5) : width * 0.59 * Math.max(1, size / 46)
  )

  return {
    width,
    height,
    wide,
    pad,

    // Size of a name and the line under it in the row, the room they take, and how far below its cloth a label hangs
    name,
    line: clamp(name * 0.52, 15, 20),
    label: name * 1.2 + clamp(name * 0.52, 15, 20) * 1.5 + 4,
    drop: clamp(height * 0.03, 14, 30) + (arrangement === 'flag' ? height * size * 0.0011 : 0),

    // A cloth's height: a share of the frame's, but never so wide that only one fits a phone
    unit,

    // Where the flag's pole stands, from the middle of the frame: flags of any width hang from the same one
    pole: (-unit * (cut || 1.4)) / 2,

    // Room for the labels under the pictures of the index
    caption: wide ? 58 : 38
  }
}

type SettingsType = {
  layout: LayoutType
  arrangement: ClothGalleryArrangement
  index: boolean
  gap: number
  cut: number
  tilt: number
  scatter: number
  speed: number
  glide: number
  softness: number
  flutter: number
  breeze: number
  touch: number
  shading: number
  captureScroll: boolean
  reduce: boolean
}

// What the rest of the component asks of the running gallery
type ControlType = {
  // Brings a picture to the middle, and holds it there while the keyboard is on it
  show: (index: number, hold: boolean) => void
  release: () => void
}

// One hanging cloth: its threads, how they pull on each other, and where it hangs
type ClothType = {
  item: number
  across: number
  down: number
  shape: number

  // Its place along the line
  place: number
  rest: Float32Array
  point: Float32Array
  speed: Float32Array
  normal: Float32Array
  last: Float32Array
  links: Uint16Array
  lengths: Float32Array
  give: Float32Array
  count: number
  array: WebGLVertexArrayObject | null
  buffers: WebGLBuffer[]
  x: number
  y: number
  z: number
  scale: number
  turn: number
  round: number
  moveX: number
  moveY: number
  moveZ: number

  // 1 fully there, 0 gone
  fade: number
  awake: boolean
  flight: SpringType
  wait: number
  chosen: boolean
  visible: boolean
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const subscribeReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED_MOTION)

  query.addEventListener('change', onChange)

  return () => query.removeEventListener('change', onChange)
}

const getReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches
const getServerReducedMotion = () => false

// Any CSS color as numbers from 0 to 1, read back from a canvas
const readColor = (() => {
  let context: CanvasRenderingContext2D | null = null

  return (color: string): [number, number, number] => {
    context ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', {
      willReadFrequently: true
    })

    if (!context) return [0, 0, 0]

    context.clearRect(0, 0, 1, 1)
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)

    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data

    return [red / 255, green / 255, blue / 255]
  }
})()

const buildProgram = (gl: WebGL2RenderingContext) => {
  const program = gl.createProgram()

  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT]
  ] as const) {
    const shader = gl.createShader(type)

    if (!shader) return null

    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }

  gl.linkProgram(program)

  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

// A flat cloth of this shape (its width for a height of 1), measured from its middle
const weaveCloth = (item: number, shape: number): ClothType => {
  const down = THREADS
  const across = clamp(Math.round(down * shape), 8, 30)
  const count = (across + 1) * (down + 1)
  const rest = new Float32Array(count * 3)
  const at = (column: number, row: number) => row * (across + 1) + column

  for (let row = 0; row <= down; row++)
    for (let column = 0; column <= across; column++) {
      rest[at(column, row) * 3] = (column / across - 0.5) * shape
      rest[at(column, row) * 3 + 1] = 0.5 - row / down
    }

  // Threads hold their length, the squares between them give a little, and folds resist more softly still
  const links: number[] = []
  const give: number[] = []

  const link = (from: number, to: number, share: number) => {
    links.push(from, to)
    give.push(share)
  }

  for (let row = 0; row <= down; row++)
    for (let column = 0; column <= across; column++) {
      if (column < across) link(at(column, row), at(column + 1, row), 1)
      if (row < down) link(at(column, row), at(column, row + 1), 1)

      if (column < across && row < down) {
        link(at(column, row), at(column + 1, row + 1), 0.35)
        link(at(column + 1, row), at(column, row + 1), 0.35)
      }

      if (column < across - 1) link(at(column, row), at(column + 2, row), 0.14)
      if (row < down - 1) link(at(column, row), at(column, row + 2), 0.14)
    }

  const lengths = new Float32Array(give.length)

  for (let number = 0; number < give.length; number++) {
    const from = links[number * 2] * 3
    const to = links[number * 2 + 1] * 3

    lengths[number] = Math.hypot(rest[from] - rest[to], rest[from + 1] - rest[to + 1])
  }

  return {
    item,
    across,
    down,
    shape,
    place: 0,
    rest,
    point: rest.slice(),
    speed: new Float32Array(count * 3),
    normal: new Float32Array(count * 3),
    last: new Float32Array(count * 3),
    links: new Uint16Array(links),
    lengths,
    give: new Float32Array(give),
    count,
    array: null,
    buffers: [],
    x: 0,
    y: 0,
    z: 0,
    scale: 0,
    turn: 0,
    round: 0,
    moveX: 0,
    moveY: 0,
    moveZ: 0,
    fade: 1,
    awake: false,
    flight: { value: 0, speed: 0 },
    wait: 0,
    chosen: false,
    visible: false
  }
}

const fontStyle = (font: ClothGalleryFont): CSSProperties => ({
  fontFamily: font.fontFamily ? `'${font.fontFamily}', var(--font-sans, ui-sans-serif), sans-serif` : undefined,
  fontWeight: font.fontWeight
})

export function ClothGallery({
  backgroundColor,
  textColor,
  mutedColor,
  backColor,
  railColor,
  accentColor,
  items = NO_ITEMS,
  titleFont = NO_FONT,
  bodyFont = NO_FONT,
  titleSize = 34,
  arrangement = 'row',
  view = 'gallery',
  size = 46,
  clothWidth = 0,
  gap = 7,
  tilt = 4,
  scatter = 4,
  speed = 45,
  glide = 0.9,
  softness = 60,
  flutter = 55,
  breeze = 12,
  touch = 60,
  shading = 75,
  captureScroll = true,
  reducedMotion,
  onSelect,
  className,
  style,
  onKeyDown,
  ...props
}: ClothGalleryProps) {
  const rootRef = useRef< HTMLDivElement>(null)
  const canvasRef = useRef< HTMLCanvasElement>(null)
  const backRef = useRef< HTMLSpanElement>(null)
  const ringRef = useRef< HTMLDivElement>(null)
  const railRef = useRef< SVGPathElement>(null)
  const labelRefs = useRef< (HTMLDivElement | null)[]>([])
  const nameRefs = useRef< (HTMLButtonElement | null)[]>([])
  const settingsRef = useRef< SettingsType | null>(null)
  const controlRef = useRef< ControlType | null>(null)
  const onSelectRef = useRef< ((index: number) => void) | null>(null)

  const [frame, setFrame] = useState< { width: number; height: number } | null>(null)

  // No WebGL: the pictures are shown as a plain row
  const [plain, setPlain] = useState(false)

  // The picture the arrow keys are on
  const [current, setCurrent] = useState(0)

  const systemReduce = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion)

  const reduce = reducedMotion ?? systemReduce
  const laid = view === 'index'
  const pictures = items.filter(item => item.image)
  const sources = pictures.map(item => item.image).join('\n')
  const layout = frame ? measure(frame.width, frame.height, size, clothWidth / 100, titleSize, arrangement) : null
  const ready = !!layout && pictures.length > 0

  useLayoutEffect(() => {
    const root = rootRef.current

    if (!root) return

    const read = () => {
      const { clientWidth: width, clientHeight: height } = root

      if (width && height)
        setFrame(last => (last?.width === width && last.height === height ? last : { width, height }))
    }

    const observer = new ResizeObserver(read)

    read()
    observer.observe(root)

    return () => observer.disconnect()
  }, [])

  // The running gallery reads its settings from here, so a changed prop never restarts it
  useLayoutEffect(() => {
    onSelectRef.current = index => pictures[index] && onSelect?.(pictures[index], index)

    if (!layout) return

    settingsRef.current = {
      layout,
      arrangement,
      index: laid,
      cut: clothWidth / 100,
      gap: (layout.unit * gap) / 100,
      tilt,
      scatter: (layout.unit * scatter) / 100,
      speed,
      glide,
      softness: softness / 100,
      flutter: flutter / 100,
      breeze: breeze / 100,
      touch: touch / 100,
      shading: shading / 100,
      captureScroll,
      reduce
    }
  })

  useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current

    if (!ready || plain || !root || !canvas) return

    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
    const program = gl && buildProgram(gl)

    if (!gl || !program) {
      const fallback = requestAnimationFrame(() => setPlain(true))

      return () => cancelAnimationFrame(fallback)
    }

    const at = (name: string) => gl.getUniformLocation(program, name)

    const uniforms = {
      place: at('uPlace'),
      frame: at('uFrame'),
      depth: at('uDepth'),
      back: at('uBack'),
      look: at('uLook'),
      haze: at('uHaze')
    }

    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.clearColor(0, 0, 0, 0)

    const urls = sources.split('\n')
    const shapes = new Float32Array(urls.length).fill(0.8)
    const textures: (WebGLTexture | null)[] = urls.map(() => null)
    const shown = new Float32Array(urls.length)
    const fineness = gl.getExtension('EXT_texture_filter_anisotropic')
    let waiting = urls.length
    let stopped = false

    urls.forEach((url, item) => {
      const picture = new Image()

      // Always: WebGL refuses a picture from another site without it, and a link on this one can redirect there
      picture.crossOrigin = 'anonymous'
      picture.src = url

      picture
        .decode()
        .then(() => {
          if (stopped) return

          const texture = gl.createTexture()

          gl.bindTexture(gl.TEXTURE_2D, texture)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture)
          gl.generateMipmap(gl.TEXTURE_2D)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)

          if (fineness) gl.texParameterf(gl.TEXTURE_2D, fineness.TEXTURE_MAX_ANISOTROPY_EXT, 4)

          textures[item] = texture
          shapes[item] = clamp(picture.naturalWidth / picture.naturalHeight, 0.45, 2.2)
        })
        .catch(() => {})
        .finally(() => waiting--)
    })

    // The cloths, remade only when a picture's shape or the number needed changes
    let cloths: ClothType[] = []
    let made = ''
    let total = 1

    // How far the row has moved, how fast, and the cloth it is travelling to
    let offset = 0
    let drift = 0
    const travel: SpringType = { value: 0, speed: 0 }
    let goal: number | null = null
    let restUntil = 0
    let held = false
    let entered = false
    let started = 0

    // All laid out, or on the way there or back
    let index = false
    let center = 0

    // 1 with a cloth exactly in the middle, 0 halfway between two
    let centred = 1
    let hungAt = 0

    // Height of a cloth, the carousel's radius and the widest shape on it, all made to fit the frame
    let unit = 1
    let ringSize = 1
    let widestShape = Infinity
    let arranged: ClothGalleryArrangement | null = null
    let railKey = ''

    // From one flag or veil to the next, along the line
    let pageLength = 1
    let hovered: ClothType | null = null

    let pointerX = 0
    let pointerY = 0
    let pushX = 0
    let pushY = 0
    let inside = false
    let press: {
      id: number
      x: number
      y: number
      moved: boolean
      touch: boolean
      cloth: ClothType
      time: number
    } | null = null

    // Where a flag is held, measured from its middle
    const hold = { x: 0, y: 0 }

    let request = 0
    let lastTime = 0
    let clock = 0
    let owed = 0
    let seen = false

    // The surface and the cloth's back as the browser resolved them, read again now and then so a theme switch shows
    let ground: [number, number, number] = [1, 1, 1]
    let reverse: [number, number, number] = [1, 1, 1]
    let colorsAt = -Infinity

    const dispose = (cloth: ClothType) => {
      gl.deleteVertexArray(cloth.array)
      cloth.buffers.forEach(buffer => gl.deleteBuffer(buffer))
    }

    // How far away the eye is, in px
    const eyeOf = ({ width, height }: LayoutType) =>
      arranged === 'carousel' ? ringSize * RING_EYE : Math.max(width, height) * 1.5

    // Hands a cloth to the graphics card: its points change every frame, its print and its faces never
    const load = (cloth: ClothType) => {
      const print = new Float32Array(cloth.count * 2)

      // The middle of the picture fills a cloth of another shape
      const cropX = Math.min(1, cloth.shape / shapes[cloth.item])
      const cropY = Math.min(1, shapes[cloth.item] / cloth.shape)
      const faces: number[] = []

      for (let row = 0; row <= cloth.down; row++)
        for (let column = 0; column <= cloth.across; column++) {
          const number = row * (cloth.across + 1) + column

          print[number * 2] = (column / cloth.across - 0.5) * cropX + 0.5
          print[number * 2 + 1] = (row / cloth.down - 0.5) * cropY + 0.5

          if (column < cloth.across && row < cloth.down) {
            const below = number + cloth.across + 1

            faces.push(number, below, number + 1, number + 1, below, below + 1)
          }
        }

      cloth.array = gl.createVertexArray()
      gl.bindVertexArray(cloth.array)

      const attach = (data: Float32Array, slot: number, size: number, usage: number) => {
        const buffer = gl.createBuffer()

        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, data, usage)
        gl.enableVertexAttribArray(slot)
        gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0)
        cloth.buffers.push(buffer)
      }

      attach(cloth.point, 0, 3, gl.DYNAMIC_DRAW)
      attach(cloth.normal, 1, 3, gl.DYNAMIC_DRAW)
      attach(print, 2, 2, gl.STATIC_DRAW)

      const buffer = gl.createBuffer()

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW)
      cloth.buffers.push(buffer)
      gl.bindVertexArray(null)
    }

    // Flags and veils are shown one at a time
    const isPaged = (arrangement: ClothGalleryArrangement) => arrangement === 'flag' || arrangement === 'veils'

    // How far along its line a cloth is from the middle
    const awayOf = (cloth: ClothType) => around(cloth.place - offset, total)

    const shapeOf = (shape: number, cut: number) => Math.min(cut || shape, widestShape)

    // Makes the carousel fit the frame, with room left at both sides however far its cloths swing
    const fitRing = ({ layout, cut, gap }: SettingsType) => {
      const { width, height, pad, label, drop } = layout
      const narrow = clamp((900 - width) / 360, 0, 1)

      // The radius that just fits between the margins, as the eye sees it
      const widest = (width / 2 - Math.max(pad, 24) - width * 0.028) * Math.sqrt(1 + 2 / RING_EYE)

      widestShape = narrow ? Math.round(mix(1.6, RING_SHAPE, narrow) * 10) / 10 : Infinity

      const copies = Math.ceil(7 / urls.length)
      const share = gap / layout.unit

      // The radius that holds every picture, in cloth heights
      const whole = (shapes.reduce((sum, shape) => sum + shapeOf(shape, cut) + share, 0) * copies) / (2 * Math.PI)

      unit = Math.min(layout.unit, widest / mix(whole, Math.min(whole, RING_MOST), narrow))

      // And no taller than the frame, with its label
      for (let round = 0; round < 4; round++) {
        ringSize = Math.min(whole * unit, widest)

        const back = RING_EYE / (RING_EYE + 2)
        const tall = back * 2 * ringSize * RISE + unit * (0.5 + 0.5 * back) + (label + drop) * (0.5 + 0.5 * back)
        const free = height - 2 * Math.min(pad, height * 0.05)

        if (tall > free) unit *= free / tall
      }

      ringSize = Math.min(whole * unit, widest)
    }

    // Spaces the pictures along the line, with enough copies that it never runs out
    const arrange = (settings: SettingsType) => {
      const { layout, arrangement, cut } = settings
      const { width, height } = layout

      unit = layout.unit
      widestShape = Infinity

      if (arrangement === 'carousel') fitRing(settings)

      const gap = (settings.gap * unit) / layout.unit

      const lengths = Array.from(shapes, shape =>
        arrangement === 'flag'
          ? height * 1.3
          : arrangement === 'veils'
            ? unit * APART
            : unit * shapeOf(shape, cut) + gap
      )

      const along = lengths.reduce((sum, length) => sum + length, 0)

      const copies =
        arrangement === 'row'
          ? Math.max(1, Math.ceil((width + unit * 3) / along))
          : Math.ceil((arrangement === 'veils' ? 11 : arrangement === 'flag' ? 3 : 7) / urls.length)

      const key = [arrangement, copies, cut, widestShape, shapes.join()].join(':')

      // Where the row stands, to find that place again when its measures change
      const before = total
      const changed = arranged !== arrangement
      const away = changed || !cloths[center] ? 0 : awayOf(cloths[center]) / before

      total = along * copies
      arranged = arrangement
      pageLength = lengths[0]

      if (key !== made) {
        made = key
        cloths.forEach(dispose)

        cloths = Array.from({ length: copies * urls.length }, (_, number) =>
          weaveCloth(number % urls.length, shapeOf(shapes[number % urls.length], cut))
        )

        cloths.forEach(load)
        hovered = null
        press = null

        // Remade while they are laid out: they stay there
        if (index)
          cloths.slice(0, urls.length).forEach(cloth => {
            cloth.chosen = true
            cloth.flight.value = 1
          })
      }

      let place = 0

      for (const cloth of cloths) {
        cloth.place = place + lengths[cloth.item] / 2
        place += lengths[cloth.item]
      }

      if (!entered || (before === total && !changed)) return

      // The same picture stays in the middle, and a flag at the top of its pole
      const same = cloths.find(cloth => cloth.item === kept)

      if (!same) return

      offset = hungAt = same.place - away * total
      drift = 0
      goal = isPaged(arrangement) ? same.place : null
      travel.value = offset
      travel.speed = 0
      time = 0
    }

    // Where each picture goes in the index: the grid that gives them the most room
    const cells = { columns: 1, rows: 1, width: 0, height: 0 }

    const grid = ({ layout, cut }: SettingsType) => {
      const { width: full, height: tall, pad, caption } = layout
      let best = 0

      for (let columns = 1; columns <= urls.length; columns++) {
        const rows = Math.ceil(urls.length / columns)
        const width = Math.min((full - 2 * pad) / columns, unit * 1.7)
        const height = Math.min((tall - 2 * pad) / rows, unit * 1.1 + caption)
        let room = 0

        for (const shape of shapes)
          room +=
            Math.max(0, Math.min(height - caption - 12, (width * 0.86) / shapeOf(shape, cut))) ** 2 *
            shapeOf(shape, cut)

        // Too narrow for a name
        if (columns > 1 && width < 104) break

        // Rows that come out full look better than slightly larger pictures
        room *= (urls.length / (columns * rows)) ** 1.5

        if (room > best) {
          best = room
          Object.assign(cells, { columns, rows, width, height })
        }
      }
    }

    // Height of the nearest cloth of the carousel, so that the whole ring with its label stands in the middle
    const ringLevel = (layout: LayoutType) => {
      const { label, drop } = layout
      const eye = eyeOf(layout)
      const deep = 2 * ringSize
      const share = eye / (eye + deep)

      return (unit / 2 + label + drop - share * (unit / 2 + deep * RISE)) / (1 + share)
    }

    // Puts every cloth where it belongs this frame, and notes how fast that moved it
    const hang = (settings: SettingsType, dt: number) => {
      const { layout, arrangement, tilt, scatter, reduce } = settings
      const { width, height, caption } = layout

      // Where the carousel is too small for every picture, the others wait out of sight behind its far side
      const waiting = arrangement === 'carousel' && total > ringSize * 2 * Math.PI + 1

      // The cloths and the labels under them are centred together
      const level = (layout.label + layout.drop) / 2
      const ring = ringLevel(layout)
      let nearest = Infinity
      let second = Infinity

      cloths.forEach((cloth, number) => {
        const along = awayOf(cloth)
        let x = along
        let y = level
        let z = 0
        let round = 0
        let turn = 0
        let scale = unit

        cloth.fade = 1

        if (arrangement === 'carousel') {
          round = along / ringSize
          x = Math.sin(round) * ringSize
          z = (Math.cos(round) - 1) * ringSize
          y = ring - z * RISE

          if (waiting)
            cloth.fade = clamp((Math.PI - Math.abs(round) - (cloth.shape * unit) / 2 / ringSize) * 4 + 1, 0, 1)
        } else if (arrangement === 'flag') {
          x = layout.pole + (cloth.shape * unit) / 2
          y = level - along
        } else if (arrangement === 'veils') {
          // A line that leads away from the lower left, each one smaller and higher than the last; the front one sweeps
          // past you to the left when the next one comes
          const steps = along / pageLength
          const left = Math.max(0, width / 2 - unit * 0.75 - layout.pad) * 0.92

          // A tall, narrow frame has its room above
          const tall = clamp((height / width - 1) * 1.6, 0, 1)

          x = steps * mix(unit * 1.08, width * 0.3, tall) - left
          y += steps * unit * mix(0.34, 0.86, tall) - unit * mix(0.16, 0.5, tall)
          z = -along * (steps > 0 ? 1.15 : 0.8)
          cloth.fade = steps > 0 ? clamp(7.5 - steps, 0, 1) : clamp(1.6 + steps * 2, 0, 1)
        } else {
          y += scattered(cloth.item + 31) * scatter
          turn = (cloth.item % 2 ? 1 : -1) * (0.55 + 0.45 * Math.abs(scattered(cloth.item + 1))) * tilt * RAD
        }

        if (Math.abs(along) < nearest) {
          second = nearest
          nearest = Math.abs(along)
          center = number
        } else second = Math.min(second, Math.abs(along))

        // In the index, or flying between the two
        const { columns, rows, width: cellWidth, height: cellHeight } = cells
        const target = index && cloth.chosen ? 1 : 0

        if (reduce) {
          cloth.flight.value = target
          cloth.flight.speed = 0
        } else if (cloth.wait > 0) cloth.wait -= dt
        else settle(cloth.flight, target, FLIGHT, dt)

        const flown = cloth.flight.value

        if (flown > 0.0005) {
          const column = cloth.item % columns
          const row = Math.floor(cloth.item / columns)
          const inRow = Math.min(columns, urls.length - row * columns)

          x = mix(x, (column - (inRow - 1) / 2) * cellWidth, flown)

          // The pictures of a row stand on one line, with their labels side by side under it
          const own = Math.min(cellHeight - caption - 12, (cellWidth * 0.86) / cloth.shape)

          y = mix(y, ((rows - 1) / 2 - row - 0.5) * cellHeight + caption + own / 2, flown)
          scale = mix(scale, own, flown)
          turn *= 1 - flown
          z *= 1 - flown
          round *= 1 - flown
          cloth.fade = mix(cloth.fade, 1, flown)
        }

        const reachX = (cloth.shape * 0.5 + 0.35) * scale

        const visible =
          cloth.fade > 0.01 &&
          (z !== 0 ||
            arrangement === 'carousel' ||
            (Math.abs(x) < width / 2 + reachX && Math.abs(y) < height / 2 + scale * 0.85))

        // A cloth that just came round the loop or into view starts calm
        const jumped = !cloth.awake || Math.hypot(x - cloth.x, y - cloth.y, (z - cloth.z) / 3) > unit * 2.5

        cloth.moveX = jumped || dt <= 0 ? 0 : (x - cloth.x) / dt / scale
        cloth.moveY = jumped || dt <= 0 ? 0 : (y - cloth.y) / dt / scale
        cloth.moveZ = jumped || dt <= 0 || arrangement !== 'veils' ? 0 : (z - cloth.z) / dt / scale

        // On the carousel a cloth always moves along its own edge
        if (arrangement === 'carousel' && flown < 0.01) {
          cloth.moveX = dt > 0 ? -(offset - hungAt) / dt / scale : 0
          cloth.moveY = 0
        }

        const fresh = visible && !cloth.awake

        cloth.awake = cloth.visible = visible
        cloth.x = x
        cloth.y = y
        cloth.scale = scale
        cloth.z = z
        cloth.round = round
        cloth.turn = turn

        if (fresh || reduce) smooth(cloth, arrangement)
      })

      hungAt = offset

      centred = Number.isFinite(second) ? (second - nearest) / (second + nearest) : 1
    }

    // Each label's size, measured when it changes rather than every frame, and the styles last written to it
    const labelSizes = urls.map((_, item) => {
      const element = labelRefs.current[item]

      return { width: element?.offsetWidth ?? 0, height: element?.offsetHeight ?? 0 }
    })

    const labelStyles = urls.map(() => ({ opacity: '', maxWidth: '', transform: '' }))

    const sizer = new ResizeObserver(entries =>
      entries.forEach(entry => {
        const item = labelRefs.current.indexOf(entry.target as HTMLDivElement)
        const box = entry.borderBoxSize[0]

        if (item >= 0 && box)
          labelSizes[item] = { width: Math.round(box.inlineSize), height: Math.round(box.blockSize) }
      })
    )

    labelRefs.current.forEach(element => element && sizer.observe(element))

    // Every label hangs under its own cloth: in the row only the middle one's, gone while the row rushes past, and in
    // the index all of them
    const label = ({ layout }: SettingsType) => {
      const { width, height, pad, drop } = layout

      urls.forEach((_, item) => {
        const element = labelRefs.current[item]
        const written = labelStyles[item]

        if (!element || !written) return

        const main = cloths[center]

        const cloth = index
          ? cloths.find(other => other.chosen && other.item === item)
          : main?.item === item
            ? main
            : null

        const opacity = !cloth
          ? 0
          : index
            ? clamp((cloth.flight.value - 0.8) * 6, 0, 1)
            : clamp(centred * 5, 0, 1) *
              clamp(1.6 - Math.abs(drift) / 500, 0, 1) *
              clamp(1 - cloth.flight.value * 8, 0, 1)

        const fade = (opacity * (shown[item] ?? 0)).toFixed(3)

        if (written.opacity !== fade) element.style.opacity = written.opacity = fade

        if (!cloth || opacity <= 0) return

        const maxWidth = `${index ? cells.width - 10 : width - 2 * pad}px`

        if (written.maxWidth !== maxWidth) element.style.maxWidth = written.maxWidth = maxWidth

        const size = labelSizes[item] ?? { width: 0, height: 0 }
        const half = size.width / 2
        const low = (Math.cos(cloth.turn) + Math.abs(Math.sin(cloth.turn)) * cloth.shape) * 0.5 * cloth.scale
        const x = clamp(width / 2 + cloth.x, pad + half, Math.max(pad + half, width - pad - half))
        const y = Math.min(height / 2 - cloth.y + low + (index ? 10 : drop), height - pad * 0.6 - size.height)
        const transform = `translate3d(${(x - half).toFixed(1)}px, ${y.toFixed(1)}px, 0)`

        if (written.transform !== transform) element.style.transform = written.transform = transform
      })
    }

    // The pointer seen from a cloth: where the line of sight through it meets the cloth, from its middle and with its
    // height as 1, and how near that is
    const seenFrom = { x: 0, y: 0, near: 0 }

    const look = (cloth: ClothType) => {
      const { layout } = settingsRef.current as SettingsType
      const eye = eyeOf(layout)
      const sin = Math.sin(cloth.round)
      const cos = Math.cos(cloth.round)
      const toX = pointerX - layout.width / 2
      const toY = layout.height / 2 - pointerY
      const slope = toX * sin - eye * cos
      const share = (cloth.x * sin + (cloth.z - eye) * cos) / (Math.abs(slope) < 1e-6 ? 1e-6 : slope)
      const dx = toX * share - cloth.x
      const dz = eye - eye * share - cloth.z
      const x = (dx * cos - dz * sin) / cloth.scale
      const y = (toY * share - cloth.y) / cloth.scale

      seenFrom.x = x * Math.cos(cloth.turn) + y * Math.sin(cloth.turn)
      seenFrom.y = y * Math.cos(cloth.turn) - x * Math.sin(cloth.turn)
      seenFrom.near = share > 0 ? eye - eye * share : -Infinity
    }

    const clothAt = () => {
      let found: ClothType | null = null
      let near = -Infinity

      for (const cloth of cloths) {
        if (!cloth.visible || cloth.fade < 0.6 || (index && !cloth.chosen)) continue

        look(cloth)

        if (Math.abs(seenFrom.x) > cloth.shape / 2 || Math.abs(seenFrom.y) > 0.5 || seenFrom.near <= near) continue

        near = seenFrom.near
        found = cloth
      }

      return found
    }

    // Where every column of a cloth belongs: flat, or bent along the carousel's rail, which also rises toward the back
    const homeX = new Float32Array(32)
    const homeY = new Float32Array(32)
    const homeZ = new Float32Array(32)

    const shapeTo = (cloth: ClothType, arrangement: ClothGalleryArrangement) => {
      const size = ringSize / cloth.scale
      const bent = arrangement === 'carousel' ? clamp(1 - cloth.flight.value * 1.5, 0, 1) : 0

      for (let column = 0; column <= cloth.across; column++) {
        const flat = (column / cloth.across - 0.5) * cloth.shape
        const turn = flat / size

        homeX[column] = mix(flat, Math.sin(turn) * size, bent)
        homeY[column] = -(Math.cos(cloth.round + turn) - Math.cos(cloth.round)) * size * RISE * bent
        homeZ[column] = (Math.cos(turn) - 1) * size * bent
      }
    }

    // Puts a cloth straight where it belongs, without any movement
    const smooth = (cloth: ClothType, arrangement: ClothGalleryArrangement) => {
      shapeTo(cloth, arrangement)

      for (let number = 0; number < cloth.count; number++) {
        const column = number % (cloth.across + 1)

        cloth.point[number * 3] = homeX[column]
        cloth.point[number * 3 + 1] = cloth.rest[number * 3 + 1] + homeY[column]
        cloth.point[number * 3 + 2] = homeZ[column]
      }

      cloth.speed.fill(0)
    }

    // One step of the cloth. Everything is measured in cloth heights from its middle, so moving the cloth is felt as
    // the still air rushing past it: that is what makes it trail and flap.
    const step = (cloth: ClothType, settings: SettingsType, dt: number) => {
      const { layout, arrangement, softness, flutter, breeze, touch } = settings
      const { across, down: rows, rest, point, speed, last, links, lengths, give, count } = cloth
      const calm = cloth.flight.value

      // Held tighter on the way to the index, so a cloth that arrives folded over opens up again
      const most = mix(arrangement === 'carousel' ? mix(3.4, 1.5, clamp((900 - layout.width) / 360, 0, 1)) : 9, 3, calm)

      // Round the rail the top edge is held, at the pole the left one
      const railed = (arrangement === 'carousel' || arrangement === 'veils') && calm < 0.02
      const flying = arrangement === 'flag' && calm < 0.02
      const steady = flying ? 2.6 + breeze * 4 : 0
      const windX = clamp(-cloth.moveX, -most, most) + steady
      const windY = clamp(-cloth.moveY, -most, most)
      const wind = Math.hypot(windX, windY)
      const ahead = wind > 0.001 ? windX / wind : 1
      const aheadY = wind > 0.001 ? windY / wind : 0
      const loose = mix(64, 9, softness) * (1 + calm * 7)
      const flap = flutter * Math.min(wind, 6) * (flying ? 15 : 7)
      const stir = breeze * (railed ? 7 : 4) * (1 - calm * 0.6)

      // Spinning throws the hems outward
      const flare = arrangement === 'carousel' && railed ? Math.min(wind * wind, 12) * 0.8 : 0

      // Walking toward a veil fills it like a sail
      const sail = clamp(-cloth.moveZ, -7, 7) * 3.4
      const drag = mix(4.6, 2.4, softness)
      const phase = cloth.item * 1.7
      const hand = inside && touch > 0 && hovered === cloth
      let handX = 0
      let handY = 0
      let moveX = 0
      let moveY = 0

      if (hand) {
        look(cloth)
        handX = seenFrom.x
        handY = seenFrom.y

        const cos = Math.cos(-cloth.turn)
        const sin = Math.sin(-cloth.turn)

        // Only what the pointer does beyond the cloth's own movement
        const ownX = pushX / cloth.scale - cloth.moveX
        const ownY = -pushY / cloth.scale - cloth.moveY

        moveX = clamp(ownX * cos - ownY * sin, -10, 10)
        moveY = clamp(ownX * sin + ownY * cos, -10, 10)
      }

      const strength = touch * 46

      // A flag isn't moved along by hand: the spot that is held follows the pointer and the rest hangs from it
      const tugged = flying && press?.cloth === cloth && !press.touch
      let pullX = 0
      let pullY = 0

      if (tugged) {
        look(cloth)
        pullX = clamp(seenFrom.x - hold.x, -0.42, 0.42)
        pullY = clamp(seenFrom.y - hold.y, -0.42, 0.42)
      }

      const quick = Math.hypot(moveX, moveY)

      last.set(point)
      shapeTo(cloth, arrangement)

      for (let number = 0; number < count; number++) {
        const row = Math.floor(number / (across + 1))
        const i = number * 3
        const column = number % (across + 1)

        // The edge that is held doesn't give at all
        if ((railed && row === 0) || (flying && column === 0)) {
          point[i] = homeX[column]
          point[i + 1] = rest[i + 1] + homeY[column]
          point[i + 2] = homeZ[column]

          continue
        }

        const down = row / rows

        // How far it is from where it is held, 0 to 1
        const free = flying ? column / across : down
        const x = point[i]
        const y = point[i + 1]
        const z = point[i + 2]

        // Held firmly along the top and ever more loosely toward the bottom
        const firm = (flying ? loose * 0.5 : loose) + (railed ? 120 : 340) * Math.exp(-free * (flying ? 16 : 7))

        // Waves run through it with the wind, larger toward the edge that trails
        const trail = 0.35 + 0.65 * free + 0.5 * Math.max(0, rest[i] * ahead + rest[i + 1] * aheadY)

        const run =
          (rest[i] * ahead + rest[i + 1] * aheadY) * (flying ? 6.4 : 8.5) -
          clock * (flying ? 6.5 : 7 + wind * 2.2) +
          phase

        const wave = Math.sin(run) * 0.7 + Math.sin(run * 1.9 + rest[i + 1] * 5 + 1.3) * 0.45

        const gust =
          Math.sin(clock * 1.7 + rest[i] * 3.1 + phase) * Math.sin(clock * 0.9 + rest[i + 1] * 2.3 + phase * 2)

        let forceX = -firm * (x - homeX[column]) + drag * 1.15 * windX * (0.25 + free)
        let forceY = -firm * (y - rest[i + 1] - homeY[column]) + drag * 1.15 * windY * (0.25 + free)

        if (flying) forceY += flap * 0.3 * Math.sin(run * 0.8 + 0.6) * free - 3 * free

        let forceZ =
          -firm * 0.8 * (z - homeZ[column]) + flap * wave * trail + stir * gust * free + (flare + sail) * free

        if (hand && !tugged) {
          const near = Math.exp(-((x - handX) ** 2 + (y - handY) ** 2) / 0.06)

          forceX += near * moveX * strength * 0.55
          forceY += near * moveY * strength * 0.55
          forceZ += near * quick * strength * 0.5
        }

        if (tugged) {
          const grip = Math.exp(-((rest[i] - hold.x) ** 2 + (rest[i + 1] - hold.y) ** 2) / 0.02) * 420

          forceX += grip * (rest[i] + pullX - x)
          forceY += grip * (rest[i + 1] + pullY - y)
          forceZ += grip * (0.1 - z)
        }

        const slow = Math.exp(-drag * dt)

        speed[i] = (speed[i] + forceX * dt) * slow
        speed[i + 1] = (speed[i + 1] + forceY * dt) * slow
        speed[i + 2] = (speed[i + 2] + forceZ * dt) * slow
        point[i] += speed[i] * dt
        point[i + 1] += speed[i + 1] * dt
        point[i + 2] += speed[i + 2] * dt
      }

      // Pulls every thread back toward its length
      const fixed = (point: number) => (railed ? point <= across : flying && point % (across + 1) === 0)

      for (let round = 0; round < ROUNDS; round++)
        for (let number = 0; number < lengths.length; number++) {
          const first = links[number * 2]
          const second = links[number * 2 + 1]
          const a = first * 3
          const b = second * 3
          const x = point[b] - point[a]
          const y = point[b + 1] - point[a + 1]
          const z = point[b + 2] - point[a + 2]
          const length = Math.sqrt(x * x + y * y + z * z) || 1e-6
          const freeA = fixed(first) ? 0 : 1
          const freeB = fixed(second) ? 0 : 1

          if (!freeA && !freeB) continue

          const pull = (((length - lengths[number]) / length) * give[number]) / (freeA + freeB)

          point[a] += x * pull * freeA
          point[a + 1] += y * pull * freeA
          point[a + 2] += z * pull * freeA
          point[b] -= x * pull * freeB
          point[b + 1] -= y * pull * freeB
          point[b + 2] -= z * pull * freeB
        }

      for (let i = 0; i < count * 3; i++) speed[i] = clamp((point[i] - last[i]) / dt, -30, 30)
    }

    // Which way the cloth faces at every point, from the points round it
    const face = ({ across, down, point, normal }: ClothType) => {
      for (let row = 0; row <= down; row++)
        for (let column = 0; column <= across; column++) {
          const left = (row * (across + 1) + Math.max(0, column - 1)) * 3
          const right = (row * (across + 1) + Math.min(across, column + 1)) * 3
          const above = (Math.max(0, row - 1) * (across + 1) + column) * 3
          const below = (Math.min(down, row + 1) * (across + 1) + column) * 3
          const x1 = point[right] - point[left]
          const y1 = point[right + 1] - point[left + 1]
          const z1 = point[right + 2] - point[left + 2]
          const x2 = point[above] - point[below]
          const y2 = point[above + 1] - point[below + 1]
          const z2 = point[above + 2] - point[below + 2]
          const i = (row * (across + 1) + column) * 3

          normal[i] = y1 * z2 - z1 * y2
          normal[i + 1] = z1 * x2 - x1 * z2
          normal[i + 2] = x1 * y2 - y1 * x2
        }
    }

    const readColors = () => {
      const now = performance.now()

      if (now - colorsAt < COLOR_CHECK) return

      colorsAt = now
      ground = readColor(getComputedStyle(root).backgroundColor)

      if (backRef.current) reverse = readColor(getComputedStyle(backRef.current).backgroundColor)
    }

    const draw = (settings: SettingsType) => {
      const { layout, arrangement, shading } = settings
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1)
      const width = Math.round(layout.width * ratio)
      const height = Math.round(layout.height * ratio)

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }

      gl.viewport(0, 0, width, height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform3f(uniforms.frame, layout.width, layout.height, eyeOf(layout))
      readColors()
      gl.uniform3fv(uniforms.back, reverse)

      const [red, green, blue] = ground
      const deep = 2 * ringSize

      // From the farthest to the nearest, so one that is fading never hides what is behind it
      for (const cloth of arrangement === 'veils' ? [...cloths].sort((a, b) => a.z - b.z) : cloths) {
        const texture = textures[cloth.item]

        // Copies that have no place in the index fade while the others fly
        const fading =
          index && !cloth.chosen
            ? Math.max(0, 1 - laidFor * 4)
            : !index && !cloth.chosen
              ? Math.min(1, laidFor * 2.5)
              : 1

        const opacity = shown[cloth.item] * fading * cloth.fade

        if (!cloth.visible || !texture || opacity <= 0.002) continue

        gl.uniform4f(uniforms.place, cloth.x, cloth.y, cloth.scale, cloth.turn)
        gl.uniform3f(
          uniforms.depth,
          cloth.z,
          cloth.round,
          (cloth === hovered && arrangement !== 'veils' ? 30 : 0) + (cloth.item % 2) * 8
        )

        // Round the carousel the far cloths show their backs: there the print comes through, as it does on thin cloth
        gl.uniform3f(uniforms.look, shading, arrangement === 'carousel' ? 0.72 : 0.12, opacity)

        const haze =
          arrangement === 'carousel'
            ? (-cloth.z / deep) * HAZE
            : arrangement === 'veils'
              ? clamp(-cloth.z / (pageLength * 8), 0, 1) ** 0.85 * MIST
              : 0

        gl.uniform4f(uniforms.haze, red, green, blue, haze)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.bindVertexArray(cloth.array)
        gl.bindBuffer(gl.ARRAY_BUFFER, cloth.buffers[0])
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.point)
        gl.bindBuffer(gl.ARRAY_BUFFER, cloth.buffers[1])
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.normal)
        gl.drawElements(gl.TRIANGLES, cloth.across * cloth.down * 6, gl.UNSIGNED_SHORT, 0)
      }

      gl.bindVertexArray(null)

      // The rail runs through the top edges, seen the way the cloths are
      if (railRef.current && arrangement === 'carousel') {
        const eye = eyeOf(layout)
        const key = `${ringSize}:${unit}:${layout.width}:${layout.height}`

        if (key !== railKey || !railRef.current.hasAttribute('d')) {
          railKey = key

          const points = Array.from({ length: 97 }, (_, number) => {
            const round = (number / 96) * 2 * Math.PI
            const z = (Math.cos(round) - 1) * ringSize
            const y = ringLevel(layout) + unit / 2 - z * RISE
            const share = eye / (eye - z)

            return `${(layout.width / 2 + Math.sin(round) * ringSize * share).toFixed(1)} ${(layout.height / 2 - y * share).toFixed(1)}`
          })

          railRef.current.setAttribute('d', `M${points.join('L')}Z`)
        }
      }

      // The ring follows the cloth the keyboard is on
      const ring = ringRef.current

      const cloth = held ? (index ? cloths.find(other => other.chosen && other.item === kept) : cloths[center]) : null

      if (ring) {
        ring.style.opacity = cloth ? '1' : '0'

        if (cloth) {
          ring.style.width = `${cloth.shape * cloth.scale + 16}px`
          ring.style.height = `${cloth.scale + 16}px`
          ring.style.transform = `translate(${layout.width / 2 + cloth.x}px, ${layout.height / 2 - cloth.y}px) translate(-50%, -50%) rotate(${-cloth.turn}rad)`
        }
      }
    }

    // The picture that was last in the middle, or chosen in the index
    let kept = 0

    let laidFor = 1

    // How long the one in the middle has been shown, in seconds
    let time = 0

    const update = (dt: number, settings: SettingsType) => {
      const { layout, arrangement, speed, glide, reduce } = settings
      const now = performance.now()

      arrange(settings)
      grid(settings)

      if (entered) lay(settings.index)

      laidFor += dt

      for (let item = 0; item < urls.length; item++)
        if (textures[item] && entered) shown[item] = reduce ? 1 : Math.min(1, shown[item] + dt * 4)

      // The row sweeps in once the pictures are there, so the first thing the cloths do is flap
      if (!entered && (waiting <= 0 || now - started > PATIENCE)) {
        entered = true
        offset = cloths[0]?.place ?? 0

        if (!reduce) {
          goal = offset
          travel.value = offset - (isPaged(arrangement) ? pageLength : layout.width * 0.9) * Math.sign(speed || 1)
          travel.speed = 0
        }
      }

      const before = offset

      if (press?.moved) {
        // Moved by hand, in onMove
      } else if (goal !== null) {
        if (reduce) travel.value = goal
        else settle(travel, goal, TRAVEL, dt)

        offset = travel.value
        drift = travel.speed

        if (Math.abs(goal - travel.value) < 0.3 && Math.abs(travel.speed) < 4) {
          offset = goal
          goal = null
          drift = 0
          restUntil = now + REST * 1000
        }
      } else {
        const still = reduce || held || index || now < restUntil
        const paged = isPaged(arrangement)
        const target = still || paged ? 0 : speed * (hovered ? HOVER_PACE : 1)

        // Each is shown for a while, then the next one comes
        if (paged && !still && speed && !press) {
          time += dt

          if (time > SHOWN) {
            time = 0
            goal = offset + awayOf(cloths[center]) + pageLength * Math.sign(speed)
            travel.value = offset
            travel.speed = drift
          }
        }

        drift = mix(target, drift, Math.exp(-dt / Math.max(0.05, glide)))

        if (reduce && Math.abs(drift) < 1) drift = 0

        offset += drift * dt
      }

      if (Math.abs(offset) > total * 4 && goal === null) offset = wrap(offset, total)

      hang(settings, Math.abs(offset - before) > total ? 0 : dt)

      // The pointer's speed fades when it stops
      pushX *= Math.exp(-dt / 0.06)
      pushY *= Math.exp(-dt / 0.06)

      if (inside && !press?.moved) hovered = clothAt()

      // Closes the hand as soon as a cloth is pressed, not only once it is dragged
      root.style.cursor = press && !index ? 'grabbing' : hovered ? (index ? 'pointer' : 'grab') : ''

      if (!reduce) {
        owed = Math.min(owed + dt, STEP * MAX_STEPS)

        while (owed >= STEP) {
          clock += STEP

          for (const cloth of cloths) if (cloth.visible) step(cloth, settings, STEP)

          owed -= STEP
        }
      }

      for (const cloth of cloths) if (cloth.visible) face(cloth)

      if (entered && !index && cloths[center]) kept = cloths[center].item

      label(settings)
    }

    const tick = (now: number) => {
      request = requestAnimationFrame(tick)

      const settings = settingsRef.current

      if (!settings) return

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))

      lastTime = now
      update(dt, settings)
      draw(settings)
    }

    const wake = () => {
      if (request || !seen || document.hidden) return

      lastTime = performance.now()
      started ||= lastTime
      request = requestAnimationFrame(tick)
    }

    const sleep = () => {
      cancelAnimationFrame(request)
      request = 0
    }

    // Sends the row to the nearest copy of a picture
    const go = (item: number) => {
      let best = Infinity

      for (const cloth of cloths) {
        if (cloth.item !== item) continue

        const away = awayOf(cloth)

        if (Math.abs(away) < Math.abs(best)) best = away
      }

      time = 0

      if (!Number.isFinite(best)) return

      goal = offset + best
      travel.value = offset
      travel.speed = drift
    }

    // Lays all the cloths out, or gathers them into the row again
    const lay = (open: boolean) => {
      if (open === index) return

      index = open
      laidFor = 0
      goal = null
      drift = 0
      hovered = null

      if (open) {
        // Of every picture, the copy closest to the middle flies
        const picked = new Map< number, [number, ClothType]>()

        for (const cloth of cloths) {
          const away = Math.abs(awayOf(cloth))
          const best = picked.get(cloth.item)

          cloth.chosen = false

          if (!best || away < best[0]) picked.set(cloth.item, [away, cloth])
        }

        picked.forEach(([, cloth]) => (cloth.chosen = true))
      }

      for (const cloth of cloths) cloth.wait = cloth.chosen ? cloth.item * STAGGER : 0

      // Back in the row, the picture last looked at is the one in the middle
      if (!open) go(kept)
    }

    const locate = (event: PointerEvent) => {
      const box = root.getBoundingClientRect()

      pointerX = event.clientX - box.left
      pointerY = event.clientY - box.top
    }

    const onControl = (event: Event) => event.target instanceof Element && !!event.target.closest('button')

    let movedAt = 0

    const onMove = (event: PointerEvent) => {
      const settings = settingsRef.current

      if (!settings) return

      const beforeX = pointerX
      const beforeY = pointerY
      const elapsed = Math.max(4, event.timeStamp - movedAt) / 1000

      locate(event)
      movedAt = event.timeStamp

      if (elapsed < 0.2) {
        pushX = mix(pushX, (pointerX - beforeX) / elapsed, 0.45)
        pushY = mix(pushY, (pointerY - beforeY) / elapsed, 0.45)
      }

      if (press && press.id === event.pointerId) {
        // A phone has no wheel, so there a swipe across changes the flag
        const still = settings.arrangement === 'flag' && event.pointerType !== 'touch'

        if (!press.moved && !index && !still && Math.hypot(pointerX - press.x, pointerY - press.y) > DRAG_START) {
          press.moved = true
          goal = null
          root.setPointerCapture(event.pointerId)
        }

        if (press.moved) {
          const across = pointerX - beforeX

          // One swipe is enough to bring the next flag or veil
          const moved = across * (settings.arrangement === 'flag' ? 4 : settings.arrangement === 'veils' ? 1.7 : 1)
          const taken = Math.max(4, event.timeStamp - press.time) / 1000

          offset -= moved
          drift = clamp(mix(drift, -moved / taken, 0.35), -5200, 5200)
          press.time = event.timeStamp
        }

        return
      }

      if (event.pointerType === 'touch') return

      inside = !onControl(event)

      if (!inside) hovered = null
    }

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || press || onControl(event)) return

      locate(event)

      const cloth = clothAt()

      if (!cloth) return

      if (event.pointerType === 'touch') {
        inside = true
        hovered = cloth
      }

      press = {
        id: event.pointerId,
        x: pointerX,
        y: pointerY,
        moved: false,
        touch: event.pointerType === 'touch',
        cloth,
        time: event.timeStamp
      }

      if (settingsRef.current?.arrangement === 'flag' && !press.touch) {
        look(cloth)
        hold.x = seenFrom.x
        hold.y = seenFrom.y

        // Held until the button is let go, even outside the frame
        root.setPointerCapture(event.pointerId)
      }
    }

    const onUp = (event: PointerEvent) => {
      if (!press || press.id !== event.pointerId) return

      const { moved, cloth, time } = press

      press = null

      if (event.pointerType === 'touch') {
        inside = false
        hovered = null
      }

      if (moved) {
        // Held still before letting go: no throw
        if (event.timeStamp - time > 90) drift = 0

        // Flags and veils always come to rest with one of them in the middle
        if (settingsRef.current && isPaged(settingsRef.current.arrangement)) go(cloths[center].item)

        return
      }

      if (event.type !== 'pointerup') return

      onSelectRef.current?.(cloth.item)

      if (index) kept = cloth.item
      else if (settingsRef.current?.arrangement === 'flag') return
      else if (cloth === cloths[center] && settingsRef.current && isPaged(settingsRef.current.arrangement))
        go((cloth.item + 1) % urls.length)
      else go(cloth.item)
    }

    const onLeave = () => {
      inside = false

      if (!press) hovered = null
    }

    // A page already on the move keeps its scroll when the gallery comes under the pointer
    let pageMoved = -Infinity

    const onPageScroll = (event: Event) => {
      if (!(event.target instanceof Node) || !root.contains(event.target)) pageMoved = event.timeStamp
    }

    // When the wheel last moved, and when it last changed a flag or veil
    let wheeledAt = -Infinity
    let steppedAt = -Infinity

    const onWheel = (event: WheelEvent) => {
      const settings = settingsRef.current

      if (!settings || event.ctrlKey) return

      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY)

      if (!sideways && (!settings.captureScroll || event.timeStamp - pageMoved < SCROLL_PAUSE)) return

      event.preventDefault()

      if (index) return

      // One at a time: a long swipe on a trackpad counts once, and the next step may start before the last has settled
      if (isPaged(settings.arrangement)) {
        const going = event.timeStamp - wheeledAt < 140 && event.timeStamp - steppedAt < 900

        wheeledAt = event.timeStamp

        if (!going && !press && (goal === null || Math.abs(goal - offset) < pageLength * 0.4)) {
          steppedAt = event.timeStamp
          go(wrap(cloths[center].item + Math.sign(sideways ? event.deltaX : event.deltaY), urls.length))
        }

        return
      }

      goal = null
      restUntil = 0
      drift = clamp(drift + (sideways ? event.deltaX : event.deltaY) * (event.deltaMode ? 16 : 1) * 4.5, -3600, 3600)
    }

    controlRef.current = {
      show: (item, hold) => {
        held = hold

        if (index) {
          kept = item
        } else go(item)
      },
      release: () => {
        held = false
      }
    }

    const onLost = (event: Event) => {
      event.preventDefault()
      sleep()
      setPlain(true)
    }

    const visibility = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting

      if (seen) wake()
      else sleep()
    })

    const onVisibility = () => (document.hidden ? sleep() : wake())

    visibility.observe(root)
    document.addEventListener('visibilitychange', onVisibility)
    canvas.addEventListener('webglcontextlost', onLost)
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerdown', onDown)
    root.addEventListener('pointerup', onUp)
    root.addEventListener('pointercancel', onUp)
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('scroll', onPageScroll, { capture: true, passive: true })

    return () => {
      stopped = true
      sleep()
      controlRef.current = null
      visibility.disconnect()
      sizer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onLost)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('wheel', onWheel)
      window.removeEventListener('scroll', onPageScroll, { capture: true })
      cloths.forEach(dispose)
      textures.forEach(texture => gl.deleteTexture(texture))
      gl.deleteProgram(program)
    }
  }, [ready, plain, sources])

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent< HTMLDivElement>) => {
      onKeyDown?.(event)

      if (event.defaultPrevented) return

      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]

      if (by) nameRefs.current[wrap(current + by, pictures.length)]?.focus({ preventScroll: true })
      else return

      event.preventDefault()
    },
    [onKeyDown, current, pictures.length]
  )

  return (
    <div
      role='group'
      aria-roledescription='gallery'
      aria-label='Cloth gallery'
      data-slot='cloth-gallery'
      {...props}
      ref={rootRef}
      onKeyDown={handleKeyDown}
      className={cn('absolute inset-0 touch-pan-y overflow-hidden bg-background text-foreground select-none', className)}
      style={{ backgroundColor, color: textColor, ...fontStyle(bodyFont), ...style }}
    >
      {plain && (
        <ul className='flex size-full items-center gap-5 overflow-x-auto px-8'>
          {pictures.map((item, number) => (
            <li key={number} className='h-3/5 shrink-0'>
              <button
                type='button'
                onClick={() => onSelect?.(item, number)}
                className='block h-full rounded-sm text-center ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
              >
                <img
                  src={item.image}
                  alt={item.title ? '' : `Picture ${number + 1}`}
                  draggable={false}
                  className='h-[calc(100%-2.5rem)] w-auto max-w-none'
                />
                {item.title && <span className='mt-3 block leading-7' style={fontStyle(titleFont)}>{item.title}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {ready && !plain && (
        <>
          {/* Never shown: the browser resolves the color of the cloth's back here for WebGL */}
          <span ref={backRef} hidden className='bg-muted' style={{ backgroundColor: backColor }} />

          {arrangement === 'carousel' && (
            <svg
              aria-hidden
              className={cn(
                'pointer-events-none absolute inset-0 size-full text-muted-foreground transition-opacity duration-300 motion-reduce:transition-none',
                laid && 'opacity-0'
              )}
            >
              <path ref={railRef} fill='none' stroke={railColor ?? 'currentColor'} strokeWidth='3' />
            </svg>
          )}

          {arrangement === 'flag' && (
            <div
              aria-hidden
              className={cn(
                'pointer-events-none absolute bottom-0 rounded-t-full bg-muted-foreground transition-opacity duration-300 motion-reduce:transition-none',
                laid && 'opacity-0'
              )}
              style={{
                left: layout.width / 2 + layout.pole - 10,
                top: Math.max(0, layout.height / 2 - (layout.label + layout.drop) / 2 - layout.unit / 2 - 34),
                width: 10,
                backgroundColor: railColor
              }}
            />
          )}

          <canvas ref={canvasRef} aria-hidden className='pointer-events-none absolute inset-0 size-full' />

          <div
            ref={ringRef}
            aria-hidden
            className='pointer-events-none absolute top-0 left-0 rounded-sm border-2 border-ring opacity-0'
            style={{ borderColor: accentColor }}
          />

          {pictures.map((item, number) => (
            <div
              key={number}
              ref={element => {
                labelRefs.current[number] = element
              }}
              aria-hidden
              className='pointer-events-none absolute top-0 left-0 w-max text-center opacity-0'
            >
              <p
                className='leading-tight text-balance'
                style={{ ...fontStyle(titleFont), fontSize: laid ? (layout.wide ? 17 : 14) : layout.name }}
              >
                {item.title}
              </p>
              {item.subtitle && (!laid || layout.wide) && (
                <p
                  className={cn('mt-1 leading-snug text-muted-foreground', laid && 'truncate')}
                  style={{ color: mutedColor, fontSize: laid ? 14 : layout.line }}
                >
                  {item.subtitle}
                </p>
              )}
            </div>
          ))}

          {/* The pictures by name, for the keyboard and screen readers: one Tab stop, then the arrow keys */}
          <div className='sr-only'>
            {pictures.map((item, number) => (
              <button
                key={number}
                ref={element => {
                  nameRefs.current[number] = element
                }}
                type='button'
                tabIndex={number === Math.min(current, pictures.length - 1) ? 0 : -1}
                onFocus={event => {
                  setCurrent(number)

                  if (event.currentTarget.matches(':focus-visible')) controlRef.current?.show(number, true)
                }}
                onBlur={() => controlRef.current?.release()}
                onClick={() => {
                  onSelect?.(item, number)

                  controlRef.current?.show(number, true)
                }}
              >
                {[item.title || `Picture ${number + 1}`, item.subtitle].filter(Boolean).join(', ')}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

ClothGallery.displayName = 'ClothGallery'

export default ClothGallery
