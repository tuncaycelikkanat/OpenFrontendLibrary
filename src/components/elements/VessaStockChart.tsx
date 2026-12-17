/**
 * Vessa — Hatched Inventory Bar Chart, by Code and Chill.
 * https://codeandchill.store/templates/vessa
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";

/**
 * Three slim bars per period (stock in, stock out, stock value) drawn as fine
 * vertical hatching with a coloured cap. Point at a period and it fills with
 * colour and a tooltip glides over; click or use the arrow keys to pin it, and
 * the headline rolls to that period. Monthly / Weekly switch and legend
 * toggles that hide a series. Transform, opacity and height only.
 */

export type VessaTheme = "light" | "dark";

export interface StockPeriod {
  /** Axis label, e.g. "Oct" or "Nov 24". */
  label: string;
  /** Goods received in the period, at cost. */
  stockIn: number;
  /** Goods shipped in the period, at cost. */
  stockOut: number;
  /** Stock on hand at the end of the period, at cost. */
  value: number;
}

export interface StockRange {
  id: string;
  /** Text on the segmented switch. */
  label: string;
  /** One period in words, for the summary line ("month", "week"). */
  unit: string;
  /** Oldest first; the last one is the current period. */
  periods: StockPeriod[];
}

export interface VessaStockChartProps {
  title?: string;
  subtitle?: string;
  /** Two or more ranges for the switch, e.g. monthly and weekly. */
  ranges: StockRange[];
  /** Range shown first (its id). Defaults to the first one. */
  defaultRange?: string;
  /** Series names in the legend and tooltip. */
  seriesNames?: [string, string, string];
  /** Override the series colours (any CSS colour). Defaults follow the theme. */
  colors?: Partial<Record<"stockIn" | "stockOut" | "value", string>>;
  /** ISO 4217 code for the figures. */
  currency?: string;
  locale?: string;
  theme?: VessaTheme;
  className?: string;
}

type Key = "stockIn" | "stockOut" | "value";
const KEYS: Key[] = ["stockIn", "stockOut", "value"];
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const niceMax = (v: number) => {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, v))));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
};

