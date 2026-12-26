'use client'

/**
 * HelixGallery: photos that travel round a 3D helix, built with CSS 3D transforms (no WebGL, no 3D library).
 *
 * Drag it to spin it with momentum, hover a card for its caption, and click one to fly it into a detail panel with a
 * story, quick facts, a link and previous / next. Arrow keys walk the cards, Escape closes the panel.
 *
 * Dependencies: react, cn (class-name merging by shadcn).
 *
 * It fills its nearest positioned parent, so give that parent a height:
 *
 *   <div className="relative h-[620px]">
 *     <HelixGallery items={[{ image: "https://…/shell.webp", title: "Nautilus shell" }]} />
 *   </div>
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComponentProps, CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

/** One card on the helix, and what its open panel shows. */
export interface HelixGalleryItem {
  /** Photo URL, cropped to the card and shown large when it opens. About 720px wide is plenty. */
  image: string
  /** The hover caption, the panel's heading and the card's accessible name. */
  title?: string
  /** Small line over the heading, such as a category. */
  subtitle?: string
  /** The panel's paragraph. */
  description?: string
  /** Quick facts under the paragraph, one `Label: value` per line. */
  details?: string
  /**
   * Shows a link in the panel; the card itself is the link when `expandable` is off. Addresses that start with http
   * open in a new tab.
   */
  href?: string
}

/** Which way the cards travel. */
export type HelixGalleryDirection = 'up' | 'down'

/** A font that is already loaded by your app. */
export interface HelixGalleryFont {
  /** One family name, without quotes. Falls back to the theme's sans font. */
  fontFamily?: string
  /** Weight of the caption and the panel's heading. Default `600`. */
  fontWeight?: number | string
}

export interface HelixGalleryProps extends Omit< ComponentProps< 'div'>, 'children'> {
  /** Surface behind the helix. Default: the theme's background. */
  backgroundColor?: string
  /** What a card shows while its photo loads. Default: the theme's muted color. */
  cardColor?: string
  /** The hover caption's pill and the cards' focus ring. Default: the theme's foreground, with its ring color for focus. */
  captionColor?: string
  /** The caption's text. Default: the theme's background. */
  captionTextColor?: string
  /** The open panel's surface. Default: the theme's card color. */
  panelColor?: string
  /** The panel's heading, facts and buttons. Default: the theme's card foreground. */
  textColor?: string
  /** The panel's subtitle, paragraph and labels. Default: the theme's muted foreground. */
  mutedColor?: string
  /** The panel's counter number and its link. Default: the theme's primary color. */
  accentColor?: string
  /** The panel's hairlines and button outlines. Default: the theme's border color. */
  lineColor?: string
  /** Shade laid over the helix while a card is open. Default: black. */
  overlayColor?: string
  /** The photos, looped round the helix in order. Nothing is drawn while it is empty. Default `[]`. */
  items?: HelixGalleryItem[]
  /** Shows a card's title under it on hover and keyboard focus. Default `true`. */
  captions?: boolean
  /** Label of the panel's link. Default `"Read more"`. */
  linkLabel?: string
  /** Heads the panel's row that steps to the next photo; an empty string hides the row. Default `"Next"`. */
  nextLabel?: string
  /** Font of all text. Default: inherited. */
  font?: HelixGalleryFont
  /** Caption text size, in px. Default `12`. */
  captionSize?: number
  /** Card width, in px at a 620px-tall frame; everything scales with the frame. Default `100`. */
  cardWidth?: number
  /** Card height, in px. Default `100`. */
  cardHeight?: number
  /** Card corner radius, in px. Default `10`. */
  radius?: number
  /** The open panel's corner radius, in px. Default `24`. */
  panelRadius?: number
  /** Vertical distance between neighbouring cards, in px. Default `60`. */
  spacing?: number
  /** Radius of the helix, in px. Default `170`. */
  helixRadius?: number
  /** Cards in one full turn, 3 or more. Default `7`. */
  perTurn?: number
  /** How far the whole helix is turned, in degrees. Default `0`. */
  rotation?: number
  /** How far you look down on the helix, in degrees; negative looks up. Default `0`. */
  tilt?: number
  /** Distance to the screen, in px: smaller is more dramatic. Default `1000`. */
  perspective?: number
  /** Scale of the cards at the middle of the frame; 1 is none. Default `1.2`. */
  centerScale?: number
  /** Share of each end of the helix that fades out, 0 to 0.5. Default `0.3`. */
  edgeFade?: number
  /** Blur at the ends, in px. Default `6`. */
  blur?: number
  /** Share of that blur on the cards at the back, 0 to 1. Default `0.6`. */
  depthBlur?: number
  /** Cards per second the helix travels on its own; 0 holds it still. Default `0.55`. */
  speed?: number
  /** Which way the cards travel. Default `"up"`. */
  direction?: HelixGalleryDirection
  /** Eases the motion to a stop while the pointer is over a card. Default `true`. */
  pauseOnHover?: boolean
  /** A drag moves the helix: up and down along it, sideways round it, with momentum. Default `true`. */
  draggable?: boolean
  /** Photos in black and white; a hovered or open card gets its color back. Default `false`. */
  grayscale?: boolean
  /** Opens a card's panel when it is clicked. Default `true`. */
  expandable?: boolean
  /** Strength of the shade while a card is open, 0 to 1. Default `0.72`. */
  overlayOpacity?: number
  /** Turns travel and transitions off (`true`) or on (`false`). Default: follows the visitor's system setting. */
  reducedMotion?: boolean
  /** Called with the open item's index, or null when the panel closes. */
  onOpenChange?: (index: number | null) => void
}

