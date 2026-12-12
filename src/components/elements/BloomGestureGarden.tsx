import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  Camera,
  Eye,
  EyeOff,
  Info,
  Maximize2,
  Minimize2,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";

/* A garden for a florist that follows the hand. The page opens on the
   shop's name, grown from a couple of hundred small flowers and leaves,
   letter by letter in reading order. The first move of the pointer lifts
   the letters apart into petals and pollen, and from then on every move
   plants a trail, a click blooms a bouquet, and the flowers let go of
   their petals on their own after a while.

   Everything is drawn on one canvas from cut-out photos: fourteen flowers,
   two leaves and two butterflies. A butterfly photo is cut along its body
   into two wings and a narrow body strip, and the wings fold towards each
   other around the body, so they beat like real ones.

   The camera is optional. Only after a click on "Use camera" does the page
   ask for it and load the hand model; the frames are read on the device and
   never sent anywhere. Gestures: point to draw, pinch to bloom, open palm
   for a breeze, a held fist clears, a V sign sends butterflies, thumbs up
   grows a golden rise, two hands in a heart grow a heart.

   The loop sleeps while the garden is off screen or the tab is hidden, and
   under reduced motion the name stands still and nothing drifts. The studio
   is invented. */

const BRAND = "Fiorile";

const ACCENT = "#765293";
const INK = "#1d1c1f";
const MUTED = "#5f5c64";
const PAPER = "#f6f6f4";
const RULE = "#e6e5e8";
const SANS = '"Manrope", ui-sans-serif, system-ui, sans-serif';
// The name is set in a heavy serif only as a mask: thick strokes leave
// room for flowers, thin hairlines would break the word apart.
const SERIF = '"Fraunces", Georgia, "Times New Roman", serif';
const TRACKING = 0.075;

const NAMES = [
  "magnolia",
  "peony",
  "cornflower",
  "poppy",
  "cosmos",
  "daisy",
  "nasturtium",
  "sweet-pea",
  "leaf-round",
  "leaf-soft",
  "pansy",
  "ranunculus",
  "anemone",
  "clematis",
  "cherry-blossom",
  "hydrangea",
  "monarch",
  "morpho",
] as const;

/* Cut-out photos with transparent edges, one per name above. */
const SPRITES: Record<(typeof NAMES)[number], string> = {
  "magnolia": "/assets/173a10f5719867923ccdf05e87506aa3373608f233ea3baee2a76f286ab63a55.webp",
  "peony": "/assets/06edc38766133034baa1f0742abdbbf0f762221eaae6ba2f97bd8c9de57625a5.webp",
  "cornflower": "/assets/c3ae8e0c8895c2a5b54030edfdd2b80eb803953ad328acfcf298cc292d557edc.webp",
  "poppy": "/assets/0c9b9f2b35f02b6ecfbe144f38c12b1b49caff58d01bdd54c75914bed8cfbd8d.webp",
  "cosmos": "/assets/77d8917870f9a3dd33834d851dd6f25d4c6cdfc3a424b1ca376179e568d68b59.webp",
  "daisy": "/assets/442098737dbbc5538967fcb749c01e6090e2531f0488d08d015c4e6bae381d9b.webp",
  "nasturtium": "/assets/4f170d2186fd8f8fc6c92ac1182f24d65d2a5231926e30fb4429273d06bb0fa2.webp",
  "sweet-pea": "/assets/9a0b0ab58739f47312815138aed7268e42f9594f2ef69cb6fcc3b63ba4093ebe.webp",
  "leaf-round": "/assets/47698a02bc1a10ae17257f391d233c8e1a5931969f425eb7a10b1ea89e25fac9.webp",
  "leaf-soft": "/assets/e122b08f422ea5720a29ec6f7f5c776a63028c75ba5a7ca294861c018ea95bab.webp",
  "pansy": "/assets/56b562d82fae6c7fcf7f899695d87667a97e7327e184d369cd5001d2c6eb2c20.webp",
  "ranunculus": "/assets/99c4efbc15ecc718d2d177c2a6a04bec3f2a51c909d5af5dc976539691c16508.webp",
  "anemone": "/assets/6977d564f5e7f0eb044ceef14809f809db04efdceb8e194f6ca30e442317210e.webp",
  "clematis": "/assets/29e55c963e8ddc2816c85c34a6fd300853872930e5247da54d9898e293dca259.webp",
  "cherry-blossom": "/assets/4fd7d2445ecd22cfdd00a95ed881f580042dd982938327a2843837d2e3f5bb09.webp",
  "hydrangea": "/assets/18319d27bd9daa1cb8050bf484cdc23ce2dff0670bf42be3cc405135b550a29b.webp",
  "monarch": "/assets/8149446a69a338a3dfab33a4935565482a3a627e1cb220d58e6c9c0a750255bf.webp",
  "morpho": "/assets/fcff80ee561a07b313b59ffe143af90a71803c9cea22acc8c3a2b8cfdeb76250.webp",
};
const FLOWER_KINDS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15];
const LEAF_KINDS = [8, 9];
const isLeaf = (k: number) => k === 8 || k === 9;
/* The name keeps to one family, pink to violet, with a little cream and
   white, so it reads as a word and not as confetti. */
const NAME_KINDS = [1, 1, 4, 4, 7, 0, 0, 13, 13, 10, 15, 14, 14, 12, 11, 5];
const GOLDEN_KINDS = [11, 5, 6, 3, 14];
const HEART_KINDS = [0, 1, 4, 7, 10, 11, 12, 13, 14, 15];

const VISION_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";
const HAND_MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/* ---------- small helpers ---------- */

type Pt = { x: number; y: number };
type Trail = { x: number | null; y: number | null };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const smooth = (a: number, b: number, x: number) => {
  const v = clamp((x - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};

function sheet(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
function pen(c: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings) {
  const g = c.getContext("2d", settings);
  if (!g) throw new Error("2d canvas unavailable");
  return g;
}

/* ---------- sprites ---------- */

// A flying petal is never wider than about 22 px, so its patch is cut at
// twice that for sharp screens. Patches sit in a strip with a clear gap,
// so a scaled-down petal never picks up the edge of its neighbour.
const PETAL_W = 48;
const PETAL_H = 60;
const PETAL_CELL = PETAL_W + 8;

type Speck = {
  x: number;
  y: number;
  color: string;
  size: number;
  delay: number;
  vx: number;
  vy: number;
  phase: number;
};
// sx: where the patch starts in its flower's petal strip.
type Petal = { sx: number; x: number; y: number; angle: number };
type Species = {
  img: HTMLImageElement;
  mid: HTMLCanvasElement;
  tiny: HTMLCanvasElement;
  ratio: number;
  points: Speck[];
  petals: Petal[];
  atlas: HTMLCanvasElement;
};
type Wings = {
  left: HTMLCanvasElement;
  right: HTMLCanvasElement;
  body: HTMLCanvasElement;
  ratio: number;
  bodyRatio: number;
};
type Sprites = { species: (Species | null)[]; wings: Wings[] };

function prepareFlower(img: HTMLImageElement): Species {
  const ratio = img.naturalHeight / img.naturalWidth;
  const w = 220;
  const h = Math.round(w * ratio);
  const mid = sheet(w, h);
  const g = pen(mid, { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, w, h);
  // Drawing a 500 px photo down to 20 px every frame shimmers; a smaller
  // copy keeps the tiny flowers of the name calm.
  const tiny = sheet(96, 96 * ratio);
  const tg = pen(tiny);
  tg.imageSmoothingQuality = "high";
  tg.drawImage(mid, 0, 0, tiny.width, tiny.height);

  let data: Uint8ClampedArray | null = null;
  try {
    data = g.getImageData(0, 0, w, h).data;
  } catch {
    data = null;
  }
  const alpha = (x: number, y: number) =>
    data
      ? data[(clamp(Math.floor(y), 0, h - 1) * w + clamp(Math.floor(x), 0, w - 1)) * 4 + 3]
      : 255;

  // Pollen: single pixels sampled from the photo, with their own colour.
  const points: Speck[] = [];
  if (data) {
    for (let k = 0; k < 2000 && points.length < 280; k++) {
      const x = Math.floor(rand(0, w));
      const y = Math.floor(rand(0, h));
      const i = (y * w + x) * 4;
      if (data[i + 3] < 170) continue;
      points.push({
        x: x / w - 0.5,
        y: y / w - ratio * 0.5,
        color: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
        size: rand(0.4, 1.3),
        delay: rand(0, 0.35),
        vx: rand(-0.4, 0.9),
        vy: rand(-0.8, 0.4),
        phase: rand(0, 6.28),
      });
    }
  }

  // Petals: small feathered patches cut from the real flower, so what
  // flies away has the flower's own texture, not a flat shape. All patches
  // of one flower share a single strip: hundreds of petals in flight then
  // read from one image instead of hundreds of tiny ones, and the strip is
  // only as large as a petal ever appears on screen.
  const count = 14;
  const atlas = sheet(PETAL_CELL * count, PETAL_H);
  const ag = pen(atlas);
  ag.imageSmoothingQuality = "high";
  const k0 = PETAL_W / 72;
  const petals: Petal[] = [];
  for (let k = 0; k < count; k++) {
    const a = k * 2.39996;
    const r = rand(0.18, 0.34);
    let x = w * (0.5 + Math.cos(a) * r);
    let y = h * (0.5 + Math.sin(a) * r);
    for (let n = 0; n < 12; n++) {
      if (alpha(x, y) > 185) break;
      x = w / 2 + (x - w / 2) * 0.8;
      y = h / 2 + (y - h / 2) * 0.8;
    }
    const patch = sheet(PETAL_W, PETAL_H);
    const pg = pen(patch);
    pg.imageSmoothingQuality = "high";
    pg.scale(k0, k0);
    const d = rand(35, 58);
    pg.save();
    pg.translate(36, 45);
    pg.rotate(a + Math.PI / 2);
    pg.drawImage(mid, (-x * 72) / d, (-y * 90) / d, (w * 72) / d, (h * 90) / d);
    pg.restore();
    pg.globalCompositeOperation = "destination-in";
    pg.beginPath();
    pg.moveTo(36, 85);
    pg.bezierCurveTo(14, 69, 2, 40, 11, 20);
    pg.bezierCurveTo(23, 0, 48, 1, 62, 18);
    pg.bezierCurveTo(77, 40, 58, 66, 36, 85);
    pg.closePath();
    pg.fillStyle = "#fff";
    pg.fill();
    ag.drawImage(patch, k * PETAL_CELL, 0);
    petals.push({ sx: k * PETAL_CELL, x: x / w - 0.5, y: y / w - ratio * 0.5, angle: a });
  }
  return { img, mid, tiny, ratio, points, petals, atlas };
}

function prepareWings(img: HTMLImageElement): Wings {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const half = Math.round(w * 0.5);
  const margin = Math.max(2, Math.round(w * 0.019));
  const left = sheet(half, h);
  const right = sheet(w - half, h);
  const body = sheet(margin * 2, h);
  pen(left).drawImage(img, 0, 0);
  pen(right).drawImage(img, -half, 0);
  pen(body).drawImage(img, -half + margin, 0);
  return { left, right, body, ratio: h / w, bodyRatio: (margin * 2) / w };
}

// The photos are asked for with CORS first, so the canvas may read their
// pixels for pollen and petal edges. A host that does not allow that still
// gets the flowers, only without the pollen.
function loadImage(src: string, cors = true): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(cors ? loadImage(src, false) : null);
    img.src = src;
  });
}

// One set of prepared sprites for every garden on the page; they are only read.
let spritesPromise: Promise<Sprites> | null = null;
function loadSprites() {
  if (!spritesPromise) {
    spritesPromise = Promise.all(NAMES.map((n) => loadImage(SPRITES[n]))).then(
      (images) => {
        const species = images.map((img, i) => (img && i < 16 ? prepareFlower(img) : null));
        const wings = images
          .slice(16)
          .filter((img): img is HTMLImageElement => !!img)
          .map(prepareWings);
        if (!FLOWER_KINDS.some((k) => species[k])) throw new Error("no flower images");
        return { species, wings };
      },
    );
    spritesPromise.catch(() => {
      spritesPromise = null;
    });
  }
  return spritesPromise;
}

/* ---------- garden model ---------- */

type Fragment = Petal & {
  delay: number;
  spin: number;
  vx: number;
  vy: number;
  scale: number;
  phase: number;
};
type Flower = {
  x: number;
  y: number;
  size: number;
  rot: number;
  kind: number;
  phase: number;
  age: number;
  death: number;
  delay: number;
  decor: boolean;
  calm: number;
  depth: number;
  duration: number;
  hold: number;
  lift: number;
  drift: number;
  force: number;
  fragments: Fragment[] | null;
};
type Butterfly = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  phase: number;
  size: number;
  kind: number;
  age: number;
  life: number;
  gust: number;
  leaving: boolean;
  launch: boolean;
  flapPhase: number;
  turn: number;
  glide: number;
  hover: number;
  targetY: number;
  wander: number;
  wingRate: number;
  bob: number;
};

