'use client'

/**
 * Meteor Grid Background: a 3D animated background in plain three.js. A field of graphite blocks lit from below rolls
 * into view, scan waves of light sweep across it lifting the blocks, meteors fall and break on an invisible hex shield,
 * and a click sends a pulse ringing out through the field. The camera leans toward the cursor; bloom, fog and a vignette
 * finish it. Fills its nearest positioned parent, renders only while on screen, and honours reduced motion.
 *
 * Dependencies: react, three.
 *
 * Usage:
 * <section className="relative h-[600px]">
 *   <MeteorGrid />
 *   <h1 className="relative">Your headline< /h1>
 * </section>
 */

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ComponentProps } from 'react'
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  HalfFloatType,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

type ClassValue = string | false | null | undefined

/** Joins class names, skipping empty ones */
const cn = (...classes: ClassValue[]) => classes.filter(Boolean).join(' ')

/**
 * Props for MeteorGrid. It fills its nearest positioned parent: put it first inside a `relative` element and give the
 * content over it `relative`. Clicks are read on that parent, so the background never blocks your content.
 */
export interface MeteorGridProps extends Omit< ComponentProps< 'div'>, 'color' | 'children' | 'ref'> {
  /** The sky and the fog the far blocks fade into. Default `#060405`. */
  backgroundColor?: string

  /** The graphite of the blocks. Default `#2d2a2e`. */
  blockColor?: string

  /** The ember light under the field, rising between the blocks, and the haze along the horizon. Default `#bb3414`. */
  glowColor?: string

  /** The scan waves, the shield's hexagons where a meteor breaks, a saved block and the click pulse. Default `#fbac2d`. */
  scanColor?: string

  /** The meteors, their trail and dashed path, and the block they aim at. Default `#ee2301`. */
  meteorColor?: string

  /** The shards a meteor breaks into. Default `#ff6a3d`. */
  shardColor?: string

  /** How tall the field rolls, in blocks. Default `1.1`. */
  fieldHeight?: number

  /** Scan waves crossing the field at once, 1 or 2. Default `2`. */
  waves?: number

  /** Seconds a scan wave takes to cross the field. Default `8`. */
  waveDuration?: number

  /** How wide a scan wave is; larger lifts more blocks at once. Default `12`. */
  waveWidth?: number

  /** How much a scan wave lifts the blocks it passes, as a share of their height. Default `0.32`. */
  waveLift?: number

  /** How bright the wall of light leading each wave is; 0 removes it. Default `0.35`. */
  wallGlow?: number

  /** Meteors come down on the field and break on an invisible shield above it. Default `true`. */
  meteors?: boolean

  /** Seconds between meteors. Default `3.6`. */
  meteorInterval?: number

  /** Seconds a meteor takes to reach the shield. Default `2.2`. */
  meteorFlight?: number

  /** A click on the field sends a pulse ringing out through the blocks, breaking every meteor in flight. Default `true`. */
  clickPulse?: boolean

  /** How fast the pulse ring travels, in blocks a second. Default `16`. */
  pulseSpeed?: number

  /** How far the camera leans toward the cursor, in blocks; 0 holds it still. Default `0.8`. */
  parallax?: number

  /** Glow around the brightest light; 0 turns it off. Default `0.5`. */
  bloom?: number

  /** How dark the corners are, 0–1. Default `0.45`. */
  vignette?: number

  /** The field rises out of the floor when it first shows; off starts it complete. Default `true`. */
  riseIn?: boolean

  /** Forces reduced motion on (`true`, a still frame) or off (`false`). Default: follows `prefers-reduced-motion`. */
  reducedMotion?: boolean
}

// The component's own settings, read by the scene every frame
type SettingsType = Required< Omit< MeteorGridProps, keyof ComponentProps< 'div'> | 'reducedMotion'>>

// Caps the canvas resolution; the bloom softens it anyway, so more costs GPU time without looking sharper
const MAX_PIXEL_RATIO = 1.5

// Below this width, in px, the field has fewer blocks, lighter on phones
const COMPACT_WIDTH = 768

// Blocks across and deep, and on a narrow component
const COLUMNS = 64
const ROWS = 40
const COMPACT_COLUMNS = 36
const COMPACT_ROWS = 30

// Seconds the field takes to rise; the waves start partway through it
const INTRO_SECONDS = 2

// The wall of light that leads a wave, in blocks
const WALL_HEIGHT = 2.6

// The shield meteors break on, in blocks above the ground. It only shows where it is hit
const SHIELD_HEIGHT = 2.8

// When the first meteor arrives, in seconds
const FIRST_METEOR = 2.6

// How long a click pulse lasts, in seconds
const PULSE_LIFE = 1.6

// Pressing one of these is meant for it, not for the field
const NO_PULSE = 'a, button, input, select, textarea, label, [data-ui]'

// The moment the field is frozen at for a visitor who asks for reduced motion
const STILL_AT = 3

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

// Bloom: the share of the `bloom` prop given to three's bloom pass, its spread and the brightness it starts at
const BLOOM_SCALE = 0.9
const BLOOM_RADIUS = 0.4
const BLOOM_THRESHOLD = 0.72

// Picking helpers, used only within one frame, so every instance can share them
const RAY = new Raycaster()
const ROOF_PLANE = new Plane(new Vector3(0, 1, 0), -0.5)
const HIT = new Vector3()
const DUMMY = new Object3D()
const DIR = new Vector3()
const TAIL = new Vector3()
const TIP = new Vector3()
const ORIGIN = new Vector3()

// How bright the lights are, in three's physical units: the glow over a target, and an impact flash at its peak
const THREAT_GLOW = 2.5
const IMPACT_FLASH = 12

// Meteors in flight at once. Each is a stream of pieces, the gap between them in blocks, and their size
const POOL = 3
const PACKETS = 6
const GAP = 0.55
const PACKET_SIZE = 0.13

// Each piece breaks into this many shards, which scatter and fade over SHARD_LIFE seconds
const SHARDS = 5
const SHARD_LIFE = 0.75

