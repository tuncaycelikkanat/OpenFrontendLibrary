"use client";

import * as React from "react";
import { useEffect, useRef } from "react";

export interface GridItem {
  title: string;
  subtitle?: string;
  imageUrl: string | { src: string; srcSet?: string; alt?: string };
}

export interface InfiniteGridProps {
  items?: GridItem[];
  columns?: number;
  cardWidth?: number;
  radius?: number;
  gap?: number;
  background?: string;
  textColor?: string;
  mutedColor?: string;
  titleFont?: React.CSSProperties;
  subtitleFont?: React.CSSProperties;
  blobs?: boolean;
  onItemClick?: (item: GridItem) => void;
  style?: React.CSSProperties;
  className?: string;
}

const DEFAULT_ITEMS: GridItem[] = [
  {
    title: "Shadow Play",
    imageUrl: {
      src: "/assets/1b73f3b4623f65c790726e1d66b5e1720aac9b129c7029b2563a9f3aa9c56607.jpg",
    },
    subtitle: "Where light meets identity",
  },
  {
    title: "Bold Presence",
    imageUrl: {
      src: "/assets/ecfa9db0e763195e7daa7cac99bf28f0d7339e2b1fe45a989965717af337f0a0.jpg",
    },
    subtitle: "Confidence in every frame",
  },
  {
    title: "Into the Shadows",
    imageUrl: {
      src: "/assets/7b8b2a8c6f70e0b6ad9546869ecfa144e781c91a67bb9c9b355a396f62b478fe.jpg",
    },
    subtitle: "Where darkness meets light",
  },
  {
    title: "Neon Profile",
    imageUrl: {
      src: "/assets/b85abe47e4d77d56a21c32615ae8ba555064e770585762a6bf3c0a4f8fb402d1.jpg",
    },
    subtitle: "Lost in magenta",
  },
  {
    title: "G-04 Brass gramophone",
    imageUrl: {
      src: "/assets/a1dd4b98703b93bbeee952be7c4018948fb858cfceaac6b1a3ec25297932302a.jpg",
    },
    subtitle: "$1,800.00",
  },
  {
    title: "Golden Hour",
    imageUrl: {
      src: "/assets/68f3b28dd6c34fecdbfaf29d937f0abb069eb43034042fde503225acc17307d2.jpg",
    },
    subtitle: "Fading city lights",
  },
  {
    title: "Red Silence",
    imageUrl: {
      src: "/assets/3e34bd9a3c05a8faed0d4e61d73dfad6ad60515a5cd522ff285562d636066249.jpg",
    },
    subtitle: "Motion in shadows",
  },
  {
    title: "Amber Eclipse",
    imageUrl: {
      src: "/assets/ab85180689b4fc78515609672da4dc89d004115a2f75b4b067c46f151a1449fc.jpg",
    },
    subtitle: "Profile in gold",
  },
];

function srcOf(v: GridItem["imageUrl"]): string | null {
  if (!v) return null;
  if (typeof v === "string") return v;
  if (typeof v.src === "string" && v.src) return v.src;
  return null;
}