/* ---------- hand tracking, typed loosely ---------- */

type Landmark = { x: number; y: number; z?: number };
type HandCategory = { categoryName?: string };
type HandResult = {
  landmarks?: Landmark[][];
  worldLandmarks?: Landmark[][];
  handedness?: HandCategory[][];
  handednesses?: HandCategory[][];
};
type HandTracker = {
  detectForVideo: (video: HTMLVideoElement, time: number) => HandResult;
  close: () => void;
};
type VisionModule = {
  FilesetResolver: { forVisionTasks: (path: string) => Promise<unknown> };
  HandLandmarker: {
    createFromOptions: (fileset: unknown, options: Record<string, unknown>) => Promise<HandTracker>;
  };
};
type Gesture = "draw" | "pinch" | "peace" | "open" | "thumbs" | "fist" | "idle";
type HandState = Trail & {
  mode: Gesture;
  candidate: Gesture;
  since: number;
  fired: boolean;
  smooth: Pt | null;
};

type CameraState = "off" | "loading" | "live";

type SoundName = "plant" | "bloom" | "breeze" | "scatter";

const SOUND_DIR = "/audio/bloom-garden/";
const SOUND_NAMES: SoundName[] = ["plant", "bloom", "breeze", "scatter"];
// Each file arrives at its own loudness. These gains bring all four to about
// a hundredth of full scale, the planting tick a little below, because it
// repeats while the pointer moves.
const SOUND_LEVEL: Record<SoundName, number> = {
  plant: 0.66,
  bloom: 0.71,
  breeze: 0.78,
  scatter: 4,
};
// Seconds before the same sound may start again, so a fast drag ticks
// instead of hissing and a held palm does not stack gusts.
const SOUND_GAP: Record<SoundName, number> = {
  plant: 0.12,
  bloom: 0.3,
  breeze: 1.4,
  scatter: 2,
};

type GardenHooks = {
  getReduced: () => boolean;
  onSound: (name: SoundName) => void;
  onStarted: () => void;
  onGrown: () => void;
  onCamera: (state: CameraState) => void;
  onStatus: (text: string) => void;
  onGesture: (text: string) => void;
  onNotice: (text: string) => void;
};

type GardenApi = {
  toggleCamera: () => void;
  breeze: () => void;
  clear: () => void;
  refresh: () => void;
  destroy: () => void;
};

function classify(
  lm: Landmark[],
  world: Landmark[] | undefined,
  previous: Gesture,
  video: HTMLVideoElement,
): Gesture {
  const aspect = (video.videoHeight || 1) / (video.videoWidth || 1);
  const a: Landmark[] =
    world && world.length === 21
      ? world
      : lm.map((p) => ({ x: p.x, y: p.y * aspect, z: p.z || 0 }));
  const d = (p: Landmark, q: Landmark) => Math.hypot(p.x - q.x, p.y - q.y, (p.z || 0) - (q.z || 0));
  const vec = (p: Landmark, q: Landmark) => ({
    x: q.x - p.x,
    y: q.y - p.y,
    z: (q.z || 0) - (p.z || 0),
  });
  const cos = (v1: { x: number; y: number; z: number }, v2: { x: number; y: number; z: number }) =>
    (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) /
    (Math.hypot(v1.x, v1.y, v1.z) * Math.hypot(v2.x, v2.y, v2.z) || 1);
  const base = Math.max(0.0001, d(a[0], a[9]));
  // A finger counts as extended when its last joints are nearly straight
  // and its tip lies further from the wrist than the middle joint.
  const ext = [8, 12, 16, 20].map(
    (j) =>
      cos(vec(a[j - 3], a[j - 2]), vec(a[j - 2], a[j])) > 0.55 &&
      d(a[0], a[j]) > d(a[0], a[j - 2]) * 1.12,
  );
  const count = ext.filter(Boolean).length;
  const pinch = d(a[4], a[8]) / base < (previous === "pinch" ? 0.43 : 0.29);
  if (
    ext[0] &&
    ext[1] &&
    !ext[2] &&
    !ext[3] &&
    d(a[8], a[12]) / base > (previous === "peace" ? 0.23 : 0.33)
  )
    return "peace";
  if (pinch && count < 4 && (count > 0 || d(a[0], a[8]) / base > 1.24)) return "pinch";
  if (count === 0) {
    const straight = cos(vec(a[2], a[3]), vec(a[3], a[4]));
    const up = (lm[3].y - lm[4].y) / (Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y) || 0.001);
    const away = Math.min(d(a[4], a[6]), d(a[4], a[10])) / base;
    const held = previous === "thumbs";
    if (
      straight > (held ? 0.42 : 0.58) &&
      up > (held ? 0.09 : 0.16) &&
      away > (held ? 0.45 : 0.6) &&
      lm[4].y < Math.min(lm[6].y, lm[10].y)
    )
      return "thumbs";
    return "fist";
  }
  if (count === 4) return "open";
  if (ext[0] && count === 1) return "draw";
  return "idle";
}