type SettingsType = Required<
  Pick<
    HelixGalleryProps,
    | 'spacing'
    | 'helixRadius'
    | 'perTurn'
    | 'rotation'
    | 'tilt'
    | 'centerScale'
    | 'edgeFade'
    | 'depthBlur'
    | 'speed'
    | 'direction'
    | 'pauseOnHover'
    | 'draggable'
  >
> & { fit: number; cardRadius: number }

// What the open view asks of the helix: glide a card to the middle, slide it on by some cards, and hold it still
type ControlType = {
  focus: (slot: number, done?: () => void) => void
  shift: (cards: number) => void
  hold: (on: boolean) => void
}

// The open card: the helix card it flies back to, and the photo it shows
type OpenType = { slot: number; index: number }

const NO_ITEMS: HelixGalleryItem[] = []
const NO_FONT: HelixGalleryFont = {}

// The frame height the px sizes are given at
const DESIGN_HEIGHT = 620

// Space kept free at each side of the frame (px)
const SIDE_MARGIN = 16

// The helix never shrinks or grows past these
const MIN_FIT = 0.45
const MAX_FIT = 2

// Most cards the helix holds, however tall the frame
const MAX_CARDS = 48

// How fast the travel speed eases to a stop or back (s)
const PACE_EASE = 0.45

// How fast a fling's momentum dies away (s)
const INERTIA = 0.5

// How fast a hovered card rises and sharpens (s)
const LIFT_EASE = 0.12

// How much bigger a hovered card gets
const LIFT_SCALE = 0.08

// How far the pointer must move before a press becomes a drag (px)
const DRAG_START = 6

// How long the helix takes to bring a card to the middle: per card it moves, and the shortest and longest (s)
const FOCUS_PER_CARD = 0.1
const FOCUS_MIN = 0.22
const FOCUS_MAX = 0.6

// The card's flight into the panel and back
const FLY_DURATION = 620
const FLY_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const subscribeReducedMotion = (onChange: () => void) => {
  const list = window.matchMedia(REDUCED_MOTION)

  list.addEventListener('change', onChange)

  return () => list.removeEventListener('change', onChange)
}

const getReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches

// False on the server and during hydration, so the markup always matches
const getServerReducedMotion = () => false

// How big the helix can be drawn: it fills the frame's height, unless its widest point (a card at the side, seen
// through the perspective at the front's depth) would leave less than the margin at the sides
const fitHelix = (
  width: number,
  height: number,
  cardWidth: number,
  helixRadius: number,
  perspective: number,
  centerScale: number
) => {
  const near = perspective / Math.max(1, perspective - helixRadius)
  const halfWidth = helixRadius * near + (cardWidth * centerScale * near) / 2
  const byWidth = (width / 2 - SIDE_MARGIN) / halfWidth

  return Math.min(MAX_FIT, Math.max(MIN_FIT, Math.min(height / DESIGN_HEIGHT, byWidth)))
}

// Which lap of the loop a card is on, and where on the helix that puts it: `along` runs from -half to half, top to bottom
const placeOnLoop = (slot: number, offset: number, spacing: number, length: number) => {
  const raw = slot * spacing - offset
  const lap = Math.floor((raw + length / 2) / length)

  return { lap, along: raw - lap * length }
}

// How far along the helix its ends can reach before the furthest of them, seen through the perspective, passes
// `reach` px above or below the middle. Looking down brings the top end nearer, so it is the one that grows: the ends
// are followed round a whole turn and the longest path that keeps every point inside is found by halving
const pathHalf = (reach: number, helixRadius: number, tilt: number, perspective: number) => {
  const lookDown = (tilt * Math.PI) / 180
  const cosTilt = Math.cos(lookDown)
  const sinTilt = Math.sin(lookDown)

  const furthest = (half: number) => {
    let most = 0

    for (let sample = 0; sample < 24; sample++) {
      const depth = helixRadius * Math.cos((sample / 24) * 2 * Math.PI)

      for (const along of [-half, half]) {
        const y = along * cosTilt + depth * sinTilt
        const z = depth * cosTilt - along * sinTilt

        most = Math.max(most, (Math.abs(y) * perspective) / Math.max(1, perspective - z))
      }
    }

    return most
  }

  let low = 0
  let high = reach * 2

  for (let step = 0; step < 24; step++) {
    const middle = (low + high) / 2

    if (furthest(middle) > reach) high = middle
    else low = middle
  }

  return low
}

const itemFor = (slot: number, lap: number, count: number, total: number) =>
  (((slot - lap * count) % total) + total) % total

