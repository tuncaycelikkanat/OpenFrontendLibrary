"use client";

import { type ComponentProps, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bell, Calendar, Clock, Cloud, Heart, Mail, Music } from "lucide-react";
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// Colors and timings. Change them here to match your own theme.
const TOKENS = `
.delulu {
  --dl-bg-canvas: #ffffff;
  --dl-bg-subtle: #f4f4f5;
  --dl-bg-inverse: #09090b;
  --dl-ink-primary: #09090b;
  --dl-ink-inverse: #ffffff;
  --dl-hue-blue: #2478ff;
  --dl-hue-green: #0cab76;
  --dl-hue-orange: #f96a1c;
  --dl-hue-violet: #8f57f0;
  --dl-hue-yellow: #eda900;
  --dl-hue-pink: #f3437e;
  --dl-focus-halo: rgb(9 9 11 / 0.08);
  --dl-shadow-ink: 9 9 11;
  --dl-focus-ring-offset: inset 0 0 0 1.5px var(--dl-ink-primary), 0 0 0 3px var(--dl-focus-halo);
  --dl-focus-ring-offset-outline: 1.5px solid var(--dl-ink-primary);
  --dl-focus-ring-offset-gap: 2.25px;
  --dl-motion-enter-duration: 240ms;
  --dl-motion-enter-ease: cubic-bezier(0.25, 0.8, 0.25, 1);
  --dl-motion-enter: var(--dl-motion-enter-duration) var(--dl-motion-enter-ease);
}
.dark .delulu {
  --dl-bg-canvas: #1c1c1f;
  --dl-bg-subtle: #18181b;
  --dl-bg-inverse: #fafafa;
  --dl-ink-primary: #fafafa;
  --dl-ink-inverse: #09090b;
  --dl-hue-blue: #3b86ff;
  --dl-hue-green: #10a874;
  --dl-hue-orange: #f26a21;
  --dl-hue-violet: #9563f2;
  --dl-hue-yellow: #c98d00;
  --dl-hue-pink: #ee4a80;
  --dl-focus-halo: rgb(250 250 250 / 0.14);
  --dl-shadow-ink: 250 250 250;
}
`;

const T_PRESS = 0.14;

const T_TRAVEL = 0.3;

const T_ENTER = 0.24;

const T_EXIT = 0.17;

const T_MICRO = 0.44;

const EASE_PRESS = [0.2, 0, 0, 1] as const;

const MICRO_POINTS = [
  0, 0.05, 0.173, 0.335, 0.509, 0.674, 0.817, 0.933, 1.019, 1.076, 1.108, 1.12, 1.116, 1.103,
  1.085, 1.064, 1.044, 1.026, 1.011, 1, 0.992, 0.988, 0.986, 0.986, 0.987, 0.989, 0.992, 0.994, 1,
];

function easeMicro(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const x = t * (MICRO_POINTS.length - 1);
  const i = Math.floor(x);
  return MICRO_POINTS[i] + (MICRO_POINTS[i + 1] - MICRO_POINTS[i]) * (x - i);
}

const BASE = 39.6;

const GAP = 8.1;

const PITCH = BASE + GAP;

const RADIUS = 0.3;

const ICON = 0.44;

interface Swell {
  amp: number;
  /** In item units: 1 is one resting pitch. */
  sigma: number;
}

const WAVE: Swell = { amp: 70.2 / BASE - 1, sigma: 0.922 };

const OPEN: Swell = { amp: 63 / BASE - 1, sigma: 0.418 };

const LABEL = 17;

const BUBBLE_H = 32;

const BUBBLE_GAP = 5.4;

const BUBBLE_PAD = 14;

const DOT = 4.5;

const DOT_GAP = 7.2;

const BASELINE = Math.ceil(BASE * (1 + WAVE.amp) + BUBBLE_GAP + BUBBLE_H);

const BOX_H = Math.ceil(BASELINE + DOT_GAP + DOT);