const CSS = `
.vsc-root{
  --background:#eef0ec;--foreground:#18201b;--card:#fcfdfc;--popover:#ffffff;--accent:#f3f5f2;
  --muted:rgba(20,36,28,.055);--muted-foreground:#56615a;--border:rgba(20,36,28,.085);--input:rgba(20,36,28,.17);--ring:#a8481c;
  --vsc-in:#1d8a7b;--vsc-out:#b9531f;--vsc-val:#3a72c8;--vsc-good:#23804d;--vsc-bad:#bf3a2d;--vsc-glow:#b9531f;
  --vsc-ink:rgba(20,36,28,.28);
  --vsc-shadow:0 1px 2px color-mix(in oklab,var(--vsc-ink) 15%,transparent),0 24px 48px -28px var(--vsc-ink);
  --vsc-pop:0 22px 50px -18px var(--vsc-ink),0 2px 6px color-mix(in oklab,var(--vsc-ink) 30%,transparent);
  --vsc-hair:color-mix(in oklab,var(--foreground) 20%,transparent);
  font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;
  font-size:14px;font-weight:500;line-height:1.45;font-variant-numeric:tabular-nums;color-scheme:light;-webkit-font-smoothing:antialiased;
  color:var(--foreground);
}
.vsc-root.dark{
  --background:#0f1412;--foreground:#ecf2ee;--card:#171d1a;--popover:#242c28;--accent:#1c231f;
  --muted:rgba(255,255,255,.055);--muted-foreground:#a8b4ad;--border:rgba(255,255,255,.08);--input:rgba(255,255,255,.16);--ring:#ffa77a;
  --vsc-in:#4fcab8;--vsc-out:#ffa77a;--vsc-val:#7eacf2;--vsc-good:#6fd38e;--vsc-bad:#f58c7f;--vsc-glow:#ffa77a;
  --vsc-ink:rgba(0,0,0,.85);
  --vsc-shadow:0 1px 0 color-mix(in oklab,var(--foreground) 5%,transparent) inset,0 24px 48px -28px var(--vsc-ink);
  --vsc-pop:0 22px 50px -16px var(--vsc-ink),0 0 0 1px var(--border);
  color-scheme:dark;
}
.vsc-card{box-shadow:var(--vsc-shadow);transition:background-color .6s cubic-bezier(.22,1,.36,1),border-color .6s}
.vsc-root :focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.vsc-root button{cursor:pointer}
.vsc-c0{--c:var(--vsc-in)}.vsc-c1{--c:var(--vsc-out)}.vsc-c2{--c:var(--vsc-val)}
.vsc-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--c);flex:none}
.vsc-bar{position:relative;flex:0 1 15px;min-width:4px;border-radius:5px 5px 0 0;transform-origin:50% 100%;
  background:repeating-linear-gradient(90deg,var(--vsc-hair) 0 1px,transparent 1px 3.6px);
  transition:height .8s cubic-bezier(.65,0,.35,1),flex-basis .45s cubic-bezier(.22,1,.36,1),min-width .45s cubic-bezier(.22,1,.36,1),opacity .35s,margin .45s}
.vsc-bar.vsc-off{flex-basis:0;min-width:0;opacity:0;margin:0 -1.5px}
.vsc-fill{position:absolute;inset:0;border-radius:inherit;opacity:0;transition:opacity .35s;
  background:repeating-linear-gradient(90deg,var(--c) 0 1.8px,color-mix(in srgb,var(--c) 30%,transparent) 1.8px 3.6px)}
.vsc-cap{position:absolute;left:0;right:0;top:0;height:3px;border-radius:3px;background:var(--c)}
.vsc-hot .vsc-fill{opacity:1}
.vsc-grp{transition:background-color .35s}
.vsc-hot{background:linear-gradient(to top,color-mix(in srgb,var(--vsc-glow) 8%,transparent),transparent 80%)}
.vsc-grid{border-top:1px dashed var(--border)}
.vsc-chart:focus-visible{outline-offset:6px}
@media (prefers-reduced-motion:reduce){.vsc-root *,.vsc-root *::before,.vsc-root *::after{transition-duration:0s!important}}
`;

/** A number that rolls from where it was to where it is. */
function Roll({ value, fmt, className = "" }: { value: number; fmt: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const cur = useRef(reduce ? value : 0);
  const [first] = useState(() => fmt(cur.current));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce || cur.current === value) {
      cur.current = value;
      el.textContent = fmt(value);
      return;
    }
    const c = animate(cur.current, value, {
      duration: 0.7,
      ease: EASE,
      onUpdate: (v) => {
        cur.current = v;
        el.textContent = fmt(v);
      },
    });
    return () => c.stop();
  }, [value, reduce, fmt]);
  return (
    <span ref={ref} className={className}>
      {first}
    </span>
  );
}