function createGarden(
  stage: HTMLDivElement,
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  hooks: GardenHooks,
): GardenApi {
  const ctx = pen(canvas, { alpha: true });

  let sprites: Sprites | null = null;
  let disposed = false;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let reduced = hooks.getReduced();
  let flowers: Flower[] = [];
  let butterflies: Butterfly[] = [];
  let started = false;
  let grown = false;
  let fontReady = false;
  let introTime = 0;
  let grownAt = 0;
  let wordBox = { x: 0, y: 0, w: 0, h: 0 };
  let travel = 0;
  let lastMove: Pt | null = null;
  let pointer: Trail | null = null;
  let keyboard: Pt | null = null;
  let touchId: number | null = null;
  let raf = 0;
  let prev = 0;
  let inView = false;
  const wind = { x: 1, y: -0.32 };
  // Petals are the costly part of a burst: each one is its own image draw.
  // Above this many in the air, new bursts shed fewer, so clearing a full
  // garden costs about as much per frame as a busy moment of drawing.
  let petalsLive = 0;
  const petalBudget = () => (W < 600 ? 480 : 1000);
  // A share may be fractional: 2.6 gives some flowers two petals, some three.
  const petalShare = (n: number) => Math.max(2, (petalBudget() - petalsLive) / Math.max(1, n));
  // Matrix of the flower being drawn; its petals and pollen are placed in it.
  const m = [1, 0, 0, 1, 0, 0];

  // Camera state.
  let active = false;
  let busy = false;
  let epoch = 0;
  let stream: MediaStream | null = null;
  let tracker: HandTracker | null = null;
  let lastVideo = -1;
  let lastDetect = 0;
  let detectInterval = 60;
  let frameCost = 0;
  const hands = new Map<string, HandState>();
  let lastPair: number | null = null;
  let boost = 1;
  let heartSince: number | null = null;
  let heartFired = false;
  let heartLastSeen = 0;
  let heartBlockUntil = 0;
  let gestureUntil = 0;
  let gestureLabel = "";
  let lastStatus = "";
  let lastGesture = "";

  const recent: number[] = [];
  const usage = new Map<number, number>();

  const status = (text: string) => {
    if (text !== lastStatus && !disposed) {
      lastStatus = text;
      hooks.onStatus(text);
    }
  };
  const gesture = (text: string) => {
    if (text !== lastGesture && !disposed) {
      lastGesture = text;
      hooks.onGesture(text);
    }
  };
  const notice = (text: string) => {
    if (!disposed) hooks.onNotice(text);
  };
  const announce = (label: string, ms = 1000) => {
    gestureLabel = label;
    gestureUntil = performance.now() + ms;
    gesture(label);
  };

  /* -- the loop -- */

  const canRun = () => !disposed && inView && !document.hidden;
  const wantsMore = () =>
    active ||
    busy ||
    butterflies.length > 0 ||
    flowers.some((f) => !f.decor || f.death > 0) ||
    (!reduced && flowers.length > 0);
  function kick() {
    if (!raf && canRun()) raf = requestAnimationFrame(frame);
  }
  function frame(t: number) {
    raf = 0;
    if (!canRun()) {
      prev = 0;
      return;
    }
    reduced = hooks.getReduced();
    const dt = prev ? Math.min(0.045, (t - prev) / 1000) : 0;
    prev = t;
    detect(t);
    draw(t, dt);
    if (wantsMore()) raf = requestAnimationFrame(frame);
    else prev = 0;
  }

  /* -- species choice -- */

  function nextSpecies() {
    if (!sprites) return 0;
    const sp = sprites.species;
    const available = FLOWER_KINDS.filter((i) => sp[i]);
    if (!available.length) return 0;
    let pool = available.filter((i) => !recent.includes(i));
    if (pool.length < Math.min(5, available.length)) pool = available.slice();
    const minUse = Math.min(...pool.map((i) => usage.get(i) || 0));
    const candidates = pool.filter((i) => (usage.get(i) || 0) <= minUse + 1);
    const choice = pick(candidates.length ? candidates : pool);
    usage.set(choice, (usage.get(choice) || 0) + 1);
    recent.push(choice);
    if (recent.length > Math.min(12, Math.max(4, available.length - 2))) recent.shift();
    return choice;
  }

  function makeFlower(
    x: number,
    y: number,
    size: number,
    rot = rand(-0.65, 0.65),
    kind = nextSpecies(),
  ): Flower {
    return {
      x,
      y,
      size,
      rot,
      kind: sprites?.species[kind] ? kind : nextSpecies(),
      phase: rand(0, 6.28),
      age: 0,
      death: 0,
      delay: 0,
      decor: false,
      calm: 1,
      depth: rand(0.55, 1.35),
      duration: rand(0.82, 1.18),
      hold: rand(6.5, 9),
      lift: rand(0.6, 1.4),
      drift: rand(0.25, 1),
      force: 1,
      fragments: null,
    };
  }

  /* -- the name, grown from flowers -- */

  function buildWord(instant: boolean) {
    if (!sprites) return;
    flowers = flowers.filter((f) => !f.decor);
    const narrow = W < 700;
    const gutter = narrow ? 18 : clamp(W * 0.07, 32, 140);
    const maxW = Math.min(W - gutter * 2, 1240);
    const maxH = H * (narrow ? 0.3 : 0.4);
    const probe = pen(sheet(8, 8));
    probe.font = `900 100px ${SERIF}`;
    const m = probe.measureText(BRAND);
    // Set letter by letter with open tracking: flowers spill a little over
    // the stroke edge, and tight letters would grow into each other.
    const glyphs = [...BRAND];
    const advances = glyphs.map((g) => probe.measureText(g).width);
    const offsets: number[] = [];
    let run = 0;
    glyphs.forEach((_, i) => {
      offsets.push(run);
      run += advances[i] + TRACKING * 100;
    });
    const last = probe.measureText(glyphs[glyphs.length - 1]);
    const left = m.actualBoundingBoxLeft || 0;
    const right = offsets[offsets.length - 1] + (last.actualBoundingBoxRight || last.width);
    const ascent = m.actualBoundingBoxAscent || 72;
    const descent = m.actualBoundingBoxDescent || 0;
    const size = Math.min(maxW / (left + right), maxH / (ascent + descent)) * 100;
    const k = size / 100;
    const boxW = (left + right) * k;
    const boxH = (ascent + descent) * k;
    const x0 = (W - boxW) / 2;
    const y0 = H * (narrow ? 0.42 : 0.45) - boxH / 2;
    wordBox = { x: x0, y: y0, w: boxW, h: boxH };
    stage.style.setProperty("--bgg-word-bottom", `${Math.round(y0 + boxH)}px`);

    // Text mask on a coarse grid, read once.
    const cell = clamp(size / 90, 1.2, 4);
    const pad = 2;
    const cw = Math.ceil(boxW / cell) + pad * 2;
    const ch = Math.ceil(boxH / cell) + pad * 2;
    const maskCanvas = sheet(cw, ch);
    const mg = pen(maskCanvas, { willReadFrequently: true });
    mg.font = `900 ${size / cell}px ${SERIF}`;
    mg.textBaseline = "alphabetic";
    mg.fillStyle = "#000";
    glyphs.forEach((g, i) =>
      mg.fillText(g, pad + ((left + offsets[i]) * k) / cell, pad + (ascent * k) / cell),
    );
    const alpha = mg.getImageData(0, 0, cw, ch).data;

    // Distance of each filled cell to the nearest empty one (two-pass
    // chamfer): flowers sit inside the strokes and are only as wide as the
    // stroke is thick, so the letters keep their edges.
    const field = new Float32Array(cw * ch);
    for (let i = 0; i < cw * ch; i++) if (alpha[i * 4 + 3] > 110) field[i] = 1e6;
    const D = Math.SQRT2;
    for (let y = 1; y < ch - 1; y++)
      for (let x = 1; x < cw - 1; x++) {
        const i = y * cw + x;
        if (!field[i]) continue;
        field[i] = Math.min(
          field[i],
          field[i - 1] + 1,
          field[i - cw] + 1,
          field[i - cw - 1] + D,
          field[i - cw + 1] + D,
        );
      }
    for (let y = ch - 2; y > 0; y--)
      for (let x = cw - 2; x > 0; x--) {
        const i = y * cw + x;
        if (!field[i]) continue;
        field[i] = Math.min(
          field[i],
          field[i + 1] + 1,
          field[i + cw] + 1,
          field[i + cw + 1] + D,
          field[i + cw - 1] + D,
        );
      }
    let deepest = 0;
    for (let i = 0; i < field.length; i++)
      if (field[i] < 1e5) deepest = Math.max(deepest, field[i]);
    deepest *= cell;

    // Loose circle packing: every filled cell is a candidate with a radius
    // as deep as the stroke there, the deep ones are placed first. Big
    // flowers fill the stems, small ones follow the thin arms and serifs, so
    // every part of every letter gets covered. The allowed overlap is
    // loosened or tightened until 120 to 220 flowers fit.
    const rMin = Math.max(5, deepest * 0.32);
    const rMax = Math.max(rMin, deepest * 1.02);
    const candidates: { x: number; y: number; r: number; key: number }[] = [];
    for (let gy = pad; gy < ch - pad; gy++)
      for (let gx = pad; gx < cw - pad; gx++) {
        const v = field[gy * cw + gx];
        if (!v || v > 1e5) continue;
        const r = clamp(v * cell, rMin, rMax);
        candidates.push({
          x: (gx - pad + rand(0.2, 0.8)) * cell,
          y: (gy - pad + rand(0.2, 0.8)) * cell,
          r,
          key: r * rand(0.82, 1.18),
        });
      }
    candidates.sort((a, b) => b.key - a.key);
    const bucket = rMax * 2;
    let spots: { x: number; y: number; r: number }[] = [];
    let overlap = 0.66;
    for (let attempt = 0; attempt < 10; attempt++) {
      spots = [];
      const grid = new Map<number, { x: number; y: number; r: number }[]>();
      for (const c of candidates) {
        const bx = Math.floor(c.x / bucket);
        const by = Math.floor(c.y / bucket);
        let free = true;
        for (let oy = -1; oy <= 1 && free; oy++)
          for (let ox = -1; ox <= 1 && free; ox++) {
            for (const o of grid.get((by + oy) * 4096 + bx + ox) || []) {
              if (Math.hypot(o.x - c.x, o.y - c.y) < (o.r + c.r) * overlap) {
                free = false;
                break;
              }
            }
          }
        if (!free) continue;
        const spot = { x: c.x, y: c.y, r: c.r };
        spots.push(spot);
        const id = by * 4096 + bx;
        const list = grid.get(id);
        if (list) list.push(spot);
        else grid.set(id, [spot]);
      }
      if (spots.length > 220) overlap *= 1.08;
      else if (spots.length < 120) overlap *= 0.92;
      else break;
    }

    const leaves: Flower[] = [];
    const blooms: Flower[] = [];
    const kinds = NAME_KINDS.filter((i) => sprites?.species[i]);
    for (const s of spots) {
      // Leaves only where there is room for them, never on a thin arm.
      const leaf = s.r > rMin * 1.6 && Math.random() < 0.08;
      const diameter = s.r * 2 * rand(1.0, 1.14);
      const kind = leaf ? pick(LEAF_KINDS) : kinds.length ? pick(kinds) : nextSpecies();
      const f = makeFlower(
        x0 + s.x,
        y0 + s.y,
        leaf ? diameter * 1.08 : diameter,
        rand(-Math.PI, Math.PI),
        kind,
      );
      f.decor = true;
      f.calm = 0.28;
      // Reading order: left to right, a touch of top to bottom.
      const order = (s.x / boxW) * 0.88 + (s.y / boxH) * 0.12;
      f.age = instant || reduced ? 2 : -order * 0.95;
      (leaf ? leaves : blooms).push(f);
    }
    flowers = [...leaves, ...blooms, ...flowers];
    introTime = 0;
    grownAt = instant || reduced ? 0 : 0.95 * 0.72 + 0.4;
    if (!grown && grownAt === 0) markGrown();
  }

  function markGrown() {
    if (grown) return;
    grown = true;
    hooks.onGrown();
    if (!reduced && !started) {
      addButterfly(wordBox.x + wordBox.w * 0.2, wordBox.y - 20);
      addButterfly(wordBox.x + wordBox.w * 0.8, wordBox.y + wordBox.h * 0.3);
    }
  }

  function begin(at?: Pt) {
    if (started) return;
    started = true;
    travel = 0;
    hooks.onStarted();
    scatterWord(at ?? { x: W / 2, y: H / 2 });
    gesture("Move to grow");
  }

  function scatterWord(at: Pt) {
    hooks.onSound("scatter");
    const word = flowers.filter((f) => f.decor);
    let far = 1;
    for (const f of word) far = Math.max(far, dist(f, at));
    const share = petalShare(word.length);
    for (const f of word) {
      const d = dist(f, at);
      f.decor = false;
      // A ripple that starts under the pointer and runs out to the far letters.
      retire(f, reduced ? 0 : (d / far) * 0.42, 1.15, share);
      const nx = (f.x - at.x) / Math.max(d, 20);
      const ny = (f.y - at.y) / Math.max(d, 20);
      for (const p of f.fragments || []) {
        p.vx += nx * 1.3;
        p.vy += ny * 1.3 - 0.2;
      }
    }
    kick();
  }

  /* -- planting -- */

  function retire(f: Flower, delay = 0, force = 1, most = 8) {
    if (f.death) return;
    f.death = 0.001;
    f.delay = delay;
    f.force = force;
    const sp = sprites?.species[f.kind];
    const full = isLeaf(f.kind) ? 3 : f.size < 34 ? 4 : f.size < 60 ? 6 : 8;
    const count = Math.min(
      full,
      Math.floor(most + Math.random()),
      Math.max(2, petalBudget() - petalsLive),
    );
    petalsLive += count;
    f.fragments = (sp?.petals || []).slice(0, count).map((p) => ({
      ...p,
      delay: rand(0, 0.22),
      spin: rand(-4.5, 4.5),
      vx: (rand(-0.28, 0.95) + wind.x * 0.08) * force,
      vy: (rand(-0.75, 0.22) + wind.y * 0.12) * force,
      scale: rand(0.15, 0.3),
      phase: rand(0, 6.28),
    }));
  }

  // Counted in place: planting calls this for every flower of a fast stroke.
  function capFlowers(cap: number) {
    let extra = -cap;
    for (const f of flowers) if (!f.death) extra++;
    for (let i = 0; i < flowers.length && extra > 0; i++) {
      if (flowers[i].death) continue;
      retire(flowers[i]);
      extra--;
    }
  }

  function plant(x: number, y: number) {
    if (!sprites) return;
    hooks.onSound("plant");
    begin({ x, y });
    const base = Math.min(W, H);
    const factor = active ? boost : 1;
    const size = clamp(base * rand(0.018, 0.064) * factor, 11, 66);
    x = clamp(x, 0, W);
    y = clamp(y, 0, H);
    if (Math.random() < 0.44 && sprites.species[8]) {
      const a = rand(0, 6.28);
      flowers.push(
        makeFlower(
          x + Math.cos(a) * size * 0.52,
          y + Math.sin(a) * size * 0.4,
          size * rand(0.42, 0.78),
          a + 1.5,
          pick(LEAF_KINDS),
        ),
      );
    }
    flowers.push(makeFlower(x + rand(-7, 7), y + rand(-7, 7), size, rand(-1.1, 1.1)));
    if (Math.random() < 0.34) {
      const a = rand(0, 6.28);
      const r = size * rand(0.48, 1.18);
      flowers.push(
        makeFlower(x + Math.cos(a) * r, y + Math.sin(a) * r, size * rand(0.2, 0.44), rand(-1, 1)),
      );
    }
    if (Math.random() < 0.1 && butterflies.length < (W < 600 ? 4 : 7)) addButterfly(x, y);
    capFlowers(W < 600 ? 150 : 280);
    let dying = 0;
    for (const f of flowers) if (f.death) dying++;
    if (dying > 105) flowers = flowers.filter((f) => !f.death || f.death - f.delay < f.duration);
    kick();
  }

  function trail(state: Trail, x: number, y: number) {
    if (x < 0 || x > W || y < 0 || y > H) {
      state.x = state.y = null;
      return;
    }
    const spacing = clamp(Math.min(W, H) * 0.027, 10, 22) / (active ? boost : 1.1);
    if (state.x == null || state.y == null) {
      state.x = x;
      state.y = y;
      plant(x, y);
      return;
    }
    const dx = x - state.x;
    const dy = y - state.y;
    const d = Math.hypot(dx, dy);
    if (d > Math.max(180, Math.min(W, H) * 0.7)) {
      state.x = x;
      state.y = y;
      plant(x, y);
      return;
    }
    const n = Math.min(14, Math.floor(d / spacing));
    if (!n) return;
    for (let i = 1; i <= n; i++) {
      const f = (i * spacing) / d;
      const jitter = rand(-1, 1) * spacing * 0.9;
      plant(state.x + dx * f - (dy / d) * jitter, state.y + dy * f + (dx / d) * jitter);
    }
    state.x += (dx * n * spacing) / d;
    state.y += (dy * n * spacing) / d;
  }

  function bloomBurst(x: number, y: number) {
    if (!sprites) return;
    hooks.onSound("bloom");
    begin({ x, y });
    const unit = clamp(Math.min(W, H) * 0.17, 55, 120);
    x = clamp(x, unit * 0.7, W - unit * 0.7);
    y = clamp(y, unit * 0.7, H - unit * 0.7);
    const n = 13;
    for (let i = 0; i < n; i++) {
      // Golden-angle spiral: the bouquet fills evenly without a visible ring.
      const a = i * 2.399963;
      const r = unit * Math.sqrt(i / (n - 1)) * 0.67;
      const f = makeFlower(
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        unit * (i === 0 ? 0.6 : rand(0.19, 0.39)),
        rand(-1, 1),
      );
      f.age = -i * 0.039;
      f.hold = rand(6.5, 9);
      flowers.push(f);
    }
    capFlowers(W < 600 ? 160 : 300);
    announce("Bloom", 1200);
    kick();
  }

  function goldenRise(x = W / 2, y = H * 0.7) {
    if (!sprites) return;
    begin({ x, y });
    const unit = Math.min(W, H);
    const height = clamp(unit * 0.34, 100, 245);
    const width = height * 0.66;
    const cx = clamp(x, width * 0.65, W - width * 0.65);
    const cy = clamp(y, height * 0.84, H - height * 0.12);
    const gold = GOLDEN_KINDS.filter((k) => sprites?.species[k]);
    const n = W < 600 ? 22 : 30;
    for (let i = 0; i < n; i++) {
      const p = i / (n - 1);
      const a = i * 2.399963;
      const spread = width * (0.13 + 0.65 * Math.sin(p * Math.PI));
      const f = makeFlower(
        cx + Math.cos(a) * spread * 0.52,
        cy - p * height + Math.sin(a) * spread * 0.19,
        clamp(unit * rand(0.036, 0.073) * (1 - 0.3 * p), 16, 55),
        rand(-1.4, 1.4),
        gold.length ? gold[i % gold.length] : nextSpecies(),
      );
      f.age = reduced ? 0 : -p * 0.62;
      f.hold = rand(6.5, 9);
      f.lift = rand(1.0, 1.7);
      flowers.push(f);
      if (i % 5 === 0 && sprites.species[8]) {
        const leaf = makeFlower(
          f.x + rand(-9, 9),
          f.y + 8,
          f.size * 0.62,
          rand(-2, 2),
          i % 2 ? 8 : 9,
        );
        leaf.age = f.age;
        leaf.hold = f.hold;
        flowers.splice(flowers.length - 1, 0, leaf);
      }
    }
    capFlowers(W < 600 ? 160 : 300);
    announce("Golden rise", 1500);
    kick();
  }

  function peaceFlight(x: number, y: number) {
    if (!sprites) return;
    begin({ x, y });
    const n = reduced ? 0 : W < 600 ? 9 : 14;
    for (const b of butterflies) {
      b.leaving = true;
      b.life = Math.min(b.life, b.age);
    }
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
      const b = addButterfly(x + rand(-18, 18), y + rand(-12, 12));
      if (!b) continue;
      b.launch = true;
      b.angle = a;
      b.vx = Math.cos(a) * rand(45, 105);
      b.vy = Math.sin(a) * rand(65, 125);
      b.age = -i * 0.055;
      b.size = clamp(Math.min(W, H) * rand(0.036, 0.073), 21, 55);
      b.life = rand(3.1, 4.7);
      b.targetY = y - Math.min(H * 0.3, 150);
      b.kind = i % 2;
    }
    if (butterflies.length > 28) butterflies = butterflies.slice(-28);
    if (reduced) bloomBurst(x, y);
    announce("Butterfly flight", 1800);
    kick();
  }

  function flowerHeart(x = W / 2, y = H / 2) {
    if (!sprites) return;
    begin({ x, y });
    const span = Math.min(W * 0.66, H * 0.62, 470);
    const k = span / 34;
    const cx = clamp(x, span * 0.55, W - span * 0.55);
    const cy = clamp(y, span * 0.5, H - span * 0.55);
    const pinks = HEART_KINDS.filter((i) => sprites?.species[i]);
    const n = W < 600 ? 40 : 54;
    const samples: Pt[] = [];
    for (let i = 0; i < 240; i++) {
      const a = (i / 240) * 2 * Math.PI;
      samples.push({
        x: 16 * Math.sin(a) ** 3,
        y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) - 2,
      });
    }
    // Even spacing along the outline, not along the angle.
    const along = [0];
    for (let i = 1; i <= samples.length; i++)
      along.push(along[i - 1] + dist(samples[i - 1], samples[i % samples.length]));
    const total = along[along.length - 1];
    for (let i = 0; i < n; i++) {
      const goal = (total * i) / n;
      let j = 1;
      while (along[j] < goal) j++;
      const a = samples[j - 1];
      const b = samples[j % samples.length];
      const u = (goal - along[j - 1]) / Math.max(0.0001, along[j] - along[j - 1]);
      const px = cx + (a.x + (b.x - a.x) * u) * k;
      const py = cy + (a.y + (b.y - a.y) * u) * k;
      const f = makeFlower(
        px + rand(-2, 2),
        py + rand(-2, 2),
        clamp(span * rand(0.073, 0.115), 16, 49),
        rand(-0.8, 0.8),
        pinks.length ? pinks[i % pinks.length] : nextSpecies(),
      );
      f.age = reduced ? 0 : -i * 0.018;
      f.hold = 8 + i * 0.005;
      f.duration = rand(0.95, 1.3);
      flowers.push(f);
      if (i % 6 === 0 && sprites.species[8]) {
        const leaf = makeFlower(px + rand(-6, 6), py + rand(-6, 6), f.size * 0.64, rand(-2, 2), 8);
        leaf.age = f.age;
        leaf.hold = f.hold;
        flowers.splice(flowers.length - 1, 0, leaf);
      }
    }
    capFlowers(W < 600 ? 160 : 300);
    announce("A heart in bloom", 2600);
    kick();
  }

  function palmBreeze(x: number, y: number) {
    if (!sprites) return;
    hooks.onSound("breeze");
    begin({ x, y });
    const radius = Math.min(W, H) * 0.38;
    let hit = 0;
    for (const f of flowers) if (!f.death && Math.hypot(f.x - x, f.y - y) < radius) hit++;
    const share = petalShare(hit);
    for (const f of flowers) {
      if (f.death) continue;
      const d = Math.hypot(f.x - x, f.y - y);
      if (d >= radius) continue;
      retire(f, (d / radius) * 0.23, 2.2, share);
      const dx = (f.x - x) / Math.max(d, 18);
      const dy = (f.y - y) / Math.max(d, 18);
      for (const p of f.fragments || []) {
        p.vx += dx * 1.6;
        p.vy += dy * 1.6;
      }
    }
    for (const b of butterflies) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < radius) {
        b.vx += ((b.x - x) / Math.max(15, d)) * 90;
        b.vy += ((b.y - y) / Math.max(15, d)) * 90;
        b.gust = 1.1;
      }
    }
    announce("Breeze", 1000);
    kick();
  }

  function dissolve() {
    begin();
    let alive = 0;
    for (const f of flowers) if (!f.death) alive++;
    if (alive) hooks.onSound("scatter");
    const share = petalShare(alive);
    let i = 0;
    for (const f of flowers) retire(f, Math.min(0.3, i++ * 0.004), 0.65, share);
    if (reduced) flowers = [];
    for (const b of butterflies) b.leaving = true;
    pointer = null;
    keyboard = null;
    for (const h of hands.values()) h.x = h.y = null;
    announce("Garden clearing", 1400);
    kick();
  }

  /* -- drawing -- */

  // Petals and pollen move one by one; the flower itself only crossfades,
  // so there is never a visible mask or erosion pattern.
  function drawCloud(f: Flower, t: number, elapsed: number, limit: number) {
    const sp = sprites?.species[f.kind];
    if (!sp) return;
    const s = f.size;
    const [ma, mb, mc, md, me, mf] = m;
    let moved = false;
    for (const p of f.fragments || []) {
      const e = Math.max(0, elapsed - p.delay);
      if (!e) continue;
      const u = clamp(e / (f.duration - p.delay), 0, 1);
      const a = smooth(0, 0.1, e) * (1 - smooth(0.48, 1, u));
      if (a < 0.012) continue;
      const px =
        (p.x + (p.vx + wind.x * 0.05) * e * 0.68 + 0.18 * Math.sin(e * 2.8 + p.phase) * e) * s;
      const py =
        (p.y +
          (p.vy + wind.y * 0.06) * e * 0.62 -
          0.16 * e * e +
          0.11 * Math.cos(e * 3.6 + p.phase) * e) *
        s;
      const turn = p.angle + p.spin * e * 0.6;
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const k = 0.56 + 0.44 * Math.abs(Math.cos(e * 3.2 + p.phase));
      // Flower matrix times the petal's own move, turn and squash, set in one
      // call instead of save, three transforms and restore per petal.
      ctx.setTransform(
        k * (ma * cos + mc * sin),
        k * (mb * cos + md * sin),
        mc * cos - ma * sin,
        md * cos - mb * sin,
        ma * px + mc * py + me,
        mb * px + md * py + mf,
      );
      ctx.globalAlpha = a;
      const ww = s * p.scale * (1 - 0.13 * u);
      ctx.drawImage(sp.atlas, p.sx, 0, PETAL_W, PETAL_H, -ww / 2, -ww * 0.65, ww, ww * 1.3);
      moved = true;
    }
    if (moved) ctx.setTransform(ma, mb, mc, md, me, mf);
    const points = sp.points;
    const skip = Math.max(2, Math.ceil(points.length / Math.max(1, limit * 0.85)));
    for (let i = 0; i < points.length; i += skip) {
      const p = points[i];
      const e = elapsed - p.delay * 0.8;
      if (e <= 0) continue;
      const u = clamp(e / (f.duration * 0.92), 0, 1);
      const a = smooth(0, 0.12, e) * (1 - smooth(0.22, 0.96, u)) * 0.55;
      if (a < 0.018) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const x =
        (p.x +
          (p.vx * 0.46 + wind.x * 0.08) * e * f.force +
          Math.sin(e * 2.6 + p.phase) * e * 0.08) *
        s;
      const y = (p.y + (p.vy * 0.42 + wind.y * 0.05) * e * f.force - 0.11 * e * e) * s;
      const r = clamp(s * 0.013 * p.size, 0.45, 1.85) * (1 - u * 0.42);
      // A grain is at most four pixels across, where a square of the same
      // area reads as a dot and fills far faster than an arc path.
      const q = r * 1.77;
      ctx.fillRect(x - q / 2, y - q / 2, q, q);
      if ((i / skip) % 9 === 0 && u > 0.18) {
        ctx.globalAlpha = a * 0.35;
        const h = q * 0.45;
        ctx.fillRect(
          x + Math.sin(p.phase + t * 0.001) * r * 2.2 - h / 2,
          y + Math.cos(p.phase + t * 0.0013) * r * 1.7 - h / 2,
          h,
          h,
        );
      }
    }
  }

  function drawFlower(f: Flower, t: number, budget: number) {
    const sp = sprites?.species[f.kind];
    if (f.age < 0 || !sp) return;
    const growth = reduced ? 1 : smooth(0, 0.62, f.age);
    const ww = f.size * (0.42 + 0.58 * growth);
    const hh = ww * sp.ratio;
    const e = f.death ? Math.max(0, f.death - f.delay) : 0;
    const still = reduced ? 0 : f.calm;
    const sway = Math.sin(t * 0.0012 + f.phase) * 0.055 * still;
    // One matrix per flower instead of save, translate, rotate and restore:
    // with a few hundred flowers that is most of the per-frame cost.
    const tx =
      f.x +
      Math.sin(t * 0.00065 + f.phase) * 4.5 * f.depth * still +
      e * e * 1.3 * f.lift +
      wind.x * f.drift * e * 9;
    const ty =
      f.y +
      Math.cos(t * 0.0008 + f.phase) * 5.2 * f.depth * still -
      e * e * 1.2 +
      wind.y * f.drift * e * 6;
    const angle = f.rot + sway + e * 0.05;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const sx = canvas.width / W;
    const sy = canvas.height / H;
    m[0] = sx * cos;
    m[1] = sy * sin;
    m[2] = -sx * sin;
    m[3] = sy * cos;
    m[4] = sx * tx;
    m[5] = sy * ty;
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    ctx.globalAlpha = (reduced ? 1 : smooth(0, 0.24, f.age)) * (1 - smooth(0.18, 0.82, e));
    if (ctx.globalAlpha > 0.005) {
      const px = ww * dpr;
      const src = px > 200 ? sp.img : px > 90 ? sp.mid : sp.tiny;
      ctx.drawImage(src, -ww / 2, -hh / 2, ww, hh);
    }
    if (e > 0 && !reduced) drawCloud(f, t, e, budget);
  }

  function addButterfly(x: number, y: number): Butterfly | null {
    if (reduced || !sprites?.wings.length) return null;
    const a = rand(0, 6.28);
    const b: Butterfly = {
      x,
      y,
      vx: Math.cos(a) * 14,
      vy: Math.sin(a) * 10,
      angle: a,
      phase: rand(0, 6.28),
      size: clamp(Math.min(W, H) * rand(0.032, 0.052), 20, 46),
      kind: Math.floor(rand(0, 2)),
      age: 0,
      life: started ? rand(4.3, 6.9) : rand(7, 10),
      gust: 0,
      leaving: false,
      launch: false,
      flapPhase: rand(0, 6.28),
      turn: rand(-0.45, 0.45),
      glide: rand(0.65, 1.2),
      hover: rand(0.2, 0.95),
      targetY: y + rand(-45, 45),
      wander: rand(0.3, 0.9),
      wingRate: rand(11, 18),
      bob: rand(0.6, 1.45),
    };
    butterflies.push(b);
    return b;
  }

  // The wings are two halves of a photo, each folded around the body on its own.
  function drawButterflies(t: number, dt: number) {
    if (!sprites) return;
    for (const b of butterflies) {
      b.age += dt;
      if (b.age < 0) continue;
      if (!b.leaving && b.age > b.life) b.leaving = true;
      if (b.leaving && b.age < b.life) b.life = b.age;
      b.gust = Math.max(0, b.gust - dt * 0.65);
      if (!b.leaving) {
        b.targetY += (Math.sin(t * 0.0007 + b.phase) * 10 + b.hover * 2) * dt;
        b.targetY = clamp(b.targetY, H * 0.12, H * 0.88);
        b.turn += Math.sin(t * 0.0011 + b.phase) * dt * 0.38 + rand(-1, 1) * dt * 0.14 * b.wander;
        b.turn = clamp(b.turn, -0.9, 0.9);
        b.angle += b.turn * dt * 0.42;
      }
      let driftX = Math.cos(b.angle) * (16 + b.glide * 10 + b.gust * 34);
      let driftY =
        Math.sin(b.angle) * (10 + b.glide * 7) +
        Math.sin(t * 0.0016 + b.phase) * 7 * b.bob +
        (b.targetY - b.y) * 0.12;
      if (b.launch && b.age < 1.6 && !b.leaving) {
        driftX = Math.cos(b.angle) * 95;
        driftY = Math.sin(b.angle) * 92 - 22;
      }
      if (b.leaving) {
        driftX = Math.cos(b.angle) * 34 + 18;
        driftY = -48 + Math.sin(t * 0.0015 + b.phase) * 7;
      } else {
        if (b.x < 28) driftX += 22;
        if (b.x > W - 28) driftX -= 22;
        if (b.y < 52) driftY += 20;
        if (b.y > H - 58) driftY -= 20;
        if (!started) {
          // Before the garden starts they keep to the name, wandering along its top edge.
          const hx = wordBox.x + wordBox.w * (0.5 + 0.42 * Math.sin(t * 0.00023 + b.phase * 3));
          const hy =
            wordBox.y + wordBox.h * 0.1 + Math.sin(t * 0.0009 + b.phase) * wordBox.h * 0.25;
          driftX += (hx - b.x) * 0.1;
          driftY += (hy - b.y) * 0.1;
        }
      }
      b.vx += (driftX - b.vx) * dt * 2.2;
      b.vy += (driftY - b.vy) * dt * 2.15;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const speed = Math.hypot(b.vx, b.vy);
      b.flapPhase += dt * (b.wingRate + b.gust * 9 + speed * 0.05);
      const beat = Math.abs(Math.cos(b.flapPhase));
      let flap = 0.18 + 0.82 * Math.pow(beat, 1.25);
      if (speed < 10 && !b.leaving) flap = 0.35 + 0.52 * Math.pow(beat, 0.8);
      const bank = 0.1 * Math.sin(t * 0.0021 + b.phase) + b.turn * 0.16;
      const alpha =
        smooth(0, 0.35, b.age) * (b.leaving ? 1 - smooth(b.life, b.life + 1.25, b.age) : 1);
      const tex = sprites.wings[b.kind] || sprites.wings[0];
      if (!tex) continue;
      const width = b.size * 1.08;
      const height = width * tex.ratio;
      ctx.save();
      ctx.translate(b.x, b.y + Math.sin(b.flapPhase * 0.5) * 1.2);
      ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
      ctx.globalAlpha = alpha * 0.98;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(Math.max(0.1, flap * (1 + side * bank)), 1);
        ctx.transform(1, side * bank * 0.18, 0, 1, 0, 0);
        ctx.drawImage(
          side < 0 ? tex.left : tex.right,
          side < 0 ? -width / 2 : 0,
          -height * 0.5,
          width / 2,
          height,
        );
        ctx.restore();
      }
      ctx.drawImage(
        tex.body,
        (-width * tex.bodyRatio) / 2,
        -height * 0.5,
        width * tex.bodyRatio,
        height,
      );
      ctx.restore();
    }
    butterflies = butterflies.filter(
      (b) => b.age < b.life + 1.35 && b.x > -85 && b.x < W + 85 && b.y > -85 && b.y < H + 85,
    );
  }

  function draw(t: number, dt: number) {
    ctx.clearRect(0, 0, W, H);
    let clouds = 0;
    for (const f of flowers) if (f.death) clouds++;
    // Pollen adds up: one fill per grain. The whole frame gets a
    // fixed share, split over every flower that is falling apart right now.
    const budget = Math.min(90, Math.floor((W < 600 ? 700 : 1500) / Math.max(1, clouds)));
    for (const f of flowers) {
      f.age += dt;
      if (!f.decor && !f.death && f.age > f.hold) retire(f);
      if (f.death) f.death += dt;
      drawFlower(f, t, budget);
    }
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.globalAlpha = 1;
    // Finished flowers leave in place, and the petals still in the air are
    // counted for the next burst, without a new array every frame.
    let kept = 0;
    petalsLive = 0;
    for (const f of flowers) {
      if (f.death && f.death >= f.duration + f.delay + 0.08) continue;
      if (f.death && f.fragments) petalsLive += f.fragments.length;
      flowers[kept++] = f;
    }
    flowers.length = kept;
    drawButterflies(t, dt);
    if (active) {
      for (const h of hands.values()) {
        if (!h.smooth || h.mode !== "draw") continue;
        ctx.beginPath();
        ctx.arc(h.smooth.x, h.smooth.y, 4, 0, Math.PI * 2);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    if (keyboard) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(keyboard.x, keyboard.y, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!started && sprites) {
      introTime += dt;
      if (!grown && introTime >= grownAt) markGrown();
      // Now and then a new visitor drifts in from the side while the name waits.
      if (grown && !reduced && butterflies.length < 2 && Math.random() < dt * 0.15) {
        const fromLeft = Math.random() < 0.5;
        addButterfly(fromLeft ? -30 : W + 30, wordBox.y + rand(0, wordBox.h));
      }
    }
  }

  /* -- size -- */

  function resize() {
    const ow = W;
    const oh = H;
    const nw = Math.max(1, stage.clientWidth);
    const nh = Math.max(1, stage.clientHeight);
    const rect = stage.getBoundingClientRect();
    const shown = rect.width / nw || 1;
    const ndpr = Math.min(
      (window.devicePixelRatio || 1) * shown,
      2,
      Math.sqrt(3_000_000 / (nw * nh)),
    );
    if (nw === ow && nh === oh && Math.abs(ndpr - dpr) < 0.01) return;
    W = nw;
    H = nh;
    dpr = Math.max(0.5, ndpr);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.imageSmoothingQuality = "high";
    if (!started) {
      // A changed size rebuilds the name; once it has grown, it comes back whole.
      if (sprites && fontReady && (W !== ow || H !== oh)) buildWord(grown || introTime > 0);
    } else if (ow && oh) {
      for (const f of flowers) {
        f.x *= W / ow;
        f.y *= H / oh;
        f.size *= Math.min(W / ow, H / oh);
      }
      for (const b of butterflies) {
        b.x *= W / ow;
        b.y *= H / oh;
      }
    }
    pointer = null;
    keyboard = null;
    hands.clear();
    lastPair = null;
    draw(performance.now(), 0);
    kick();
  }

  /* -- camera -- */

  function screenPoint(p: Landmark): Pt {
    const vw = video.videoWidth || W;
    const vh = video.videoHeight || H;
    const k = Math.max(W / vw, H / vh);
    // The video is mirrored, so x is flipped to match what the visitor sees.
    return { x: W / 2 + (0.5 - p.x) * vw * k, y: H / 2 + (p.y - 0.5) * vh * k };
  }

  function heartPose(list: Landmark[][], held: boolean): Pt | null {
    if (list.length !== 2 || list.some((h) => h.length !== 21)) return null;
    const [l, r] = list.map((h) => h.map(screenPoint)).sort((a, b) => a[9].x - b[9].x);
    const base = (dist(l[0], l[9]) + dist(r[0], r[9])) / 2;
    if (base < 12) return null;
    const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const top = mid(l[8], r[8]);
    const bottom = mid(l[4], r[4]);
    const gap = held ? 0.85 : 0.58;
    if (dist(l[8], r[8]) > base * gap || dist(l[4], r[4]) > base * gap) return null;
    if (bottom.y - top.y < base * 0.42 || bottom.y - top.y > base * 2.25) return null;
    if (Math.abs(bottom.x - top.x) > base * 0.65 || r[9].x - l[9].x < base * 0.8) return null;
    if (l[8].x < l[9].x + base * 0.12 || r[8].x > r[9].x - base * 0.12) return null;
    if (l[4].x < l[9].x || r[4].x > r[9].x) return null;
    if (dist(l[0], r[0]) < base * 0.8) return null;
    return mid(top, bottom);
  }

  function detect(t: number) {
    if (
      !active ||
      !tracker ||
      video.readyState < 2 ||
      t - lastDetect < detectInterval ||
      video.currentTime === lastVideo
    )
      return;
    lastDetect = t;
    lastVideo = video.currentTime;
    let result: HandResult;
    const startAt = performance.now();
    try {
      result = tracker.detectForVideo(video, t);
    } catch {
      stopCamera();
      notice("Tracking stopped. You can keep drawing with your pointer.");
      return;
    }
    // Detection runs less often on slow devices instead of dropping frames.
    frameCost = 0.85 * frameCost + 0.15 * (performance.now() - startAt);
    detectInterval = clamp(Math.max(50, frameCost * 2.3), 50, 170);
    const list = result.landmarks || [];
    const heart = heartPose(list, heartFired || heartSince !== null);
    if (heart) {
      heartLastSeen = t;
      if (heartSince === null) heartSince = t;
      heartBlockUntil = t + 240;
      for (const h of hands.values()) {
        h.x = h.y = null;
        h.mode = h.candidate = "idle";
        h.fired = false;
        h.since = t;
      }
      if (!heartFired && t - heartSince >= 260) {
        flowerHeart(heart.x, heart.y);
        heartFired = true;
      }
      lastPair = null;
      status("2 hands detected");
      gesture(heartFired ? "A heart in bloom" : "Hold the heart");
      return;
    }
    if (t - heartLastSeen > 240) {
      heartSince = null;
      heartFired = false;
    }
    if (t < heartBlockUntil) return;
    const seen = new Set<string>();
    const modes: string[] = [];
    const centers: Pt[] = [];
    list.forEach((lm, i) => {
      if (lm.length !== 21) return;
      let key =
        result.handedness?.[i]?.[0]?.categoryName ||
        result.handednesses?.[i]?.[0]?.categoryName ||
        String(i);
      if (seen.has(key)) key += i;
      seen.add(key);
      let h = hands.get(key);
      if (!h) {
        h = {
          mode: "idle",
          candidate: "idle",
          since: t,
          fired: false,
          x: null,
          y: null,
          smooth: null,
        };
        hands.set(key, h);
      }
      const tip = screenPoint(lm[8]);
      const center = screenPoint(lm[9]);
      centers.push(center);
      const mode = classify(lm, result.worldLandmarks?.[i], h.mode, video);
      if (mode !== h.candidate) {
        h.candidate = mode;
        h.since = t;
        h.x = h.y = null;
      }
      // A pose has to hold for a moment before it counts, so passing shapes don't fire.
      if (mode !== h.mode && t - h.since >= 100) {
        h.mode = mode;
        h.fired = false;
        h.x = h.y = null;
        h.smooth = null;
      }
      if (!h.smooth || dist(h.smooth, tip) > Math.min(W, H) * 0.35) h.smooth = { ...tip };
      else {
        const a = clamp(dist(h.smooth, tip) / 90, 0.25, 0.7);
        h.smooth.x += (tip.x - h.smooth.x) * a;
        h.smooth.y += (tip.y - h.smooth.y) * a;
      }
      if (h.mode !== mode) return;
      const q = h.smooth;
      if (mode === "draw") {
        trail(h, q.x, q.y);
        modes.push("Drawing");
      } else if (mode === "pinch") {
        if (!h.fired && t - h.since >= 180) {
          bloomBurst(q.x, q.y);
          h.fired = true;
        }
        modes.push("Bloom");
      } else if (mode === "peace") {
        if (!h.fired && t - h.since >= 230) {
          const v = screenPoint(lm[12]);
          peaceFlight((q.x + v.x) / 2, (q.y + v.y) / 2);
          h.fired = true;
        }
        modes.push("Butterfly flight");
      } else if (mode === "open") {
        if (!h.fired && t - h.since >= 230) {
          palmBreeze(center.x, center.y);
          h.fired = true;
        }
        modes.push("Breeze");
      } else if (mode === "thumbs") {
        if (!h.fired && t - h.since >= 280) {
          const thumb = screenPoint(lm[4]);
          goldenRise(thumb.x, thumb.y);
          h.fired = true;
        }
        modes.push("Golden rise");
      } else if (mode === "fist") {
        if (!h.fired && t - h.since >= 800) {
          dissolve();
          h.fired = true;
        }
        modes.push(h.fired ? "Cleared" : "Hold to clear");
      }
    });
    for (const key of hands.keys()) if (!seen.has(key)) hands.delete(key);
    // Two hands moving apart plant bigger flowers, closer together smaller ones.
    if (centers.length === 2) {
      const spread = dist(centers[0], centers[1]);
      if (lastPair !== null)
        boost = clamp(boost + ((spread - lastPair) / Math.max(W, H)) * 3, 0.85, 1.65);
      lastPair = spread;
    } else {
      lastPair = null;
      boost += (1 - boost) * 0.15;
    }
    status(seen.size ? `${seen.size} hand${seen.size === 2 ? "s" : ""} detected` : "Camera ready");
    gesture(t < gestureUntil ? gestureLabel : modes.join(" · ") || "Point to grow");
  }

  function syncCamera() {
    if (!disposed) hooks.onCamera(active ? "live" : busy ? "loading" : "off");
  }

  function closeTracker() {
    try {
      tracker?.close();
    } catch {
      /* already closed */
    }
    tracker = null;
  }

  function stopCamera() {
    epoch++;
    active = false;
    busy = false;
    const old = stream;
    stream = null;
    old?.getTracks().forEach((track) => track.stop());
    video.pause();
    video.srcObject = null;
    closeTracker();
    hands.clear();
    heartSince = null;
    heartFired = false;
    heartLastSeen = 0;
    heartBlockUntil = 0;
    lastVideo = -1;
    lastDetect = 0;
    lastPair = null;
    boost = 1;
    syncCamera();
    status("Pointer mode");
    gesture("Move to grow");
  }

  async function startCamera() {
    if (busy || active) {
      stopCamera();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      notice("The camera needs a secure page (HTTPS). You can still draw with your pointer.");
      return;
    }
    const id = ++epoch;
    busy = true;
    syncCamera();
    status("Requesting camera");
    kick();
    const timer = window.setTimeout(() => {
      if (id === epoch) {
        stopCamera();
        notice("The camera took too long to start. Try again, or keep using your pointer.");
      }
    }, 30000);
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 960 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });
      if (id !== epoch) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = media;
      media.getVideoTracks().forEach((track) =>
        track.addEventListener(
          "ended",
          () => {
            if (id === epoch) {
              stopCamera();
              notice("The camera was disconnected. Pointer mode is on.");
            }
          },
          { once: true },
        ),
      );
      video.srcObject = media;
      await video.play();
      if (id !== epoch) return;
      status("Loading hand model");
      // Loaded from the CDN only now, after the visitor asked for the camera.
      const vision = (await import(
        /* @vite-ignore */ `${VISION_BASE}/vision_bundle.mjs`
      )) as VisionModule;
      if (id !== epoch) return;
      const fileset = await vision.FilesetResolver.forVisionTasks(`${VISION_BASE}/wasm`);
      if (id !== epoch) return;
      const options = {
        baseOptions: { modelAssetPath: HAND_MODEL, delegate: "GPU" },
        runningMode: "VIDEO",
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      };
      let model: HandTracker;
      try {
        model = await vision.HandLandmarker.createFromOptions(fileset, options);
      } catch {
        if (id !== epoch) return;
        model = await vision.HandLandmarker.createFromOptions(fileset, {
          ...options,
          baseOptions: { ...options.baseOptions, delegate: "CPU" },
        });
      }
      if (id !== epoch) {
        model.close();
        return;
      }
      tracker = model;
      active = true;
      busy = false;
      begin();
      syncCamera();
      status("Camera ready");
      gesture("Point to grow");
      kick();
    } catch (err) {
      if (id !== epoch) return;
      stopCamera();
      const name =
        typeof err === "object" && err && "name" in err
          ? String((err as { name: unknown }).name)
          : "";
      notice(
        name === "NotAllowedError"
          ? "Camera access was declined. Allow it in the browser settings, or keep using your pointer."
          : name === "NotFoundError"
            ? "No camera found. Pointer mode is on."
            : name === "NotReadableError"
              ? "The camera is busy. Close other apps that use it and try again."
              : "The camera or hand tracking could not start. Check your connection, or keep using your pointer.",
      );
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* -- input -- */

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = stage.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * W) / (r.width || 1),
      y: ((e.clientY - r.top) * H) / (r.height || 1),
    };
  };
  const onUi = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest("button, [data-bgg-ui]");

  const onMove = (e: PointerEvent) => {
    if (onUi(e.target) || active || busy) return;
    const p = local(e);
    if (!started) {
      if (!grown || e.pointerType === "touch") return;
      // A little travel first, so a pointer that only rests there keeps the name.
      if (lastMove) travel += dist(lastMove, p);
      lastMove = p;
      if (travel < 24) return;
      begin(p);
    }
    if (e.pointerType === "touch" && touchId !== e.pointerId) return;
    pointer = pointer || { x: null, y: null };
    trail(pointer, p.x, p.y);
  };
  const onLeave = () => {
    pointer = null;
    lastMove = null;
    travel = 0;
  };
  const onDown = (e: PointerEvent) => {
    if (active || busy || onUi(e.target) || e.button !== 0 || !e.isPrimary) return;
    const p = local(e);
    bloomBurst(p.x, p.y);
    pointer = { x: p.x, y: p.y };
    keyboard = null;
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      touchId = e.pointerId;
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        /* capture is optional */
      }
    }
  };
  const onUp = (e: PointerEvent) => {
    if (touchId === e.pointerId) touchId = null;
    pointer = null;
  };
  const onMenu = (e: MouseEvent) => {
    if (!onUi(e.target)) e.preventDefault();
  };
  const KEYS = [
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Enter",
    " ",
    "r",
    "R",
    "p",
    "P",
    "h",
    "H",
    "t",
    "T",
  ];
  const onKey = (e: KeyboardEvent) => {
    if (e.target !== stage || active || busy || !sprites) return;
    if (KEYS.includes(e.key)) e.preventDefault();
    const at = keyboard ?? { x: W / 2, y: H / 2 };
    if (e.key.startsWith("Arrow")) {
      begin();
      keyboard = keyboard || { x: W / 2, y: H / 2 };
      const dx = e.key === "ArrowRight" ? 25 : e.key === "ArrowLeft" ? -25 : 0;
      const dy = e.key === "ArrowDown" ? 25 : e.key === "ArrowUp" ? -25 : 0;
      keyboard.x = clamp(keyboard.x + dx, 0, W);
      keyboard.y = clamp(keyboard.y + dy, 0, H);
      plant(keyboard.x, keyboard.y);
    } else if (e.key === "Enter") bloomBurst(at.x, at.y);
    else if (e.key === " ") palmBreeze(at.x, at.y);
    else if (e.key.toLowerCase() === "r") dissolve();
    else if (e.key.toLowerCase() === "p") peaceFlight(at.x, at.y);
    else if (e.key.toLowerCase() === "h") flowerHeart(at.x, at.y);
    else if (e.key.toLowerCase() === "t") goldenRise(at.x, keyboard?.y ?? H * 0.7);
  };
  const onVisibility = () => {
    if (document.hidden) {
      if (active || busy) stopCamera();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      prev = 0;
    } else kick();
  };
  const onPageHide = () => {
    if (active || busy) stopCamera();
  };

  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerleave", onLeave);
  stage.addEventListener("pointerdown", onDown);
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    stage.addEventListener(name, onUp);
  stage.addEventListener("contextmenu", onMenu);
  stage.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);

  const sizeWatch = new ResizeObserver(() => resize());
  sizeWatch.observe(stage);
  const viewWatch = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        prev = 0;
      }
    },
    { rootMargin: "80px" },
  );
  viewWatch.observe(stage);
  resize();

  // The mask needs the real serif; it waits a moment for it, then takes the fallback.
  const fontWait = Promise.race([
    document.fonts?.load(`900 100px ${SERIF}`, BRAND).catch(() => undefined),
    new Promise((resolve) => window.setTimeout(resolve, 1800)),
  ]);
  Promise.all([loadSprites(), fontWait])
    .then(([loaded]) => {
      if (disposed) return;
      sprites = loaded;
      fontReady = true;
      reduced = hooks.getReduced();
      if (!started) buildWord(false);
      draw(performance.now(), 0);
      kick();
    })
    .catch(() => notice("The flower images could not be loaded. Reload to try again."));

  return {
    toggleCamera: () => void startCamera(),
    breeze: () => palmBreeze(pointer?.x ?? W / 2, pointer?.y ?? H / 2),
    clear: dissolve,
    refresh: () => {
      const next = hooks.getReduced();
      if (next === reduced) return;
      reduced = next;
      if (!started && sprites && fontReady) buildWord(true);
      draw(performance.now(), 0);
      kick();
    },
    destroy: () => {
      if (active || busy) stopCamera();
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      sizeWatch.disconnect();
      viewWatch.disconnect();
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onDown);
      for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const)
        stage.removeEventListener(name, onUp);
      stage.removeEventListener("contextmenu", onMenu);
      stage.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    },
  };
}