interface Tide {
  /** Continuous item index under the wave's crest. */
  waveU: number;
  /** 0 at rest, 1 while the pointer is over the dock. */
  wave: number;
  /** Continuous item index of the opened swell. */
  openU: number;
  /** 0 when nothing is open, 1 when an item is open. */
  open: number;
}

const bump = (d: number, { amp, sigma }: Swell) => amp * Math.exp(-(d * d) / (2 * sigma * sigma));

function scalesFor(n: number, t: Tide): number[] {
  return Array.from({ length: n }, (_, i) =>
    1 + Math.max(t.wave * bump(i - t.waveU, WAVE), t.open * (1 - t.wave) * bump(i - t.openU, OPEN)));
}

function layout(scales: number[]) {
  const width = scales.reduce((sum, s) => sum + s * BASE, 0) + GAP * Math.max(0, scales.length - 1);
  const x: number[] = [];
  let left = -width / 2;
  for (const s of scales) {
    x.push(left + (s * BASE) / 2);
    left += s * BASE + GAP;
  }
  return { x, width };
}

function xAt(u: number, x: number[]): number {
  const n = x.length;
  if (n === 0) return 0;
  if (n === 1 || u <= 0) return x[0] + Math.min(0, u) * PITCH;
  if (u >= n - 1) return x[n - 1] + (u - (n - 1)) * PITCH;
  const i = Math.floor(u);
  return x[i] + (x[i + 1] - x[i]) * (u - i);
}

function crestX(u: number, n: number, t: Tide) {
  return xAt(u, layout(scalesFor(n, { ...t, waveU: u })).x);
}

