"use client";

import { type CSSProperties, useId, useRef, useState } from "react";

export type FeatureGridArt = "bars" | "ring" | "wave" | "stack";

export type FeatureGridItem = {
  title: string;
  description: string;
  href?: string;
  art: FeatureGridArt;
};

export type FeatureGridProps = {
  /** Exactly four cards, read left to right, top to bottom. */
  items: [FeatureGridItem, FeatureGridItem, FeatureGridItem, FeatureGridItem];
  linkLabel?: string;
  /** Accessible name for the group. */
  label?: string;
  accent?: string;
  height?: number;
  className?: string;
};

/**
 * A 2×2 grid of cards. The active card (hover, focus or click) grows inside its
 * column, the rest blur back, and its description and link slide in while its
 * illustration plays. Under 520px wide the open card covers the whole grid.
 *
 * Self-contained: React and one scoped <style>. Colours come from the shadcn /
 * Tailwind theme variables, with built-in light and `.dark` fallbacks.
 */
export function FeatureGrid({
  items,
  linkLabel = "Learn more",
  label = "Features",
  accent = "#5170ff",
  height = 470,
  className,
}: FeatureGridProps) {
  const id = useId().replace(/:/g, "");
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const active = pinned ?? hovered;

  // Cards 0 and 2 share the left column, 1 and 3 the right one.
  const grow = (i: number) => {
    if (active === null) return 1;
    if (i === active) return 1.6;
    return i % 2 === active % 2 ? 0.4 : 1;
  };

  const onKeyDown = (i: number) => (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setPinned(null);
      return;
    }
    const next: Record<string, number> = {
      ArrowDown: (i + 2) % 4,
      ArrowLeft: (i + 3) % 4,
      ArrowRight: (i + 1) % 4,
      ArrowUp: (i + 2) % 4,
    };
    if (e.key in next) {
      e.preventDefault();
      buttons.current[next[e.key]]?.focus();
    }
  };

  const card = (i: number) => {
    const item = items[i];
    const open = active === i;
    const panel = `fxg-${id}-${i}`;
    return (
      <div
        className="fxg-card"
        data-dim={active !== null && !open}
        data-index={i}
        data-open={open}
        key={item.title}
        // On the card, not the button, so tabbing to the link keeps it open.
        onBlur={(e) =>
          !e.currentTarget.contains(e.relatedTarget) &&
          setHovered((h) => (h === i ? null : h))
        }
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(i)}
        style={{ "--g": grow(i) } as CSSProperties}
      >
        <div className="fxg-head">
          <button
            aria-controls={panel}
            aria-expanded={open}
            className="fxg-title"
            onClick={() => setPinned((p) => (p === i ? null : i))}
            onFocus={(e) => {
              if (!e.target.matches(":focus-visible")) return;
              setPinned(null);
              setHovered(i);
            }}
            onKeyDown={onKeyDown(i)}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
          >
            {item.title}
          </button>
          <span aria-hidden className="fxg-plus">
            <svg height="10" viewBox="0 0 10 10" width="10">
              <path
                d="M5 1v8M1 5h8"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.5"
              />
            </svg>
          </span>
        </div>
        <div className="fxg-art">
          {/* Remounted on open so the animation replays every time. */}
          <Art key={open ? "play" : "rest"} kind={item.art} play={open} />
        </div>
        <div aria-hidden={!open} className="fxg-more" id={panel}>
          <div>
            <p className="fxg-copy">{item.description}</p>
            {item.href && (
              <a className="fxg-link" href={item.href} tabIndex={open ? 0 : -1}>
                {linkLabel} <span aria-hidden>→</span>
              </a>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      aria-label={label}
      className={`fxg${className ? ` ${className}` : ""}`}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(null)}
      role="group"
      style={{ "--fxg-accent": accent, height } as CSSProperties}
    >
      <style>{css}</style>
      <div className="fxg-cols">
        <div className="fxg-col">
          {card(0)}
          {card(2)}
        </div>
        <div className="fxg-col">
          {card(1)}
          {card(3)}
        </div>
      </div>
    </div>
  );
}

