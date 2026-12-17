/**
 * ============================================================================
 * UI Showcase PUBLISH METADATA
 * ----------------------------------------------------------------------------
 * Name: Feature Constellation Showcase
 * Description: Interactive feature accordion with a gliding highlight pill,
 *   blur-morphing notification card, and 3D vortex particle constellations.
 * Tags: shadcn, feature-showcase, canvas-animation, interactive, saas
 * Accessibility: Keyboard navigable (ARIA tablist, ArrowUp/Down/Home/End)
 * ============================================================================
 *
 * ===================== UI Showcase FILE 1: src/components/ui/component.tsx =====================
 */

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { Mic, Sparkles, Layers } from "lucide-react";

/** Portable shadcn `cn` utility (or `import { cn } from "@/lib/utils"` in local setup) */
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// 1. Local Physics & Typography Tokens for 100% Single-File Portability
const COMPONENT_THEME = {
  "--ease-out-quint": "cubic-bezier(0.22, 1, 0.36, 1)",
  "--showcase-dur": "440ms",
  fontFamily:
    "'Google Sans Flex', ui-rounded, -apple-system, BlinkMacSystemFont, 'SF Pro Rounded', 'Segoe UI', Roboto, sans-serif",
  fontVariationSettings: "'ROND' 100",
} as React.CSSProperties;

const GOOGLE_SANS_FLEX_HREF =
  "https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght,ROND@6..144,400..900,0..100&display=swap";

// 2. CVA Layout & Surface Variants (Shadcn Dark/Light Theme Compatible)
const featureShowcaseVariants = cva(
  "w-full max-w-[1036px] flex flex-col items-center lg:items-stretch justify-between gap-12 lg:gap-[112px] text-foreground antialiased",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        surface:
          "max-w-[1116px] bg-card text-card-foreground border border-border rounded-[32px] p-6 sm:p-10 lg:p-12 shadow-sm",
      },
      stagePosition: {
        right: "lg:flex-row",
        left: "lg:flex-row-reverse",
      },
    },
    defaultVariants: {
      variant: "default",
      stagePosition: "right",
    },
  }
);

// 3. Public Data Types (Engineered for AI Agent / Magic Chat Discoverability)
export type ConstellationPreset =
  | "blueprint"
  | "waveform"
  | "astrolabe"
  | "chronometer"
  | "network"
  | "hyperjump";

export interface NotificationBadge {
  /** Pill text anchored outside the center notification card */
  label: string;
  /** Placement around the morphing card */
  position?: "top-center" | "top-right" | "bottom-center";
  /** Hardcoded text color inside the white pill */
  accentColor?: string;
  /** Renders a leading green check icon (e.g. "Live in 2s") */
  withCheckIcon?: boolean;
}

export interface NotificationAvatar {
  /** 2-letter maker initials */
  initials: string;
  /** Hardcoded avatar circle background color */
  bgColor: string;
}

export interface FeatureNotificationCard {
  /** Primary card title */
  title: string;
  /** Secondary timestamp or status line */
  subtitle: string;
  /** Right-aligned metric value */
  metric: string;
  /** Highlights metric in emerald green (#16a948) */
  metricHighlighted?: boolean;
  /** Single leading icon node or monogram */
  icon?: React.ReactNode;
  /** Leading icon circle background hex */
  iconBg?: string;
  /** Optional overlapping avatar group (replaces single leading icon) */
  avatarStack?: NotificationAvatar[];
  /** Optional progress percentage (0 - 100); expands card height automatically */
  progress?: number;
  /** Left footer caption beneath progress bar */
  progressLabelLeft?: string;
  /** Right footer caption beneath progress bar */
  progressLabelRight?: string;
  /** Optional explicit morphing width in px */
  cardWidth?: number;
  /** Optional explicit morphing height in px */
  cardHeight?: number;
  /** Optional floating external badge */
  externalBadge?: NotificationBadge;
}

export interface FeatureShowcaseItem {
  /** Unique feature key */
  id: string;
  /** Accordion row title */
  title: string;
  /** Expandable accordion description */
  description: string;
  /** Hardcoded vibrant stage background hex (stays identical in dark & light themes) */
  stageColor: string;
  /** Optional RGB pastel tint for 3D vortex comet trails (auto-derived if omitted) */
  trailTint?: [number, number, number];
  /** 3D particle sculpture formation */
  constellation?: ConstellationPreset;
  /** Vortex swirl angle in radians during transition */
  vortexTurn?: number;
  /** Inner morphing notification card payload */
  card: FeatureNotificationCard;
}

export interface FeatureConstellationShowcaseProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof featureShowcaseVariants> {
  /** Render root as child slot */
  asChild?: boolean;
  /** Left-column hero headline */
  heading?: React.ReactNode;
  /** Data-driven feature states */
  items?: FeatureShowcaseItem[];
  /** Initial active tab index */
  defaultActiveIndex?: number;
  /** Enable automatic cycling when pointer is idle */
  autoPlay?: boolean;
  /** Milliseconds between auto-advance transitions */
  autoPlayInterval?: number;
  /** Callback fired whenever active feature changes */
  onActiveChange?: (index: number, item: FeatureShowcaseItem) => void;
}

/* ============================================================================
 * INTERNAL 3D CONSTELLATION & VORTEX PARTICLE ENGINE
 * ============================================================================ */

const DOT_COUNT = 220;
const TRAIL_LEN = 4;
const SAFE_RX = 0.7;
const SAFE_RY = 0.44;

const PRESET_ORDER: ConstellationPreset[] = [
  "blueprint",
  "waveform",
  "astrolabe",
  "chronometer",
  "network",
  "hyperjump",
];

const DEFAULT_INDEX_SHIFTS = [18, 27, 22, 31, 24, 29];
const DEFAULT_VORTEX_TURNS = [0.62, -0.58, 0.68, -0.64, 0.6, -0.72];

interface RawSculptureNode {
  id?: number;
  angle?: number;
  nx: number;
  ny: number;
  nz: number;
  alpha: number;
  size: number;
  role: string;
  seq: number;
  meta: number;
}

interface FinalizedSculpture {
  nodes: RawSculptureNode[];
  edges: Array<[number, number, number]>;
}

interface SimParticle {
  currX: number;
  currY: number;
  currZ: number;
  currAlpha: number;
  currSize: number;
  startX: number;
  startY: number;
  startZ: number;
  startAlpha: number;
  startSize: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetAlpha: number;
  targetSize: number;
  role: string;
  seq: number;
  meta: number;
  delay: number;
  duration: number;
  radialLift: number;
  zArc: number;
  colorBand: number;
  screenX: number;
  screenY: number;
  trailX: Float32Array;
  trailY: Float32Array;
  trailReady: boolean;
  _arcFlight: number;
  _persp: number;
  _pulse: number;
}

function createRng(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function superellipsePoint(angle: number, rx: number, ry: number, exp: number) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const p = 2 / exp;
  return {
    x: Math.sign(c) * Math.pow(Math.abs(c), p) * rx,
    y: Math.sign(s) * Math.pow(Math.abs(s), p) * ry,
  };
}

function derivePastelTint(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [210, 235, 255];
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return [
    Math.round(r + (255 - r) * 0.62),
    Math.round(g + (255 - g) * 0.62),
    Math.round(b + (255 - b) * 0.62),
  ];
}

function finalizeSculpture(
  rawNodes: RawSculptureNode[],
  rawEdges: Array<[number, number, number]>
): FinalizedSculpture {
  for (let i = 0; i < rawNodes.length; i++) {
    rawNodes[i].id = i;
    rawNodes[i].angle = Math.atan2(rawNodes[i].ny, rawNodes[i].nx);
  }
  rawNodes.sort((a, b) => (a.angle ?? 0) - (b.angle ?? 0));

  const idToSorted = new Int16Array(DOT_COUNT);
  for (let i = 0; i < DOT_COUNT; i++) {
    idToSorted[rawNodes[i].id ?? i] = i;
  }

  const remappedEdges: Array<[number, number, number]> = [];
  for (let e = 0; e < rawEdges.length; e++) {
    const [idA, idB, opacity] = rawEdges[e];
    if (idA < DOT_COUNT && idB < DOT_COUNT) {
      remappedEdges.push([idToSorted[idA], idToSorted[idB], opacity ?? 0.16]);
    }
  }
  return { nodes: rawNodes, edges: remappedEdges };
}

