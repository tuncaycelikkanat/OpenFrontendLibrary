"use client";

import * as React from "react";

export interface DonutDatum {
  name: string;
  value: number;
  /** Pins a color to this slice, e.g. "var(--color-chart-2)". */
  color?: string;
}

export interface DonutTotalProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  subtitle?: string;
  /** In any order. The component sorts and groups them. */
  data?: DonutDatum[];
  /** Most slices to draw, from 2 to 5. The smallest ones become one "Other" slice. */
  maxSlices?: number;
  otherLabel?: string;
  /** Text under the total in the middle. */
  totalLabel?: string;
  format?: Intl.NumberFormatOptions;
  /** Color of the largest slice. */
  accent?: string;
  /** `ink` keeps the card dark in both themes by scoping the `dark` class to it. */
  tone?: "card" | "ink";
  locale?: string;
}

const sampleData: DonutDatum[] = [
  { name: "Online store", value: 5420 },
  { name: "Marketplace", value: 3180 },
  { name: "Pop-up shop", value: 1960 },
  { name: "Wholesale", value: 1240 },
  { name: "Gift cards", value: 460 },
  { name: "Workshops", value: 220 },
];

const USD: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
};

/** Steps of the text color after the accent. Checked for contrast between neighbors in both themes. */
const INK_STEPS = [1, 0.76, 0.53, 0.3];

const EASE = "cubic-bezier(.22,1,.36,1)";
const CENTER = 120;
const OUTER = 108;
const INNER = 74;
const LIFT = 7;

const cx = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(" ");