function Segmented({ label, options, value, onChange }: { label: string; options: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className="relative inline-flex shrink-0 rounded-full bg-muted p-[3px]">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={`relative min-h-9 whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-bold transition-colors duration-300 ${on ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {on && <motion.span layoutId={`${id}-pill`} className="absolute inset-0 rounded-full bg-[var(--popover)] shadow-sm" transition={{ type: "spring", bounce: 0, duration: 0.4 }} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function VessaStockChart({
  title = "Inventory statistics",
  subtitle = "Stock movements at cost",
  ranges,
  defaultRange,
  seriesNames = ["Stock in", "Stock out", "Stock value"],
  colors,
  currency = "USD",
  locale = "en-US",
  theme = "light",
  className = "",
}: VessaStockChartProps) {
  const [rangeId, setRangeId] = useState(defaultRange ?? ranges[0]?.id ?? "");
  const range = ranges.find((r) => r.id === rangeId) ?? ranges[0];
  const periods = range?.periods ?? [];
  const [on, setOn] = useState([true, true, true]);
  const [pinned, setPinned] = useState(periods.length - 1);
  const [hot, setHot] = useState(-1);
  const [said, setSaid] = useState("");
  const show = hot >= 0 ? hot : pinned;
  const reduce = useReducedMotion();

  const money = useCallback(
    (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(Math.round(n)),
    [locale, currency],
  );
  const axis = useCallback(
    (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(n),
    [locale, currency],
  );

  const hostRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const grpRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);

  const max = niceMax(Math.max(1, ...periods.flatMap((p) => KEYS.filter((_, i) => on[i]).map((k) => p[k]))) * 1.05);
  const pct = (v: number) => Math.max(1.2, (v / max) * 100);
  const g = periods[show];

  const place = useCallback(() => {
    const host = hostRef.current;
    const tipEl = tipRef.current;
    const ge = grpRefs.current[show];
    const p = periods[show];
    if (!host || !tipEl || !ge || !p) return setTip(null);
    const hr = host.getBoundingClientRect();
    const br = ge.getBoundingClientRect();
    const plotH = hr.height - 36;
    const top = Math.min(...KEYS.map((k, i) => (on[i] ? hr.height - 30 - (plotH * p[k]) / max : hr.height)));
    const x = Math.min(hr.width - tipEl.offsetWidth - 2, Math.max(2, br.left - hr.left + br.width / 2 - tipEl.offsetWidth / 2));
    const y = Math.max(0, top - tipEl.offsetHeight - 12);
    setTip({ x, y });
  }, [show, periods, on, max]);
  useLayoutEffect(() => {
    place();
  }, [place]);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ro = new ResizeObserver(() => place());
    ro.observe(host);
    return () => ro.disconnect();
  }, [place]);

  const describe = (p: StockPeriod) => `${p.label}: ${KEYS.map((k, i) => `${seriesNames[i]} ${money(p[k])}`).join(", ")}`;

  const switchRange = (id: string) => {
    const r = ranges.find((x) => x.id === id);
    setRangeId(id);
    setHot(-1);
    setPinned((r?.periods.length ?? 1) - 1);
  };
  const toggle = (si: number) => {
    if (on[si] && on.filter(Boolean).length === 1) return;
    setOn(on.map((x, i) => (i === si ? !x : x)));
  };
  const groupAt = (clientX: number) => {
    let best = -1;
    let bd = Infinity;
    grpRefs.current.forEach((el, i) => {
      if (!el || i >= periods.length) return;
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - clientX);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  const pin = (i: number) => {
    setHot(-1);
    setPinned(i);
    const p = periods[i];
    if (p) setSaid(describe(p));
  };
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const last = periods.length - 1;
    const map: Record<string, number> = { ArrowLeft: pinned - 1, ArrowRight: pinned + 1, Home: 0, End: last };
    if (!(e.key in map)) return;
    e.preventDefault();
    pin(Math.max(0, Math.min(last, map[e.key])));
  };

  /* headline: the pinned period's stock value against the one before it */
  const sel = periods[pinned];
  const prev = periods[pinned - 1];
  const delta = sel && prev && prev.value ? (sel.value - prev.value) / prev.value : 0;
  const net = sel ? sel.stockIn - sel.stockOut : 0;
  const isNow = pinned === periods.length - 1;

  const ticks = [1, 0.8, 0.6, 0.4, 0.2, 0];
  const vars = {
    ...(colors?.stockIn ? { "--vsc-in": colors.stockIn } : {}),
    ...(colors?.stockOut ? { "--vsc-out": colors.stockOut } : {}),
    ...(colors?.value ? { "--vsc-val": colors.value } : {}),
  } as CSSProperties;

  return (
    <div className={`vsc-root w-full ${theme === "dark" ? "dark" : ""} ${className}`} style={vars}>
      <style>{CSS}</style>
      <motion.section
        aria-label={title}
        initial={reduce ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EASE }}
        className="vsc-card relative w-full rounded-[26px] border border-border bg-card p-4 text-foreground sm:p-6"
      >
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="m-0 text-[16px] font-semibold tracking-[-0.01em]">{title}</h2>
            <p className="m-0 mt-0.5 text-[12.5px] text-muted-foreground">{subtitle}</p>
          </div>
          {ranges.length > 1 && <Segmented label="Period" options={ranges.map((r) => ({ id: r.id, label: r.label }))} value={range?.id ?? ""} onChange={switchRange} />}
        </header>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <p className="m-0 text-[12.5px] font-semibold text-muted-foreground">
              {seriesNames[2]} · {sel ? sel.label : "—"}
              {isNow && range ? ` (this ${range.unit})` : ""}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <Roll value={sel?.value ?? 0} fmt={money} className="text-[30px] font-semibold leading-none tracking-[-0.03em] sm:text-[36px]" />
              {prev && (
                <span
                  className={`inline-flex h-6 items-center gap-1 rounded-lg px-2 text-[12px] font-bold ${delta >= 0 ? "bg-[color-mix(in_srgb,var(--vsc-good)_14%,transparent)] text-[var(--vsc-good)]" : "bg-[color-mix(in_srgb,var(--vsc-bad)_14%,transparent)] text-[var(--vsc-bad)]"}`}
                >
                  {delta >= 0 ? <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />}
                  {Math.abs(delta * 100).toFixed(1)}%
                  <span className="sr-only">{delta >= 0 ? " up" : " down"} on the {range?.unit} before</span>
                </span>
              )}
            </div>
          </div>
          <div role="group" aria-label="Series" className="-ml-1 flex flex-wrap gap-x-2 text-[12.5px] font-semibold">
            {KEYS.map((k, si) => (
              <button
                key={k}
                type="button"
                aria-pressed={on[si]}
                onClick={() => toggle(si)}
                className={`vsc-c${si} inline-flex min-h-9 items-center gap-[7px] rounded-lg px-1.5 transition-opacity duration-300 ${on[si] ? "text-muted-foreground hover:text-foreground" : "text-muted-foreground line-through opacity-45"}`}
              >
                <i className="vsc-dot" aria-hidden="true" />
                {seriesNames[si]}
              </button>
            ))}
          </div>
        </div>

        {/* chart */}
        <div
          ref={hostRef}
          tabIndex={0}
          role="group"
          onKeyDown={onKey}
          aria-label={`${title}, ${range?.label ?? ""}. Use the left and right arrow keys to read each period.`}
          className="vsc-chart relative mt-5 grid h-[236px] grid-cols-[40px_minmax(0,1fr)] rounded-xl sm:h-[280px] sm:grid-cols-[48px_minmax(0,1fr)]"
        >
          <div className="pointer-events-none absolute inset-x-0 bottom-[30px] top-1.5" aria-hidden="true">
            {ticks.map((f) => (
              <span key={f} className="vsc-grid absolute inset-x-0" style={{ top: `${(1 - f) * 100}%` }}>
                <b className="absolute left-0 top-0 -translate-y-1/2 bg-card pr-1.5 text-[11px] font-semibold text-muted-foreground transition-colors duration-500 sm:text-[12px]">
                  {axis(max * f)}
                </b>
              </span>
            ))}
          </div>
          <div
            role="list"
            aria-label={`${seriesNames.join(", ")} by period`}
            className="relative col-start-2 flex min-w-0 cursor-crosshair gap-0.5 pt-1.5"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") setHot(groupAt(e.clientX));
            }}
            onPointerLeave={() => setHot(-1)}
            onClick={(e) => {
              const i = groupAt(e.clientX);
              if (i >= 0) pin(i);
            }}
          >
            {periods.map((p, gi) => (
              <div
                key={`${range?.id}-${p.label}-${gi}`}
                ref={(el) => {
                  grpRefs.current[gi] = el;
                }}
                role="listitem"
                aria-label={describe(p)}
                className={`vsc-grp flex min-w-0 flex-1 flex-col rounded-[10px] ${gi === show ? "vsc-hot" : ""}`}
              >
                <div className="flex flex-1 items-end justify-center gap-[1.5px] sm:gap-[3px] sm:px-0.5">
                  {KEYS.map((k, si) => (
                    <motion.span
                      key={k}
                      className={`vsc-bar vsc-c${si} ${on[si] ? "" : "vsc-off"}`}
                      style={{ height: `${pct(p[k])}%` }}
                      initial={reduce ? false : { scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.9, ease: EASE, delay: 0.15 + gi * 0.03 + si * 0.02 }}
                    >
                      <i className="vsc-fill" />
                      <i className="vsc-cap" />
                    </motion.span>
                  ))}
                </div>
                <span className={`-mx-2 h-[30px] whitespace-nowrap pt-[9px] text-center text-[10.5px] font-semibold transition-colors duration-300 sm:mx-0 sm:text-[12px] ${gi === show ? "text-foreground" : "text-muted-foreground"} ${periods.length > 8 && (periods.length - 1 - gi) % 2 === 1 ? "max-sm:invisible" : ""}`}>
                  {p.label}
                </span>
              </div>
            ))}
          </div>

          <motion.div
            ref={tipRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-10 min-w-[164px] rounded-[14px] border border-border bg-[var(--popover)] px-3 py-2.5 text-[12.5px] shadow-[var(--vsc-pop)]"
            initial={false}
            animate={tip && g ? { opacity: 1, x: tip.x, y: tip.y } : { opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
          >
            {g && (
              <>
                <b className="mb-1 block text-[12.5px] font-bold text-foreground">{g.label}</b>
                {KEYS.map((k, si) =>
                  on[si] ? (
                    <span key={k} className={`vsc-c${si} flex items-center gap-2 py-px text-muted-foreground`}>
                      <i className="vsc-dot h-2 w-2" />
                      {seriesNames[si]}
                      <strong className="ml-auto pl-3 font-bold text-foreground">{money(g[k])}</strong>
                    </span>
                  ) : null,
                )}
              </>
            )}
          </motion.div>
        </div>

        {sel && (
          <p className="m-0 mt-3 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[12.5px] text-muted-foreground">
            {isNow ? `This ${range?.unit ?? "period"} so far:` : `${sel.label}:`} <b className="text-foreground">{money(sel.stockIn)}</b> in, <b className="text-foreground">{money(sel.stockOut)}</b> out · net
            <b className={net >= 0 ? "text-[var(--vsc-good)]" : "text-[var(--vsc-bad)]"}>
              {net >= 0 ? "+" : "−"}
              {money(Math.abs(net))}
            </b>
          </p>
        )}
        <p className="sr-only" aria-live="polite">
          {said}
        </p>
      </motion.section>
    </div>
  );
}


const DEMO_RANGES: StockRange[] = [
  {
    id: "monthly",
    label: "Monthly",
    unit: "month",
    periods: [
      { label: "Jul", stockIn: 42000, stockOut: 31000, value: 64000 },
      { label: "Aug", stockIn: 48000, stockOut: 39000, value: 73000 },
      { label: "Sep", stockIn: 51000, stockOut: 44000, value: 80000 },
      { label: "Oct", stockIn: 59000, stockOut: 47000, value: 92000 },
      { label: "Nov", stockIn: 63000, stockOut: 52000, value: 103000 },
    ],
  },
  {
    id: "weekly",
    label: "Weekly",
    unit: "week",
    periods: [
      { label: "W1", stockIn: 12000, stockOut: 9500, value: 88000 },
      { label: "W2", stockIn: 15000, stockOut: 11200, value: 91800 },
      { label: "W3", stockIn: 14200, stockOut: 12800, value: 93200 },
      { label: "W4", stockIn: 17800, stockOut: 13400, value: 97600 },
    ],
  },
];

export default function VessaStockChartPreview(props: Partial<VessaStockChartProps>) {
  return <VessaStockChart ranges={props.ranges ?? DEMO_RANGES} title={props.title ?? "Inventory Overview"} {...props} />;
}