function buildSculptureByPreset(
  preset: ConstellationPreset,
  fillRatio = 0.72
): FinalizedSculpture {
  const nodes: RawSculptureNode[] = [];
  const edges: Array<[number, number, number]> = [];

  if (preset === "blueprint") {
    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    corners.forEach(([sx, sy], cIdx) => {
      const baseIdx = nodes.length;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const nx = sx * (0.9 - c * 0.068);
          const ny = sy * (0.89 - r * 0.075);
          const isOuterL = r === 0 || c === 0;
          const isInnerChevron = (r === 2 && c <= 2) || (c === 2 && r <= 2);
          nodes.push({
            nx,
            ny,
            nz: isOuterL ? 0.35 : -0.2,
            alpha: isOuterL ? 0.95 : isInnerChevron ? 0.72 : 0.34,
            size: isOuterL ? 1.12 : 0.88,
            role: "reticle",
            seq: (c + r) / 8 + cIdx * 0.25,
            meta: 0,
          });
          const curr = baseIdx + r * 5 + c;
          if (isOuterL) {
            if (c < 4 && r === 0) edges.push([curr, curr + 1, 0.22]);
            if (r < 4 && c === 0) edges.push([curr, curr + 5, 0.22]);
          } else if (r === 2 && c < 2) {
            edges.push([curr, curr + 1, 0.14]);
          } else if (c === 2 && r < 2) {
            edges.push([curr, curr + 5, 0.14]);
          }
        }
      }
    });

    [-1, 1].forEach((sy) => {
      [0, 1].forEach((track) => {
        const baseIdx = nodes.length;
        const yBase = sy * (0.8 - track * 0.085);
        for (let i = 0; i < 22; i++) {
          const u = i / 21;
          const nx = -0.5 + u * 1.0;
          const arch = Math.sin(u * Math.PI) * 0.035 * sy;
          nodes.push({
            nx,
            ny: yBase + arch,
            nz: track === 0 ? 0.45 : -0.15,
            alpha: track === 0 ? 0.85 : 0.46,
            size: track === 0 ? 1.04 : 0.84,
            role: "conduit",
            seq: u,
            meta: track,
          });
          if (i > 0) {
            edges.push([
              baseIdx + i - 1,
              baseIdx + i,
              track === 0 ? 0.18 : 0.1,
            ]);
          }
        }
      });
    });

    [-1, 1].forEach((sx) => {
      const baseIdx = nodes.length;
      for (let r = 0; r < 8; r++) {
        const v = r / 7;
        const ny = -0.34 + v * 0.68;
        for (let col = 0; col < 2; col++) {
          const nx = sx * (0.88 - col * 0.075);
          nodes.push({
            nx,
            ny,
            nz: col === 0 ? 0.25 : -0.25,
            alpha: col === 0 ? 0.84 : 0.44,
            size: 0.95,
            role: "pillar",
            seq: v,
            meta: sx,
          });
        }
        edges.push([baseIdx + r * 2, baseIdx + r * 2 + 1, 0.16]);
        if (r > 0) {
          edges.push([baseIdx + (r - 1) * 2, baseIdx + r * 2, 0.14]);
        }
      }
    });
  } else if (preset === "waveform") {
    [-1, 1].forEach((sy) => {
      for (let band = 0; band < 3; band++) {
        const baseIdx = nodes.length;
        const yCenter = sy * (0.57 + band * 0.125);
        for (let i = 0; i < 24; i++) {
          const u = i / 23;
          const nx = -0.84 + u * 1.68;
          const envelope = Math.sin(u * Math.PI);
          const wave = Math.sin(u * Math.PI * 4 + band * 1.1) * 0.055 * envelope;
          nodes.push({
            nx,
            ny: yCenter + wave,
            nz: (1 - band) * 0.42,
            alpha: band === 0 ? 0.94 : band === 1 ? 0.68 : 0.4,
            size: band === 0 ? 1.14 : band === 1 ? 0.96 : 0.8,
            role: "wave",
            seq: u,
            meta: band * sy,
          });
          if (i > 0) {
            edges.push([
              baseIdx + i - 1,
              baseIdx + i,
              band === 0 ? 0.22 : band === 1 ? 0.13 : 0.07,
            ]);
          }
        }
      }
    });

    const barLengths = [4, 6, 5, 7, 5, 6, 5];
    [-1, 1].forEach((sx) => {
      barLengths.forEach((len, bIdx) => {
        const baseIdx = nodes.length;
        const ny = -0.36 + (bIdx / 6) * 0.72;
        for (let k = 0; k < len; k++) {
          const nx = sx * (0.91 - k * 0.036);
          const isTip = k === len - 1;
          nodes.push({
            nx,
            ny,
            nz: (k / len) * 0.4,
            alpha: isTip ? 0.98 : 0.46 + (k / len) * 0.38,
            size: isTip ? 1.18 : 0.9,
            role: "eq",
            seq: bIdx / 6,
            meta: k / len,
          });
          if (k > 0) edges.push([baseIdx + k - 1, baseIdx + k, 0.18]);
        }
      });
    });
  } else if (preset === "astrolabe") {
    {
      const baseIdx = nodes.length;
      const tilt = 0.13;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      for (let i = 0; i < 60; i++) {
        const u = i / 60;
        const a = u * Math.PI * 2;
        const ex = Math.cos(a) * 0.76;
        const ey = Math.sin(a) * 0.54;
        const isCardinal = i % 5 === 0;
        nodes.push({
          nx: ex * cosT - ey * sinT,
          ny: ex * sinT + ey * cosT,
          nz: Math.sin(a) * 0.45,
          alpha: isCardinal ? 0.96 : 0.62,
          size: isCardinal ? 1.22 : 0.88,
          role: "orbit1",
          seq: u,
          meta: 1,
        });
        edges.push([baseIdx + i, baseIdx + ((i + 1) % 60), 0.16]);
      }
    }
    {
      const baseIdx = nodes.length;
      const tilt = -0.13;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      for (let i = 0; i < 68; i++) {
        const u = i / 68;
        const a = u * Math.PI * 2;
        const pt = superellipsePoint(a, 0.88, 0.79, 2.4);
        const nx = Math.max(-0.92, Math.min(0.92, pt.x * cosT - pt.y * sinT));
        const ny = Math.max(-0.92, Math.min(0.92, pt.x * sinT + pt.y * cosT));
        const isMajor = i % 4 === 0;
        nodes.push({
          nx,
          ny,
          nz: -Math.sin(a) * 0.38,
          alpha: isMajor ? 0.88 : 0.44,
          size: isMajor ? 1.08 : 0.82,
          role: "orbit2",
          seq: u,
          meta: -1,
        });
        edges.push([baseIdx + i, baseIdx + ((i + 1) % 68), 0.1]);
      }
    }
    for (let r = 0; r < 23; r++) {
      const baseIdx = nodes.length;
      const u = r / 23;
      const a = -Math.PI / 2 + u * Math.PI * 2;
      for (let s = 0; s < 4; s++) {
        const frac = s / 3;
        const pt = superellipsePoint(
          a,
          0.74 + frac * 0.17,
          0.53 + frac * 0.37,
          2.3
        );
        nodes.push({
          nx: Math.max(-0.92, Math.min(0.92, pt.x)),
          ny: Math.max(-0.92, Math.min(0.92, pt.y)),
          nz: (frac - 0.5) * 0.5,
          alpha: 0.92 - frac * 0.42,
          size: 1.12 - frac * 0.24,
          role: "sunray",
          seq: u,
          meta: frac,
        });
        if (s > 0) edges.push([baseIdx + s - 1, baseIdx + s, 0.16]);
      }
    }
  } else if (preset === "chronometer") {
    const clampedRatio = Math.max(0.1, Math.min(1, fillRatio));
    for (let t = 0; t < 50; t++) {
      const baseIdx = nodes.length;
      const progress = t / 50;
      const a = -Math.PI / 2 + progress * Math.PI * 2;
      const isMajor = t % 5 === 0;
      const isFilled = progress <= clampedRatio;
      const count = isMajor ? 4 : 2;

      for (let k = 0; k < count; k++) {
        const radialStep = k * 0.036;
        const pt = superellipsePoint(
          a,
          0.8 + radialStep,
          0.65 + radialStep,
          2.6
        );
        nodes.push({
          nx: Math.max(-0.92, Math.min(0.92, pt.x)),
          ny: Math.max(-0.92, Math.min(0.92, pt.y)),
          nz: isMajor ? 0.3 : 0.0,
          alpha: isFilled ? (isMajor ? 0.94 : 0.7) : isMajor ? 0.45 : 0.26,
          size: isMajor ? 1.06 : 0.84,
          role: "dialTick",
          seq: progress,
          meta: isFilled ? 1 : 0,
        });
        if (k > 0) {
          edges.push([baseIdx + k - 1, baseIdx + k, isFilled ? 0.22 : 0.09]);
        }
      }
    }

    {
      const baseIdx = nodes.length;
      const activeCutoff = Math.round(72 * clampedRatio);
      for (let i = 0; i < 72; i++) {
        const progress = i / 72;
        const a = -Math.PI / 2 + progress * Math.PI * 2;
        const pt = superellipsePoint(a, 0.74, 0.56, 2.6);
        const isActive = i <= activeCutoff;
        const isBeacon = i === activeCutoff;
        nodes.push({
          nx: pt.x,
          ny: pt.y,
          nz: isBeacon ? 0.75 : isActive ? 0.4 : -0.2,
          alpha: isBeacon ? 1.0 : isActive ? 0.95 : 0.28,
          size: isBeacon ? 1.65 : isActive ? 1.14 : 0.8,
          role: isBeacon ? "beacon" : "gaugeArc",
          seq: progress,
          meta: isActive ? 1 : 0,
        });
        if (i < 71) {
          edges.push([
            baseIdx + i,
            baseIdx + i + 1,
            i < activeCutoff ? 0.28 : 0.08,
          ]);
        } else {
          edges.push([baseIdx + 71, baseIdx, 0.08]);
        }
      }
    }

    const vernierCorners: Array<[number, number]> = [
      [-0.86, -0.86],
      [0.86, -0.86],
      [0.86, 0.86],
      [-0.86, 0.86],
    ];
    vernierCorners.forEach(([cx, cy], cIdx) => {
      const baseIdx = nodes.length;
      const offsets: Array<[number, number]> = [
        [0, 0],
        [-0.045, 0],
        [0.045, 0],
        [0, -0.045],
        [0, 0.045],
        [-0.025, -0.025],
        [0.025, 0.025],
      ];
      offsets.forEach(([ox, oy], k) => {
        nodes.push({
          nx: cx + ox,
          ny: cy + oy,
          nz: -0.25,
          alpha: k === 0 ? 0.92 : 0.5,
          size: k === 0 ? 1.1 : 0.78,
          role: "vernier",
          seq: cIdx * 0.25,
          meta: 0,
        });
      });
      edges.push([baseIdx + 1, baseIdx, 0.18]);
      edges.push([baseIdx, baseIdx + 2, 0.18]);
      edges.push([baseIdx + 3, baseIdx, 0.18]);
      edges.push([baseIdx, baseIdx + 4, 0.18]);
    });
  } else if (preset === "network") {
    const hubs = [
      { cx: -0.63, cy: -0.63 },
      { cx: 0.63, cy: -0.63 },
      { cx: 0.0, cy: 0.69 },
    ];

    hubs.forEach((hub, hIdx) => {
      const coreBase = nodes.length;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + hIdx * 0.4;
        nodes.push({
          nx: hub.cx + Math.cos(a) * 0.052,
          ny: hub.cy + Math.sin(a) * 0.052,
          nz: 0.55,
          alpha: 0.98,
          size: 1.24,
          role: "hubCore",
          seq: i / 6,
          meta: hIdx,
        });
        edges.push([coreBase + i, coreBase + ((i + 1) % 6), 0.28]);
      }

      const midBase = nodes.length;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        nodes.push({
          nx: hub.cx + Math.cos(a) * 0.125,
          ny: hub.cy + Math.sin(a) * 0.125,
          nz: 0.2,
          alpha: 0.78,
          size: 0.98,
          role: "hubMid",
          seq: i / 14,
          meta: hIdx,
        });
        edges.push([midBase + i, midBase + ((i + 1) % 14), 0.17]);
        if (i % 2 === 0) edges.push([midBase + i, coreBase + (i % 6), 0.14]);
      }

      const outBase = nodes.length;
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        nodes.push({
          nx: Math.max(-0.92, Math.min(0.92, hub.cx + Math.cos(a) * 0.205)),
          ny: Math.max(-0.92, Math.min(0.92, hub.cy + Math.sin(a) * 0.205)),
          nz: -0.2,
          alpha: i % 2 === 0 ? 0.64 : 0.36,
          size: 0.86,
          role: "hubOuter",
          seq: i / 22,
          meta: hIdx,
        });
        if (i % 2 === 0) {
          edges.push([
            outBase + i,
            midBase + (Math.floor(i * (14 / 22)) % 14),
            0.11,
          ]);
        }
      }
    });

    const bridgeConfigs = [
      { p0: [-0.42, -0.68], ctrl: [0.0, -0.84], p1: [0.42, -0.68] },
      { p0: [-0.72, -0.43], ctrl: [-0.96, 0.22], p1: [-0.2, 0.7] },
      { p0: [0.72, -0.43], ctrl: [0.96, 0.22], p1: [0.2, 0.7] },
    ];

    bridgeConfigs.forEach((br, bIdx) => {
      const baseIdx = nodes.length;
      for (let i = 0; i < 22; i++) {
        const t = i / 21;
        const inv = 1 - t;
        let bx =
          inv * inv * br.p0[0] + 2 * inv * t * br.ctrl[0] + t * t * br.p1[0];
        let by =
          inv * inv * br.p0[1] + 2 * inv * t * br.ctrl[1] + t * t * br.p1[1];
        const braid = Math.sin(t * Math.PI * 3) * 0.022 * (i % 2 === 0 ? 1 : -1);
        bx = Math.max(-0.91, Math.min(0.91, bx + braid));
        by = Math.max(-0.91, Math.min(0.91, by + braid));

        nodes.push({
          nx: bx,
          ny: by,
          nz: Math.sin(t * Math.PI) * 0.45,
          alpha: 0.86,
          size: 0.98,
          role: "bridge",
          seq: t,
          meta: bIdx,
        });
        if (i > 0) edges.push([baseIdx + i - 1, baseIdx + i, 0.2]);
      }
    });

    const satCorners: Array<[number, number]> = [
      [-0.76, 0.76],
      [0.76, 0.76],
    ];
    satCorners.forEach(([cx, cy], sIdx) => {
      const baseIdx = nodes.length;
      const rng = createRng(550 + sIdx * 97);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const rad = 0.04 + rng() * 0.11;
        nodes.push({
          nx: cx + Math.cos(a) * rad,
          ny: cy + Math.sin(a) * rad,
          nz: -0.3,
          alpha: 0.36 + rng() * 0.44,
          size: 0.82,
          role: "satellite",
          seq: i / 14,
          meta: sIdx,
        });
        if (i > 0 && i % 2 === 0) {
          edges.push([baseIdx + i - 1, baseIdx + i, 0.12]);
        }
      }
    });
  } else {
    // "hyperjump"
    {
      const baseIdx = nodes.length;
      for (let i = 0; i < 44; i++) {
        const u = i / 44;
        const a = u * Math.PI * 2;
        const pt = superellipsePoint(a, 0.73, 0.49, 2.3);
        nodes.push({
          nx: pt.x,
          ny: pt.y,
          nz: -0.25,
          alpha: i % 2 === 0 ? 0.88 : 0.52,
          size: i % 2 === 0 ? 1.05 : 0.84,
          role: "aperture",
          seq: u,
          meta: 0,
        });
        edges.push([baseIdx + i, baseIdx + ((i + 1) % 44), 0.15]);
      }
    }

    for (let r = 0; r < 32; r++) {
      const baseIdx = nodes.length;
      const u = r / 32;
      const a = u * Math.PI * 2 + 0.098;
      const startPt = superellipsePoint(a, 0.74, 0.51, 2.3);
      const endPt = superellipsePoint(a, 0.94, 0.92, 3.4);

      for (let s = 0; s < 5; s++) {
        const lin = s / 4;
        const accel = lin * lin * 0.65 + lin * 0.35;
        const nx = Math.max(
          -0.92,
          Math.min(0.92, startPt.x + (endPt.x - startPt.x) * accel)
        );
        const ny = Math.max(
          -0.92,
          Math.min(0.92, startPt.y + (endPt.y - startPt.y) * accel)
        );

        nodes.push({
          nx,
          ny,
          nz: -0.2 + accel * 0.9,
          alpha: 0.42 + accel * 0.56,
          size: 0.78 + accel * 0.56,
          role: "warpRay",
          seq: lin,
          meta: u,
        });
        if (s > 0) {
          edges.push([baseIdx + s - 1, baseIdx + s, 0.12 + accel * 0.18]);
        }
      }
    }

    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    corners.forEach(([sx, sy], cIdx) => {
      const baseIdx = nodes.length;
      const pts: Array<[number, number]> = [
        [sx * 0.91, sy * 0.8],
        [sx * 0.91, sy * 0.91],
        [sx * 0.8, sy * 0.91],
        [sx * 0.86, sy * 0.86],
      ];
      pts.forEach(([px, py], k) => {
        nodes.push({
          nx: px,
          ny: py,
          nz: 0.5,
          alpha: k === 1 ? 0.98 : 0.74,
          size: k === 1 ? 1.2 : 0.94,
          role: "telemetry",
          seq: cIdx * 0.25,
          meta: 0,
        });
      });
      edges.push([baseIdx, baseIdx + 1, 0.28]);
      edges.push([baseIdx + 1, baseIdx + 2, 0.28]);
    });
  }

  return finalizeSculpture(nodes, edges);
}