// How long the shield's hex patch and the saved block's glow take to fade once the last piece breaks
const INTERCEPT_FADE = 2.2

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453

  return s - Math.floor(s)
}

const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

const noise = (x: number, y: number) => {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = smooth(x - xi)
  const v = smooth(y - yi)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

// `info` is the block's roll (0–1, × fieldHeight in the shader) and a random seed
type BlockType = { x: number; z: number; info: [number, number]; sx: number; sz: number }

// A field of low blocks with gently rolling heights
const buildField = (columns: number, rows: number) => {
  const blocks: BlockType[] = []

  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      const seed = hash(c * 1.7, r * 2.3)
      const roll = Math.pow(noise(c * 0.08, r * 0.08) * 0.7 + noise(c * 0.25, r * 0.25) * 0.3, 1.5)

      blocks.push({
        x: c - columns / 2 + 0.5,
        z: 6 - r,
        info: [roll, seed],
        sx: 0.9 - seed * 0.04,
        sz: 0.9 - hash(r, c) * 0.04
      })
    }
  }

  return blocks
}

// A block's resting height, the shader's `0.2 + aInfo.x * uHeight`
const heightOf = (block: BlockType, fieldHeight: number) => 0.2 + block.info[0] * fieldHeight

type Uniform< T = number> = { value: T }

type UniformsType = {
  uTime: Uniform
  uSweep: Uniform< number[]>
  uIntro: Uniform
  uPulse: Uniform< number[]>
  uThreat: Uniform< number[]>
  uThreatOn: Uniform
  uContained: Uniform
  uWaveWidth: Uniform
  uBreathe: Uniform
  uPulseSpeed: Uniform
  uHeight: Uniform
  uFlare: Uniform< Color>
  uAmber: Uniform< Color>
  uEmber: Uniform< Color>
}

/**
 * Graphite blocks, lit from below at their base by the glowing floor. Two scan waves loop across the field and lift
 * each block as they pass, with a soft band of light on the tops; a click sends a pulse that rings out from where it
 * landed, kicking the blocks up as it passes; a meteor's target glows until it is stopped, then turns the scan color
 */
const blockMaterial = (uniforms: UniformsType) => {
  const material = new MeshStandardMaterial({ roughness: 0.62, metalness: 0.16 })

  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 aInfo;
        uniform float uTime;
        uniform vec2 uSweep;
        uniform float uIntro;
        uniform vec4 uPulse;
        uniform vec2 uThreat;
        uniform float uThreatOn;
        uniform float uWaveWidth;
        uniform float uBreathe;
        uniform float uPulseSpeed;
        uniform float uHeight;
        varying vec3 vObjNormal;
        varying float vWave;
        varying float vPulse;
        varying float vThreat;
        varying float vLocalY;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 origin = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 d = origin.x - uSweep;
        vec2 waves = exp(-d * d / uWaveWidth);
        float wave = max(waves.x, waves.y);
        float ring = (length(origin.xz - uPulse.xy) - uPulse.z * uPulseSpeed) / 1.1;
        float pulse = exp(-ring * ring) * uPulse.w;
        float rise = clamp(uIntro * 1.4 - (6.0 - origin.z) / 50.0, 0.0, 1.0);
        rise = 1.0 - (1.0 - rise) * (1.0 - rise) * (1.0 - rise);
        float idle = sin(uTime * 0.6 + aInfo.y * 6.2831) * 0.03;
        vObjNormal = normal;
        vLocalY = position.y;
        vWave = wave;
        vPulse = pulse;
        vThreat = 1.0 - smoothstep(0.2, 0.6, length(origin.xz - uThreat));
        transformed.y *= (0.2 + aInfo.x * uHeight) * (1.0 + wave * uBreathe + idle + pulse * 1.1 + vThreat * uThreatOn * 0.3) * max(rise, 0.0001);`
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uThreatOn;
        uniform float uContained;
        uniform vec3 uFlare;
        uniform vec3 uAmber;
        uniform vec3 uEmber;
        varying vec3 vObjNormal;
        varying float vWave;
        varying float vPulse;
        varying float vThreat;
        varying float vLocalY;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float top = step(0.5, vObjNormal.y);
        float side = 1.0 - step(0.5, abs(vObjNormal.y));
        // As a wave arrives: a soft light on the tops and on the faces turned toward it, the far faces left in shade
        float facing = side * max(vObjNormal.x, 0.0);
        totalEmissiveRadiance += uAmber * vWave * (top * 0.1 + facing * 0.22);
        totalEmissiveRadiance += mix(uAmber, uFlare, 0.35) * vPulse * (top * 1.6 + side * 0.6);
        totalEmissiveRadiance += mix(uFlare, uAmber, uContained) * vThreat * uThreatOn * (top * 1.8 + side * 0.7);
        // The glow from the lit floor up every block's sides, strongest at the base, so light rises between the blocks
        float fall = 1.0 - vLocalY;
        float rim = side * (0.3 + 0.7 * fall * fall);
        totalEmissiveRadiance += rim * (uEmber * 0.85 + uAmber * vWave * 1.1 + mix(uFlare, uAmber, uContained) * vThreat * uThreatOn * 1.6 + mix(uAmber, uFlare, 0.35) * vPulse * 1.3);`
      )
  }

  material.customProgramCacheKey = () => 'meteor-grid-background-blocks'

  return material
}

// The wall of light that leads each scan wave: brightest at the floor, fading upward and toward both ends
const WALL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const WALL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float fall = 1.0 - vUv.y;
    float ends = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
    float a = fall * fall * ends * uOpacity;
    gl_FragColor = vec4(uColor * a * 1.6, a);
  }