/* ---------- the section ---------- */

const CSS = `
@font-face{font-family:"Fraunces";font-style:normal;font-weight:900;font-display:swap;src:url(/assets/260485eb7d18e5d71b2fce7dd285c3d3737f8c1f5e89079f9e6ee973ad00c66b.woff2) format("woff2")}
@font-face{font-family:"Manrope";font-style:normal;font-weight:200 800;font-display:swap;src:url(/assets/8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e.woff2) format("woff2-variations")}
.bgg-root{position:relative;width:100%;background:${PAPER};color:${INK};font-family:${SANS};-webkit-font-smoothing:antialiased}
.bgg-stage{position:relative;isolation:isolate;container-type:inline-size;width:100%;height:min(100svh,920px);min-height:560px;overflow:hidden;background:${PAPER};touch-action:pan-y;-webkit-user-select:none;user-select:none;outline:none;cursor:crosshair}
.bgg-stage[data-started="true"]{touch-action:none}
.bgg-stage:focus-visible{outline:2px solid ${ACCENT};outline-offset:-4px}
.bgg-stage:fullscreen{width:100%;height:100%;min-height:0}
.bgg-stage[data-pinned="true"]{position:fixed;inset:0;z-index:60;height:100dvh;min-height:0}
.bgg-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
.bgg-video{position:absolute;z-index:4;top:76px;right:clamp(18px,4cqw,56px);width:clamp(112px,16cqw,208px);aspect-ratio:4/3;height:auto;object-fit:cover;border-radius:12px;background:#e6e5e1;pointer-events:none;transform:scaleX(-1) translateY(-8px);opacity:0;visibility:hidden;transition:opacity .45s ease,transform .6s cubic-bezier(.22,1,.36,1),visibility 0s linear .45s}
.bgg-stage[data-camera="live"]:not([data-hide-video="true"]) .bgg-video{opacity:1;visibility:visible;transform:scaleX(-1);transition:opacity .45s ease,transform .6s cubic-bezier(.22,1,.36,1)}
@container (max-width:640px){.bgg-video{top:68px;width:96px}}
.bgg-grain{position:absolute;inset:0;z-index:-1;pointer-events:none;opacity:.12;mix-blend-mode:multiply;background-image:${GRAIN};background-size:128px 128px}
.bgg-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.bgg-root button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.bgg-root button:focus-visible{outline:2px solid ${ACCENT};outline-offset:2px}
.bgg-header{position:absolute;top:0;left:0;right:0;z-index:3;display:flex;align-items:center;justify-content:space-between;padding:20px clamp(18px,4cqw,56px);pointer-events:none}
.bgg-brand{font-family:${SERIF};font-weight:900;font-size:21px;letter-spacing:-.02em;line-height:1;padding:4px 0;border-radius:7px;opacity:0;transform:translateY(6px);transition:opacity .6s ease,transform .8s cubic-bezier(.22,1,.36,1)}
.bgg-stage[data-started="true"] .bgg-brand{opacity:1;transform:none;transition-delay:.55s}
.bgg-round{width:40px;height:40px;flex:none;display:grid;place-items:center;border:0;border-radius:50%;background:transparent;pointer-events:auto;transition:background-color .2s ease,color .2s ease}
.bgg-round:hover,.bgg-round[aria-pressed="true"]{background:#efeef1;color:${ACCENT}}
.bgg-header .bgg-round{background:#fff;border:1px solid ${RULE}}
.bgg-header .bgg-round:hover{background:#fff}
.bgg-intro{position:absolute;left:16px;right:16px;top:var(--bgg-word-bottom,62%);z-index:2;margin-top:clamp(16px,2.4cqw,30px);text-align:center;font-size:13px;letter-spacing:-.005em;color:${MUTED};pointer-events:none;opacity:0;transform:translateY(8px);transition:opacity .6s ease,transform .8s cubic-bezier(.22,1,.36,1),visibility 0s}
.bgg-stage[data-grown="true"] .bgg-intro{opacity:1;transform:none}
.bgg-stage[data-started="true"] .bgg-intro{opacity:0;transform:translateY(-6px);visibility:hidden;transition:opacity .3s ease,transform .5s ease,visibility 0s .5s}
.bgg-touch{display:none}
@media (hover:none) and (pointer:coarse){.bgg-touch{display:inline}.bgg-mouse{display:none}}
.bgg-toast{position:absolute;left:50%;top:76px;z-index:5;transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);padding:12px 16px;background:#fff;border:1px solid ${RULE};border-radius:10px;font-size:13px;line-height:1.45;color:${INK}}
.bgg-bottom{position:absolute;left:clamp(14px,4cqw,56px);right:clamp(14px,4cqw,56px);bottom:18px;z-index:3;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;pointer-events:none}
.bgg-state{display:flex;align-items:center;gap:7px;justify-self:start;font-size:11px;color:${MUTED};opacity:0;transition:opacity .3s ease;border-radius:7px}
.bgg-state.bgg-right{justify-self:end}
.bgg-state i{width:5px;height:5px;border-radius:50%;background:${ACCENT};flex:none}
.bgg-stage[data-camera="live"] .bgg-state,.bgg-stage[data-camera="loading"] .bgg-state.bgg-left{opacity:1}
.bgg-dock{position:relative;pointer-events:auto;display:flex;align-items:center;gap:2px;padding:4px;border:1px solid transparent;border-radius:12px;transition:background-color .45s ease,border-color .45s ease}
.bgg-stage[data-started="true"] .bgg-dock{background:#fff;border-color:${RULE}}
.bgg-cam{display:inline-flex;align-items:center;height:38px;padding:0 14px;border:1px solid ${RULE};border-radius:8px;background:#fff;font-size:12.5px;font-weight:600;letter-spacing:-.01em;white-space:nowrap;transition:background-color .2s ease,border-color .3s ease}
.bgg-stage[data-started="true"] .bgg-cam{border-color:transparent;border-radius:7px}
.bgg-cam:hover{background:#f3f2f5}
.bgg-cam[aria-pressed="true"]{color:${ACCENT}}
.bgg-inject{display:inline-grid;place-items:center;width:0;margin:0 3px;opacity:0;transform:scale(.6);color:${ACCENT};overflow:hidden;transition:width .45s cubic-bezier(.22,1,.36,1),margin .45s cubic-bezier(.22,1,.36,1),opacity .3s ease,transform .45s cubic-bezier(.22,1,.36,1)}
.bgg-cam:hover .bgg-inject,.bgg-cam:focus-visible .bgg-inject,.bgg-cam[aria-pressed="true"] .bgg-inject{width:16px;margin:0 5px;opacity:1;transform:none}
.bgg-note{position:absolute;left:50%;bottom:calc(100% + 10px);transform:translate(-50%,4px);white-space:nowrap;font-size:11px;color:${MUTED};opacity:0;pointer-events:none;transition:opacity .3s ease,transform .45s cubic-bezier(.22,1,.36,1)}
.bgg-cam:hover+.bgg-note,.bgg-cam:focus-visible+.bgg-note{opacity:1;transform:translate(-50%,0)}
.bgg-stage[data-started="true"] .bgg-note{display:none}
.bgg-tools{display:flex;align-items:center;gap:2px;overflow:hidden;animation:bgg-open .7s cubic-bezier(.22,1,.36,1) both}
@keyframes bgg-open{from{max-width:0;opacity:0}to{max-width:260px;opacity:1}}
.bgg-tools .bgg-round:disabled{display:none}
.bgg-panel{position:absolute;left:50%;bottom:calc(100% + 12px);z-index:4;transform:translateX(-50%);width:min(380px,100%);padding:16px 18px;background:#fff;border:1px solid ${RULE};border-radius:12px;font-size:12px;line-height:1.6;color:${MUTED};pointer-events:auto;text-align:left}
.bgg-panel p{margin:0 0 8px}
.bgg-panel p:last-child{margin:0;color:${INK}}
@container (max-width:640px){
  .bgg-bottom{grid-template-columns:1fr;justify-items:center;bottom:14px}
  .bgg-state.bgg-left{position:absolute;left:0;bottom:58px}
  .bgg-state.bgg-right{display:none}
  .bgg-intro{font-size:12.5px}
}
@media (prefers-reduced-motion:reduce){
  .bgg-stage *{transition:none!important;animation:none!important}
  .bgg-intro{opacity:1;transform:none}
}
`;