function easeCinematic(t: number) {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
}

function computeAmbientMotion(
  p: SimParticle,
  preset: ConstellationPreset,
  timeSec: number
) {
  let dx = 0;
  let dy = 0;
  let pulse = 0;

  if (preset === "blueprint") {
    if (p.role === "conduit") {
      const wavePos = (timeSec * 0.42 + p.meta * 0.5) % 1;
      const dist = Math.abs(p.seq - wavePos);
      const wrapDist = Math.min(dist, 1 - dist);
      pulse = Math.max(0, 1 - wrapDist * 7.5);
      dy = Math.sin(timeSec * 2.0 + p.seq * 8) * 0.005;
    } else {
      pulse = Math.max(0, Math.sin(timeSec * 1.8 - p.seq * 5)) * 0.25;
    }
  } else if (preset === "waveform") {
    if (p.role === "wave") {
      const env = Math.sin(p.seq * Math.PI);
      dy = Math.sin(timeSec * 3.4 + p.seq * 11 + p.meta * 1.3) * 0.024 * env;
      pulse = Math.max(0, Math.sin(timeSec * 3.0 - p.seq * 6)) * 0.45 * env;
    } else if (p.role === "eq") {
      const meter = 0.5 + 0.5 * Math.sin(timeSec * 4.2 + p.seq * 9.5);
      dx = -Math.sign(p.targetX) * p.meta * meter * 0.024;
      pulse = p.meta > 0.7 ? meter * 0.6 : 0;
    }
  } else if (preset === "astrolabe") {
    const sweep = (timeSec * 0.22) % 1;
    const dist = Math.abs(p.seq - sweep);
    const wrapDist = Math.min(dist, 1 - dist);
    pulse = Math.max(0, 1 - wrapDist * 5.5) * 0.65;
    const breathe = Math.sin(timeSec * 1.4 + p.seq * Math.PI * 2) * 0.008;
    dx = p.targetX * breathe;
    dy = p.targetY * breathe;
  } else if (preset === "chronometer") {
    if (p.role === "beacon") {
      pulse = 0.55 + 0.45 * Math.sin(timeSec * 4.2);
    } else if (p.meta === 1) {
      const scan = (timeSec * 0.36) % 0.88;
      const dist = Math.abs(p.seq - scan);
      pulse = Math.max(0, 1 - dist * 11) * 0.7;
    }
  } else if (preset === "network") {
    if (p.role === "bridge") {
      const flow = (timeSec * 0.48 + p.meta * 0.33) % 1;
      const dist = Math.abs(p.seq - flow);
      pulse = Math.max(0, 1 - dist * 7) * 0.9;
    } else {
      const breathe = Math.sin(timeSec * 1.9 + p.meta * 2.1) * 0.007;
      dx = Math.cos(p.seq * Math.PI * 2) * breathe;
      dy = Math.sin(p.seq * Math.PI * 2) * breathe;
      pulse = Math.max(0, Math.sin(timeSec * 2.2 + p.meta * 2.1)) * 0.3;
    }
  } else {
    if (p.role === "warpRay") {
      const surge = (timeSec * 0.75) % 1.25;
      const dist = Math.abs(p.seq - surge);
      pulse = Math.max(0, 1 - dist * 4.5) * 0.85;
      dx = p.targetX * pulse * 0.014;
      dy = p.targetY * pulse * 0.014;
    } else if (p.role === "aperture") {
      pulse = 0.25 + 0.25 * Math.sin(timeSec * 3.5 + p.seq * Math.PI * 4);
    }
  }

  return { dx, dy, pulse };
}