const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Eases a number from `initial`, then toward its target whenever the target changes. */
function useTween(target: number, duration: number, initial = target) {
  const [value, setValue] = React.useState(initial);
  const current = React.useRef(initial);
  React.useEffect(() => {
    const from = current.current;
    if (from === target) return;
    if (prefersReducedMotion()) {
      current.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      current.current = t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 4);
      setValue(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

const at = (radius: number, angle: number) =>
  // Rounded, so the server and the browser print the same path.
  `${(CENTER + radius * Math.sin(angle)).toFixed(2)} ${(CENTER - radius * Math.cos(angle)).toFixed(2)}`;

/**
 * Ring segment with soft corners: the shape is drawn `corner` smaller on every
 * side and a round stroke of twice that width fills it back up.
 */
function segment(start: number, end: number) {
  const gap = 3;
  const room = ((end - start) * INNER - gap) / 2;
  const corner = Math.max(0.5, Math.min(6, room - 0.25));
  const outer = OUTER - corner;
  const inner = INNER + corner;
  const inset = (radius: number) => Math.min((end - start) / 2 - 0.001, (gap / 2 + corner) / radius);
  const [a0, a1] = [start + inset(outer), end - inset(outer)];
  const [b0, b1] = [start + inset(inner), end - inset(inner)];
  return {
    corner,
    path:
      `M${at(outer, a0)}A${outer} ${outer} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${at(outer, a1)}` +
      `L${at(inner, b1)}A${inner} ${inner} 0 ${b1 - b0 > Math.PI ? 1 : 0} 0 ${at(inner, b0)}Z`,
  };
}

interface Slice extends DonutDatum {
  share: number;
  opacity: number;
  includes?: string[];
}

function toSlices(data: DonutDatum[], maxSlices: number, otherLabel: string, accent: string): Slice[] {
  const limit = Math.min(5, Math.max(2, Math.floor(maxSlices)));
  const sorted = data.filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, d) => sum + d.value, 0);
  const tail = sorted.length > limit ? sorted.slice(limit - 1) : [];
  const shown: Array<DonutDatum & { includes?: string[] }> = tail.length
    ? [
        ...sorted.slice(0, limit - 1),
        {
          name: otherLabel,
          value: tail.reduce((sum, d) => sum + d.value, 0),
          includes: tail.map((d) => d.name),
        },
      ]
    : sorted;
  return shown.map((d, i) => {
    const isLast = i === shown.length - 1 && i > 0;
    return {
      ...d,
      share: d.value / total,
      color: d.color ?? (i === 0 ? accent : "currentColor"),
      // The last slice always takes the quietest step.
      opacity: d.color || i === 0 ? 1 : INK_STEPS[isLast ? INK_STEPS.length - 1 : i - 1],
    };
  });
}

export function DonutTotal({
  title = "Revenue by channel",
  subtitle = "June 2026",
  data = sampleData,
  maxSlices = 5,
  otherLabel = "Other",
  totalLabel = "Total",
  format = USD,
  accent = "#FFB23E",
  tone = "card",
  locale = "en-US",
  className,
  style,
  ...rest
}: DonutTotalProps) {
  const headingId = React.useId();
  const slices = toSlices(data, maxSlices, otherLabel, accent);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  const [preview, setPreview] = React.useState<number | null>(null);
  const [pinned, setPinned] = React.useState<number | null>(null);
  const inRange = (i: number | null) => (i !== null && i < slices.length ? i : null);
  const active = inRange(preview) ?? inRange(pinned);
  const current = active === null ? null : slices[active];

  const sweep = useTween(1, 1200, 0);
  const middle = useTween(current ? current.value : total, 420);
  const ringRefs = React.useRef<Array<SVGElement | null>>([]);
  const rowRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const print = (value: number) => new Intl.NumberFormat(locale, format).format(value);
  const percent = (share: number) => (share > 0 && share < 0.01 ? "<1%" : `${Math.round(share * 100)}%`);
  const describe = (s: Slice) =>
    `${s.name}: ${print(s.value)}, ${percent(s.share)}${s.includes ? `, includes ${s.includes.join(", ")}` : ""}`;

  // The longest number decides the size, so the text never jumps or touches the ring.
  const longest = Math.max(print(total).length, ...slices.map((s) => print(s.value).length));
  const numberSize = Math.min(17, 88 / Math.max(1, longest));

  const toggle = (i: number) => setPinned(pinned === i ? null : i);

  const onKeyDown = (
    event: React.KeyboardEvent,
    refs: React.RefObject<Array<SVGElement | HTMLButtonElement | null>>,
  ) => {
    if (event.key === "Escape") {
      setPinned(null);
      setPreview(null);
      return;
    }
    const from = active ?? 0;
    const n = slices.length;
    const step: Record<string, number> = {
      ArrowRight: (from + 1) % n,
      ArrowDown: (from + 1) % n,
      ArrowLeft: (from - 1 + n) % n,
      ArrowUp: (from - 1 + n) % n,
      Home: 0,
      End: n - 1,
    };
    if (!(event.key in step)) return;
    event.preventDefault();
    setPreview(step[event.key]);
    refs.current?.[step[event.key]]?.focus();
  };

  const handlers = (i: number) => ({
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setPreview(i);
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setPreview(null);
    },
    onFocus: (event: React.FocusEvent) => {
      if (event.currentTarget.matches(":focus-visible")) setPreview(i);
    },
    onBlur: () => setPreview(null),
    onClick: () => toggle(i),
  });

  let turned = 0;

  return (
    <section
      {...rest}
      aria-labelledby={headingId}
      className={cx(
        tone === "ink" && "dark",
        "relative w-full min-w-0 rounded-[28px] border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-7",
        className,
      )}
      style={style}
    >
      <header>
        <h3 id={headingId} className="text-base font-semibold leading-tight text-foreground">
          {title}
        </h3>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </header>

      {slices.length === 0 ? (
        <p className="py-20 text-center text-sm text-muted-foreground">Nothing to show yet</p>
      ) : (
        // The two halves wrap by themselves when the card is narrow.
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-9 gap-y-6">
          <div
            className="relative aspect-square min-w-0 max-w-[290px] flex-[1_1_220px]"
            style={{ containerType: "inline-size" }}
          >
            <svg
              viewBox="0 0 240 240"
              role="group"
              aria-label={`${title}. ${totalLabel} ${print(total)}. Use the arrow keys to move between slices.`}
              onKeyDown={(event) => onKeyDown(event, ringRefs)}
              className="absolute inset-0 size-full overflow-visible text-foreground"
            >
              {slices.map((s, i) => {
                const start = turned * Math.PI * 2 * sweep;
                turned += s.share;
                const end = turned * Math.PI * 2 * sweep;
                const middleAngle = (start + end) / 2;
                const on = i === active;
                const shape = segment(start, end);
                const shared = {
                  ref: (el: SVGElement | null) => {
                    ringRefs.current[i] = el;
                  },
                  role: "button",
                  tabIndex: i === (active ?? 0) ? 0 : -1,
                  "aria-label": describe(s),
                  "aria-pressed": i === pinned,
                  className: "group cursor-pointer outline-none",
                  ...handlers(i),
                  onKeyDown: (event: React.KeyboardEvent) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    toggle(i);
                  },
                };
                const paint = {
                  stroke: s.color,
                  opacity: s.opacity,
                  className:
                    "transition-[transform,opacity] duration-500 group-focus-visible:[filter:drop-shadow(0_0_2px_var(--color-ring))] motion-reduce:transition-none",
                };
                const dim = active !== null && !on ? 0.45 : 1;
                if (slices.length === 1) {
                  return (
                    <g key={s.name} {...shared}>
                      <circle
                        {...paint}
                        cx={CENTER}
                        cy={CENTER}
                        r={(OUTER + INNER) / 2}
                        fill="none"
                        strokeWidth={OUTER - INNER}
                      />
                    </g>
                  );
                }
                return (
                  <g key={s.name} {...shared}>
                    {/* This copy never moves, so a lifted slice cannot slide away from the pointer. */}
                    <path
                      d={shape.path}
                      fill="transparent"
                      stroke="transparent"
                      strokeWidth={shape.corner * 2}
                      pointerEvents="all"
                    />
                    <path
                      {...paint}
                      pointerEvents="none"
                      d={shape.path}
                      fill={s.color}
                      strokeWidth={shape.corner * 2}
                      strokeLinejoin="round"
                      style={{
                        opacity: s.opacity * dim,
                        transitionTimingFunction: EASE,
                        transform: on
                          ? `translate(${(Math.sin(middleAngle) * LIFT).toFixed(2)}px, ${(-Math.cos(middleAngle) * LIFT).toFixed(2)}px)`
                          : "translate(0px, 0px)",
                      }}
                    />
                  </g>
                );
              })}
            </svg>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
            >
              <span
                className="whitespace-nowrap font-semibold leading-none tracking-[-0.045em] text-foreground"
                style={{ fontSize: `${numberSize}cqw` }}
              >
                {print(middle)}
              </span>
              <span className="mt-2 w-1/2 truncate text-sm text-muted-foreground">
                {current ? current.name : totalLabel}
              </span>
            </div>
          </div>

          <ul
            aria-label={`${title}, list`}
            onKeyDown={(event) => onKeyDown(event, rowRefs)}
            className="-mx-2.5 min-w-0 flex-[1_1_240px]"
          >
            {slices.map((s, i) => (
              <li key={s.name}>
                <button
                  ref={(el) => {
                    rowRefs.current[i] = el;
                  }}
                  type="button"
                  tabIndex={i === (active ?? 0) ? 0 : -1}
                  aria-label={describe(s)}
                  aria-pressed={i === pinned}
                  title={s.includes ? s.includes.join(", ") : undefined}
                  {...handlers(i)}
                  className={cx(
                    "flex min-h-11 w-full items-center gap-3 rounded-2xl px-2.5 text-left text-sm outline-none transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none",
                    i === active && "bg-muted",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="size-3 shrink-0 rounded-[4px] text-foreground"
                    style={{ background: s.color, opacity: s.opacity }}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-foreground">{s.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{print(s.value)}</span>
                  <span className="w-10 shrink-0 text-right font-semibold tabular-nums text-foreground">
                    {percent(s.share)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default DonutTotal;
