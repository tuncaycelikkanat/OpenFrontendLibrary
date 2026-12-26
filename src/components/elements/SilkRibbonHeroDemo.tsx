import { useEffect, useRef, useState } from 'react';
import {
  Layers,
  Moon,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';

export type PaletteId = 'obsidian' | 'cobalt' | 'solar' | 'alpine';
export type ThemeMode = 'dark' | 'light';

export interface RibbonPalette {
  id: PaletteId;
  name: string;
  ribbons: ReadonlyArray<readonly [string, string, string]>;
  swatchClasses: readonly [string, string, string, string];
}

export const PALETTES: Record<PaletteId, RibbonPalette> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Silk',
    ribbons: [
      ['#0C0F21', '#212B54', '#7B90C4'],
      ['#130D24', '#312352', '#9582B8'],
      ['#0B1624', '#1B3452', '#6F92B2'],
      ['#161026', '#3A2857', '#A592C2'],
      ['#0E1526', '#25355C', '#8CA1C7'],
      ['#11111F', '#2C2847', '#9490B5'],
    ],
    swatchClasses: ['bg-[#1B3452]', 'bg-[#212B54]', 'bg-[#3A2857]', 'bg-[#9582B8]'],
  },
  cobalt: {
    id: 'cobalt',
    name: 'Electric Cobalt',
    ribbons: [
      ['#0A1633', '#1D3F8A', '#7FA8EB'],
      ['#081B2E', '#144B7D', '#75B4E0'],
      ['#0E173B', '#273E8F', '#8BA2E8'],
      ['#09202B', '#14546E', '#74BAC9'],
      ['#0D1C3D', '#214A9C', '#93B8F2'],
      ['#0A1A29', '#193E61', '#78A6CC'],
    ],
    swatchClasses: ['bg-[#0A1633]', 'bg-[#1D3F8A]', 'bg-[#14546E]', 'bg-[#7FA8EB]'],
  },
  solar: {
    id: 'solar',
    name: 'Solar Flare',
    ribbons: [
      ['#1E0D10', '#5E2429', '#C98A7A'],
      ['#24110A', '#733519', '#D9A06E'],
      ['#1F1508', '#6B481B', '#D9BE87'],
      ['#210E14', '#632635', '#CC8B98'],
      ['#26140C', '#7D3E20', '#E0B184'],
      ['#1A0E0C', '#522820', '#BA8B7A'],
    ],
    swatchClasses: ['bg-[#24110A]', 'bg-[#5E2429]', 'bg-[#733519]', 'bg-[#D9BE87]'],
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Mint',
    ribbons: [
      ['#081C18', '#154D41', '#75B3A4'],
      ['#081E21', '#144D54', '#75B6BD'],
      ['#0B1F19', '#1F5745', '#87C2AE'],
      ['#0B1A1F', '#1A424F', '#74A5B5'],
      ['#091A16', '#18453B', '#6FA697'],
      ['#0D241C', '#245E4C', '#95C9B6'],
    ],
    swatchClasses: ['bg-[#081C18]', 'bg-[#154D41]', 'bg-[#144D54]', 'bg-[#87C2AE]'],
  },
};

const PALETTE_LIST: RibbonPalette[] = [
  PALETTES.obsidian,
  PALETTES.cobalt,
  PALETTES.solar,
  PALETTES.alpine,
];

export interface SilkRibbonHeroDemoProps {
  paletteKey?: PaletteId;
  theme?: ThemeMode;
  speed?: number;
  ribbonCount?: number;
  isPlaying?: boolean;
}

const SEGMENTS = 200;
const POINT_COUNT = SEGMENTS + 1;
const INV_SEGMENTS = 1 / SEGMENTS;
const TWO_PI = Math.PI * 2;
const MAX_4K_PIXELS = 3840 * 2160;