export function BloomGestureGarden() {
  const reduce = useReducedMotion();
  const reduceRef = useRef<boolean | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const apiRef = useRef<GardenApi | null>(null);
  const toastTimer = useRef(0);
  const uid = useId();
  const titleId = `${uid}-title`;
  const helpId = `${uid}-help`;
  const noteId = `${uid}-note`;
  const panelId = `${uid}-panel`;

  const [started, setStarted] = useState(false);
  const [grown, setGrown] = useState(false);
  const [camera, setCamera] = useState<CameraState>("off");
  const [status, setStatus] = useState("Pointer mode");
  const [gesture, setGesture] = useState("Move to grow");
  const [toast, setToast] = useState<string | null>(null);
  const [hideVideo, setHideVideo] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;
  const audio = useRef<{
    ctx: AudioContext | null;
    loading: boolean;
    buffers: Partial<Record<SoundName, AudioBuffer>>;
    last: Partial<Record<SoundName, number>>;
  }>({ ctx: null, loading: false, buffers: {}, last: {} });

  // No browser plays sound before a press or a key, so the context is made on
  // the first one inside the stage and the four short files load only then.
  const unlockAudio = useCallback(() => {
    const a = audio.current;
    if (!a.ctx) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      a.ctx = new Ctx();
    }
    const k = a.ctx;
    if (k.state !== "running") k.resume().catch(() => {});
    if (a.loading) return;
    a.loading = true;
    for (const name of SOUND_NAMES) {
      fetch(`${SOUND_DIR}${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
        .then((bytes) => k.decodeAudioData(bytes))
        .then((buffer) => {
          if (audio.current.ctx === k) audio.current.buffers[name] = buffer;
        })
        .catch(() => {});
    }
  }, []);

  const playSound = useCallback((name: SoundName) => {
    const a = audio.current;
    const k = a.ctx;
    const buffer = a.buffers[name];
    if (!soundOnRef.current || !k || k.state !== "running" || !buffer || document.hidden) return;
    const now = k.currentTime;
    if (now - (a.last[name] ?? -10) < SOUND_GAP[name]) return;
    a.last[name] = now;
    const source = k.createBufferSource();
    source.buffer = buffer;
    // Small pitch and level changes keep a long drag from sounding like a loop.
    const varied = name === "plant" || name === "bloom";
    source.playbackRate.value = varied ? 0.9 + Math.random() * 0.2 : 1;
    const gain = k.createGain();
    gain.gain.value = SOUND_LEVEL[name] * (name === "plant" ? 0.7 + Math.random() * 0.3 : 1);
    source.connect(gain).connect(k.destination);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start();
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.addEventListener("pointerdown", unlockAudio);
    stage.addEventListener("keydown", unlockAudio);
    return () => {
      stage.removeEventListener("pointerdown", unlockAudio);
      stage.removeEventListener("keydown", unlockAudio);
      const k = audio.current.ctx;
      audio.current = { ctx: null, loading: false, buffers: {}, last: {} };
      if (k) k.close().catch(() => {});
    };
  }, [unlockAudio]);
  const [fullscreen, setFullscreen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    reduceRef.current = reduce;
    apiRef.current?.refresh();
  }, [reduce]);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!stage || !canvas || !video) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let api: GardenApi;
    try {
      api = createGarden(stage, canvas, video, {
        getReduced: () => reduceRef.current ?? query.matches,
        onSound: playSound,
        onStarted: () => setStarted(true),
        onGrown: () => setGrown(true),
        onCamera: (state) => {
          setCamera(state);
          if (state === "off") setHideVideo(false);
        },
        onStatus: setStatus,
        onGesture: setGesture,
        onNotice: (text) => {
          setToast(text);
          window.clearTimeout(toastTimer.current);
          toastTimer.current = window.setTimeout(() => setToast(null), 6500);
        },
      });
    } catch {
      return;
    }
    apiRef.current = api;
    return () => {
      api.destroy();
      apiRef.current = null;
      window.clearTimeout(toastTimer.current);
    };
  }, [playSound]);

  // Expanding: real fullscreen where the browser allows it, otherwise the
  // stage is pinned over the page and the page underneath stops scrolling.
  useEffect(() => {
    const onChange = () =>
      setFullscreen(!!stageRef.current && document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onChange);
    const stage = stageRef.current;
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (stage && document.fullscreenElement === stage)
        document.exitFullscreen().catch(() => undefined);
    };
  }, []);
  useEffect(() => {
    if (!pinned) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPinned(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [pinned]);

  const expanded = fullscreen || pinned;
  const toggleExpand = async () => {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (pinned) {
      setPinned(false);
      return;
    }
    try {
      if (typeof stage.requestFullscreen !== "function") throw new Error("no fullscreen");
      await stage.requestFullscreen();
    } catch {
      setPinned(true);
    }
  };

  const camLabel = camera === "loading" ? "Cancel" : camera === "live" ? "Stop" : "Use";
  const camTitle =
    camera === "loading" ? "Cancel camera setup" : camera === "live" ? "Stop camera" : "Use camera";

  return (
    <section className="bgg-root" aria-labelledby={titleId}>
      <style>{CSS}</style>
      <div
        ref={stageRef}
        className="bgg-stage"
        tabIndex={0}
        role="application"
        aria-label={`${BRAND} garden. Move to plant flowers, click to bloom.`}
        aria-describedby={helpId}
        data-started={started ? "true" : "false"}
        data-grown={grown ? "true" : "false"}
        data-camera={camera}
        data-hide-video={hideVideo ? "true" : "false"}
        data-pinned={pinned ? "true" : "false"}
      >
        <video ref={videoRef} className="bgg-video" muted playsInline aria-hidden="true" />
        <canvas ref={canvasRef} className="bgg-canvas" aria-hidden="true" />
        <div className="bgg-grain" aria-hidden="true" />

        <h2 id={titleId} className="bgg-sr">
          {BRAND}
        </h2>

        <header className="bgg-header">
          <span className="bgg-brand" aria-hidden="true">
            {BRAND}
          </span>
          <button
            type="button"
            className="bgg-round"
            aria-pressed={expanded}
            aria-label={expanded ? "Leave the large garden" : "Open the garden large"}
            title={expanded ? "Leave the large garden" : "Open the garden large"}
            onClick={() => void toggleExpand()}
          >
            {expanded ? (
              <Minimize2 size={18} strokeWidth={1.6} />
            ) : (
              <Maximize2 size={18} strokeWidth={1.6} />
            )}
          </button>
        </header>

        <p className="bgg-intro">
          <span className="bgg-mouse">Move to plant. Click to bloom.</span>
          <span className="bgg-touch">Drag to plant. Tap to bloom.</span>
        </p>

        {toast && (
          <div className="bgg-toast" role="status" data-bgg-ui="">
            {toast}
          </div>
        )}

        <div className="bgg-bottom">
          <div className="bgg-state bgg-left" role="status">
            <i aria-hidden="true" />
            {status}
          </div>
          <div className="bgg-dock" data-bgg-ui="">
            {info && (
              <div id={panelId} className="bgg-panel">
                <p>Move to plant a trail, click to bloom. On touch, drag and tap.</p>
                <p>
                  Keys, with the garden focused: arrows plant, Enter blooms, Space sends a breeze, P
                  butterflies, H a heart, T a golden rise, R clears.
                </p>
                <p>
                  Camera: point to draw, pinch to bloom, open palm for a breeze, hold a fist to
                  clear, V sign for butterflies, thumbs up for a golden rise, two hands in a heart.
                </p>
                <p>
                  Camera frames stay on this device. The hand model loads from external servers only
                  after you enable the camera.
                </p>
              </div>
            )}
            <button
              type="button"
              className="bgg-cam"
              aria-pressed={camera === "live"}
              aria-label={camTitle}
              aria-describedby={noteId}
              title={camTitle}
              onClick={() => apiRef.current?.toggleCamera()}
            >
              <span>{camLabel}</span>
              <span className="bgg-inject" aria-hidden="true">
                <Camera size={15} strokeWidth={1.8} />
              </span>
              <span>camera</span>
            </button>
            <span id={noteId} className="bgg-note">
              Optional. Frames stay on this device.
            </span>
            {started && (
              <div className="bgg-tools">
                <button
                  type="button"
                  className="bgg-round"
                  disabled={camera !== "live"}
                  aria-pressed={hideVideo}
                  aria-label={hideVideo ? "Show my camera" : "Hide my camera"}
                  title={
                    hideVideo
                      ? "Show my camera. Gestures keep working."
                      : "Hide my camera. Gestures keep working."
                  }
                  onClick={() => setHideVideo((v) => !v)}
                >
                  {hideVideo ? (
                    <EyeOff size={18} strokeWidth={1.6} />
                  ) : (
                    <Eye size={18} strokeWidth={1.6} />
                  )}
                </button>
                <button
                  type="button"
                  className="bgg-round"
                  aria-pressed={!soundOn}
                  aria-label={soundOn ? "Mute sound" : "Turn sound on"}
                  title={soundOn ? "Mute sound" : "Turn sound on"}
                  onClick={() => {
                    if (!soundOn) unlockAudio();
                    setSoundOn((v) => !v);
                  }}
                >
                  {soundOn ? (
                    <Volume2 size={18} strokeWidth={1.6} />
                  ) : (
                    <VolumeX size={18} strokeWidth={1.6} />
                  )}
                </button>
                <button
                  type="button"
                  className="bgg-round"
                  aria-label="Send a breeze"
                  title="Send a breeze"
                  onClick={() => apiRef.current?.breeze()}
                >
                  <Wind size={18} strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  className="bgg-round"
                  aria-label="Clear the garden"
                  title="Clear the garden"
                  onClick={() => apiRef.current?.clear()}
                >
                  <RotateCcw size={18} strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  className="bgg-round"
                  aria-pressed={info}
                  aria-expanded={info}
                  aria-controls={panelId}
                  aria-label="Controls and privacy"
                  title="Controls and privacy"
                  onClick={() => setInfo((v) => !v)}
                >
                  <Info size={18} strokeWidth={1.6} />
                </button>
              </div>
            )}
          </div>
          <div className="bgg-state bgg-right" aria-live="off">
            {gesture}
          </div>
        </div>
      </div>
      <p id={helpId} className="bgg-sr">
        Move the pointer or drag to plant flowers, click or tap to bloom a bouquet. With the garden
        focused: arrow keys plant, Enter blooms, Space sends a breeze, P sends butterflies, H grows
        a heart, T a golden rise, R clears. The camera is optional; its frames stay on this device,
        and the hand model loads from external servers only after you enable it.
      </p>
    </section>
  );
}

export default BloomGestureGarden;