function loadFamily(doc: Document, family: unknown) {
  const fam = String(family ?? "")
    .split(",")[0]
    .trim()
    .replace(/["']/g, "");
  if (
    !fam ||
    /^(ui-|system-ui|-apple-system|sans-serif|serif|monospace)/i.test(fam) ||
    !doc.head
  ) {
    return;
  }
  const id = `gf-${fam.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  if (doc.getElementById(id)) return;
  const link = doc.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css?family=${encodeURIComponent(fam)}:100,200,300,400,500,600,700,800,900&display=swap`;
  doc.head.appendChild(link);
}

const FRICTION = 0.95;
const DRAG_GAIN = 0.85;
const WHEEL_GAIN = 0.45;
const CLICK_SLOP = 6;
const MAX_SKEW = 3;
const HOVER_SCALE = 1.05;
const HOVER_TAU = 0.12;

const css = `
.ig-root { position: relative; width: 100%; height: 100%; overflow: hidden; }
.ig-pane { position: relative; width: 100%; height: 100%; overflow: hidden; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; outline: none; }
.ig-pane:active { cursor: grabbing; }
.ig-blob { position: absolute; border-radius: 50%; pointer-events: none; }
.ig-b1 { animation: ig-f1 22s ease-in-out infinite alternate; }
.ig-b2 { animation: ig-f2 26s ease-in-out infinite alternate; }
.ig-b3 { animation: ig-f3 18s ease-in-out infinite alternate; }
@keyframes ig-f1 { 0%,100% { transform: translate(0,0) scale(1) } 33% { transform: translate(8%,-6%) scale(1.15) } 66% { transform: translate(-6%,8%) scale(.9) } }
@keyframes ig-f2 { 0%,100% { transform: translate(0,0) scale(1) } 33% { transform: translate(-10%,8%) scale(1.2) } 66% { transform: translate(7%,-5%) scale(.85) } }
@keyframes ig-f3 { 0%,100% { transform: translate(0,0) scale(1) } 50% { transform: translate(5%,6%) scale(1.1) } }
@media (prefers-reduced-motion: reduce) { .ig-blob { animation: none } }
`;

export function InfiniteGrid(props: InfiniteGridProps) {
  const {
    items = DEFAULT_ITEMS,
    columns = 4,
    cardWidth = 150,
    radius = 16,
    gap = 24,
    background = "#000000",
    textColor = "#FFFFFFC7",
    mutedColor = "#FFFFFF",
    titleFont,
    subtitleFont = {
      textAlign: "center",
      fontFamily: "Inter",
      fontSize: "6px",
      fontWeight: 400,
      lineHeight: "1.25em",
      letterSpacing: "0em",
    },
    blobs = false,
    onItemClick,
    style,
    className,
  } = props;

  const list = items && items.length ? items : DEFAULT_ITEMS;
  const cols = Math.max(1, Math.round(columns));

  const paneRef = useRef<HTMLDivElement>(null);
  const matrixRef = useRef<HTMLDivElement>(null);
  const blockRef = useRef<HTMLDivElement>(null);

  const pos = useRef({ x: 0, y: 0 });
  const target = useRef({ x: 0, y: 0 });
  const vel = useRef({ x: 0, y: 0 });
  const block = useRef({ w: 0, h: 0 });
  const dragging = useRef(false);
  const dragFrom = useRef({ x: 0, y: 0 });
  const dragFromTarget = useRef({ x: 0, y: 0 });
  const last = useRef({ x: 0, y: 0, t: 0 });
  const moved = useRef(0);
  const placed = useRef(false);
  const hoverImg = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const doc = paneRef.current?.ownerDocument;
    if (!doc) return;
    loadFamily(doc, titleFont?.fontFamily);
    loadFamily(doc, subtitleFont?.fontFamily);
  }, [titleFont?.fontFamily, subtitleFont?.fontFamily]);

  useEffect(() => {
    const pane = paneRef.current;
    const tile = blockRef.current;
    if (!pane || !tile) return;
    placed.current = false;
    const measure = () => {
      const w = tile.offsetWidth;
      const h = tile.offsetHeight;
      const cw = pane.clientWidth;
      const ch = pane.clientHeight;
      if (!w || !h || !cw || !ch) return;
      block.current = { w, h };
      if (!placed.current) {
        const x = -w + (cw - w) / 2;
        const y = -h + (ch - h) / 2;
        pos.current = { x, y };
        target.current = { x, y };
        placed.current = true;
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(pane);
    ro.observe(tile);
    return () => ro.disconnect();
  }, [cols, cardWidth, gap, list.length]);

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    let raf = 0;
    let visible = true;
    let lastTransform = "";
    let wasGliding = false;
    let lastTime = performance.now();
    const zoomed = new Map<HTMLImageElement, number>();

    const frame = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const { w, h } = block.current;
      const p = pos.current;
      const t = target.current;
      const v = vel.current;

      if (!dragging.current && (Math.abs(v.x) > 0.01 || Math.abs(v.y) > 0.01)) {
        v.x *= FRICTION;
        v.y *= FRICTION;
        t.x += v.x;
        t.y += v.y;
      }
      const k = dragging.current ? 0.16 : 0.09;
      p.x += (t.x - p.x) * k;
      p.y += (t.y - p.y) * k;

      const moving =
        dragging.current ||
        Math.abs(v.x) > 0.05 ||
        Math.abs(v.y) > 0.05 ||
        Math.abs(t.x - p.x) > 0.1 ||
        Math.abs(t.y - p.y) > 0.1;
      if (!moving) {
        p.x = t.x;
        p.y = t.y;
      }

      const gliding = dragging.current ? moved.current >= CLICK_SLOP : moving;
      if (gliding !== wasGliding) {
        if (gliding) hoverImg.current = null;
        wasGliding = gliding;
      }

      const hov = hoverImg.current;
      if (hov && !zoomed.has(hov)) zoomed.set(hov, 1);
      const ease = 1 - Math.exp(-dt / HOVER_TAU);
      zoomed.forEach((s, img) => {
        const goal = img === hov ? HOVER_SCALE : 1;
        let n = s + (goal - s) * ease;
        if (Math.abs(goal - n) < 0.0005) n = goal;
        if (n === 1 && goal === 1) {
          img.style.transform = "";
          zoomed.delete(img);
        } else if (n !== s) {
          img.style.transform = `scale(${n.toFixed(4)})`;
          zoomed.set(img, n);
        }
      });

      if (w > 0 && h > 0) {
        const shift = (dx: number, dy: number) => {
          p.x += dx;
          p.y += dy;
          t.x += dx;
          t.y += dy;
          dragFromTarget.current.x += dx;
          dragFromTarget.current.y += dy;
        };
        while (p.x < -w * 1.75) shift(w, 0);
        while (p.x > -w * 0.25) shift(-w, 0);
        while (p.y < -h * 1.75) shift(0, h);
        while (p.y > -h * 0.25) shift(0, -h);
      }

      let tf: string;
      if (moving) {
        const skewX = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, v.x * 0.08));
        const skewY = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, v.y * 0.08));
        tf = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) skew(${skewX.toFixed(2)}deg, ${skewY.toFixed(2)}deg)`;
      } else {
        tf = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
      }
      if (matrixRef.current && tf !== lastTransform) {
        matrixRef.current.style.transform = tf;
        lastTransform = tf;
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(pane);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dx = -e.deltaX * WHEEL_GAIN;
      const dy = -e.deltaY * WHEEL_GAIN;
      vel.current.x = vel.current.x * 0.3 + dx * 0.7;
      vel.current.y = vel.current.y * 0.3 + dy * 0.7;
      target.current.x += dx;
      target.current.y += dy;
    };
    pane.addEventListener("wheel", onWheel, { passive: false });
    return () => pane.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging.current = true;
    moved.current = 0;
    dragFrom.current = { x: e.clientX, y: e.clientY };
    dragFromTarget.current = { ...target.current };
    last.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    vel.current = { x: 0, y: 0 };
    paneRef.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) {
      if (e.pointerType !== "touch") {
        const card = (e.target as Element).closest?.(".ig-card");
        hoverImg.current = card ? card.querySelector("img") : null;
      }
      return;
    }
    const now = performance.now();
    const dt = Math.max(now - last.current.t, 1);
    moved.current += Math.hypot(
      e.clientX - last.current.x,
      e.clientY - last.current.y
    );
    vel.current = {
      x: vel.current.x * 0.25 + ((e.clientX - last.current.x) / dt) * 12 * 0.75,
      y: vel.current.y * 0.25 + ((e.clientY - last.current.y) / dt) * 12 * 0.75,
    };
    last.current = { x: e.clientX, y: e.clientY, t: now };
    target.current.x =
      dragFromTarget.current.x + (e.clientX - dragFrom.current.x) * DRAG_GAIN;
    target.current.y =
      dragFromTarget.current.y + (e.clientY - dragFrom.current.y) * DRAG_GAIN;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    dragging.current = false;
    const pane = paneRef.current;
    if (pane && pane.hasPointerCapture(e.pointerId)) {
      pane.releasePointerCapture(e.pointerId);
    }
  };

  const matrix = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const monoStack =
    'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
  const blobTint = `color-mix(in srgb, ${textColor} 8%, ${background})`;

  return (
    <div
      className={`ig-root ${className ?? ""}`}
      style={{ minHeight: 420, ...style, background }}
    >
      <style>{css}</style>
      <div
        ref={paneRef}
        className="ig-pane"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => (hoverImg.current = null)}
      >
        {blobs && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              overflow: "hidden",
              pointerEvents: "none",
              opacity: 0.4,
            }}
          >
            <div
              className="ig-blob ig-b1"
              style={{
                top: "25%",
                left: "20%",
                width: "45%",
                aspectRatio: "1",
                background: blobTint,
                filter: "blur(90px)",
              }}
            />
            <div
              className="ig-blob ig-b2"
              style={{
                top: "66%",
                right: "25%",
                width: "50%",
                aspectRatio: "1",
                background: blobTint,
                filter: "blur(100px)",
              }}
            />
            <div
              className="ig-blob ig-b3"
              style={{
                top: "-25%",
                right: "33%",
                width: "40%",
                aspectRatio: "1",
                background: blobTint,
                filter: "blur(85px)",
              }}
            />
          </div>
        )}

        <div
          ref={matrixRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            display: "grid",
            gridTemplateColumns: "repeat(3, max-content)",
            width: "max-content",
            transformOrigin: "50% 50%",
          }}
        >
          {matrix.map((id) => (
            <div
              key={id}
              ref={id === 4 ? blockRef : null}
              aria-hidden={id === 4 ? undefined : true}
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${cols}, ${cardWidth}px)`,
                alignItems: "start",
                gap,
                padding: gap / 2,
              }}
            >
              {list.map((item, i) => (
                <div
                  key={i}
                  className="ig-card"
                  onClick={() => {
                    if (moved.current < CLICK_SLOP) onItemClick?.(item);
                  }}
                  style={{
                    width: cardWidth,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 14,
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      aspectRatio: "1 / 1",
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {srcOf(item.imageUrl) && (
                      <img
                        src={srcOf(item.imageUrl)!}
                        alt={item.title}
                        draggable={false}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "100%",
                          width: "auto",
                          height: "auto",
                          objectFit: "contain",
                          borderRadius: radius,
                          pointerEvents: "none",
                        }}
                      />
                    )}
                  </div>
                  <div
                    style={{
                      width: "100%",
                      textAlign: "center",
                      fontFamily: monoStack,
                      fontSize: 12,
                      lineHeight: 1.25,
                      textTransform: "uppercase",
                      pointerEvents: "none",
                    }}
                  >
                    <div
                      style={{
                        color: textColor,
                        fontWeight: 500,
                        letterSpacing: "-0.01em",
                        ...(titleFont || {}),
                      }}
                    >
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div
                        style={{
                          color: mutedColor,
                          marginTop: 2,
                          fontWeight: 400,
                          ...(subtitleFont || {}),
                        }}
                      >
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export const Component = InfiniteGrid;
export default InfiniteGrid;