function SilkRibbonCanvas({
  paletteKey = 'solar',
  theme = 'light',
  speed = 1,
  ribbonCount = 3,
  isPlaying = true,
}: SilkRibbonHeroDemoProps = {}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 });
  const elapsedRef = useRef(0);
  const settingsRef = useRef({
    paletteKey,
    theme,
    speed,
    ribbonCount,
    isPlaying,
  });

  // Live props stored in ref so UI changes never interrupt or restart rAF
  settingsRef.current = {
    paletteKey,
    theme,
    speed,
    ribbonCount,
    isPlaying,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Pre-allocated Float32Arrays: zero GC allocation per frame = butter-smooth motion
    const topX = new Float32Array(POINT_COUNT);
    const topY = new Float32Array(POINT_COUNT);
    const sheenY = new Float32Array(POINT_COUNT);
    const botX = new Float32Array(POINT_COUNT);
    const botY = new Float32Array(POINT_COUNT);

    let width = 0;
    let height = 0;
    let rafId = 0;
    let isActive = true;
    let lastTime = performance.now();

    const updateSize = () => {
      const parent = canvas.parentElement;
      width = Math.max(1, parent?.clientWidth || canvas.clientWidth || window.innerWidth);
      height = Math.max(1, parent?.clientHeight || canvas.clientHeight || window.innerHeight);

      // Supersampled crisp DPR targeting up to 4K resolution, capped to stay lightweight
      const rawDpr = window.devicePixelRatio || 1;
      const targetDpr = Math.min(Math.max(rawDpr, 1.5), 3);
      const pixelBudgetDpr = Math.sqrt(MAX_4K_PIXELS / (width * height));
      const dpr = Math.max(1, Math.min(targetDpr, pixelBudgetDpr));

      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    };

    const updatePointer = (clientX: number, clientY: number) => {
      pointerRef.current.tx = clientX / Math.max(1, window.innerWidth);
      pointerRef.current.ty = clientY / Math.max(1, window.innerHeight);
    };

    const handleMouseMove = (e: MouseEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      updatePointer(touch.clientX, touch.clientY);
    };

    const handlePointerLeave = () => {
      pointerRef.current.tx = 0.5;
      pointerRef.current.ty = 0.5;
    };

    updateSize();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateSize);
      resizeObserver.observe(canvas.parentElement ?? canvas);
    }

    window.addEventListener('resize', updateSize, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave, { passive: true });

    const traceCurve = (xArr: Float32Array, yArr: Float32Array) => {
      ctx.moveTo(xArr[0], yArr[0]);
      for (let i = 1; i < POINT_COUNT; i++) {
        const px = xArr[i - 1];
        const py = yArr[i - 1];
        ctx.quadraticCurveTo(px, py, (px + xArr[i]) * 0.5, (py + yArr[i]) * 0.5);
      }
      ctx.lineTo(xArr[SEGMENTS], yArr[SEGMENTS]);
    };

    const drawRibbon = (
      w: number,
      h: number,
      t: number,
      index: number,
      total: number,
      colors: readonly [string, string, string],
      px: number,
      py: number,
      isDark: boolean,
    ) => {
      const phaseOffset = index * 0.68;
      const paceMultiplier = 0.92 + (index % 3) * 0.14;
      const verticalSpread = (index - (total - 1) / 2) * (h * 0.044);
      const baseY = h * 0.54 + verticalSpread;
      const pointerLift = (py - 0.5) * h * 0.3;
      const pointerShift = (px - 0.5) * 1.4;
      const baseThickness = Math.max(22, Math.min(w, h) * 0.088);
      const spanX = w * 1.12;
      const startX = -w * 0.06;

      let minY = Infinity;
      let maxY = -Infinity;

      for (let i = 0; i < POINT_COUNT; i++) {
        const u = i * INV_SEGMENTS;
        const x = startX + u * spanX;

        const waveA =
          Math.sin(u * TWO_PI * 1.05 - t * 1.15 * paceMultiplier + phaseOffset + pointerShift) *
          (h * 0.13);
        const waveB =
          Math.cos(u * TWO_PI * 0.68 + t * 0.78 - phaseOffset * 0.72) *
          (h * 0.088);
        const waveC =
          Math.sin(u * TWO_PI * 1.5 - t * 1.4 + index * 0.95) * (h * 0.022);

        const dist = u - px;
        const pull = Math.exp(-dist * dist * 7.0) * pointerLift;
        const y = baseY + waveA + waveB + waveC + pull;

        const thicknessWave =
          0.62 + 0.38 * Math.sin(u * TWO_PI * 1.15 - t * 1.2 + phaseOffset * 1.15);
        const halfThick = baseThickness * thicknessWave;

        const tY = y - halfThick;
        const bY = y + halfThick;
        if (tY < minY) minY = tY;
        if (bY > maxY) maxY = bY;

        topX[i] = x;
        topY[i] = tY;
        sheenY[i] = y - halfThick * 0.42;
        botX[i] = x;
        botY[i] = bY;
      }

      // 1. Opaque sculpted silk ribbon body
      ctx.beginPath();
      traceCurve(topX, topY);
      ctx.lineTo(botX[SEGMENTS], botY[SEGMENTS]);
      for (let i = SEGMENTS - 1; i >= 0; i--) {
        const nx = botX[i + 1];
        const ny = botY[i + 1];
        ctx.quadraticCurveTo(nx, ny, (nx + botX[i]) * 0.5, (ny + botY[i]) * 0.5);
      }
      ctx.lineTo(botX[0], botY[0]);
      ctx.closePath();

      const grad = ctx.createLinearGradient(
        0,
        baseY - h * 0.24,
        w,
        baseY + h * 0.24,
      );
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(0.24, colors[1]);
      grad.addColorStop(0.5, colors[2]);
      grad.addColorStop(0.76, colors[1]);
      grad.addColorStop(1, colors[0]);

      ctx.globalAlpha = isDark ? 1 : 0.96;
      ctx.fillStyle = grad;
      ctx.fill();

      // 2. Clipped 3D shading pass: darker lower edge & soft upper satin roll
      ctx.save();
      ctx.clip();

      const depthGrad = ctx.createLinearGradient(0, minY, 0, maxY);
      if (isDark) {
        depthGrad.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
        depthGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0)');
        depthGrad.addColorStop(0.72, 'rgba(4, 5, 12, 0.22)');
        depthGrad.addColorStop(1, 'rgba(2, 3, 8, 0.5)');
      } else {
        depthGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
        depthGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
        depthGrad.addColorStop(0.78, 'rgba(10, 14, 26, 0.1)');
        depthGrad.addColorStop(1, 'rgba(8, 10, 20, 0.26)');
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = depthGrad;
      ctx.fillRect(0, minY - 2, w, maxY - minY + 4);

      // Contour-following velvety shadow along the exact curved bottom edge
      ctx.beginPath();
      traceCurve(botX, botY);
      ctx.strokeStyle = isDark
        ? 'rgba(3, 4, 12, 0.34)'
        : 'rgba(10, 14, 24, 0.13)';
      ctx.lineWidth = baseThickness * 0.96;
      ctx.stroke();

      ctx.strokeStyle = isDark
        ? 'rgba(2, 3, 10, 0.48)'
        : 'rgba(8, 10, 20, 0.22)';
      ctx.lineWidth = baseThickness * 0.46;
      ctx.stroke();

      // Contour-following soft satin light band along the upper crest
      ctx.beginPath();
      traceCurve(topX, topY);
      ctx.strokeStyle = isDark
        ? 'rgba(255, 255, 255, 0.12)'
        : 'rgba(255, 255, 255, 0.26)';
      ctx.lineWidth = baseThickness * 0.36;
      ctx.stroke();

      ctx.restore();

      // 3. Delicate inner silk sheen thread
      ctx.beginPath();
      traceCurve(topX, sheenY);
      ctx.strokeStyle = isDark
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.0018);
      ctx.globalAlpha = 1;
      ctx.stroke();

      // 4. Deep underside contour edge for crisp layered separation
      ctx.beginPath();
      traceCurve(botX, botY);
      ctx.strokeStyle = isDark
        ? 'rgba(0, 0, 0, 0.62)'
        : 'rgba(9, 9, 11, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 5. Razor-sharp 1.5px specular highlight along upper edge
      ctx.beginPath();
      traceCurve(topX, topY);
      ctx.strokeStyle = isDark
        ? 'rgba(255, 255, 255, 0.42)'
        : 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    const drawTextBackdropScrim = (w: number, h: number, isDark: boolean) => {
      const cx = w * 0.5;
      const cy = h * 0.46;
      const outerRadius = Math.max(w, h) * 0.46;
      const scrim = ctx.createRadialGradient(cx, cy, outerRadius * 0.08, cx, cy, outerRadius);
      if (isDark) {
        scrim.addColorStop(0, 'rgba(5, 5, 7, 0.54)');
        scrim.addColorStop(0.55, 'rgba(5, 5, 7, 0.26)');
        scrim.addColorStop(1, 'rgba(5, 5, 7, 0)');
      } else {
        scrim.addColorStop(0, 'rgba(248, 249, 250, 0.62)');
        scrim.addColorStop(0.55, 'rgba(248, 249, 250, 0.28)');
        scrim.addColorStop(1, 'rgba(248, 249, 250, 0)');
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, w, h);
    };

    const render = (now: number) => {
      if (!isActive) return;

      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const frameScale = dt > 0 ? Math.min(dt * 60, 2.5) : 1;

      const s = settingsRef.current;
      const isDark = s.theme === 'dark';

      if (s.isPlaying) {
        elapsedRef.current += 0.015 * s.speed * frameScale;
      }

      const p = pointerRef.current;
      const lerpAlpha = Math.min(0.065 * frameScale, 0.25);
      p.x += (p.tx - p.x) * lerpAlpha;
      p.y += (p.ty - p.y) * lerpAlpha;

      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = 1;
      ctx.fillStyle = isDark ? '#050507' : '#F8F9FA';
      ctx.fillRect(0, 0, width, height);

      const palette = PALETTES[s.paletteKey] ?? PALETTES.solar;
      for (let i = 0; i < s.ribbonCount; i++) {
        drawRibbon(
          width,
          height,
          elapsedRef.current,
          i,
          s.ribbonCount,
          palette.ribbons[i % palette.ribbons.length],
          p.x,
          p.y,
          isDark,
        );
      }

      drawTextBackdropScrim(width, height, isDark);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      isActive = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none block h-full w-full"
      aria-hidden="true"
    />
  );
}