function solveU(px: number, n: number, t: Tide): number {
  let lo = -2;
  let hi = n + 1;
  if (px <= crestX(lo, n, t)) return lo;
  if (px >= crestX(hi, n, t)) return hi;
  for (let k = 0; k < 28; k++) {
    const mid = (lo + hi) / 2;
    if (crestX(mid, n, t) < px) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function maxWidth(n: number): number {
  let widest = 0;
  for (let u = -1; u <= n; u += 0.02) {
    widest = Math.max(widest, layout(scalesFor(n, { waveU: u, wave: 1, openU: 0, open: 0 })).width);
  }
  return widest;
}

const clampIndex = (u: number, n: number) => Math.min(n - 1, Math.max(0, Math.round(u)));

const PILL_MAX = 160;

const MICRO = `linear(${Array.from({ length: 29 }, (_, i) => +easeMicro(i / 28).toFixed(3)).join(", ")})`;

function itemTransforms(n: number, width: number, tide: Tide) {
  const scales = scalesFor(n, tide);
  const { x } = layout(scales);
  return scales.map((s, i) => `translate(${(width / 2 + x[i] - BASE / 2).toFixed(2)}px, 0px) scale(${s.toFixed(4)})`);
}

function dotTransform(n: number, width: number, tide: Tide) {
  const { x } = layout(scalesFor(n, tide));
  return `translate(${(width / 2 + xAt(tide.openU, x) - DOT / 2).toFixed(2)}px, ${BASELINE + DOT_GAP}px)`;
}

class TideEngine {
  buttons: (HTMLElement | null)[] = [];
  labels: (HTMLElement | null)[] = [];
  bubble: HTMLElement | null = null;
  pill: HTMLElement | null = null;
  dot: HTMLElement | null = null;
  reduced = false;

  tide: Tide;
  private waveTarget = 0;
  private openTarget: number;
  private openUTarget: number;
  private pointer: number | null = null;
  private glideTo = 0;
  private hushedAt: number | null = null;
  private pillW = 0;
  private shown = -1;
  private bubbleOn = false;
  private raf = 0;
  private last = 0;

  readonly n: number;
  readonly width: number;

  constructor(n: number, width: number, opened: number) {
    this.n = n;
    this.width = width;
    this.tide = { waveU: 0, wave: 0, openU: Math.max(0, opened), open: opened >= 0 ? 1 : 0 };
    this.openTarget = this.tide.open;
    this.openUTarget = this.tide.openU;
  }

  attach(part: "bubble" | "pill" | "dot", node: HTMLElement | null) {
    this[part] = node;
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced;
    this.kick();
  }

  point(px: number) {
    this.pointer = px;
    if (this.hushedAt !== null && Math.abs(px - this.hushedAt) > 12) this.hushedAt = null;
    this.waveTarget = this.hushedAt === null ? 1 : 0;
    this.kick();
  }

  focus(index: number) {
    this.pointer = null;
    this.hushedAt = null;
    this.glideTo = index;
    if (this.tide.wave < 0.02) this.tide.waveU = index;
    this.waveTarget = 1;
    this.kick();
  }

  leave() {
    this.pointer = null;
    this.hushedAt = null;
    this.waveTarget = 0;
    this.kick();
  }

  hush() {
    this.hushedAt = this.pointer ?? Number.NEGATIVE_INFINITY;
    if (this.pointer === null) this.glideTo = this.tide.waveU;
    this.waveTarget = 0;
    this.kick();
  }

  crest() {
    const u = this.tide.waveU;
    return u < -0.5 || u > this.n - 0.5 ? -1 : clampIndex(u, this.n);
  }

  setOpen(index: number) {
    if (index < 0) {
      this.openTarget = 0;
    } else {
      if (this.tide.open < 0.05) this.tide.openU = index;
      this.openUTarget = index;
      this.openTarget = 1;
    }
    if (this.dot) this.dot.style.opacity = index < 0 ? "0" : "1";
    this.kick();
  }

  squash(index: number) {
    const button = this.buttons[index];
    if (this.reduced || !button) return;
    const total = (T_PRESS + T_MICRO) * 1000;
    const offset = T_PRESS / (T_PRESS + T_MICRO);
    const press = `cubic-bezier(${EASE_PRESS.join(", ")})`;
    for (const layer of button.querySelectorAll<HTMLElement>("[data-tide-face]")) {
      layer.animate?.([
        { transform: "scale(1, 1)", easing: press },
        { transform: "scale(1.08, 0.84)", offset, easing: MICRO },
        { transform: "scale(1, 1)" },
      ], { duration: total });
    }
    for (const icon of button.querySelectorAll<HTMLElement>("[data-tide-icon]")) {
      icon.animate?.([
        { transform: "translateY(0px)", easing: press },
        { transform: `translateY(${(BASE * 0.08).toFixed(2)}px)`, offset, easing: MICRO },
        { transform: "translateY(0px)" },
      ], { duration: total });
    }
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  kick() {
    if (this.raf || typeof requestAnimationFrame === "undefined") return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const dt = this.last ? Math.min(64, now - this.last) : 16;
    this.last = now;
    const t = this.tide;
    const ease = (duration: number) => (this.reduced ? 1 : 1 - Math.exp(-dt / ((duration * 1000) / 3)));
    const waveTarget = this.reduced ? 0 : this.waveTarget;
    t.wave += (waveTarget - t.wave) * ease(waveTarget > t.wave ? T_ENTER : T_EXIT);
    t.open += (this.openTarget - t.open) * ease(this.openTarget > t.open ? T_TRAVEL : T_EXIT);
    t.openU += (this.openUTarget - t.openU) * ease(T_TRAVEL);
    if (this.pointer !== null) t.waveU = solveU(this.pointer, this.n, t);
    else t.waveU += (this.glideTo - t.waveU) * ease(T_TRAVEL);
    const settled = this.apply(dt);
    this.raf = settled ? 0 : requestAnimationFrame(this.tick);
  };

  apply(dt = 16): boolean {
    const t = this.tide;
    let settled = true;
    const snap = (value: number, target: number) => {
      if (Math.abs(value - target) < 1e-3) return target;
      settled = false;
      return value;
    };
    t.wave = snap(t.wave, this.reduced ? 0 : this.waveTarget);
    t.open = snap(t.open, this.openTarget);
    t.openU = snap(t.openU, this.openUTarget);
    if (this.pointer === null) t.waveU = snap(t.waveU, this.glideTo);

    const scales = scalesFor(this.n, t);
    const { x } = layout(scales);
    const transforms = itemTransforms(this.n, this.width, t);
    transforms.forEach((value, i) => {
      const button = this.buttons[i];
      if (button) button.style.transform = value;
    });
    if (this.dot) this.dot.style.transform = dotTransform(this.n, this.width, t);

    const index = this.crest();
    const visible = this.waveTarget > 0 && index >= 0;
    if (visible !== this.bubbleOn && this.bubble) {
      this.bubbleOn = visible;
      this.bubble.style.transition = `opacity var(--dl-motion-${visible ? "enter" : "exit"})`;
      this.bubble.style.opacity = visible ? "1" : "0";
    }
    if (visible && index !== this.shown) {
      this.labels.forEach((label, i) => {
        if (!label) return;
        label.style.transition = `opacity var(--dl-motion-${i === index ? "enter" : "exit"})`;
        label.style.opacity = i === index ? "1" : "0";
      });
      const first = this.shown < 0;
      this.shown = index;
      if (first) this.pillW = this.labelWidth(index);
    }
    if (this.shown >= 0 && this.bubble && this.pill) {
      const target = this.labelWidth(this.shown);
      const k = this.reduced ? 1 : 1 - Math.exp(-dt / ((T_TRAVEL * 1000) / 4));
      this.pillW += (target - this.pillW) * k;
      if (Math.abs(this.pillW - target) < 0.1) this.pillW = target;
      else settled = false;
      const center = this.reduced ? x[this.shown] : xAt(t.waveU, x);
      const half = this.pillW / 2;
      const cx = Math.min(this.width - half, Math.max(half, this.width / 2 + center));
      const lo = Math.max(0, Math.min(this.n - 1, Math.floor(t.waveU)));
      const hi = Math.max(0, Math.min(this.n - 1, Math.ceil(t.waveU)));
      const crestTop = BASELINE - BASE * Math.max(scales[lo], scales[hi]);
      this.bubble.style.transform = `translate(${(cx - PILL_MAX / 2).toFixed(2)}px, ${(crestTop - BUBBLE_GAP - BUBBLE_H).toFixed(2)}px)`;
      this.pill.style.clipPath = `inset(0px ${((PILL_MAX - this.pillW) / 2).toFixed(2)}px round ${BUBBLE_H / 2}px)`;
    }
    return settled;
  }

  private labelWidth(index: number) {
    const label = this.labels[index];
    const w = label?.offsetWidth || (label?.textContent?.length ?? 4) * 9.2;
    return Math.min(PILL_MAX, w + BUBBLE_PAD * 2);
  }
}

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  if (typeof matchMedia === "undefined") return () => {};
  const query = matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => typeof matchMedia !== "undefined" && matchMedia(QUERY).matches,
    () => false,
  );
}

const deep = (hue: string, share = 84) => `color-mix(in srgb, ${hue} ${share}%, #09090b)`;

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface DockItem {
  value: string;
  /** Shown in the name bubble over the crest, and the button's accessible name. */
  label: string;
  icon: ReactNode;
  /** The app's own color: its icon wears it, and its tile fills with it once opened. */
  hue?: string;
}

const icon = (Icon: typeof Mail) => <Icon size={BASE * ICON} strokeWidth={1.9} aria-hidden />;

const defaultDockItems: DockItem[] = [
  { value: "mail", label: "Mail", icon: icon(Mail), hue: "var(--dl-hue-blue)" },
  { value: "calendar", label: "Calendar", icon: icon(Calendar), hue: "var(--dl-hue-orange)" },
  { value: "weather", label: "Weather", icon: icon(Cloud), hue: "var(--dl-hue-green)" },
  { value: "music", label: "Music", icon: icon(Music), hue: "var(--dl-hue-pink)" },
  { value: "health", label: "Health", icon: icon(Heart), hue: "var(--dl-hue-violet)" },
  { value: "clock", label: "Clock", icon: icon(Clock) },
  { value: "alerts", label: "Alerts", icon: icon(Bell), hue: "var(--dl-hue-yellow)" },
];

export interface TideDockProps {
  items?: DockItem[];
  /** The opened item. */
  value?: string | null;
  defaultValue?: string | null;
  /** Called with the opened item, or `null` when the opened one is pressed again and closes. */
  onValueChange?: (value: string | null) => void;
  "aria-label"?: string;
}

const READ_MS = 900;

const TAP_SLOP = 10;

const NEXT: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

function TideDockBase({
  items = defaultDockItems,
  value,
  defaultValue = null,
  onValueChange,
  "aria-label": label = "Dock",
}: TideDockProps) {
  const n = items.length;
  const [own, setOwn] = useState(defaultValue);
  const openValue = value === undefined ? own : value;
  const opened = items.findIndex(item => item.value === openValue);
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [width] = useState(() => Math.ceil(maxWidth(n)) + 2);
  const [engine] = useState(() => new TideEngine(n, width, opened));
  const [first] = useState(() => ({ items: itemTransforms(n, width, engine.tide), dot: dotTransform(n, width, engine.tide) }));
  const [focusable, setFocusable] = useState(Math.max(0, opened));
  const finger = useRef<number | null>(null);
  const fingerOpened = useRef(0);
  const downAt = useRef(0);
  const reading = useRef<number | undefined>(undefined);

  useEffect(() => engine.setReduced(reduced), [engine, reduced]);
  useEffect(() => engine.setOpen(opened), [engine, opened]);
  useEffect(() => {
    document.fonts?.ready.then(() => engine.kick(), () => {});
    return () => {
      window.clearTimeout(reading.current);
      engine.stop();
    };
  }, [engine]);

  function toggle(index: number) {
    if (index < 0 || index >= n) return;
    engine.squash(index);
    setFocusable(index);
    const next = index === opened ? null : items[index].value;
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  }

  function local(event: { clientX: number }) {
    const rect = box.current!.getBoundingClientRect();
    return (event.clientX - rect.left) * (width / (rect.width || width)) - width / 2;
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" || finger.current !== null || event.button !== 0) return;
    if (event.isTrusted) box.current?.setPointerCapture(event.pointerId);
    finger.current = event.pointerId;
    downAt.current = event.clientX;
    window.clearTimeout(reading.current);
    engine.point(local(event));
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (finger.current !== null ? event.pointerId === finger.current : event.pointerType === "mouse") {
      engine.point(local(event));
    }
  }

  function up(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== finger.current) return;
    finger.current = null;
    engine.point(local(event));
    const index = engine.crest();
    const tapped = Math.abs(event.clientX - downAt.current) < TAP_SLOP;
    if (index >= 0) fingerOpened.current = Date.now();
    const opens = index >= 0 && index !== opened;
    if (opens || (index >= 0 && tapped)) toggle(index);
    if (opens) reading.current = window.setTimeout(() => engine.leave(), READ_MS);
    else engine.leave();
  }

  function cancel(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerId !== finger.current) return;
    finger.current = null;
    engine.leave();
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const from = buttons.indexOf(event.target as HTMLButtonElement);
    if (event.key === "Escape") {
      if (finger.current !== null) {
        if (box.current?.hasPointerCapture?.(finger.current)) box.current.releasePointerCapture(finger.current);
        finger.current = null;
      }
      engine.hush();
      return;
    }
    if (from < 0) return;
    const to = event.key === "Home" ? 0 : event.key === "End" ? n - 1 : event.key in NEXT ? (from + NEXT[event.key] + n) % n : -1;
    if (to < 0) return;
    event.preventDefault();
    setFocusable(to);
    buttons[to].focus({ preventScroll: true });
  }

  function focusIn(event: FocusEvent<HTMLDivElement>) {
    const index = [...event.currentTarget.querySelectorAll("button")].indexOf(event.target as unknown as HTMLButtonElement);
    if (index >= 0 && event.target.matches(":focus-visible")) engine.focus(index);
  }

  function focusOut(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null) && !event.currentTarget.matches(":hover")) engine.leave();
  }

  return (
    <div ref={box} role="toolbar" aria-label={label}
      className="relative shrink-0 touch-pan-y select-none"
      style={{ width, height: BOX_H }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onPointerLeave={event => { if (event.pointerType === "mouse" && finger.current === null) engine.leave(); }}
      onKeyDown={keyDown}
      onFocus={focusIn}
      onBlur={focusOut}>
      {items.map((item, i) => (
        <button key={item.value} ref={node => { engine.buttons[i] = node; }}
          type="button" aria-label={item.label} aria-pressed={i === opened}
          tabIndex={i === focusable ? 0 : -1}
          onClick={() => {
            if (Date.now() - fingerOpened.current <= 600) return;
            toggle(i);
            engine.hush();
          }}
          className="dl-focus-ring-offset absolute top-0 left-0 cursor-pointer before:absolute before:inset-y-0 before:-inset-x-1"
          style={{
            top: BASELINE - BASE, width: BASE, height: BASE, borderRadius: BASE * RADIUS,
            transformOrigin: "50% 100%", transform: first.items[i],
          }}>
          <span aria-hidden data-tide-face=""
            className="absolute inset-0 origin-bottom border-[0.9px] border-[rgb(var(--dl-shadow-ink)/0.05)] bg-[color:var(--dl-bg-canvas)] shadow-[0_7.2px_9.9px_rgb(0_0_0/0.08)]"
            style={{ borderRadius: BASE * RADIUS }} />
          <span aria-hidden data-tide-face=""
            className="absolute inset-0 origin-bottom bg-[color:var(--dl-bg-inverse)] shadow-[0_7.2px_9.9px_rgb(0_0_0/0.08)]"
            style={{ background: item.hue && deep(item.hue, 94), borderRadius: BASE * RADIUS, opacity: i === opened ? 1 : 0, transition: `opacity var(--dl-motion-${i === opened ? "enter" : "exit"})` }} />
          <span aria-hidden data-tide-icon="" className="absolute inset-0 grid place-items-center text-[color:var(--dl-ink-primary)]" style={{ color: item.hue }}>
            {item.icon}
          </span>
          <span aria-hidden data-tide-icon="" className={cn("absolute inset-0 grid place-items-center", item.hue ? "text-white" : "text-[color:var(--dl-ink-inverse)]")}
            style={{ opacity: i === opened ? 1 : 0, transition: `opacity var(--dl-motion-${i === opened ? "enter" : "exit"})` }}>
            {item.icon}
          </span>
        </button>
      ))}
      <span aria-hidden ref={node => engine.attach("dot", node)}
        className="pointer-events-none absolute top-0 left-0 rounded-full bg-[color:var(--dl-bg-inverse)]"
        style={{ width: 4.5, height: 4.5, transform: first.dot, opacity: opened >= 0 ? 1 : 0, transition: "opacity var(--dl-motion-enter)" }} />
      <span aria-hidden ref={node => engine.attach("bubble", node)}
        className="pointer-events-none absolute top-0 left-0" style={{ width: PILL_MAX, height: BUBBLE_H, opacity: 0 }}>
        <span ref={node => engine.attach("pill", node)} className="absolute inset-0 bg-[color:var(--dl-bg-inverse)]"
          style={{ clipPath: `inset(0px ${PILL_MAX / 2}px round ${BUBBLE_H / 2}px)` }}>
          {items.map((item, i) => (
            <span key={item.value} ref={node => { engine.labels[i] = node; }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 leading-none font-medium whitespace-nowrap text-[color:var(--dl-ink-inverse)]"
              style={{ fontSize: LABEL, opacity: 0 }}>
              {item.label}
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}

export function TideDock(props: ComponentProps<typeof TideDockBase>) {
  return (
    <div className="delulu" data-slot="tide-dock" style={{ display: "contents" }}>
      <style dangerouslySetInnerHTML={{ __html: TOKENS }} />
      <TideDockBase {...props} />
    </div>
  );
}

export default TideDock;