// Default built-in dataset so `<FeatureConstellationShowcase />` works out-of-the-box with zero props
export const DEFAULT_SHOWCASE_ITEMS: FeatureShowcaseItem[] = [
  {
    id: "auto-handoff",
    title: "Auto-handoff",
    description:
      "The moment a design is approved, Kova packages assets and notifies engineering. Before anyone pings you. Before a thread even starts.",
    stageColor: "#12B84A",
    trailTint: [178, 255, 208],
    constellation: "blueprint",
    vortexTurn: 0.62,
    card: {
      title: "Figma",
      subtitle: "Release · Tue, 10:30 AM",
      metric: "42 screens",
      iconBg: "#141414",
      icon: (
        <span className="text-[#ffffff] text-[16px] font-[700] leading-none">
          F
        </span>
      ),
      cardWidth: 334,
      cardHeight: 72,
      externalBadge: {
        label: "+18 assets synced",
        position: "top-center",
        accentColor: "#15a947",
      },
    },
  },
  {
    id: "micro-tasks",
    title: "Micro-tasks",
    description:
      "Every quick note, voice memo and team clip turns into a tidy ticket. Tiny capture, zero mental clutter.",
    stageColor: "#FFA31A",
    trailTint: [255, 236, 156],
    constellation: "waveform",
    vortexTurn: -0.58,
    card: {
      title: "Quick Capture",
      subtitle: "Voice note · 9:12 AM",
      metric: "14 sec",
      iconBg: "#e49228",
      icon: <Mic className="w-[18px] h-[18px] text-[#ffffff]" strokeWidth={2.2} />,
      cardWidth: 304,
      cardHeight: 70,
      externalBadge: {
        label: "+1 task",
        position: "top-right",
        accentColor: "#15a947",
      },
    },
  },
  {
    id: "daily-brief",
    title: "Daily brief",
    description:
      "Start the day with one clean summary: what shipped overnight. No standups, no endless decks.",
    stageColor: "#7B42FF",
    trailTint: [222, 198, 255],
    constellation: "astrolabe",
    vortexTurn: 0.68,
    card: {
      title: "Daily digest",
      subtitle: "Shipped while you rested",
      metric: "+9 updates",
      metricHighlighted: true,
      iconBg: "#1fc157",
      icon: (
        <Sparkles
          className="w-[17px] h-[17px] text-[#ffffff] fill-[#ffffff]"
          strokeWidth={1.8}
        />
      ),
      cardWidth: 326,
      cardHeight: 70,
    },
  },
  {
    id: "sprint-capacity",
    title: "Sprint capacity",
    description:
      "One clear gauge showing how much room your team truly has this week, after reviews and QA.",
    stageColor: "#FF6922",
    trailTint: [255, 208, 178],
    constellation: "chronometer",
    vortexTurn: -0.64,
    card: {
      title: "Sprint capacity",
      subtitle: "Until Friday",
      metric: "28 hrs",
      iconBg: "#ff6922",
      icon: (
        <Layers className="w-[18px] h-[18px] text-[#ffffff]" strokeWidth={2} />
      ),
      progress: 72,
      progressLabelLeft: "Core milestones locked",
      progressLabelRight: "72% open",
      cardWidth: 314,
      cardHeight: 118,
    },
  },
  {
    id: "shared-spaces",
    title: "Shared spaces",
    description:
      "Launching a campaign together? Spin up a space, invite collaborators, and watch every deliverable land in real time.",
    stageColor: "#FA4E8E",
    trailTint: [255, 190, 222],
    constellation: "network",
    vortexTurn: 0.6,
    card: {
      title: "Autumn launch",
      subtitle: "3 makers, one space",
      metric: "38 / 50",
      avatarStack: [
        { initials: "AL", bgColor: "#f48325" },
        { initials: "JR", bgColor: "#fa4e8e" },
        { initials: "NM", bgColor: "#f28d7f" },
      ],
      progress: 76,
      progressLabelLeft: "Target 50 deliverables",
      progressLabelRight: "76%",
      cardWidth: 348,
      cardHeight: 118,
    },
  },
  {
    id: "instant-publish",
    title: "Instant publish",
    description:
      'Push updates live the second you\'re ready. No staging queues, no rollbacks, no "are you sure?" modals.',
    stageColor: "#2D5BFF",
    trailTint: [184, 218, 255],
    constellation: "hyperjump",
    vortexTurn: -0.72,
    card: {
      title: "Elena Lin",
      subtitle: "Build •••• 9042",
      metric: "v2.4.0",
      metricHighlighted: true,
      iconBg: "#ec8426",
      icon: (
        <span className="text-[#ffffff] text-[12.5px] font-[700] leading-none">
          EL
        </span>
      ),
      cardWidth: 304,
      cardHeight: 70,
      externalBadge: {
        label: "Live in 2s",
        position: "bottom-center",
        withCheckIcon: true,
      },
    },
  },
];

// 4. The Main Component
const FeatureConstellationShowcase = React.forwardRef<
  HTMLElement,
  FeatureConstellationShowcaseProps