export function SilkRibbonHeroDemo({
  paletteKey: initialPaletteKey = 'solar',
  theme: initialTheme = 'light',
  speed: initialSpeed = 1,
  ribbonCount: initialRibbonCount = 3,
  isPlaying: initialIsPlaying = true,
}: SilkRibbonHeroDemoProps = {}) {
  const [paletteKey, setPaletteKey] = useState<PaletteId>(initialPaletteKey);
  const [theme, setTheme] = useState<ThemeMode>(initialTheme);
  const [speed, setSpeed] = useState<number>(initialSpeed);
  const [ribbonCount, setRibbonCount] = useState<number>(initialRibbonCount);
  const [isPlaying, setIsPlaying] = useState<boolean>(initialIsPlaying);
  const [panelOpen, setPanelOpen] = useState<boolean>(false);

  const isDark = theme === 'dark';

  // Keyboard shortcuts: Escape closes panel, Space toggles playback outside controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && panelOpen) {
        setPanelOpen(false);
        return;
      }
      if (e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'BUTTON' || tag === 'A' || tag === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen]);

  return (
    <section
      id="top"
      className={`relative flex h-screen min-h-[560px] w-full flex-col overflow-hidden antialiased transition-colors duration-300 ${
        isDark ? 'bg-[#050507] text-[#FAFAFA]' : 'bg-[#F8F9FA] text-[#09090B]'
      }`}
    >
      {/* Full-bleed seamless silk ribbons background canvas */}
      <div className="pointer-events-none absolute inset-0 h-full w-full">
        <SilkRibbonCanvas
          paletteKey={paletteKey}
          theme={theme}
          speed={speed}
          ribbonCount={ribbonCount}
          isPlaying={isPlaying}
        />
      </div>

      {/* Minimalist Top Bar */}
      <header className="relative z-20 mx-auto flex h-20 w-full max-w-7xl shrink-0 items-center justify-between gap-8 px-6 sm:px-10">
        <a
          href="#top"
          className={`shrink-0 whitespace-nowrap text-lg font-bold tracking-[-0.045em] transition-opacity duration-150 hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 ${
            isDark ? 'text-white' : 'text-zinc-950'
          }`}
        >
          Vryleon
        </a>

        <button
          type="button"
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className={`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-xs font-semibold tracking-[-0.01em] backdrop-blur-xl transition-all duration-150 ease-out hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 active:scale-95 ${
            isDark
              ? 'bg-white/10 text-white hover:bg-white/20'
              : 'bg-zinc-950/10 text-zinc-950 hover:bg-zinc-950/15'
          }`}
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark</span>
            </>
          )}
        </button>
      </header>

      {/* Centered Swiss-Editorial Hero */}
      <main className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-20 text-center">
        <div className="mx-auto flex max-w-4xl flex-col items-center">
          <h1
            className={`text-balance text-[clamp(3rem,6.6vw,5.4rem)] font-semibold leading-[1.02] tracking-[-0.045em] ${
              isDark
                ? 'text-white [text-shadow:0_6px_32px_rgba(5,5,7,0.72),0_1px_6px_rgba(5,5,7,0.55)]'
                : 'text-zinc-950 [text-shadow:0_2px_24px_rgba(248,249,250,0.65)]'
            }`}
          >
            Fluid Motion.
            <br />
            Razor Sharp.
          </h1>

          <p
            className={`mt-6 max-w-md text-[clamp(0.95rem,1.4vw,1.1rem)] font-normal leading-relaxed ${
              isDark
                ? 'tracking-[0.005em] text-white/90 [text-shadow:0_2px_18px_rgba(5,5,7,0.78),0_1px_4px_rgba(5,5,7,0.55)]'
                : 'tracking-[-0.005em] text-zinc-950/85 [text-shadow:0_1px_16px_rgba(248,249,250,0.7)]'
            }`}
          >
            Crisp, glossy silk ribbons woven in real time with zero blur and
            seamless cursor choreography.
          </p>
        </div>
      </main>

      {/* Floating Bottom-Right Customize Panel */}
      <div className="fixed right-6 bottom-6 z-30 flex flex-col items-end">
        {panelOpen ? (
          <div
            id="customize-panel"
            role="dialog"
            aria-label="Customize silk ribbons"
            className={`w-[280px] rounded-3xl p-5 backdrop-blur-2xl transition-all duration-150 ${
              isDark
                ? 'bg-zinc-950/80 text-white shadow-[0_24px_60px_rgba(0,0,0,0.5)]'
                : 'bg-white/85 text-zinc-950 shadow-[0_24px_60px_rgba(9,9,11,0.14)]'
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <span
                className={`text-xs font-semibold tracking-[-0.01em] ${
                  isDark ? 'text-white/85' : 'text-zinc-950/80'
                }`}
              >
                Customize
              </span>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close customize panel"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                  isDark
                    ? 'text-white/70 hover:bg-white/10 hover:text-white'
                    : 'text-zinc-950/70 hover:bg-zinc-950/10 hover:text-zinc-950'
                }`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 4 Curated Palette Presets */}
            <div className="mb-4">
              <p
                className={`mb-2 text-[11px] font-medium ${
                  isDark ? 'text-white/60' : 'text-zinc-950/60'
                }`}
              >
                Palette
              </p>
              <div className="grid grid-cols-2 gap-2">
                {PALETTE_LIST.map((pal) => {
                  const active = pal.id === paletteKey;
                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => setPaletteKey(pal.id)}
                      aria-pressed={active}
                      className={`flex min-h-[54px] cursor-pointer flex-col items-start justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                        active
                          ? isDark
                            ? 'bg-white/20 text-white'
                            : 'bg-zinc-950/15 text-zinc-950'
                          : isDark
                            ? 'bg-white/5 text-white/80 hover:bg-white/10'
                            : 'bg-zinc-950/5 text-zinc-950/80 hover:bg-zinc-950/10'
                      }`}
                    >
                      <span className="flex items-center gap-1" aria-hidden="true">
                        {pal.swatchClasses.map((bgClass) => (
                          <span
                            key={bgClass}
                            className={`h-2.5 w-2.5 rounded-full ${bgClass}`}
                          />
                        ))}
                      </span>
                      <span className="w-full truncate text-[11px] font-medium">
                        {pal.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Segmented Control */}
            <div className="mb-4">
              <p
                className={`mb-2 text-[11px] font-medium ${
                  isDark ? 'text-white/60' : 'text-zinc-950/60'
                }`}
              >
                Theme
              </p>
              <div
                className={`grid grid-cols-2 gap-1 rounded-2xl p-1 ${
                  isDark ? 'bg-white/5' : 'bg-zinc-950/5'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={!isDark}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[11px] font-medium transition-colors duration-150 ${
                    !isDark
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-pressed={isDark}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[11px] font-medium transition-colors duration-150 ${
                    isDark
                      ? 'bg-white/20 text-white shadow-sm'
                      : 'text-zinc-950/70 hover:text-zinc-950'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            {/* Speed Slider */}
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <label
                  htmlFor="vryleon-speed-control"
                  className={`font-medium ${
                    isDark ? 'text-white/60' : 'text-zinc-950/60'
                  }`}
                >
                  Speed
                </label>
                <span
                  className={`font-mono tabular-nums ${
                    isDark ? 'text-white' : 'text-zinc-950'
                  }`}
                >
                  {speed.toFixed(1)}x
                </span>
              </div>
              <input
                id="vryleon-speed-control"
                type="range"
                min="0.2"
                max="2.5"
                step="0.1"
                value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                className={`h-1.5 w-full cursor-pointer appearance-none rounded-full ${
                  isDark
                    ? 'bg-white/20 accent-white'
                    : 'bg-zinc-950/15 accent-zinc-950'
                }`}
              />
            </div>

            {/* Ribbon Count Slider */}
            <div className="mb-5">
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <label
                  htmlFor="vryleon-ribbon-control"
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    isDark ? 'text-white/60' : 'text-zinc-950/60'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Ribbons
                </label>
                <span
                  className={`font-mono tabular-nums ${
                    isDark ? 'text-white' : 'text-zinc-950'
                  }`}
                >
                  {ribbonCount}
                </span>
              </div>
              <input
                id="vryleon-ribbon-control"
                type="range"
                min="3"
                max="6"
                step="1"
                value={ribbonCount}
                onChange={(e) => setRibbonCount(parseInt(e.target.value, 10))}
                className={`h-1.5 w-full cursor-pointer appearance-none rounded-full ${
                  isDark
                    ? 'bg-white/20 accent-white'
                    : 'bg-zinc-950/15 accent-zinc-950'
                }`}
              />
            </div>

            {/* Play / Pause Toggle */}
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 active:scale-[0.98] ${
                isDark
                  ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                  : 'bg-zinc-950 text-white hover:bg-zinc-800'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause Motion</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play Motion</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            aria-expanded={false}
            aria-controls="customize-panel"
            className={`inline-flex h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-5 text-xs font-semibold backdrop-blur-xl transition-transform duration-150 ease-out hover:scale-[1.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 active:scale-95 ${
              isDark
                ? 'bg-zinc-950/75 text-white shadow-[0_18px_45px_rgba(0,0,0,0.48)]'
                : 'bg-white/85 text-zinc-950 shadow-[0_18px_45px_rgba(9,9,11,0.16)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Customize</span>
          </button>
        )}
      </div>
    </section>
  );
}

export default SilkRibbonHeroDemo;