function Art({ kind, play }: { kind: FeatureGridArt; play: boolean }) {
  return (
    <svg
      aria-hidden
      className={play ? "fxg-play" : undefined}
      viewBox="0 0 160 100"
    >
      {kind === "bars" && (
        <>
          <path className="fxg-stroke" d="M20 88h120" />
          {[
            [34, 58],
            [62, 40],
            [90, 26],
          ].map(([x, y], n) => (
            <rect
              className={`fxg-soft fxg-stroke a-grow d${n}`}
              height={88 - y}
              key={x}
              rx="4"
              width="20"
              x={x}
              y={y}
            />
          ))}
          <rect
            className="fxg-fill-accent a-grow d3"
            height="74"
            rx="4"
            width="20"
            x="118"
            y="14"
          />
          <circle className="fxg-dot a-pop d4" cx="128" cy="8" r="4" />
        </>
      )}
      {kind === "ring" && (
        <>
          <circle className="fxg-track" cx="80" cy="50" r="34" />
          <circle
            className="fxg-arc a-draw"
            cx="80"
            cy="50"
            pathLength={100}
            r="34"
            strokeDasharray="72 100"
            transform="rotate(-90 80 50)"
          />
          <path
            className="fxg-check a-tick d3"
            d="m68 50 8 8 16-16"
            pathLength={1}
            strokeDasharray="1"
          />
        </>
      )}
      {kind === "wave" && (
        <>
          <path className="fxg-grid" d="M16 30h128M16 56h128M16 82h128" />
          <path
            className="fxg-line a-draw-path"
            d="M16 74C34 74 38 46 56 50s26 24 44 10 22-38 44-40"
            pathLength={1}
            strokeDasharray="1"
          />
          <circle className="fxg-dot a-pop d4" cx="144" cy="20" r="4.5" />
        </>
      )}
      {kind === "stack" && (
        <>
          {[0, 1, 2].map((n) => (
            <rect
              className={`${n === 2 ? "fxg-card-top" : "fxg-soft fxg-stroke"} a-rise d${n}`}
              height="30"
              key={n}
              rx="7"
              width={96 - (2 - n) * 12}
              x={80 - (96 - (2 - n) * 12) / 2}
              y={56 - n * 18}
            />
          ))}
          <rect
            className="fxg-pill a-pop d3"
            height="4"
            rx="2"
            width="34"
            x="46"
            y="33"
          />
        </>
      )}
    </svg>
  );
}

const ease = "cubic-bezier(.2,.8,.2,1)";