`

// A thin line along +z from 0 to 1, for the meteor's trail and its path; vAlong runs 0 at the start to 1 at the end
const LINE_VERTEX = /* glsl */ `
  varying float vAlong;
  void main() {
    vAlong = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// The trail behind the pieces: brightest at the lead piece, fading toward the last
const TRACER_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlong;
  void main() {
    float a = vAlong * vAlong * uOpacity;
    gl_FragColor = vec4(uColor * a * 2.0, a);
  }
`

// Where the meteor would land: dashes running down toward the target
const FORECAST_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uLength;
  uniform float uTime;
  varying float vAlong;
  void main() {
    float dash = step(0.5, fract(vAlong * uLength * 2.4 - uTime * 1.6));
    float a = dash * uOpacity * (0.45 + vAlong * 0.55);
    gl_FragColor = vec4(uColor * a * 1.4, a);
  }
`

// The shield: invisible until hit, when a patch of fine hexagons lights where the meteor broke and spreads out
const SHIELD_VERTEX = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vXZ = (modelMatrix * vec4(position, 1.0)).xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SHIELD_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform vec4 uHits[${POOL}];
  varying vec2 vXZ;

  float hexEdge(vec2 p) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 g = abs(dot(a, a) < dot(b, b) ? a : b);
    return 0.5 - max(dot(g, vec2(0.8660254, 0.5)), g.x);
  }

  void main() {
    float e = hexEdge(vXZ.yx / 0.5);
    float w = max(fwidth(e), 0.0001) * 1.4;
    float line = 1.0 - smoothstep(0.0, w, e);
    float a = 0.0;
    for (int i = 0; i < ${POOL}; i++) {
      vec4 hit = uHits[i];
      if (hit.w <= 0.0) continue;
      float d = distance(vXZ, hit.xy);
      float fade = exp(-hit.z * 1.6) * hit.w;
      float r = 0.7 + hit.z * 2.6;
      float area = 1.0 - smoothstep(r * 0.35, r, d);
      float edge = (d - r) / 0.14;
      float ring = exp(-edge * edge);
      float core = exp(-d * d * 4.0);
      a += (line * area * 1.2 + ring * 0.45 + core * 0.8) * fade;
    }
    a = clamp(a, 0.0, 1.0);
    gl_FragColor = vec4(uColor * a * 1.5, a);
  }
`

// The horizon glow: a warm haze along the far edge of the field. It breathes slowly and brightens where a wave meets it
const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uEmber;
  uniform vec3 uAmber;
  uniform float uTime;
  uniform float uIntro;
  uniform vec2 uSweep;
  varying vec3 vWorld;
  void main() {
    float y = (vWorld.y - 0.4) / 1.8;
    float x = vWorld.x / 34.0;
    float band = exp(-y * y) * exp(-x * x);
    float wash = exp(-max(vWorld.y, 0.0) / 5.0) * exp(-x * x * 0.6) * 0.14;
    vec2 d = (vWorld.x - uSweep) / 7.0;
    float scan = max(exp(-d.x * d.x), exp(-d.y * d.y)) * band;
    float breathe = 0.9 + sin(uTime * 0.35) * 0.1;
    vec3 color = uEmber * (band * 0.38 + wash) * breathe + uAmber * (band * band * 0.12 + scan * 0.25);
    gl_FragColor = vec4(color * uIntro, 1.0);
  }
`

/**
 * The light under the field, seen only through the gaps between the blocks: a dim glow that drifts slowly, brighter
 * where a scan wave passes, under a targeted block, and in a ring under a click pulse. It shares the blocks' uniforms,
 * so it always agrees with them
 */
const FLOOR_VERTEX = /* glsl */ `
  varying vec2 vXZ;
  void main() {
    vXZ = (modelMatrix * vec4(position, 1.0)).xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FLOOR_FRAGMENT = /* glsl */ `
  uniform vec3 uEmber;
  uniform vec3 uAmber;
  uniform vec3 uFlare;
  uniform vec2 uSweep;
  uniform vec2 uThreat;
  uniform float uThreatOn;
  uniform float uContained;
  uniform vec4 uPulse;
  uniform float uPulseSpeed;
  uniform float uTime;
  uniform float uIntro;
  varying vec2 vXZ;
  void main() {
    float drift = sin(vXZ.x * 0.32 + uTime * 0.4) * sin(vXZ.y * 0.27 - uTime * 0.3);
    float base = 0.3 + 0.18 * drift;
    vec2 d = (vXZ.x - uSweep) / 3.2;
    float scan = max(exp(-d.x * d.x), exp(-d.y * d.y));
    vec2 t = vXZ - uThreat;
    float threat = exp(-dot(t, t) / 2.5) * uThreatOn;
    float ring = (length(vXZ - uPulse.xy) - uPulse.z * uPulseSpeed) / 1.4;
    float pulse = exp(-ring * ring) * uPulse.w;
    vec3 color = uEmber * base + uAmber * scan * 1.4 + mix(uFlare, uAmber, uContained) * threat * 3.0
      + mix(uAmber, uFlare, 0.35) * pulse * 2.2;
    gl_FragColor = vec4(color * uIntro, 1.0);
  }