const smoothstep = (value: number) => {
  const t = Math.min(1, Math.max(0, value))

  return t * t * (3 - 2 * t)
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

// Flies the panel's photo from a card's box on screen to its own place (or back): one uniform scale, so the photo never
// stretches, and a clip that trims it to the card's shape and corners on the way
const fly = (media: HTMLElement, from: DOMRect, cardRadius: number, back: boolean) => {
  const to = media.getBoundingClientRect()

  // The photo's own corners: rounded only on the panel's outer side, which turns with the layout
  const corners = getComputedStyle(media).borderRadius || '0px'
  const scale = Math.max(from.width / to.width, from.height / to.height)
  const insetX = Math.max(0, (to.width - from.width / scale) / 2)
  const insetY = Math.max(0, (to.height - from.height / scale) / 2)
  const moveX = from.left + from.width / 2 - (to.left + to.width / 2)
  const moveY = from.top + from.height / 2 - (to.top + to.height / 2)

  const card = {
    transform: `translate(${moveX}px, ${moveY}px) scale(${scale})`,
    clipPath: `inset(${insetY}px ${insetX}px round ${cardRadius / scale}px)`
  }

  const panel = { transform: 'translate(0px, 0px) scale(1)', clipPath: `inset(0px 0px round ${corners})` }

  return media.animate(back ? [panel, card] : [card, panel], {
    duration: FLY_DURATION,
    easing: FLY_EASING,
    fill: 'both'
  })
}

// `Label: value` lines into facts; a line without a colon is skipped
const parseDetails = (text?: string) =>
  (text ?? '').split('\n').flatMap(line => {
    const at = line.indexOf(':')

    return at > 0 ? [{ label: line.slice(0, at).trim(), value: line.slice(at + 1).trim() }] : []
  })

// A link to another site leaves this page open
const outside = (href?: string) => (/^https?:/.test(href ?? '') ? { target: '_blank', rel: 'noreferrer' } : {})

const ArrowIcon = ({ flip = false }: { flip?: boolean }) => (
  <svg viewBox='0 0 20 20' fill='none' aria-hidden className={cn('size-4', flip && '-scale-x-100')}>
    <path
      d='M8 4.5 13.5 10 8 15.5'
      stroke='currentColor'
      strokeWidth='1.8'
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
)

export function HelixGallery({
  backgroundColor,
  cardColor,
  captionColor,
  captionTextColor,
  panelColor,
  textColor,
  mutedColor,
  accentColor,
  lineColor,
  overlayColor,
  items = NO_ITEMS,
  captions = true,
  linkLabel = 'Read more',
  nextLabel = 'Next',
  font = NO_FONT,
  captionSize = 12,
  cardWidth = 100,
  cardHeight = 100,
  radius = 10,
  panelRadius = 24,
  spacing = 60,
  helixRadius = 170,
  perTurn = 7,
  rotation = 0,
  tilt = 0,
  perspective = 1000,
  centerScale = 1.2,
  edgeFade = 0.3,
  blur = 6,
  depthBlur = 0.6,
  speed = 0.55,
  direction = 'up',
  pauseOnHover = true,
  draggable = true,
  grayscale = false,
  expandable = true,
  overlayOpacity = 0.72,
  reducedMotion,
  onOpenChange,
  className,
  style,
  ...props
}: HelixGalleryProps) {
  const rootRef = useRef< HTMLDivElement>(null)
  const stageRef = useRef< HTMLDivElement>(null)
  const slotsRef = useRef< (HTMLElement | null)[]>([])
  const dialogRef = useRef< HTMLDivElement>(null)
  const mediaRef = useRef< HTMLDivElement>(null)
  const imageRef = useRef< HTMLImageElement>(null)
  const textRef = useRef< HTMLDivElement>(null)
  const closeRef = useRef< HTMLButtonElement>(null)
  const settingsRef = useRef< SettingsType | null>(null)
  const controlRef = useRef< ControlType | null>(null)
  const redrawRef = useRef< (() => void) | null>(null)
  const flightRef = useRef< Animation | null>(null)
  const closingRef = useRef(false)
  const keyboardRef = useRef(false)
  const returnRef = useRef< number | null>(null)
  const shownSlotRef = useRef< number | null>(null)
  const [size, setSize] = useState< { width: number; height: number } | null>(null)
  const [laps, setLaps] = useState< number[]>([])
  const [opened, setOpened] = useState< OpenType | null>(null)
  const systemReduce = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion)
  const reduce = reducedMotion ?? systemReduce
  const titleId = useId()

  // The card the Tab key lands on; the arrow keys move it
  const [current, setCurrent] = useState(0)

  const photos = items.filter(item => item.image)
  const photoCount = photos.length
  const gap = Math.max(10, spacing)
  const turn = Math.max(3, perTurn)

  const fit = size ? fitHelix(size.width, size.height, cardWidth, helixRadius, perspective, centerScale) : 1

  // As many cards as the frame holds, so both faded ends, where the loop joins, dissolve inside it
  const count = size && photoCount
    ? Math.min(
        MAX_CARDS,
        Math.max(turn + 1, Math.round((2 * pathHalf(size.height / (2 * fit), helixRadius, tilt, perspective)) / gap))
      )
    : 0

  const indexAt = (slot: number) => itemFor(slot, laps[slot] ?? 0, count, photoCount)

  const isOpen = opened !== null && opened.slot < count
  const openSlot = isOpen ? opened.slot : null
  const openIndex = isOpen ? opened.index % photoCount : 0
  const openItem = isOpen ? photos[openIndex] : null
  const facts = parseDetails(openItem?.details)
  const nextItem = isOpen && photoCount > 1 ? photos[(openIndex + 1) % photoCount] : null

  const fontFamily = font.fontFamily ? `'${font.fontFamily}', var(--font-sans, ui-sans-serif), sans-serif` : undefined
  const fontWeight = font.fontWeight ?? 600

  useLayoutEffect(() => {
    settingsRef.current = {
      spacing: gap,
      helixRadius,
      perTurn: turn,
      rotation,
      tilt,
      centerScale,
      edgeFade: Math.min(0.5, Math.max(0, edgeFade)),
      depthBlur: Math.min(1, Math.max(0, depthBlur)),
      speed,
      direction,
      pauseOnHover,
      draggable,
      fit,
      cardRadius: radius * fit * centerScale
    }
    redrawRef.current?.()
  })

  useEffect(() => {
    const root = rootRef.current

    if (!root) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect

      setSize(current =>
        current && Math.abs(current.width - width) < 1 && Math.abs(current.height - height) < 1
          ? current
          : { width, height }
      )
    })

    observer.observe(root)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const root = stageRef.current

    if (!root || !count) return

    const lapOf = new Array< number>(count).fill(0)
    const lift = new Float32Array(count)
    const reachableOf = new Array< boolean>(count).fill(true)
    const blurs = slotsRef.current.map(slot => slot?.querySelector< HTMLElement>('[data-blur]') ?? null)

    let offset = 0
    let pace = 0
    let velocity = 0
    let hoveredSlot = -1
    let focused = false
    let visible = true
    let pressed = false
    let dragging = false
    let startX = 0
    let startY = 0
    let lastX = 0
    let lastY = 0
    let lastTime = 0
    let swallowClick = false
    let frame = 0
    let previous = 0
    let held = false

    // A glide that brings a card to the middle: where it started, where it ends, how long it takes, what follows it
    let turnFrom = 0
    let turnTo = 0
    let turnTime = -1
    let turnDuration = 0
    let arrive: (() => void) | null = null

    const targetPace = (settings: SettingsType) =>
      reduce || dragging || held || (settings.pauseOnHover && (hoveredSlot >= 0 || focused))
        ? 0
        : settings.speed * settings.spacing * (settings.direction === 'down' ? -1 : 1)

    const draw = (delta: number) => {
      const settings = settingsRef.current

      if (!settings) return

      const length = count * settings.spacing
      const half = length / 2
      const step = (2 * Math.PI) / settings.perTurn
      const turnBy = (settings.rotation * Math.PI) / 180
      const lookDown = (settings.tilt * Math.PI) / 180
      const cosTilt = Math.cos(lookDown)
      const sinTilt = Math.sin(lookDown)
      const fadeStart = 1 - settings.edgeFade
      const liftEase = delta ? 1 - Math.exp(-delta / LIFT_EASE) : 1
      let lapsChanged = false

      for (let slot = 0; slot < count; slot++) {
        const card = slotsRef.current[slot]

        if (!card) continue

        const { lap, along } = placeOnLoop(slot, offset, settings.spacing, length)

        if (lap !== lapOf[slot]) {
          lapOf[slot] = lap
          lapsChanged = true
        }

        // Its turn round the axis follows from how far along it is: one `perTurn` of cards make a full circle
        const angle = (along / settings.spacing) * step + turnBy
        const x = settings.helixRadius * Math.sin(angle)
        const depth = settings.helixRadius * Math.cos(angle)

        // Looking down tips the helix's front down and its top back
        const y = along * cosTilt + depth * sinTilt
        const z = depth * cosTilt - along * sinTilt

        const fromMiddle = Math.min(1, Math.abs(along) / half)
        const fade = settings.edgeFade > 0 ? smoothstep((fromMiddle - fadeStart) / settings.edgeFade) : 0
        const back = (1 - Math.cos(angle)) / 2

        lift[slot] += ((slot === hoveredSlot ? 1 : 0) - lift[slot]) * liftEase

        const scale =
          (1 + ((settings.centerScale - 1) * (1 + Math.cos(Math.PI * fromMiddle))) / 2) * (1 + LIFT_SCALE * lift[slot])

        card.style.transform = `translate3d(${x * settings.fit}px, ${y * settings.fit}px, ${z * settings.fit}px) scale(${scale})`
        card.style.opacity = String(1 - fade)

        // A card all but faded out at an end can't be hovered, pressed or clicked
        const reachable = fade < 0.85

        if (reachable !== reachableOf[slot]) {
          reachableOf[slot] = reachable
          card.style.pointerEvents = reachable ? '' : 'none'
        }

        const blurLayer = blurs[slot]

        if (blurLayer) blurLayer.style.opacity = String(Math.max(fade, back * settings.depthBlur) * (1 - lift[slot]))
      }

      if (lapsChanged) setLaps([...lapOf])
    }

    // Nothing left to move: the helix is held still, its momentum is spent and every card has finished rising or settling
    const settled = () => {
      const settings = settingsRef.current

      if (!settings) return true

      if (pressed || turnTime >= 0 || targetPace(settings) || Math.abs(pace) > 0.05 || Math.abs(velocity) > 0.5) {
        return false
      }

      return lift.every((value, slot) => Math.abs(value - (slot === hoveredSlot ? 1 : 0)) < 0.002)
    }

    const loop = (time: number) => {
      const settings = settingsRef.current
      const delta = previous ? Math.min(0.05, (time - previous) / 1000) : 0

      previous = time

      if (turnTime >= 0) {
        turnTime += delta
        pace = 0
        velocity = 0

        const progress = turnDuration ? Math.min(1, turnTime / turnDuration) : 1

        offset = turnFrom + (turnTo - turnFrom) * easeOutCubic(progress)

        if (progress >= 1) {
          turnTime = -1

          const done = arrive

          arrive = null
          draw(delta)
          done?.()
        }
      } else if (settings && !dragging) {
        pace += (targetPace(settings) - pace) * (delta ? 1 - Math.exp(-delta / PACE_EASE) : 0)
        velocity *= delta ? Math.exp(-delta / INERTIA) : 1
        offset += (pace + velocity) * delta
      }

      draw(delta)
      frame = visible && !document.hidden && !settled() ? requestAnimationFrame(loop) : 0

      if (!frame) previous = 0
    }

    const wake = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(loop)
    }

    // Cards show a grab hand; while a drag is on, the whole stage shows the closed hand, wherever the pointer strays
    const grabbing = (on: boolean) => {
      root.style.setProperty('--hg-cursor', on ? 'grabbing' : settingsRef.current?.draggable ? 'grab' : 'auto')
      root.style.cursor = on ? 'grabbing' : ''
    }

    // A move along the screen becomes a move along the helix: up and down directly, sideways round the front of it
    const alongFrom = (dx: number, dy: number, settings: SettingsType) =>
      (-dy - ((dx / settings.helixRadius) * settings.spacing * settings.perTurn) / (2 * Math.PI)) / settings.fit

    // Only a press on a card starts a drag: the empty space round the helix stays the page's
    const onDown = (event: PointerEvent) => {
      if (!settingsRef.current?.draggable || held || event.button !== 0) return
      if (!(event.target as Element).closest('[data-card]')) return

      pressed = true
      startX = lastX = event.clientX
      startY = lastY = event.clientY
      lastTime = event.timeStamp
      grabbing(true)
    }

    const onMove = (event: PointerEvent) => {
      const settings = settingsRef.current

      if (event.pointerType === 'mouse' && !pressed) {
        const slot = (event.target as Element).closest< HTMLElement>('[data-card]')
        const next = slot ? Number(slot.dataset.card) : -1

        if (next !== hoveredSlot) {
          hoveredSlot = next
          wake()
        }
      }

      if (!pressed || !settings) return

      if (!dragging) {
        if (Math.hypot(event.clientX - startX, event.clientY - startY) < DRAG_START) return

        dragging = true
        velocity = 0
        pace = 0
        hoveredSlot = -1
        root.setPointerCapture(event.pointerId)
      }

      const moved = alongFrom(event.clientX - lastX, event.clientY - lastY, settings)
      const elapsed = Math.max(1, event.timeStamp - lastTime) / 1000

      offset += moved
      velocity = velocity * 0.4 + (moved / elapsed) * 0.6
      lastX = event.clientX
      lastY = event.clientY
      lastTime = event.timeStamp
      draw(0)
    }

    const onUp = (event: PointerEvent) => {
      if (!pressed) return

      pressed = false
      grabbing(false)

      if (!dragging) return

      dragging = false
      swallowClick = true

      // A pointer that stopped before letting go throws nothing
      if (event.timeStamp - lastTime > 80 || reduce) velocity = 0

      if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId)
      wake()
    }

    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return

      swallowClick = false
      event.preventDefault()
      event.stopPropagation()
    }

    const onLeave = () => {
      hoveredSlot = -1
      wake()
    }

    // Only keyboard focus holds the helix: a card a mouse clicked keeps its focus, which mustn't stop it for good
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Element

      focused = target.matches(':focus-visible')

      const slot = target.closest< HTMLElement>('[data-card]')

      hoveredSlot = slot ? Number(slot.dataset.card) : -1

      // A card reached with the keyboard glides to the middle, so it is never focused while faded at an end
      if (slot && !held && target.matches(':focus-visible')) focus(Number(slot.dataset.card))
      wake()
    }

    const onFocusOut = (event: FocusEvent) => {
      if (root.contains(event.relatedTarget as Node | null)) return

      focused = false
      hoveredSlot = -1
      wake()
    }

    function focus(slot: number, done?: () => void) {
      const settings = settingsRef.current

      if (!settings) return void done?.()

      const { along } = placeOnLoop(slot, offset, settings.spacing, count * settings.spacing)

      turnFrom = offset
      turnTo = offset + along
      turnTime = 0
      turnDuration = reduce
        ? 0
        : Math.min(FOCUS_MAX, Math.max(FOCUS_MIN, (Math.abs(along) / settings.spacing) * FOCUS_PER_CARD))
      arrive = done ?? null
      wake()
    }

    controlRef.current = {
      focus,

      // Slides on from wherever a glide in progress was heading, so quick steps add up
      shift: cards => {
        const settings = settingsRef.current

        if (!settings) return

        const from = turnTime >= 0 ? turnTo : offset

        turnFrom = offset
        turnTo = from + cards * settings.spacing
        turnTime = 0
        turnDuration = reduce
          ? 0
          : Math.min(FOCUS_MAX, Math.max(FOCUS_MIN, (Math.abs(turnTo - offset) / settings.spacing) * FOCUS_PER_CARD))
        arrive = null
        wake()
      },
      hold: on => {
        held = on

        if (on) {
          velocity = 0
          hoveredSlot = -1
        }

        wake()
      }
    }

    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake()
    })

    // A still frame now, so the cards are in place before the first tick or under reduced motion
    draw(0)
    grabbing(false)

    redrawRef.current = () => {
      if (!frame) draw(0)
      grabbing(pressed)
      wake()
    }

    onScreen.observe(root)
    root.addEventListener('pointerdown', onDown)
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerup', onUp)
    root.addEventListener('pointercancel', onUp)
    root.addEventListener('pointerleave', onLeave)
    root.addEventListener('click', onClick, true)
    root.addEventListener('focusin', onFocusIn)
    root.addEventListener('focusout', onFocusOut)
    document.addEventListener('visibilitychange', wake)
    wake()

    return () => {
      cancelAnimationFrame(frame)
      onScreen.disconnect()
      root.removeEventListener('pointerdown', onDown)
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointercancel', onUp)
      root.removeEventListener('pointerleave', onLeave)
      root.removeEventListener('click', onClick, true)
      root.removeEventListener('focusin', onFocusIn)
      root.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('visibilitychange', wake)
      redrawRef.current = null
      controlRef.current = null
    }
  }, [count, reduce])

  const open = (slot: number, byKeyboard: boolean) => {
    if (!expandable || isOpen || closingRef.current) return

    keyboardRef.current = byKeyboard
    controlRef.current?.hold(true)
    const index = indexAt(slot)

    controlRef.current?.focus(slot, () => {
      setOpened({ slot, index })
      onOpenChange?.(index)
    })
  }

  const close = useCallback(() => {
    const dialog = dialogRef.current
    const media = mediaRef.current
    const slot = shownSlotRef.current

    if (slot === null || !dialog || closingRef.current) return

    const card = slotsRef.current[slot]
    const settings = settingsRef.current

    closingRef.current = true
    dialog.dataset.state = 'closing'
    flightRef.current?.cancel()

    const done = () => {
      closingRef.current = false
      flightRef.current = null
      setOpened(null)
      onOpenChange?.(null)
      controlRef.current?.hold(false)

      // Back to the card it came from, only when the keyboard opened it (a mouse user's focus would pause the helix)
      returnRef.current = keyboardRef.current ? slot : null
    }

    if (reduce || !card || !media || !settings) return void setTimeout(done, 220)

    flightRef.current = fly(media, card.getBoundingClientRect(), settings.cardRadius, true)
    flightRef.current.finished.then(done, () => {})
  }, [reduce, onOpenChange])

  // Steps the open view on by some photos; the helix slides the same number of cards behind it, so closing lands on
  // the card that shows the photo
  const go = useCallback(
    (delta: number) => {
      if (!opened || closingRef.current || !count || !delta) return

      const next = {
        slot: (((opened.slot + delta) % count) + count) % count,
        index: (((opened.index + delta) % photoCount) + photoCount) % photoCount
      }

      setOpened(next)
      onOpenChange?.(next.index)
      controlRef.current?.shift(delta)
    },
    [opened, count, photoCount, onOpenChange]
  )

  // Stepping to another photo: it and its text fade in over the last
  useLayoutEffect(() => {
    const previous = shownSlotRef.current

    shownSlotRef.current = openSlot

    if (previous === null || openSlot === null || previous === openSlot || reduce) return

    imageRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: FLY_EASING })
    textRef.current?.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0px)' }
      ],
      { duration: 420, easing: FLY_EASING }
    )
  }, [openSlot, reduce])

  // A card opens: its photo flies out to the middle, then the info card, the bar, the strip and the shade fade in
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const media = mediaRef.current
    const slot = shownSlotRef.current
    const settings = settingsRef.current

    if (!isOpen || !dialog || !media || slot === null) return

    const card = slotsRef.current[slot]

    dialog.dataset.state = 'enter'
    flightRef.current?.cancel()

    if (!reduce && card && settings) {
      flightRef.current = fly(media, card.getBoundingClientRect(), settings.cardRadius, false)
    }

    const frame = requestAnimationFrame(() => {
      dialog.dataset.state = 'open'
      closeRef.current?.focus({ preventScroll: true })
    })

    return () => cancelAnimationFrame(frame)
  }, [isOpen, reduce])

  // The cards can take focus again only once the panel is gone
  useEffect(() => {
    if (isOpen || returnRef.current === null) return

    slotsRef.current[returnRef.current]?.focus({ preventScroll: true })
    returnRef.current = null
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') go(1)
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') go(-1)
    }

    document.addEventListener('keydown', onKey)

    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, close, go])

  // Arrow keys walk the focus along the helix, which glides each card to the middle
  const counter = (value: number) => String(value).padStart(2, '0')

  const onCardKey = (event: ReactKeyboardEvent, slot: number) => {
    const delta =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? -1
          : 0

    if (!delta || !count) return

    event.preventDefault()
    slotsRef.current[(slot + delta + count) % count]?.focus({ preventScroll: true })
  }

  // Tab goes round inside the open panel
  const keepFocus = (event: ReactKeyboardEvent< HTMLDivElement>) => {
    if (event.key !== 'Tab') return

    const stops = Array.from(
      event.currentTarget.querySelectorAll< HTMLElement>('a[href], button:not([tabindex="-1"])')
    ).filter(stop => stop.offsetParent !== null)

    const edge = event.shiftKey ? stops[0] : stops[stops.length - 1]

    if (document.activeElement !== edge) return

    event.preventDefault()
    ;(event.shiftKey ? stops[stops.length - 1] : stops[0])?.focus()
  }

  const width = cardWidth * fit
  const height = cardHeight * fit

  return (
    <div
      role='group'
      aria-label='Photo gallery'
      data-slot='helix-gallery'
      {...props}
      ref={rootRef}
      className={cn(
        '@container-size absolute inset-0 touch-pan-y overflow-hidden bg-background select-none [-webkit-tap-highlight-color:transparent]',
        reduce && '[&_*]:transition-none!',
        className
      )}
      style={
        {
          '--hg-blur': `${blur * fit}px`,
          '--hg-ring': captionColor ?? 'var(--color-ring)',
          '--hg-overlay': overlayOpacity,
          backgroundColor,
          fontFamily,
          ...style
        } as CSSProperties
      }
    >
      <div ref={stageRef} inert={isOpen} className='absolute inset-0' style={{ perspective: perspective * fit }}>
        <div className='absolute top-1/2 left-1/2 size-0 transform-3d'>
          {Array.from({ length: count }, (_, slot) => {
            const item = photos[indexAt(slot)]
            const Card = expandable ? 'button' : item.href ? 'a' : 'div'

            return (
              <Card
                key={slot}
                ref={(element: HTMLElement | null) => {
                  slotsRef.current[slot] = element
                }}
                data-card={slot}
                type={expandable ? 'button' : undefined}
                href={!expandable ? item.href : undefined}
                {...(!expandable && outside(item.href))}
                aria-label={expandable ? `Open ${item.title || 'photo'}` : undefined}
                onClick={expandable ? event => open(slot, event.detail === 0) : undefined}
                tabIndex={expandable || item.href ? (slot === Math.min(current, count - 1) ? 0 : -1) : undefined}
                onFocus={() => setCurrent(slot)}
                onKeyDown={event => onCardKey(event, slot)}
                draggable={false}
                className={cn(
                  'group absolute block opacity-0 will-change-transform outline-hidden focus-visible:ring-2 focus-visible:ring-(--hg-ring) focus-visible:ring-offset-2 focus-visible:ring-offset-transparent',
                  draggable ? 'cursor-(--hg-cursor)' : expandable && 'cursor-pointer'
                )}
                style={{ width, height, left: -width / 2, top: -height / 2, borderRadius: radius * fit }}
              >
                <span
                  className={cn('absolute inset-0 overflow-hidden bg-muted', openSlot === slot && 'invisible')}
                  style={{ borderRadius: radius * fit, backgroundColor: cardColor }}
                >
                  <img
                    src={item.image}
                    alt={expandable ? '' : (item.title ?? '')}
                    draggable={false}
                    decoding='async'
                    className={cn(
                      'pointer-events-none size-full object-cover',
                      grayscale &&
                        'grayscale transition-[filter] duration-500 group-hover:grayscale-0 group-focus-visible:grayscale-0'
                    )}
                  />
                  {/* A blurred copy faded in and out: the frame loop only ever changes its opacity */}
                  <img
                    data-blur
                    src={item.image}
                    alt=''
                    aria-hidden
                    draggable={false}
                    decoding='async'
                    className={cn(
                      'pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-0 blur-(--hg-blur) will-change-[opacity]',
                      grayscale && 'grayscale'
                    )}
                  />
                </span>
                {captions && item.title && openSlot !== slot ? (
                  <span
                    className='pointer-events-none absolute top-full bg-foreground text-background left-1/2 mt-2 -translate-x-1/2 rounded-full px-2.5 py-1 leading-none whitespace-nowrap opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100'
                    style={{
                      backgroundColor: captionColor,
                      color: captionTextColor,
                      fontSize: captionSize * Math.min(1, fit),
                      fontWeight
                    }}
                  >
                    {item.title}
                  </span>
                ) : null}
              </Card>
            )
          })}
        </div>
      </div>

      {openItem ? (
        <div
          ref={dialogRef}
          role='dialog'
          aria-modal='true'
          aria-labelledby={titleId}
          onKeyDown={keepFocus}
          className='group/dialog absolute inset-0 z-10 flex items-center justify-center p-4 @2xl:p-8'
        >
          <button
            type='button'
            tabIndex={-1}
            aria-hidden
            onClick={close}
            className='absolute inset-0 bg-black opacity-0 transition-opacity duration-500 group-data-[state=open]/dialog:opacity-(--hg-overlay)'
            style={{ backgroundColor: overlayColor }}
          />
          <div className='relative flex h-[92%] max-h-[760px] w-[min(960px,100%)] flex-col @2xl:h-[min(580px,92%)] @2xl:flex-row'>
            {/* The panel's surface fades in under the flying photo */}
            <span
              aria-hidden
              className='bg-card absolute inset-0 scale-[0.97] opacity-0 transition-[opacity,scale] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=closing]/dialog:duration-300 group-data-[state=open]/dialog:scale-100 group-data-[state=open]/dialog:opacity-100'
              style={{ backgroundColor: panelColor, borderRadius: panelRadius }}
            />

            {/* The photo runs to the panel's edge, rounded only on its outer side */}
            <div
              ref={mediaRef}
              className='relative min-h-0 flex-[0.7] overflow-hidden bg-muted rounded-t-(--hg-radius) will-change-transform @2xl:w-[46%] @2xl:flex-none @2xl:rounded-l-(--hg-radius) @2xl:rounded-tr-none'
              style={{ '--hg-radius': `${panelRadius}px`, backgroundColor: cardColor } as CSSProperties}
            >
              <img
                ref={imageRef}
                key={openIndex}
                src={openItem.image}
                alt={openItem.title ?? ''}
                decoding='async'
                draggable={false}
                className={cn(
                  'absolute inset-0 size-full object-cover',
                  grayscale &&
                    'grayscale transition-[filter] delay-200 duration-700 group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-500 group-data-[state=open]/dialog:grayscale-0'
                )}
              />
            </div>

            <div className='relative flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-5 overflow-y-auto p-5 *:shrink-0 @2xl:px-9 @2xl:py-7'>
              {/* The entry's heading line: its category, a hairline, which of how many, and the way out */}
              <div className='flex items-center gap-3'>
                <p
                  className='text-muted-foreground -translate-y-1 text-[11px] font-medium tracking-[0.18em] uppercase opacity-0 transition-[opacity,translate] delay-150 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=closing]/dialog:translate-y-0 group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-200 group-data-[state=open]/dialog:translate-y-0 group-data-[state=open]/dialog:opacity-100'
                  style={{ color: mutedColor }}
                >
                  {openItem.subtitle}
                </p>
                <span
                  aria-hidden
                  className='bg-border h-px flex-1 origin-left scale-x-0 transition-[scale] delay-200 duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-200 group-data-[state=open]/dialog:scale-x-100'
                  style={{ backgroundColor: lineColor }}
                />
                <p
                  className='text-muted-foreground -translate-y-1 text-xs tabular-nums opacity-0 transition-[opacity,translate] delay-150 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=closing]/dialog:translate-y-0 group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-200 group-data-[state=open]/dialog:translate-y-0 group-data-[state=open]/dialog:opacity-100'
                  style={{ color: mutedColor }}
                >
                  <span className='text-primary' style={{ color: accentColor, fontWeight }}>{counter(openIndex + 1)}</span> /{' '}
                  {counter(photoCount)}
                </p>
                <button
                  ref={closeRef}
                  type='button'
                  aria-label='Close'
                  onClick={close}
                  className='text-card-foreground -mr-1.5 grid size-8 shrink-0 pointer-coarse:size-11 cursor-pointer place-items-center rounded-full opacity-0 transition-[opacity,background-color] delay-200 duration-500 outline-hidden group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-200 group-data-[state=open]/dialog:opacity-100 hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-current'
                  style={{ color: textColor }}
                >
                  <svg viewBox='0 0 20 20' fill='none' aria-hidden className='size-4'>
                    <path d='m5.5 5.5 9 9m0-9-9 9' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' />
                  </svg>
                </button>
              </div>

              <div
                ref={textRef}
                aria-live='polite'
                className='flex translate-y-3 flex-col gap-3 opacity-0 transition-[opacity,translate] delay-150 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=closing]/dialog:translate-y-0 group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-200 group-data-[state=open]/dialog:translate-y-0 group-data-[state=open]/dialog:opacity-100'
              >
                <h2
                  id={titleId}
                  className='text-card-foreground text-3xl leading-[1.05] tracking-tight text-balance @2xl:text-[2.5rem]'
                  style={{ color: textColor, fontWeight }}
                >
                  {openItem.title || `Photo ${openIndex + 1}`}
                </h2>
                {openItem.description ? (
                  <p
                    className='text-muted-foreground max-w-md text-sm leading-relaxed text-pretty @2xl:text-[15px]'
                    style={{ color: mutedColor }}
                  >
                    {openItem.description}
                  </p>
                ) : null}
              </div>

              {facts.length ? (
                <dl
                  className='border-border flex translate-y-3 flex-col border-b opacity-0 transition-[opacity,translate] delay-200 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=closing]/dialog:translate-y-0 group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-200 group-data-[state=open]/dialog:translate-y-0 group-data-[state=open]/dialog:opacity-100'
                  style={{ borderColor: lineColor }}
                >
                  {facts.map((fact, index) => (
                    <div
                      key={index}
                      className='border-border grid grid-cols-[7.5rem_1fr] items-baseline gap-4 border-t py-2.5'
                      style={{ borderColor: lineColor }}
                    >
                      <dt className='text-muted-foreground text-[11px] font-medium tracking-[0.18em] uppercase' style={{ color: mutedColor }}>
                        {fact.label}
                      </dt>
                      <dd className='text-card-foreground text-sm leading-snug' style={{ color: textColor }}>
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              <div className='mt-auto flex translate-y-3 flex-col gap-4 opacity-0 transition-[opacity,translate] delay-250 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=closing]/dialog:translate-y-0 group-data-[state=closing]/dialog:delay-0 group-data-[state=closing]/dialog:duration-200 group-data-[state=open]/dialog:translate-y-0 group-data-[state=open]/dialog:opacity-100'>
                {/* The next photo along the spiral, a step away */}
                {nextItem && nextLabel ? (
                  <button
                    type='button'
                    onClick={() => go(1)}
                    className='border-border text-card-foreground group/next hidden cursor-pointer items-center gap-3 rounded-xl border p-2 pr-4 text-left transition-colors outline-hidden hover:bg-current/5 focus-visible:ring-2 focus-visible:ring-current @2xl:[@container(min-height:600px)]:flex'
                    style={{ borderColor: lineColor, color: textColor }}
                  >
                    <span
                      className='bg-muted size-12 shrink-0 overflow-hidden rounded-lg'
                      style={{ backgroundColor: cardColor }}
                    >
                      <img
                        src={nextItem.image}
                        alt=''
                        decoding='async'
                        draggable={false}
                        className={cn(
                          'size-full object-cover transition-[filter] duration-500',
                          grayscale && 'grayscale group-hover/next:grayscale-0'
                        )}
                      />
                    </span>
                    <span className='flex min-w-0 flex-1 flex-col gap-1'>
                      <span
                        className='text-muted-foreground text-[11px] font-medium tracking-[0.18em] uppercase'
                        style={{ color: mutedColor }}
                      >
                        {nextLabel}
                      </span>
                      <span className='truncate text-sm'>{nextItem.title}</span>
                    </span>
                    <span className='transition-transform duration-300 group-hover/next:translate-x-0.5'>
                      <ArrowIcon />
                    </span>
                  </button>
                ) : null}

                <div className='flex items-center gap-2'>
                  {openItem.href ? (
                    <a
                      href={openItem.href}
                      {...outside(openItem.href)}
                      className='text-primary group/link mr-auto inline-flex items-center gap-1.5 rounded-sm text-sm font-medium underline decoration-current/40 underline-offset-[6px] transition-[text-decoration-color] outline-hidden hover:decoration-current focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-4 focus-visible:ring-offset-transparent'
                      style={{ color: accentColor }}
                    >
                      {linkLabel}
                      <svg
                        viewBox='0 0 20 20'
                        fill='none'
                        aria-hidden
                        className='size-3.5 transition-transform duration-300 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5'
                      >
                        <path
                          d='M6.5 13.5 13.5 6.5M7.5 6.5h6v6'
                          stroke='currentColor'
                          strokeWidth='1.7'
                          strokeLinecap='round'
                          strokeLinejoin='round'
                        />
                      </svg>
                    </a>
                  ) : null}
                  {[-1, 1].map(delta => (
                    <button
                      key={delta}
                      type='button'
                      aria-label={delta < 0 ? 'Previous' : 'Next'}
                      onClick={() => go(delta)}
                      className={cn(
                        'border-border text-card-foreground grid size-9 shrink-0 pointer-coarse:size-11 cursor-pointer place-items-center rounded-full border transition-colors outline-hidden hover:bg-current/10 focus-visible:ring-2 focus-visible:ring-current',
                        delta < 0 && !openItem.href && 'ml-auto'
                      )}
                      style={{ borderColor: lineColor, color: textColor }}
                    >
                      <ArrowIcon flip={delta < 0} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

HelixGallery.displayName = 'HelixGallery'

export default HelixGallery