>(
  (
    {
      className,
      variant,
      stagePosition,
      asChild = false,
      style,
      heading = (
        <>
          Your best work runs
          <br />
          while you stay in flow.
        </>
      ),
      items = DEFAULT_SHOWCASE_ITEMS,
      defaultActiveIndex = 0,
      autoPlay = true,
      autoPlayInterval = 3600,
      onActiveChange,
      ...props
    },
    ref
  ) => {
    const safeItems =
      items && items.length > 0 ? items : DEFAULT_SHOWCASE_ITEMS;
    const clampedDefault = Math.max(
      0,
      Math.min(safeItems.length - 1, defaultActiveIndex)
    );

    const [activeIndex, setActiveIndex] = React.useState(clampedDefault);
    const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);
    const [pillStyle, setPillStyle] = React.useState<{
      top: number;
      height: number;
      ready: boolean;
    }>({ top: 0, height: 60, ready: false });

    const isPointerInsideRef = React.useRef(false);
    const listRef = React.useRef<HTMLDivElement | null>(null);
    const rowRefs = React.useRef<Array<HTMLDivElement | null>>([]);
    const headerRefs = React.useRef<Array<HTMLDivElement | null>>([]);
    const descTextRefs = React.useRef<Array<HTMLParagraphElement | null>>([]);
    const stageRef = React.useRef<HTMLElement | null>(null);
    const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

    // Load Google Sans Flex rounded variable font once in browser environments
    React.useEffect(() => {
      if (typeof document === "undefined") return;
      if (!document.getElementById("kova-google-sans-flex")) {
        const link = document.createElement("link");
        link.id = "kova-google-sans-flex";
        link.rel = "stylesheet";
        link.href = GOOGLE_SANS_FLEX_HREF;
        document.head.appendChild(link);
      }
    }, []);

    // Precompute finalized 3D sculptures for every item
    const itemSculptures = React.useMemo(() => {
      return safeItems.map((item, idx) => {
        const preset =
          item.constellation ?? PRESET_ORDER[idx % PRESET_ORDER.length];
        const ratio =
          item.card.progress !== undefined ? item.card.progress / 100 : 0.72;
        return {
          preset,
          sculpture: buildSculptureByPreset(preset, ratio),
          pastel: item.trailTint ?? derivePastelTint(item.stageColor),
          vortexTurn:
            item.vortexTurn ??
            DEFAULT_VORTEX_TURNS[idx % DEFAULT_VORTEX_TURNS.length],
          indexShift:
            DEFAULT_INDEX_SHIFTS[idx % DEFAULT_INDEX_SHIFTS.length],
        };
      });
    }, [safeItems]);

    // Measure accordion rows for zero-CLS gliding pill alignment
    const updateFloatingPill = React.useCallback(() => {
      const count = safeItems.length;
      const collapsed: number[] = [];
      const expanded: number[] = [];

      for (let i = 0; i < count; i++) {
        const rowEl = rowRefs.current[i];
        const headerEl = headerRefs.current[i];
        const descEl = descTextRefs.current[i];
        if (!rowEl || !headerEl) return;

        const cs = window.getComputedStyle(rowEl);
        const padTop = parseFloat(cs.paddingTop) || 19;
        const padBottom = parseFloat(cs.paddingBottom) || 19;
        const headerH = headerEl.offsetHeight;
        const descH = descEl ? descEl.offsetHeight : 0;

        collapsed.push(padTop + headerH + padBottom);
        expanded.push(padTop + headerH + descH + padBottom);
      }

      const targetIdx = hoveredIndex !== null ? hoveredIndex : activeIndex;
      let topOffset = 0;
      for (let i = 0; i < targetIdx; i++) {
        topOffset += i === activeIndex ? expanded[i] : collapsed[i];
      }
      const targetHeight =
        targetIdx === activeIndex
          ? expanded[targetIdx]
          : collapsed[targetIdx];

      setPillStyle({
        top: topOffset - 1,
        height: targetHeight + 2,
        ready: true,
      });
    }, [activeIndex, hoveredIndex, safeItems.length]);

    React.useEffect(() => {
      updateFloatingPill();

      const handleResize = () => updateFloatingPill();
      window.addEventListener("resize", handleResize);

      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined" && listRef.current) {
        ro = new ResizeObserver(() => updateFloatingPill());
        ro.observe(listRef.current);
      }

      if (typeof document !== "undefined" && document.fonts?.ready) {
        document.fonts.ready.then(() => updateFloatingPill());
      }

      return () => {
        window.removeEventListener("resize", handleResize);
        ro?.disconnect();
      };
    }, [updateFloatingPill]);

    // Mutable simulation ref for 60/120fps Canvas loop without React re-render overhead
    const simRef = React.useRef<{
      initialized: boolean;
      currentIdx: number;
      stageW: number;
      stageH: number;
      pointerActive: boolean;
      targetPointerNX: number;
      targetPointerNY: number;
      smoothPointerNX: number;
      smoothPointerNY: number;
      pointerPxX: number;
      pointerPxY: number;
      cumulativeIndexShift: number;
      transitionStart: number;
      shockwaveStart: number;
      isTransitioning: boolean;
      activeVortexTurn: number;
      prevPastelRGB: [number, number, number];
      nextPastelRGB: [number, number, number];
      particles: SimParticle[];
    }>({
      initialized: false,
      currentIdx: clampedDefault,
      stageW: 586,
      stageH: 600,
      pointerActive: false,
      targetPointerNX: 0,
      targetPointerNY: 0,
      smoothPointerNX: 0,
      smoothPointerNY: 0,
      pointerPxX: -9999,
      pointerPxY: -9999,
      cumulativeIndexShift: 0,
      transitionStart: -9999,
      shockwaveStart: -9999,
      isTransitioning: false,
      activeVortexTurn: 0.62,
      prevPastelRGB: [178, 255, 208],
      nextPastelRGB: [178, 255, 208],
      particles: [],
    });

    // Initialize particle pool once
    if (!simRef.current.initialized) {
      const initialSpec = itemSculptures[clampedDefault] ?? itemSculptures[0];
      const rngPool = createRng(7777);
      simRef.current.prevPastelRGB = initialSpec.pastel;
      simRef.current.nextPastelRGB = initialSpec.pastel;
      simRef.current.particles = initialSpec.sculpture.nodes.map((node, i) => ({
        currX: node.nx,
        currY: node.ny,
        currZ: node.nz,
        currAlpha: node.alpha,
        currSize: node.size,
        startX: node.nx,
        startY: node.ny,
        startZ: node.nz,
        startAlpha: node.alpha,
        startSize: node.size,
        targetX: node.nx,
        targetY: node.ny,
        targetZ: node.nz,
        targetAlpha: node.alpha,
        targetSize: node.size,
        role: node.role,
        seq: node.seq,
        meta: node.meta,
        delay: 0,
        duration: 840 + rngPool() * 260,
        radialLift: 0.08 + rngPool() * 0.16,
        zArc: (rngPool() - 0.38) * 1.15,
        colorBand: i % 4,
        screenX: 0,
        screenY: 0,
        trailX: new Float32Array(TRAIL_LEN),
        trailY: new Float32Array(TRAIL_LEN),
        trailReady: false,
        _arcFlight: 0,
        _persp: 1,
        _pulse: 0,
      }));
      simRef.current.initialized = true;
    }

    // Trigger 3D elliptical vortex transition whenever activeIndex changes
    React.useEffect(() => {
      const sim = simRef.current;
      if (activeIndex === sim.currentIdx) return;

      const prevIdx = sim.currentIdx;
      sim.currentIdx = activeIndex;

      const now = performance.now();
      const prevSpec = itemSculptures[prevIdx] ?? itemSculptures[0];
      const nextSpec = itemSculptures[activeIndex] ?? itemSculptures[0];

      sim.prevPastelRGB = prevSpec.pastel;
      sim.nextPastelRGB = nextSpec.pastel;
      sim.activeVortexTurn = nextSpec.vortexTurn;
      sim.cumulativeIndexShift =
        (sim.cumulativeIndexShift + nextSpec.indexShift) % DOT_COUNT;
      sim.transitionStart = now;
      sim.shockwaveStart = now;
      sim.isTransitioning = true;

      for (let i = 0; i < DOT_COUNT; i++) {
        const p = sim.particles[i];
        const nodeIdx = (i + sim.cumulativeIndexShift) % DOT_COUNT;
        const dest = nextSpec.sculpture.nodes[nodeIdx];

        p.startX = p.currX;
        p.startY = p.currY;
        p.startZ = p.currZ;
        p.startAlpha = p.currAlpha;
        p.startSize = p.currSize;

        p.targetX = dest.nx;
        p.targetY = dest.ny;
        p.targetZ = dest.nz;
        p.targetAlpha = dest.alpha;
        p.targetSize = dest.size;
        p.role = dest.role;
        p.seq = dest.seq;
        p.meta = dest.meta;

        const radialDist = Math.hypot(p.startX, p.startY);
        const waveStagger = Math.max(0, (radialDist - 0.5) * 210);
        p.delay = waveStagger + (i % 13) * 8;
      }
    }, [activeIndex, itemSculptures]);

    // Canvas resize & 60/120fps render loop
    React.useEffect(() => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const resizeCanvas = () => {
        const rect = stage.getBoundingClientRect();
        const w = rect.width || 586;
        const h = rect.height || 600;
        const dpr = Math.min(window.devicePixelRatio || 1, 3);

        simRef.current.stageW = w;
        simRef.current.stageH = h;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        for (let i = 0; i < DOT_COUNT; i++) {
          simRef.current.particles[i].trailReady = false;
        }
      };

      resizeCanvas();
      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(resizeCanvas);
        ro.observe(stage);
      } else {
        window.addEventListener("resize", resizeCanvas);
      }

      let rafId = 0;
      const renderScene = (now: number) => {
        const sim = simRef.current;
        const { stageW, stageH, particles } = sim;
        ctx.clearRect(0, 0, stageW, stageH);

        const activeSpec =
          itemSculptures[sim.currentIdx] ?? itemSculptures[0];
        const timeSec = now * 0.001;
        const centerX = stageW * 0.5;
        const centerY = stageH * 0.5;
        const scaleX = stageW * 0.5;
        const scaleY = stageH * 0.5;
        const baseDotRadius = Math.max(2.0, Math.min(2.65, stageW * 0.0044));

        const tNX = sim.pointerActive ? sim.targetPointerNX : 0;
        const tNY = sim.pointerActive ? sim.targetPointerNY : 0;
        sim.smoothPointerNX += (tNX - sim.smoothPointerNX) * 0.08;
        sim.smoothPointerNY += (tNY - sim.smoothPointerNY) * 0.08;

        // 1. Center Shockwave Pulse
        const shockElapsed = now - sim.shockwaveStart;
        if (shockElapsed >= 0 && shockElapsed < 760) {
          const st = shockElapsed / 760;
          const easeS = 1 - Math.pow(1 - st, 3);
          const rx = stageW * (0.2 + easeS * 0.42);
          const ry = stageH * (0.12 + easeS * 0.46);
          const shockAlpha = (1 - st) * (1 - st) * 0.24;

          ctx.save();
          ctx.beginPath();
          ctx.ellipse(centerX, centerY, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${shockAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }

        // 2. Elliptical Polar Vortex + 3D Projection
        const transElapsed = now - sim.transitionStart;
        let anyMoving = false;
        let minSettleProgress = 1;

        for (let i = 0; i < DOT_COUNT; i++) {
          const p = particles[i];
          let arcFlight = 0;

          if (sim.isTransitioning) {
            const localT = Math.max(
              0,
              Math.min(1, (transElapsed - p.delay) / p.duration)
            );
            if (localT < 1) {
              anyMoving = true;
              if (localT < minSettleProgress) minSettleProgress = localT;
            }

            const e = easeCinematic(localT);
            arcFlight = Math.sin(localT * Math.PI);

            const sux = p.startX / SAFE_RX;
            const suy = p.startY / SAFE_RY;
            const tux = p.targetX / SAFE_RX;
            const tuy = p.targetY / SAFE_RY;

            const r0 = Math.hypot(sux, suy);
            const r1 = Math.hypot(tux, tuy);
            const a0 = Math.atan2(suy, sux);
            let da = Math.atan2(tuy, tux) - a0;
            while (da > Math.PI) da -= Math.PI * 2;
            while (da < -Math.PI) da += Math.PI * 2;

            const totalAngle =
              a0 + (da + sim.activeVortexTurn * (1 - localT * 0.35)) * e;
            const interpR =
              Math.max(1.02, r0 + (r1 - r0) * e) + p.radialLift * arcFlight;

            if (localT >= 1) {
              p.currX = p.targetX;
              p.currY = p.targetY;
              p.currZ = p.targetZ;
              p.currAlpha = p.targetAlpha;
              p.currSize = p.targetSize;
            } else {
              p.currX = Math.max(
                -0.94,
                Math.min(0.94, Math.cos(totalAngle) * interpR * SAFE_RX)
              );
              p.currY = Math.max(
                -0.94,
                Math.min(0.94, Math.sin(totalAngle) * interpR * SAFE_RY)
              );
              p.currZ =
                p.startZ + (p.targetZ - p.startZ) * e + p.zArc * arcFlight;
              p.currAlpha = p.startAlpha + (p.targetAlpha - p.startAlpha) * e;
              p.currSize = p.startSize + (p.targetSize - p.startSize) * e;
            }
          } else {
            p.currX = p.targetX;
            p.currY = p.targetY;
            p.currZ = p.targetZ;
            p.currAlpha = p.targetAlpha;
            p.currSize = p.targetSize;
          }

          const ambientWeight = 1 - arcFlight;
          const amb = computeAmbientMotion(p, activeSpec.preset, timeSec);
          const worldX = p.currX + amb.dx * ambientWeight;
          const worldY = p.currY + amb.dy * ambientWeight;
          const worldZ = p.currZ;

          const fov = 3.2;
          const persp = fov / Math.max(1.2, fov - worldZ);
          const parallaxX = sim.smoothPointerNX * worldZ * 11;
          const parallaxY = sim.smoothPointerNY * worldZ * 11;

          let sx =
            centerX +
            worldX * scaleX * (0.94 + (persp - 1) * 0.16) +
            parallaxX;
          let sy =
            centerY +
            worldY * scaleY * (0.94 + (persp - 1) * 0.16) +
            parallaxY;

          let cursorBoost = 0;
          if (sim.pointerActive) {
            const mdx = sx - sim.pointerPxX;
            const mdy = sy - sim.pointerPxY;
            const mDist = Math.hypot(mdx, mdy);
            const magnetRadius = 108;
            if (mDist < magnetRadius && mDist > 0.1) {
              const force = Math.pow(1 - mDist / magnetRadius, 2);
              sx += (mdx / mDist) * force * 18;
              sy += (mdy / mDist) * force * 18;
              cursorBoost = force * 0.55;
            }
          }

          if (!p.trailReady) {
            for (let k = 0; k < TRAIL_LEN; k++) {
              p.trailX[k] = sx;
              p.trailY[k] = sy;
            }
            p.trailReady = true;
          } else {
            for (let k = TRAIL_LEN - 1; k > 0; k--) {
              p.trailX[k] = p.trailX[k - 1];
              p.trailY[k] = p.trailY[k - 1];
            }
            p.trailX[0] = sx;
            p.trailY[0] = sy;
          }

          p.screenX = sx;
          p.screenY = sy;
          p._arcFlight = arcFlight;
          p._persp = persp;
          p._pulse = amb.pulse * ambientWeight + cursorBoost;
        }

        if (sim.isTransitioning && !anyMoving) {
          sim.isTransitioning = false;
        }

        // 3. Constellation Filaments
        const filamentReveal = sim.isTransitioning
          ? Math.pow(Math.max(0, (minSettleProgress - 0.35) / 0.65), 2)
          : 1;

        if (filamentReveal > 0.01) {
          const activeEdges = activeSpec.sculpture.edges;
          ctx.lineWidth = 1.05;
          for (let e = 0; e < activeEdges.length; e++) {
            const [nodeA, nodeB, baseOpacity] = activeEdges[e];
            const idxA =
              (nodeA - sim.cumulativeIndexShift + DOT_COUNT * 4) % DOT_COUNT;
            const idxB =
              (nodeB - sim.cumulativeIndexShift + DOT_COUNT * 4) % DOT_COUNT;
            const pA = particles[idxA];
            const pB = particles[idxB];

            const pulseBoost = (pA._pulse + pB._pulse) * 0.14;
            const lineAlpha = Math.min(
              0.55,
              (baseOpacity + pulseBoost) * filamentReveal
            );

            ctx.beginPath();
            ctx.moveTo(pA.screenX, pA.screenY);
            ctx.lineTo(pB.screenX, pB.screenY);
            ctx.strokeStyle = `rgba(255, 255, 255, ${lineAlpha.toFixed(3)})`;
            ctx.stroke();
          }
        }

        // 4. Luminous Dots, Iridescent Comet Trails & Bokeh Halos
        ctx.lineCap = "round";
        for (let i = 0; i < DOT_COUNT; i++) {
          const p = particles[i];
          const arc = p._arcFlight;
          const pulse = p._pulse;

          let rCol = 255;
          let gCol = 255;
          let bCol = 255;

          if (arc > 0.015) {
            if (p.colorBand === 0) {
              const mix = arc * 0.88;
              rCol = Math.round(255 + (sim.prevPastelRGB[0] - 255) * mix);
              gCol = Math.round(255 + (sim.prevPastelRGB[1] - 255) * mix);
              bCol = Math.round(255 + (sim.prevPastelRGB[2] - 255) * mix);
            } else if (p.colorBand === 1 || p.colorBand === 2) {
              const mix = arc * 0.82;
              rCol = Math.round(255 + (sim.nextPastelRGB[0] - 255) * mix);
              gCol = Math.round(255 + (sim.nextPastelRGB[1] - 255) * mix);
              bCol = Math.round(255 + (sim.nextPastelRGB[2] - 255) * mix);
            }
          } else if (pulse > 0.25) {
            const mix = Math.min(0.45, pulse * 0.35);
            rCol = Math.round(255 + (sim.nextPastelRGB[0] - 255) * mix);
            gCol = Math.round(255 + (sim.nextPastelRGB[1] - 255) * mix);
            bCol = Math.round(255 + (sim.nextPastelRGB[2] - 255) * mix);
          }

          const depthScale = 0.72 + (p._persp - 0.8) * 0.65;
          const finalAlpha = Math.max(
            0.12,
            Math.min(1, p.currAlpha * (0.85 + arc * 0.15) + pulse * 0.38)
          );
          const radius =
            baseDotRadius *
            p.currSize *
            depthScale *
            (1 + arc * 0.22 + pulse * 0.24);

          const tailDX = p.screenX - p.trailX[TRAIL_LEN - 1];
          const tailDY = p.screenY - p.trailY[TRAIL_LEN - 1];
          const tailLen = Math.hypot(tailDX, tailDY);

          if (tailLen > 2.2) {
            const streakAlpha = Math.min(0.48, finalAlpha * 0.42);
            ctx.beginPath();
            ctx.moveTo(p.screenX, p.screenY);
            ctx.quadraticCurveTo(
              p.trailX[1],
              p.trailY[1],
              p.trailX[TRAIL_LEN - 1],
              p.trailY[TRAIL_LEN - 1]
            );
            ctx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${streakAlpha.toFixed(
              3
            )})`;
            ctx.lineWidth = Math.max(1.1, radius * 1.15);
            ctx.stroke();
          }

          if (pulse > 0.22 || (arc > 0.25 && p.currZ > 0.15)) {
            const haloAlpha = Math.min(
              0.26,
              (pulse * 0.22 + arc * 0.12) * finalAlpha
            );
            ctx.beginPath();
            ctx.arc(p.screenX, p.screenY, radius * 2.55, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${haloAlpha.toFixed(
              3
            )})`;
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(p.screenX, p.screenY, radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${finalAlpha.toFixed(
            3
          )})`;
          ctx.fill();
        }

        rafId = requestAnimationFrame(renderScene);
      };

      rafId = requestAnimationFrame(renderScene);

      return () => {
        cancelAnimationFrame(rafId);
        ro?.disconnect();
        window.removeEventListener("resize", resizeCanvas);
      };
    }, [itemSculptures]);

    // Auto-play timer (pauses cleanly when pointer hovers accordion or visual stage)
    const selectFeature = React.useCallback(
      (nextIdx: number) => {
        setActiveIndex((prev) => {
          if (prev === nextIdx) return prev;
          onActiveChange?.(nextIdx, safeItems[nextIdx]);
          return nextIdx;
        });
      },
      [onActiveChange, safeItems]
    );

    React.useEffect(() => {
      if (!autoPlay || safeItems.length <= 1) return;
      const timer = window.setInterval(() => {
        if (!isPointerInsideRef.current) {
          setActiveIndex((prev) => {
            const next = (prev + 1) % safeItems.length;
            onActiveChange?.(next, safeItems[next]);
            return next;
          });
        }
      }, autoPlayInterval);
      return () => window.clearInterval(timer);
    }, [autoPlay, autoPlayInterval, onActiveChange, safeItems]);

    const handleStagePointer = (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const pxX = clientX - rect.left;
      const pxY = clientY - rect.top;
      simRef.current.pointerPxX = pxX;
      simRef.current.pointerPxY = pxY;
      simRef.current.targetPointerNX = (pxX / Math.max(1, rect.width) - 0.5) * 2;
      simRef.current.targetPointerNY =
        (pxY / Math.max(1, rect.height) - 0.5) * 2;
      simRef.current.pointerActive = true;
    };

    const activeItem = safeItems[activeIndex] ?? safeItems[0];
    const activeHasProgress = activeItem.card.progress !== undefined;
    const shellWidth = activeItem.card.cardWidth ?? (activeHasProgress ? 330 : 320);
    const shellHeight =
      activeItem.card.cardHeight ?? (activeHasProgress ? 118 : 70);
    const targetPillIndex = hoveredIndex !== null ? hoveredIndex : activeIndex;

    const Comp = asChild ? Slot : "section";

    return (
      <Comp
        ref={ref}
        className={cn(
          featureShowcaseVariants({ variant, stagePosition }),
          className
        )}
        style={{ ...COMPONENT_THEME, ...style }}
        {...props}
      >
        {/* LEFT COLUMN: Shadcn Dark/Light Adaptive Heading & Gliding Accordion */}
        <div className="w-full max-w-[360px] lg:w-[336px] lg:max-w-none shrink-0 flex flex-col pt-1">
          <h2
            className="text-[25px] sm:text-[29px] leading-[1.19] font-[720] tracking-[-0.024em] text-foreground mb-10 lg:mb-[52px]"
            style={{ fontVariationSettings: "'ROND' 100, 'opsz' 36" }}
          >
            {heading}
          </h2>

          <div
            ref={listRef}
            role="tablist"
            aria-label="Interactive feature list"
            className="relative flex flex-col"
            onMouseLeave={() => {
              isPointerInsideRef.current = false;
              setHoveredIndex(null);
            }}
          >
            {/* Gliding Highlight Pill (Shadcn `bg-muted` adapts automatically to Light & Dark themes) */}
            <div
              aria-hidden="true"
              className="absolute -left-[18px] -right-[18px] top-0 rounded-[15px] bg-muted z-[1] pointer-events-none will-change-[transform,height]"
              style={{
                transform: `translate3d(0, ${pillStyle.top}px, 0)`,
                height: `${pillStyle.height}px`,
                opacity: pillStyle.ready ? 1 : 0,
                transition:
                  "transform var(--showcase-dur) var(--ease-out-quint), height var(--showcase-dur) var(--ease-out-quint), opacity 200ms ease",
              }}
            />

            {safeItems.map((item, idx) => {
              const isActive = idx === activeIndex;
              const isHovered = idx === hoveredIndex;
              const hideDivider =
                idx === targetPillIndex || idx === targetPillIndex - 1;

              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => {
                    isPointerInsideRef.current = true;
                    setHoveredIndex(idx);
                  }}
                  onClick={() => {
                    setHoveredIndex(idx);
                    selectFeature(idx);
                  }}
                >
                  <div
                    ref={(el) => {
                      rowRefs.current[idx] = el;
                    }}
                    role="tab"
                    tabIndex={0}
                    aria-selected={isActive}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectFeature(idx);
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault();
                        const next = (idx + 1) % safeItems.length;
                        rowRefs.current[next]?.focus();
                        selectFeature(next);
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        const prev =
                          (idx - 1 + safeItems.length) % safeItems.length;
                        rowRefs.current[prev]?.focus();
                        selectFeature(prev);
                      } else if (e.key === "Home") {
                        e.preventDefault();
                        rowRefs.current[0]?.focus();
                        selectFeature(0);
                      } else if (e.key === "End") {
                        e.preventDefault();
                        const last = safeItems.length - 1;
                        rowRefs.current[last]?.focus();
                        selectFeature(last);
                      }
                    }}
                    className="relative z-[2] py-[19px] cursor-pointer select-none rounded-[12px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div
                      ref={(el) => {
                        headerRefs.current[idx] = el;
                      }}
                    >
                      <div
                        className={cn(
                          "text-[15.5px] leading-[22px] tracking-[-0.012em] transition-colors duration-200",
                          isActive
                            ? "text-foreground font-[720]"
                            : isHovered
                            ? "text-foreground/85 font-[620]"
                            : "text-muted-foreground font-[560]"
                        )}
                      >
                        {item.title}
                      </div>
                    </div>

                    <div
                      className={cn(
                        "grid transition-[grid-template-rows,opacity]",
                        isActive
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      )}
                      style={{
                        transitionDuration: "var(--showcase-dur), 320ms",
                        transitionTimingFunction:
                          "var(--ease-out-quint), ease",
                      }}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <p
                          ref={(el) => {
                            descTextRefs.current[idx] = el;
                          }}
                          className="pt-[8px] pb-[3px] text-[13.75px] leading-[1.47] tracking-[-0.006em] text-muted-foreground font-[500]"
                        >
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Subtle 1px Divider (Shadcn `bg-border`, automatically masked near active/hovered pill) */}
                  <div
                    aria-hidden="true"
                    className={cn(
                      "absolute left-0 right-0 bottom-0 h-px bg-border z-0 pointer-events-none transition-opacity duration-200",
                      hideDivider ? "opacity-0" : "opacity-80"
                    )}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Hardcoded Vibrant Visual Stage Card (Looks 1:1 Identical in Dark & Light Themes) */}
        <section
          ref={stageRef}
          aria-live="polite"
          className="relative w-full max-w-[586px] aspect-[586/600] lg:w-[586px] lg:h-[600px] shrink-0 rounded-[24px] overflow-hidden will-change-[background-color]"
          style={{
            backgroundColor: activeItem.stageColor,
            transition: "background-color 740ms var(--ease-out-quint)",
          }}
          onMouseEnter={(e) => {
            isPointerInsideRef.current = true;
            handleStagePointer(e.clientX, e.clientY);
          }}
          onMouseMove={(e) => {
            isPointerInsideRef.current = true;
            handleStagePointer(e.clientX, e.clientY);
          }}
          onMouseLeave={() => {
            isPointerInsideRef.current = false;
            simRef.current.pointerActive = false;
            simRef.current.pointerPxX = -9999;
            simRef.current.pointerPxY = -9999;
          }}
          onTouchMove={(e) => {
            if (e.touches && e.touches.length > 0) {
              handleStagePointer(e.touches[0].clientX, e.touches[0].clientY);
            }
          }}
          onTouchEnd={() => {
            simRef.current.pointerActive = false;
          }}
        >
          {/* HiDPI 3D Sculptural Particle Canvas */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full block pointer-events-none z-[1]"
          />

          {/* Centered Morphing Notification Card & External Badges (Hardcoded Light Surfaces) */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[3] max-sm:scale-[0.88] origin-center">
            {/* Persistent External Floating Pills with Frosted Motion Blur */}
            {safeItems.map((item, idx) => {
              const badge = item.card.externalBadge;
              if (!badge) return null;
              const isBadgeActive = idx === activeIndex;
              const pos = badge.position ?? "top-center";

              const posStyle: React.CSSProperties =
                pos === "top-center"
                  ? {
                      bottom: "calc(100% + 10px)",
                      left: "50%",
                      transform: isBadgeActive
                        ? "translateX(-50%) translateY(0px) scale(1)"
                        : "translateX(-50%) translateY(4px) scale(0.95)",
                    }
                  : pos === "top-right"
                  ? {
                      bottom: "calc(100% + 5px)",
                      right: 0,
                      transform: isBadgeActive
                        ? "translateY(0px) scale(1)"
                        : "translateY(4px) scale(0.95)",
                    }
                  : {
                      top: "calc(100% + 10px)",
                      left: "50%",
                      transform: isBadgeActive
                        ? "translateX(-50%) translateY(0px) scale(1)"
                        : "translateX(-50%) translateY(-4px) scale(0.95)",
                    };

              return (
                <div
                  key={`${item.id}-badge`}
                  aria-hidden={!isBadgeActive}
                  className={cn(
                    "absolute rounded-full bg-[#ffffff] whitespace-nowrap pointer-events-none will-change-[opacity,filter,transform]",
                    badge.withCheckIcon
                      ? "pl-[7px] pr-[12px] py-[5px] flex items-center gap-[6px]"
                      : pos === "top-right"
                      ? "px-[10px] py-[3.5px] text-[11.5px] font-[700] tracking-[-0.01em]"
                      : "px-[13px] py-[5px] text-[12px] font-[700] tracking-[-0.01em]"
                  )}
                  style={{
                    ...posStyle,
                    color: badge.withCheckIcon
                      ? "#27272a"
                      : badge.accentColor ?? "#15a947",
                    opacity: isBadgeActive ? 1 : 0,
                    filter: isBadgeActive ? "blur(0px)" : "blur(6px)",
                    boxShadow:
                      "0 6px 18px -4px rgba(0, 0, 0, 0.09), 0 1px 4px rgba(0, 0, 0, 0.04)",
                    transition: isBadgeActive
                      ? "opacity 400ms ease 70ms, filter 450ms var(--ease-out-quint) 70ms, transform 450ms var(--ease-out-quint) 70ms"
                      : "opacity 260ms ease, filter 300ms ease, transform 340ms var(--ease-out-quint)",
                  }}
                >
                  {badge.withCheckIcon ? (
                    <>
                      <span className="w-[15px] h-[15px] rounded-full bg-[#1fc157] flex items-center justify-center shrink-0">
                        <svg
                          width="9"
                          height="9"
                          viewBox="0 0 12 12"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M2.5 6.2L4.9 8.6L9.6 3.6"
                            stroke="#FFFFFF"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      <span className="text-[12px] font-[650] text-[#27272a] tracking-[-0.01em]">
                        {badge.label}
                      </span>
                    </>
                  ) : (
                    badge.label
                  )}
                </div>
              );
            })}

            {/* Persistent Morphing White Notification Card Shell */}
            <div
              className="relative bg-[#ffffff] rounded-[18px] overflow-hidden will-change-[width,height]"
              style={{
                width: `${shellWidth}px`,
                height: `${shellHeight}px`,
                boxShadow:
                  "0 10px 30px -6px rgba(0, 0, 0, 0.09), 0 2px 8px -2px rgba(0, 0, 0, 0.04)",
                transition:
                  "width 520ms var(--ease-out-quint), height 520ms var(--ease-out-quint)",
              }}
            >
              {safeItems.map((item, idx) => {
                const isCardActive = idx === activeIndex;
                const { card } = item;
                const hasProgress = card.progress !== undefined;

                return (
                  <div
                    key={`${item.id}-card`}
                    aria-hidden={!isCardActive}
                    className="absolute inset-0 flex flex-col justify-center px-[18px] will-change-[opacity,filter,transform]"
                    style={{
                      opacity: isCardActive ? 1 : 0,
                      filter: isCardActive ? "blur(0px)" : "blur(7px)",
                      transform: isCardActive ? "scale(1)" : "scale(0.975)",
                      pointerEvents: isCardActive ? "auto" : "none",
                      transition: isCardActive
                        ? "opacity 400ms ease 55ms, filter 460ms var(--ease-out-quint) 55ms, transform 460ms var(--ease-out-quint) 55ms"
                        : "opacity 300ms ease, filter 340ms ease, transform 340ms ease",
                    }}
                  >
                    <div className="flex flex-col justify-center w-full py-1">
                      <div className="flex items-center justify-between w-full">
                        <div className="flex items-center min-w-0">
                          {card.avatarStack && card.avatarStack.length > 0 ? (
                            <div className="flex items-center shrink-0">
                              {card.avatarStack.map((av, aIdx) => (
                                <div
                                  key={`${av.initials}-${aIdx}`}
                                  className={cn(
                                    "w-[34px] h-[34px] rounded-full border-2 border-[#ffffff] flex items-center justify-center text-[#ffffff] text-[10.5px] font-[700]",
                                    aIdx > 0 && "-ml-[9px]"
                                  )}
                                  style={{
                                    backgroundColor: av.bgColor,
                                    zIndex: aIdx + 1,
                                  }}
                                >
                                  {av.initials}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div
                              className="w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: card.iconBg ?? "#141414",
                              }}
                            >
                              {card.icon}
                            </div>
                          )}

                          <div
                            className={cn(
                              "truncate",
                              card.avatarStack ? "ml-[10px]" : "ml-[12px]"
                            )}
                          >
                            <div className="text-[14.5px] font-[700] text-[#111111] leading-[1.22] tracking-[-0.012em]">
                              {card.title}
                            </div>
                            <div className="text-[12px] font-[520] text-[#8a8a8f] leading-[1.25] mt-[2px]">
                              {card.subtitle}
                            </div>
                          </div>
                        </div>

                        <div
                          className={cn(
                            "text-[15px] font-[700] tracking-[-0.014em] tabular-nums ml-3 shrink-0",
                            card.metricHighlighted
                              ? "text-[#16a948]"
                              : "text-[#111111]"
                          )}
                        >
                          {card.metric}
                        </div>
                      </div>

                      {hasProgress && (
                        <>
                          <div className="w-full h-[5px] bg-[#ececef] rounded-full mt-[14px] overflow-hidden">
                            <div
                              className="h-full bg-[#1fc157] rounded-full"
                              style={{
                                width: `${Math.max(
                                  0,
                                  Math.min(100, card.progress ?? 0)
                                )}%`,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between mt-[8px] text-[11.5px] leading-none">
                            <span className="text-[#8a8a8f] font-[520]">
                              {card.progressLabelLeft}
                            </span>
                            <span className="text-[#6e6e73] font-[650] tabular-nums">
                              {card.progressLabelRight}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </Comp>
    );
  }
);
FeatureConstellationShowcase.displayName = "FeatureConstellationShowcase";

export { FeatureConstellationShowcase, featureShowcaseVariants };

export default FeatureConstellationShowcase;