`

type MeteorType = {
  active: boolean
  start: number
  from: Vector3
  to: Vector3
  hit: Vector3
  path: number
  speed: number
  stoppedAt: number | null

  // Set when a click pulse breaks the meteor in mid-air: when, and how far its lead piece had come
  cutAt: number | null
  cutHead: number
}

const idleMeteor = (): MeteorType => ({
  active: false,
  start: 0,
  from: new Vector3(),
  to: new Vector3(),
  hit: new Vector3(),
  path: 1,
  speed: 1,
  stoppedAt: null,
  cutAt: null,
  cutHead: 0
})

// Seconds from launch until a meteor is gone: its last piece broken on the shield, or the moment it was cut
const endOf = (meteor: MeteorType) =>
  meteor.cutAt !== null ? meteor.cutAt - meteor.start : (meteor.path + (PACKETS - 1) * GAP) / meteor.speed

const lineMaterial = (fragmentShader: string, color: Uniform< Color>, extra: Record< string, Uniform> = {}) =>
  new ShaderMaterial({
    uniforms: { uColor: color, uOpacity: { value: 0 }, ...extra },
    vertexShader: LINE_VERTEX,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide
  })

// Stretches a unit line from `from` to `to`, keeping its thickness, and hides it when it has no length
const placeLine = (mesh: Mesh, from: Vector3, to: Vector3) => {
  const length = from.distanceTo(to)

  mesh.visible = length > 0.02
  if (!mesh.visible) return length
  mesh.position.copy(from)
  mesh.lookAt(to)
  mesh.scale.z = length

  return length
}

const hideInstance = (mesh: InstancedMesh, index: number) => {
  DUMMY.position.set(0, -50, 0)
  DUMMY.rotation.set(0, 0, 0)
  DUMMY.scale.setScalar(0.0001)
  DUMMY.updateMatrix()
  mesh.setMatrixAt(index, DUMMY.matrix)
}


type SceneHandle = {
  // Re-reads the colors and the bloom after a prop change, and draws a fresh frame
  update: () => void
  dispose: () => void
}

/**
 * Builds the whole scene on a canvas with plain three.js: the block field and its lit floor, the horizon glow, the scan
 * walls, the shield, the meteors with their trails, paths, shards and lights, and the click pulse; then runs it while
 * the component is on screen. Null when WebGL is not available
 */
const createMeteorScene = (
  root: HTMLDivElement,
  canvas: HTMLCanvasElement,
  compact: boolean,
  reduce: boolean,
  getSettings: () => SettingsType,
  onReady: () => void
): SceneHandle | null => {
  let renderer: WebGLRenderer

  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'default' })
  } catch {
    return null
  }

  const initial = getSettings()
  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)

  renderer.setPixelRatio(pixelRatio)
  renderer.toneMapping = ACESFilmicToneMapping

  const scene = new Scene()
  const background = new Color(initial.backgroundColor)
  const fogColor = new Color(initial.backgroundColor)

  scene.background = background
  scene.fog = new Fog(fogColor, 24, 62)
  scene.add(new HemisphereLight('#6a6674', '#0a0809', 1.3))

  const keyLight = new DirectionalLight('#ffb489', 1.5)
  const fillLight = new DirectionalLight('#9a9db2', 1.1)

  keyLight.position.set(-8, 14, -14)
  fillLight.position.set(8, 12, 10)
  scene.add(keyLight, fillLight)

  const camera = new PerspectiveCamera(32, 1, 0.5, 90)

  camera.position.set(0, 10.5, 15.5)

  // Bloom, then tone mapping and color output; anti-aliasing happens in the multisampled target
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: compact ? 0 : 4 })
  const composer = new EffectComposer(renderer, target)
  const bloomPass = new UnrealBloomPass(new Vector2(1, 1), initial.bloom * BLOOM_SCALE, BLOOM_RADIUS, BLOOM_THRESHOLD)
  const outputPass = new OutputPass()

  composer.setPixelRatio(pixelRatio)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloomPass)
  composer.addPass(outputPass)

  // The field
  const columns = compact ? COMPACT_COLUMNS : COLUMNS
  const rows = compact ? COMPACT_ROWS : ROWS
  const blocks = buildField(columns, rows)
  const reach = compact ? 4 : Math.min(8, columns * 0.12)

  // Meteors aim at the middle of the field, in front of the horizon
  const targets = blocks.map((b, i) => ({ b, i })).filter(({ b }) => Math.abs(b.x) < reach && b.z < -8 && b.z > -19)

  const uniforms: UniformsType = {
    uTime: { value: 0 },
    uSweep: { value: [-999, -999] },
    uIntro: { value: 0 },
    uPulse: { value: [0, 0, 0, 0] },
    uThreat: { value: [999, 999] },
    uThreatOn: { value: 0 },
    uContained: { value: 0 },
    uWaveWidth: { value: 12 },
    uBreathe: { value: 0.32 },
    uPulseSpeed: { value: 16 },
    uHeight: { value: 1.1 },
    uFlare: { value: new Color() },
    uAmber: { value: new Color() },
    uEmber: { value: new Color() }
  }

  const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const blockMat = blockMaterial(uniforms)
  const field = new InstancedMesh(box, blockMat, blocks.length)

  field.frustumCulled = false
  DUMMY.rotation.set(0, 0, 0)
  blocks.forEach((b, i) => {
    DUMMY.position.set(b.x, 0, b.z)
    DUMMY.scale.set(b.sx, 1, b.sz)
    DUMMY.updateMatrix()
    field.setMatrixAt(i, DUMMY.matrix)
  })
  field.instanceMatrix.needsUpdate = true
  box.setAttribute('aInfo', new InstancedBufferAttribute(new Float32Array(blocks.flatMap(b => b.info)), 2))
  scene.add(field)

  // The walls of light leading the waves
  const wallGeometry = new PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(0, 0.5, 0)

  const walls = Array.from({ length: 2 }, () => {
    const wall = new Mesh(
      wallGeometry,
      new ShaderMaterial({
        uniforms: { uColor: uniforms.uAmber, uOpacity: { value: 0 } },
        vertexShader: WALL_VERTEX,
        fragmentShader: WALL_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide
      })
    )

    wall.frustumCulled = false
    scene.add(wall)

    return wall
  })

  // The lit floor under the blocks, the size of the field, so its light only comes up between them
  const groundGeometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

  const groundMaterial = new ShaderMaterial({
    uniforms: {
      uEmber: uniforms.uEmber,
      uAmber: uniforms.uAmber,
      uFlare: uniforms.uFlare,
      uSweep: uniforms.uSweep,
      uThreat: uniforms.uThreat,
      uThreatOn: uniforms.uThreatOn,
      uContained: uniforms.uContained,
      uPulse: uniforms.uPulse,
      uPulseSpeed: uniforms.uPulseSpeed,
      uTime: uniforms.uTime,
      uIntro: uniforms.uIntro
    },
    vertexShader: FLOOR_VERTEX,
    fragmentShader: FLOOR_FRAGMENT
  })

  const ground = new Mesh(groundGeometry, groundMaterial)

  ground.position.set(0, 0.001, 6.5 - rows / 2)
  ground.scale.set(columns, 1, rows)
  scene.add(ground)

  // The horizon glow, a backdrop beyond the far edge of the field, added onto the dark sky
  const skyGeometry = new PlaneGeometry(1, 1)

  const skyMaterial = new ShaderMaterial({
    uniforms: {
      uEmber: uniforms.uEmber,
      uAmber: uniforms.uAmber,
      uTime: uniforms.uTime,
      uSweep: uniforms.uSweep,
      uIntro: { value: 0 }
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending
  })

  const sky = new Mesh(skyGeometry, skyMaterial)

  sky.position.set(0, 4, 6 - rows - 10)
  sky.scale.set(150, 26, 1)
  sky.frustumCulled = false
  scene.add(sky)

  // A light per meteor, and one for the click pulse
  const lights = Array.from({ length: POOL }, () => {
    const light = new PointLight(0xffffff, 0, 0, 2)

    scene.add(light)

    return light
  })

  const pulseLight = new PointLight(0xffffff, 0, 0, 2)

  scene.add(pulseLight)

  // The shield
  const shieldGeometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const hits = Array.from({ length: POOL }, () => new Vector4())

  const shieldMaterial = new ShaderMaterial({
    uniforms: { uColor: uniforms.uAmber, uHits: { value: hits } },
    vertexShader: SHIELD_VERTEX,
    fragmentShader: SHIELD_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide
  })

  const shield = new Mesh(shieldGeometry, shieldMaterial)

  shield.position.set(0, SHIELD_HEIGHT, 6 - rows / 2)
  shield.scale.set(columns + 8, 1, rows + 8)
  shield.frustumCulled = false
  scene.add(shield)

  // The meteor: small glowing pieces, and the shards they break into
  const packetGeometry = new BoxGeometry(1, 1, 1)
  const packetMaterial = new MeshBasicMaterial({ toneMapped: false })
  const packets = new InstancedMesh(packetGeometry, packetMaterial, POOL * PACKETS)
  const shardGeometry = new BoxGeometry(1, 1, 1)
  const shardMaterial = new MeshBasicMaterial({ toneMapped: false })
  const shards = new InstancedMesh(shardGeometry, shardMaterial, POOL * PACKETS * SHARDS)

  packets.frustumCulled = false
  shards.frustumCulled = false

  for (let i = 0; i < POOL * PACKETS; i++) hideInstance(packets, i)
  for (let i = 0; i < POOL * PACKETS * SHARDS; i++) hideInstance(shards, i)
  scene.add(packets, shards)

  // Thin lines along +z, laid out by lookAt: the pieces' trail, and the dashed path to where they would land
  const lineGeometry = new CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5)

  const tracers = Array.from({ length: POOL }, () => {
    const line = new Mesh(lineGeometry, lineMaterial(TRACER_FRAGMENT, uniforms.uFlare))

    line.scale.set(0.018, 0.018, 1)
    line.visible = false
    line.frustumCulled = false
    scene.add(line)

    return line
  })

  const forecasts = Array.from({ length: POOL }, () => {
    const line = new Mesh(
      lineGeometry,
      lineMaterial(FORECAST_FRAGMENT, uniforms.uFlare, { uLength: { value: 1 }, uTime: { value: 0 } })
    )

    line.scale.set(0.016, 0.016, 1)
    line.visible = false
    line.frustumCulled = false
    scene.add(line)

    return line
  })

  // Colors are parsed only when they change, never per frame; every material shares the same three uniforms
  const applySettings = () => {
    const s = getSettings()

    background.set(s.backgroundColor)
    fogColor.set(s.backgroundColor)
    blockMat.color.set(s.blockColor)
    uniforms.uEmber.value.set(s.glowColor)
    uniforms.uAmber.value.set(s.scanColor)
    uniforms.uFlare.value.set(s.meteorColor)
    packetMaterial.color.set(s.meteorColor).multiplyScalar(2.2)
    shardMaterial.color.set(s.shardColor).multiplyScalar(2)
    bloomPass.strength = Math.max(0, s.bloom) * BLOOM_SCALE
    bloomPass.enabled = s.bloom > 0
  }

  applySettings()

  // The state the frame loop steps
  const pointer = { x: 0, y: 0, cx: 0, cy: 0, ndc: new Vector2(), inside: false, pick: false }
  const meteors: MeteorType[] = Array.from({ length: POOL }, () => idleMeteor())

  let press: { x: number; y: number } | null = null
  let pulse: { x: number; z: number; start: number } | null = null
  let nextMeteor = FIRST_METEOR
  let clock = 0

  // How far the waves have come, in crossings; stepped each frame, so a new duration never makes them jump
  let wavePhase = 0
  let width = 1
  let height = 1

  const step = (delta: number) => {
    const s = getSettings()
    const u = uniforms

    // Its own clock, capped, so a long pause off screen never makes everything jump
    const dt = Math.min(delta, 0.1)

    clock += dt

    const now = clock
    const time = reduce ? STILL_AT : now
    const intro = reduce || !s.riseIn ? 1 : clamp01(now / INTRO_SECONDS)

    u.uTime.value = time
    u.uIntro.value = intro
    u.uWaveWidth.value = s.waveWidth
    u.uBreathe.value = s.waveLift
    u.uPulseSpeed.value = s.pulseSpeed
    u.uHeight.value = s.fieldHeight

    // The waves: each enters on the left as the one before it is halfway across, and they never rest
    const span = columns / 2 + 6

    if (!reduce && now > (s.riseIn ? INTRO_SECONDS * 0.6 : 0)) wavePhase += dt / Math.max(0.1, s.waveDuration)

    for (let w = 0; w < 2; w++) {
      const progress = wavePhase - w / Math.max(1, s.waves)

      u.uSweep.value[w] = reduce || w >= s.waves || progress < 0 ? -999 : -span + (progress % 1) * span * 2
    }

    // A click: a pulse rings out across the field from where it landed, and breaks every meteor still in flight
    if (pointer.pick) {
      pointer.pick = false
      RAY.setFromCamera(pointer.ndc, camera)

      // A press above the horizon, or past the field's edge, still counts: its pulse starts at the nearest edge
      const hit = RAY.ray.intersectPlane(ROOF_PLANE, HIT)

      pulse = {
        x: Math.min(columns / 2, Math.max(-columns / 2, hit ? hit.x : RAY.ray.direction.x * 40)),
        z: Math.min(6, Math.max(6 - rows, hit ? hit.z : 6 - rows)),
        start: now
      }

      meteors.forEach(meteor => {
        const head = (now - meteor.start) * meteor.speed

        if (!meteor.active || meteor.stoppedAt !== null || head < 0.4) return

        meteor.cutAt = now
        meteor.cutHead = head
        meteor.stoppedAt = now
      })
    }

    const sent = pulse

    if (sent) {
      const t = now - sent.start

      u.uPulse.value = [sent.x, sent.z, t, 1 - smooth(clamp01(t / PULSE_LIFE))]
      if (t > PULSE_LIFE) pulse = null
    } else u.uPulse.value[3] = 0

    // The pulse lights the blocks around where it was sent, then fades as its ring travels out
    {
      const t = sent ? now - sent.start : PULSE_LIFE
      const left = 1 - clamp01(t / (PULSE_LIFE * 0.6))

      if (sent) pulseLight.position.set(sent.x, 1.6, sent.z)
      pulseLight.color.copy(u.uAmber.value)
      pulseLight.intensity = IMPACT_FLASH * left * left
    }

    // A new meteor comes down toward a block in the middle of the field
    if (s.meteors && !reduce && intro >= 1 && now > nextMeteor && targets.length) {
      const slot = meteors.find(m => !m.active)

      if (slot) {
        const goal = targets[Math.floor(hash(now, 77) * targets.length)]
        const side = hash(now, 13) > 0.5 ? 1 : -1

        slot.active = true
        slot.start = now
        slot.stoppedAt = null
        slot.cutAt = null
        slot.to.set(goal.b.x, heightOf(goal.b, s.fieldHeight), goal.b.z)
        slot.from.set(
          goal.b.x + side * (5 + hash(now, 21) * 3),
          SHIELD_HEIGHT + 5.6 + hash(now, 23) * 0.8,
          goal.b.z - 3 - hash(now, 29) * 3
        )
        slot.hit.lerpVectors(slot.from, slot.to, (slot.from.y - SHIELD_HEIGHT) / (slot.from.y - slot.to.y))
        slot.path = slot.from.distanceTo(slot.hit)
        slot.speed = slot.path / Math.max(0.2, s.meteorFlight)
      }

      nextMeteor = now + Math.max(0.3, s.meteorInterval)
    }

    let latest: MeteorType | null = null

    meteors.forEach((meteor, k) => {
      const tracer = tracers[k]
      const forecast = forecasts[k]
      const light = lights[k]

      if (!meteor.active) {
        light.intensity = 0
        tracer.visible = false
        forecast.visible = false
        hits[k].set(0, 0, 0, 0)

        for (let j = 0; j < PACKETS; j++) {
          hideInstance(packets, k * PACKETS + j)
          for (let m = 0; m < SHARDS; m++) hideInstance(shards, (k * PACKETS + j) * SHARDS + m)
        }

        return
      }

      if (!latest || meteor.start > latest.start) latest = meteor

      const age = now - meteor.start
      const cut = meteor.cutAt !== null
      const head = cut ? meteor.cutHead : age * meteor.speed

      if (meteor.stoppedAt === null && head >= meteor.path) meteor.stoppedAt = now

      const since = meteor.stoppedAt === null ? 0 : now - meteor.stoppedAt
      const ending = Math.max(0, age - endOf(meteor))

      DIR.subVectors(meteor.hit, meteor.from).normalize()

      // Its light: a soft glow over the target while it is on its way, then a flash where it breaks
      if (meteor.stoppedAt === null) {
        light.color.copy(u.uFlare.value)
        light.position.set(meteor.to.x, meteor.to.y + 1.3, meteor.to.z)
        light.intensity = THREAT_GLOW * smooth(clamp01(age / 0.5)) * (0.85 + Math.sin(now * 3) * 0.15)
      } else {
        light.color.copy(u.uAmber.value)
        if (cut) light.position.copy(meteor.from).addScaledVector(DIR, meteor.cutHead)
        else light.position.copy(meteor.hit)
        light.intensity = IMPACT_FLASH * Math.exp(-since * 2.4)
      }

      // The pieces: a stream along the path, each one gone the moment it reaches the shield, or all at once if cut
      for (let j = 0; j < PACKETS; j++) {
        const along = head - j * GAP

        if (!cut && along >= 0 && along < meteor.path) {
          DUMMY.position.copy(meteor.from).addScaledVector(DIR, along)
          DUMMY.rotation.set(age * 2.4 + j, age * 1.8 + j * 0.6, 0)
          DUMMY.scale.setScalar(PACKET_SIZE * (j === 0 ? 1.3 : 1 - j * 0.07) * smooth(clamp01(along / 0.6)))
          DUMMY.updateMatrix()
          packets.setMatrixAt(k * PACKETS + j, DUMMY.matrix)
        } else hideInstance(packets, k * PACKETS + j)

        // Its shards: flung out across the shield, or from where it was in mid-air when the pulse caught it
        const broken = cut ? now - (meteor.cutAt as number) : age - (meteor.path + j * GAP) / meteor.speed
        const existed = !cut || (along >= 0 && along < meteor.path)

        if (cut) ORIGIN.copy(meteor.from).addScaledVector(DIR, Math.max(0, along))
        else ORIGIN.copy(meteor.hit)

        for (let m = 0; m < SHARDS; m++) {
          const index = (k * PACKETS + j) * SHARDS + m

          if (existed && broken >= 0 && broken < SHARD_LIFE) {
            const angle = (m / SHARDS) * Math.PI * 2 + j * 1.3 + k
            const spread = broken * (1.4 + hash(j + k * 7, m) * 1.4)
            const life = 1 - broken / SHARD_LIFE

            DUMMY.position.set(
              ORIGIN.x + Math.cos(angle) * spread,
              ORIGIN.y + broken * (hash(m, j) - 0.35) * 1.6,
              ORIGIN.z + Math.sin(angle) * spread
            )
            DUMMY.rotation.set(broken * 6 + m, broken * 5 + j, 0)
            DUMMY.scale.setScalar(Math.max(0.0001, 0.06 * life))
            DUMMY.updateMatrix()
            shards.setMatrixAt(index, DUMMY.matrix)
          } else hideInstance(shards, index)
        }
      }

      // The trail behind the pieces, from the last one to the lead, ending at the shield; gone once cut
      TIP.copy(meteor.from).addScaledVector(DIR, Math.min(meteor.path, head))
      TAIL.copy(meteor.from).addScaledVector(DIR, Math.min(meteor.path, Math.max(0, head - (PACKETS - 1) * GAP - 0.4)))

      if (cut) tracer.visible = false
      else {
        placeLine(tracer, TAIL, TIP)
        ;(tracer.material as ShaderMaterial).uniforms.uOpacity.value = 0.55 * smooth(clamp01(age / 0.3))
      }

      // The path: from the lead piece to where it would land, fading once the meteor breaks
      const length = placeLine(forecast, TIP, meteor.to)
      const lineUniforms = (forecast.material as ShaderMaterial).uniforms

      lineUniforms.uLength.value = length
      lineUniforms.uTime.value = now
      lineUniforms.uOpacity.value =
        meteor.stoppedAt === null ? 0.32 * smooth(clamp01(age / 0.5)) : 0.32 * (1 - smooth(clamp01(since / 0.9)))

      if (meteor.stoppedAt === null || cut) hits[k].set(0, 0, 0, 0)
      else hits[k].set(meteor.hit.x, meteor.hit.z, ending, 1)

      if (ending > INTERCEPT_FADE) meteor.active = false
    })

    packets.instanceMatrix.needsUpdate = true
    shards.instanceMatrix.needsUpdate = true

    // The newest meteor's target glows in the meteor color while threatened, then in the scan color once saved
    const focus = latest as MeteorType | null

    if (focus) {
      const ending = Math.max(0, now - focus.start - endOf(focus))

      u.uThreat.value = [focus.to.x, focus.to.z]
      u.uContained.value = focus.stoppedAt === null ? 0 : 1
      u.uThreatOn.value =
        focus.stoppedAt === null ? 0.7 + Math.sin(now * 3) * 0.2 : 1 - smooth(clamp01(ending / INTERCEPT_FADE))
    } else u.uThreatOn.value = 0

    // The horizon glow rises with the field
    skyMaterial.uniforms.uIntro.value = smooth(intro)

    // A wall of light rides the front of each wave across the field
    walls.forEach((wall, w) => {
      const at = u.uSweep.value[w]

      wall.position.set(at, 0, 6 - rows / 2)
      wall.scale.set(1, WALL_HEIGHT, rows + 4)
      ;(wall.material as ShaderMaterial).uniforms.uOpacity.value =
        at > -900 ? s.wallGlow * smooth(clamp01((intro - 0.6) / 0.4)) : 0
    })

    // Camera: a slow drift and a lean toward the cursor
    const ease = 1 - Math.exp(-dt * 2.5)

    pointer.cx += ((reduce || !pointer.inside ? 0 : pointer.x) - pointer.cx) * ease
    pointer.cy += ((reduce || !pointer.inside ? 0 : pointer.y) - pointer.cy) * ease

    const portrait = width / height < 1

    camera.fov = portrait ? 48 : 32
    camera.position.set(
      (reduce ? 0 : Math.sin(time * 0.05) * 1.2) + pointer.cx * s.parallax,
      (portrait ? 13 : 10.5) - pointer.cy * s.parallax * 0.4,
      portrait ? 16 : 15.5
    )
    camera.lookAt(0, 0.3, -9)
    camera.updateProjectionMatrix()

    // Under reduced motion the loop rests once a pulse has faded
    return !reduce || pulse !== null
  }

  // The loop runs only while on screen and the tab is visible; under reduced motion it draws on demand
  let frameId = 0
  let last = 0
  let pending = 2
  let visible = false
  let ready = false
  let disposed = false

  const loop = (now: number) => {
    frameId = 0

    const delta = last ? (now - last) / 1000 : 1 / 60
    const keepGoing = step(delta)

    last = now
    composer.render()

    if (!ready) {
      ready = true
      onReady()
    }

    if (pending > 0) pending--

    if (visible && !document.hidden && !disposed && (keepGoing || pending > 0)) frameId = requestAnimationFrame(loop)
    else last = 0
  }

  const wake = () => {
    if (!frameId && visible && !document.hidden && !disposed) frameId = requestAnimationFrame(loop)
  }

  const requestFrame = () => {
    pending = Math.max(pending, 2)
    wake()
  }

  const resize = () => {
    width = Math.max(1, root.clientWidth)
    height = Math.max(1, root.clientHeight)
    renderer.setSize(width, height, false)
    composer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    requestFrame()
  }

  // The camera leans toward a mouse; a still press (mouse or touch) sends a pulse from where it lands. Followed on
  // the parent, since the background itself takes no pointer events
  const host: HTMLElement = root.parentElement ?? root

  const locate = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()

    pointer.ndc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    )
    pointer.x = pointer.ndc.x
    pointer.y = -pointer.ndc.y
  }

  const handleMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    locate(event)
    pointer.inside = true
  }

  const handleLeave = () => {
    pointer.inside = false
  }

  const handleDown = (event: PointerEvent) => {
    const onControl = event.target instanceof Element && !!event.target.closest(NO_PULSE)

    press = onControl ? null : { x: event.clientX, y: event.clientY }
  }

  const handleUp = (event: PointerEvent) => {
    const start = press

    press = null
    if (!getSettings().clickPulse) return
    if (!start || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return
    locate(event)
    pointer.pick = true
    requestFrame()
  }

  const handleVisibility = () => wake()
  const resizer = new ResizeObserver(resize)

  const onScreen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  })

  resize()
  resizer.observe(root)
  onScreen.observe(root)
  host.addEventListener('pointermove', handleMove)
  host.addEventListener('pointerleave', handleLeave)
  host.addEventListener('pointerdown', handleDown)
  host.addEventListener('pointerup', handleUp)
  document.addEventListener('visibilitychange', handleVisibility)

  return {
    update: () => {
      applySettings()
      requestFrame()
    },
    dispose: () => {
      disposed = true
      cancelAnimationFrame(frameId)
      resizer.disconnect()
      onScreen.disconnect()
      host.removeEventListener('pointermove', handleMove)
      host.removeEventListener('pointerleave', handleLeave)
      host.removeEventListener('pointerdown', handleDown)
      host.removeEventListener('pointerup', handleUp)
      document.removeEventListener('visibilitychange', handleVisibility)
      ;[
        box,
        wallGeometry,
        groundGeometry,
        skyGeometry,
        shieldGeometry,
        packetGeometry,
        shardGeometry,
        lineGeometry
      ].forEach(geometry => geometry.dispose())
      ;[
        blockMat,
        groundMaterial,
        skyMaterial,
        shieldMaterial,
        packetMaterial,
        shardMaterial,
        ...walls.map(wall => wall.material as ShaderMaterial),
        ...tracers.map(line => line.material as ShaderMaterial),
        ...forecasts.map(line => line.material as ShaderMaterial)
      ].forEach(material => material.dispose())
      bloomPass.dispose()
      outputPass.dispose()
      composer.dispose()
      target.dispose()
      renderer.dispose()
    }
  }
}

const subscribeReducedMotion = (onChange: () => void) => {
  const list = window.matchMedia(REDUCED_MOTION)

  list.addEventListener('change', onChange)

  return () => list.removeEventListener('change', onChange)
}

const getReducedMotion = () => window.matchMedia(REDUCED_MOTION).matches

// False on the server and during hydration, so the markup always matches
const getServerReducedMotion = () => false

function MeteorGrid({
  backgroundColor = '#060405',
  blockColor = '#2d2a2e',
  glowColor = '#bb3414',
  scanColor = '#fbac2d',
  meteorColor = '#ee2301',
  shardColor = '#ff6a3d',
  fieldHeight = 1.1,
  waves = 2,
  waveDuration = 8,
  waveWidth = 12,
  waveLift = 0.32,
  wallGlow = 0.35,
  meteors = true,
  meteorInterval = 3.6,
  meteorFlight = 2.2,
  clickPulse = true,
  pulseSpeed = 16,
  parallax = 0.8,
  bloom = 0.5,
  vignette = 0.45,
  riseIn = true,
  reducedMotion,
  className,
  style,
  ...props
}: MeteorGridProps) {
  // States
  const [compact, setCompact] = useState< boolean | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  // Refs
  const rootRef = useRef< HTMLDivElement | null>(null)
  const canvasRef = useRef< HTMLCanvasElement | null>(null)
  const settingsRef = useRef< SettingsType | null>(null)
  const updateRef = useRef< (() => void) | null>(null)

  // Hooks
  const prefersReduced = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion)
  const reduce = reducedMotion ?? prefersReduced

  // Declared before the scene's effect, so the settings are there when it starts
  useEffect(() => {
    settingsRef.current = {
      backgroundColor,
      blockColor,
      glowColor,
      scanColor,
      meteorColor,
      shardColor,
      fieldHeight,
      waves,
      waveDuration,
      waveWidth,
      waveLift,
      wallGlow,
      meteors,
      meteorInterval,
      meteorFlight,
      clickPulse,
      pulseSpeed,
      parallax,
      bloom,
      vignette,
      riseIn
    }
    updateRef.current?.()
  }, [
    backgroundColor,
    blockColor,
    glowColor,
    scanColor,
    meteorColor,
    shardColor,
    fieldHeight,
    waves,
    waveDuration,
    waveWidth,
    waveLift,
    wallGlow,
    meteors,
    meteorInterval,
    meteorFlight,
    clickPulse,
    pulseSpeed,
    parallax,
    bloom,
    vignette,
    riseIn
  ])

  // The field's size follows the component's width
  useEffect(() => {
    const root = rootRef.current

    if (!root) return

    const resize = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < COMPACT_WIDTH))

    resize.observe(root)

    return () => resize.disconnect()
  }, [])

  // The scene, built again only when the field's size or the motion preference changes
  useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current

    if (compact === null || !root || !canvas || !settingsRef.current) return

    const handle = createMeteorScene(
      root,
      canvas,
      compact,
      reduce,
      () => settingsRef.current as SettingsType,
      () => setReady(true)
    )

    // No WebGL: the still background stays
    if (!handle) {
      setFailed(true)

      return
    }

    updateRef.current = handle.update

    return () => {
      updateRef.current = null
      handle.dispose()
    }
  }, [compact, reduce])

  return (
    <div
      {...props}
      ref={rootRef}
      data-slot='meteor-grid'
      aria-hidden='true'
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
      style={{
        // Shown until the scene fades in, and all that shows without WebGL: the horizon's glow over the dark
        backgroundColor,
        backgroundImage: `radial-gradient(60% 16% at 50% 16%, color-mix(in srgb, ${glowColor} 40%, transparent), transparent 75%)`,
        ...style
      }}
    >
      {!failed && (
        <canvas
          ref={canvasRef}
          className={cn(
            'absolute inset-0 block size-full transition-opacity duration-[1400ms] motion-reduce:transition-none',
            ready ? 'opacity-100' : 'opacity-0'
          )}
        />
      )}
      {/* The vignette: corners darkened over the scene */}
      <div
        className='absolute inset-0'
        style={{
          backgroundImage: `radial-gradient(ellipse at center, transparent 45%, rgb(0 0 0 / ${Math.min(1, Math.max(0, vignette))}) 100%)`
        }}
      />
    </div>
  )
}

export { MeteorGrid }
export default MeteorGrid