const css = `
.fxg{--fxg-ink:var(--color-card-foreground,#242629);--fxg-muted:var(--color-muted-foreground,#66686b);
  --fxg-line:var(--color-border,#dcdfe6);--fxg-surface:var(--color-card,#fff);
  --fxg-soft:color-mix(in srgb,var(--fxg-ink) 8%,var(--fxg-surface));
  position:relative;width:100%;container-type:size;color:var(--fxg-ink);font:inherit}
:where(.dark) .fxg{--fxg-ink:var(--color-card-foreground,#f1f2f4);--fxg-muted:var(--color-muted-foreground,#9a9ca3);
  --fxg-line:var(--color-border,#2c2f36);--fxg-surface:var(--color-card,#17181b)}
.fxg-cols{position:absolute;inset:6px;display:flex;gap:16px}
.fxg-col{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:16px}
.fxg-card{position:relative;flex:var(--g,1) 1 0px;min-height:0;display:flex;flex-direction:column;padding:20px 22px;
  border-radius:16px;background:var(--fxg-surface);border:1px solid var(--fxg-line);overflow:hidden;
  box-shadow:0 1px 2px rgb(0 0 0/.04),0 8px 24px rgb(0 0 0/.06);
  transition:flex-grow 420ms ${ease},filter 260ms ease,opacity 260ms ease}
.fxg-card[data-dim="true"]{filter:blur(5px);opacity:.55}
.fxg-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.fxg-title{all:unset;cursor:pointer;min-width:0;font-size:16px;line-height:1.3;font-weight:600;letter-spacing:-.01em;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:font-size 260ms ease}
.fxg-title::after{content:"";position:absolute;inset:0;border-radius:16px}
.fxg-title:focus-visible::after{outline:2px solid color-mix(in srgb,var(--fxg-accent) 45%,transparent);outline-offset:-2px}
.fxg-card[data-open="true"] .fxg-title{font-size:18px}
.fxg-plus{flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:999px;border:1px solid var(--fxg-line);
  color:var(--fxg-muted);transition:transform 260ms ${ease},color 160ms ease}
.fxg-card[data-open="true"] .fxg-plus{transform:rotate(45deg);color:var(--fxg-accent)}
.fxg-art{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;padding:10px 0 4px}
.fxg-art svg{width:100%;height:100%;max-width:280px;max-height:160px;overflow:visible}
.fxg-more{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows 360ms ${ease},opacity 260ms ease}
.fxg-card[data-open="true"] .fxg-more{grid-template-rows:1fr;opacity:1;transition-delay:80ms}
.fxg-more>div{overflow:hidden;min-height:0}
.fxg-copy{margin:0;padding-top:6px;font-size:14px;line-height:1.5;color:var(--fxg-muted);
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.fxg-link{position:relative;z-index:1;display:inline-flex;gap:6px;margin-top:10px;font-size:14px;font-weight:500;
  color:inherit;text-decoration:none}
.fxg-link:hover{color:var(--fxg-accent)}
.fxg-link span{transition:transform 160ms ease}
.fxg-link:hover span{transform:translateX(2px)}
@container (max-width:520px){
  .fxg-cols{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:12px}
  .fxg-col{display:contents}
  .fxg-card{padding:14px}
  .fxg-card[data-index="0"]{grid-area:1/1}.fxg-card[data-index="1"]{grid-area:1/2}
  .fxg-card[data-index="2"]{grid-area:2/1}.fxg-card[data-index="3"]{grid-area:2/2}
  .fxg-card[data-open="true"]{grid-area:auto;position:absolute;inset:0;z-index:5;padding:20px;animation:fxg-open 240ms ${ease} both}
  .fxg-card[data-dim="true"]{filter:blur(2px);pointer-events:none}
  .fxg-title{font-size:14px;white-space:normal}
  .fxg-copy{-webkit-line-clamp:3}
}
/* illustration */
.fxg-stroke{fill:none;stroke:var(--fxg-ink);stroke-opacity:.8;stroke-width:1.1;stroke-linecap:round;stroke-linejoin:round}
.fxg-soft{fill:var(--fxg-soft)}
.fxg-fill-accent{fill:var(--fxg-accent)}
.fxg-dot{fill:var(--fxg-surface);stroke:var(--fxg-accent);stroke-width:2}
.fxg-track{fill:none;stroke:var(--fxg-soft);stroke-width:9}
.fxg-arc{fill:none;stroke:var(--fxg-accent);stroke-width:9;stroke-linecap:round}
.fxg-check{fill:none;stroke:var(--fxg-ink);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.fxg-grid{fill:none;stroke:var(--fxg-line);stroke-dasharray:3 4}
.fxg-line{fill:none;stroke:var(--fxg-accent);stroke-width:2.2;stroke-linecap:round}
.fxg-card-top{fill:var(--fxg-surface);stroke:var(--fxg-accent);stroke-width:1.4}
.fxg-pill{fill:var(--fxg-accent);opacity:.8}
.fxg-play .a-grow{animation:fxg-grow 620ms ${ease} both;transform-box:fill-box;transform-origin:bottom}
.fxg-play .a-pop{animation:fxg-pop 360ms ${ease} both;transform-box:fill-box;transform-origin:center}
.fxg-play .a-rise{animation:fxg-rise 460ms ${ease} both}
.fxg-play .a-draw{animation:fxg-arc 900ms ${ease} both}
.fxg-play .a-draw-path,.fxg-play .a-tick{animation:fxg-path 800ms ease-out both}
.fxg-play .d1{animation-delay:120ms}.fxg-play .d2{animation-delay:240ms}
.fxg-play .d3{animation-delay:380ms}.fxg-play .d4{animation-delay:640ms}
@keyframes fxg-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes fxg-pop{0%{transform:scale(0);opacity:0}70%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}
@keyframes fxg-rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes fxg-arc{from{stroke-dasharray:0 100}to{stroke-dasharray:72 100}}
@keyframes fxg-path{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes fxg-open{from{transform:scale(.94);opacity:.7}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.fxg *{transition:none!important;animation:none!important}}
`;

const DEMO_FEATURES: [FeatureGridItem, FeatureGridItem, FeatureGridItem, FeatureGridItem] = [
  { title: "Adaptive Layout", description: "Fluid grid primitives built for any viewport.", art: "bars" },
  { title: "Zero Lock-In", description: "Copy standalone React + Tailwind code directly.", art: "ring" },
  { title: "Spring Motion", description: "Hardware-accelerated physics out of the box.", art: "wave" },
  { title: "Composable Stack", description: "Clean TypeScript APIs with dark mode support.", art: "stack" },
];

export default function FeatureGridPreview(props: Partial<FeatureGridProps>) {
  return <FeatureGrid items={props.items ?? DEMO_FEATURES} {...props} />;
}
