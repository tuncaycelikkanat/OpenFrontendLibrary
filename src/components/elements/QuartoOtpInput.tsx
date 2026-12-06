"use client";
/**
 * Quarto — Animated OTP Input (4-digit Verification Code), a free piece by Code and Chill.
 * Full version: SMS autofill, resend timer and sound: https://codeandchill.store/components/quarto?utm_source=21st&utm_medium=code
 */

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ClipboardEvent, FormEvent, KeyboardEvent } from "react";
import { Lock } from "lucide-react";

/* Quarto: a four-digit code field that folds into one tile.
   One phase drives the whole look (data-state on the sheet):
     idle → filling → checking → ok   (a wrong code goes to error, then back to filling)
   When the code is right the row folds into a 2×2 square, four lit filaments wire it
   into one circuit, the boxes join into a single tile and the tile turns into a check.
   Nothing is sent anywhere: the code is checked against `demoCode` after a short pretend delay. */

type Phase = "idle" | "filling" | "checking" | "ok" | "error";
export type QuartoTheme = "dark" | "light";

export interface QuartoOtpFieldProps {
  /** The code that verifies. It is shown as helper text under the field. */
  demoCode?: string;
  /** Where the code was "sent", shown in the subtitle. */
  destination?: string;
  theme?: QuartoTheme;
  /** How long the pretend round trip takes, in ms. */
  checkMs?: number;
  onVerified?: (code: string) => void;
  /** Called by the Continue button after success. The field resets either way. */
  onContinue?: () => void;
  className?: string;
}

interface DigitAnim {
  i: number;
  prev: string;
  next: string;
  delay: number;
}

const N = 4;
/* The 2×2 the row folds into, as multiples of one box. Wider than it is tall,
   so the bars across the top and bottom read as longer runs than the sides. */
const GAP_X = 0.75;
const GAP_Y = 0.45;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const ERROR_MSG = "That code isn't right. Check your messages and try again.";
const MOTES = 18;
const WIRES = ["top", "left", "right", "bottom"] as const;

const round = (v: number) => Math.round(v * 100) / 100;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export default function QuartoOtpField({
  demoCode = "8402",
  destination = "+1 415 ••• 0142",
  theme = "dark",
  checkMs = 620,
  onVerified,
  onContinue,
  className = "",
}: QuartoOtpFieldProps) {
  const expected = useMemo(() => demoCode.replace(/\D/g, "").slice(0, N).padEnd(N, "0"), [demoCode]);
  const uid = useId();
  const reduced = usePrefersReducedMotion();

  const [vals, setVals] = useState<string[]>(() => Array.from({ length: N }, () => ""));
  const [phase, setPhaseState] = useState<Phase>("idle");
  const [wired, setWired] = useState(false);
  const [status, setStatus] = useState("");

  const valsRef = useRef(vals);
  const phaseRef = useRef<Phase>("idle");
  const runId = useRef(0);
  const pending = useRef<DigitAnim[]>([]);
  const running = useRef<Animation[]>([]);
  const timers = useRef<number[]>([]);
  const redirecting = useRef(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const burstRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const slotRefs = useRef<(HTMLLabelElement | null)[]>([]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const winRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const digitRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const glowRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const sparkRefs = useRef<(SVGSVGElement | null)[]>([]);
  const arcRefs = useRef<(SVGRectElement | null)[]>([]);
  const wireRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }, []);

  const wait = useCallback((ms: number) => new Promise<void>((r) => { later(r, ms); }), [later]);

  const play = useCallback((el: Element | null | undefined, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    if (!el) return null;
    const a = el.animate(frames, opts);
    running.current.push(a);
    return a;
  }, []);

  const say = useCallback((msg: string) => {
    setStatus("");
    requestAnimationFrame(() => setStatus(msg));
  }, []);

  /* ---------- the value ---------- */

  const commit = useCallback((next: string[], anims: DigitAnim[]) => {
    valsRef.current = next;
    pending.current.push(...anims);
    setVals(next);
  }, []);

  const firstEmpty = () => {
    const i = valsRef.current.findIndex((v) => !v);
    return i === -1 ? N - 1 : i;
  };

  const focusSlot = useCallback((i: number) => {
    const el = inputRefs.current[Math.max(0, Math.min(N - 1, i))];
    if (!el) return;
    el.focus({ preventScroll: true });
    el.select();
  }, []);

  /* One lap of a box's border: per keystroke, and again, all four at once, while the square is wired. */
  const charge = useCallback((i: number, delay = 0, duration = 700) => {
    play(arcRefs.current[i], [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
      { duration, delay, easing: "cubic-bezier(0.35, 0, 0.15, 1)" });
    play(sparkRefs.current[i], [
      { opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.1 },
      { opacity: 1, offset: 0.78 },
      { opacity: 0, offset: 1 },
    ], { duration: duration + 60, delay, easing: "linear" });
  }, [play]);

  /* Digit animations run after React has written the new glyph. */
  useLayoutEffect(() => {
    const list = pending.current;
    pending.current = [];
    if (reduced) return;
    for (const { i, prev, next, delay } of list) {
      const win = winRefs.current[i];
      const digit = digitRefs.current[i];
      if (prev && win && digit) {
        // the outgoing glyph leaves on its own throwaway node
        const ghost = digit.cloneNode(false) as HTMLSpanElement;
        ghost.textContent = prev;
        win.appendChild(ghost);
        const out = ghost.animate(
          [
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(0.7)", opacity: 0 },
          ],
          { duration: 200, delay, easing: "cubic-bezier(0.5, 0, 0.75, 0)", fill: "backwards" },
        );
        const drop = () => ghost.remove();
        out.finished.then(drop, drop);
      }
      if (!next) continue;
      // the glyph settles into the box from a little larger, no overshoot
      play(digit, [
        { transform: "scale(1.35)", opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
      ], { duration: 360, delay, easing: EASE, fill: "backwards" });
      // the warmth a landing digit leaves
      play(glowRefs.current[i], [
        { transform: "scale(0.88)", opacity: 0 },
        { transform: "scale(1.04)", opacity: 0.85, offset: 0.42 },
        { transform: "scale(1.2)", opacity: 0 },
      ], { duration: 640, delay: delay + 30, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" });
      charge(i, delay);
    }
  }, [vals, reduced, play, charge]);

  /* ---------- the fold ---------- */

  /* Measure the row and work out where the 2×2 goes. The mapping is an accordion,
     not a wrap: 1 and 3 rise, 2 and 4 drop, so it reads as the line folding. */
  const measure = () => {
    const wrap = wrapRef.current;
    const slots = slotRefs.current;
    if (!wrap || slots.some((s) => !s)) return null;
    const r = slots.map((s) => (s as HTMLLabelElement).getBoundingClientRect());
    const box = wrap.getBoundingClientRect();
    const w = r[0].width;
    const h = r[0].height;
    const gx = w * GAP_X;
    const gy = w * GAP_Y;
    const cx = (r[0].left + r[N - 1].right) / 2;
    const cy = r[0].top + h / 2;
    const colX = [cx - (w + gx) / 2, cx + (w + gx) / 2];
    const rowY = [cy - (h + gy) / 2, cy + (h + gy) / 2];
    // 0 → top-left, 1 → bottom-left, 2 → top-right, 3 → bottom-right
    const target = [[colX[0], rowY[0]], [colX[0], rowY[1]], [colX[1], rowY[0]], [colX[1], rowY[1]]];
    return {
      w, h, gx, gy, colX, rowY, box,
      d: r.map((b, i) => [round(target[i][0] - (b.left + b.width / 2)), round(target[i][1] - (b.top + b.height / 2))]),
      c: r.map((b) => [round(cx - (b.left + b.width / 2)), round(cy - (b.top + b.height / 2))]),
    };
  };

  const fold = useCallback(async (token: number) => {
    const g = measure();
    if (!g) return;
    const slots = slotRefs.current;

    /* The bars' size and place are layout, written once. After this only scaleX / scaleY move. */
    const T = 3;
    const place = (el: HTMLSpanElement | null, x: number, y: number, w: number, h: number, origin: string) => {
      if (!el) return;
      el.style.left = `${round(x - g.box.left)}px`;
      el.style.top = `${round(y - g.box.top)}px`;
      el.style.width = `${round(w)}px`;
      el.style.height = `${round(h)}px`;
      el.style.transformOrigin = origin;
    };
    const [top, left, right, bottom] = wireRefs.current;
    place(top, g.colX[0] + g.w / 2, g.rowY[0] - T / 2, g.gx, T, "left center");
    place(bottom, g.colX[0] + g.w / 2, g.rowY[1] - T / 2, g.gx, T, "left center");
    place(left, g.colX[0] - T / 2, g.rowY[0] + g.h / 2, T, g.gy, "center top");
    place(right, g.colX[1] - T / 2, g.rowY[0] + g.h / 2, T, g.gy, "center top");

    /* 1 — the row folds into a square: one and three rise, two and four drop. */
    slots.forEach((s, i) => play(s, [
      { transform: "translate3d(0, 0, 0) scale(1)" },
      { transform: `translate3d(${round(g.d[i][0] * 0.55)}px, ${round(g.d[i][1] * 0.55)}px, 0) scale(0.96)`, offset: 0.5 },
      { transform: `translate3d(${g.d[i][0]}px, ${g.d[i][1]}px, 0) scale(1)` },
    ], { duration: 720, delay: i * 45, easing: EASE, fill: "forwards" }));

    await wait(820);
    if (token !== runId.current) return;

    /* 2 — the circuit closes: a charge laps each box while four filaments grow across the gaps. */
    slots.forEach((_, i) => charge(i, i * 55, 720));
    const draw = (el: HTMLSpanElement | null, axis: "x" | "y", delay: number) => play(el, [
      { opacity: 1, transform: axis === "x" ? "scaleX(0)" : "scaleY(0)" },
      { opacity: 1, transform: axis === "x" ? "scaleX(1)" : "scaleY(1)" },
    ], { duration: 420, delay, easing: EASE, fill: "both" });
    draw(top, "x", 0);
    draw(left, "y", 70);
    draw(right, "y", 70);
    draw(bottom, "x", 140);

    await wait(700);
    if (token !== runId.current) return;

    /* The square is one circuit now: edges and filaments take the outcome's colour, and it glows once. */
    setWired(true);
    glowRefs.current.forEach((el) => play(el, [
      { transform: "scale(0.9)", opacity: 0 },
      { transform: "scale(1.15)", opacity: 0.9, offset: 0.4 },
      { transform: "scale(1.35)", opacity: 0 },
    ], { duration: 520, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }));

    await wait(520);
    if (token !== runId.current) return;

    /* 3 — the four join: each box glides to the centre of the square and hands it to the tile. */
    slots.forEach((s, i) => {
      const mx = round((g.d[i][0] + g.c[i][0]) / 2);
      const my = round((g.d[i][1] + g.c[i][1]) / 2);
      play(s, [
        { transform: `translate3d(${g.d[i][0]}px, ${g.d[i][1]}px, 0) scale(1)`, opacity: 1 },
        { transform: `translate3d(${mx}px, ${my}px, 0) scale(0.74)`, opacity: 1, offset: 0.55 },
        { transform: `translate3d(${g.c[i][0]}px, ${g.c[i][1]}px, 0) scale(0.3)`, opacity: 0 },
      ], { duration: 520, delay: i * 26, easing: "cubic-bezier(0.55, 0, 0.2, 1)", fill: "forwards" });
    });
    winRefs.current.forEach((el) => play(el, [{ opacity: 1 }, { opacity: 0 }],
      { duration: 240, easing: "linear", fill: "forwards" }));
    wireRefs.current.forEach((el, i) => play(el, [
      { opacity: 1, transform: "scale(1)" },
      { opacity: 0, transform: i === 0 || i === 3 ? "scaleX(0.2)" : "scaleY(0.2)" },
    ], { duration: 300, easing: "cubic-bezier(0.55, 0, 0.2, 1)", fill: "forwards" }));

    await wait(470);
  }, [charge, play, wait]);

  /* Light coming off the tile: few, round and slow. */
  const throwMotes = useCallback(() => {
    const burst = burstRef.current;
    if (!burst) return;
    for (let i = 0; i < MOTES; i += 1) {
      const mote = document.createElement("span");
      mote.className = "qo-mote";
      if (i % 3 === 0) mote.classList.add("qo-mote--sm");
      if (i % 5 === 0) mote.classList.add("qo-mote--lg");
      if (i % 4 === 1) mote.classList.add("qo-mote--pale");
      burst.appendChild(mote);
      // evenly spaced with a little jitter, so no quadrant is left empty
      const a = (i / MOTES) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const dist = 74 + Math.random() * 76;
      const at = (k: number, drop: number) => `translate(${round(Math.cos(a) * dist * k)}px, ${round(Math.sin(a) * dist * k + drop)}px)`;
      const anim = play(mote, [
        { transform: "translate(0, 0) scale(0.2)", opacity: 0, offset: 0 },
        { transform: `${at(0.36, 0)} scale(1)`, opacity: 1, offset: 0.2 },
        { transform: `${at(0.72, 8)} scale(0.9)`, opacity: 0.95, offset: 0.58 },
        { transform: `${at(1, 18)} scale(0.4)`, opacity: 0, offset: 1 },
      ], {
        duration: 1100 + Math.random() * 420,
        delay: 60 + Math.random() * 130,
        easing: "cubic-bezier(0.12, 0.75, 0.28, 1)",
      });
      const drop = () => mote.remove();
      if (anim) anim.finished.then(drop, drop);
      else drop();
    }
  }, [play]);

  /* ---------- verify ---------- */

  const succeed = useCallback((entered: string) => {
    setPhase("ok");
    say("Code verified. Your number has been verified.");
    if (!reduced) throwMotes();
    onVerified?.(entered);
  }, [onVerified, reduced, say, setPhase, throwMotes]);

  const check = useCallback(async (entered: string) => {
    setPhase("checking");
    say("Checking your code.");
    const token = ++runId.current;
    await wait(reduced ? 200 : checkMs);
    if (token !== runId.current) return;
    if (entered !== expected) {
      setPhase("error");
      say(ERROR_MSG);
      return;
    }
    if (!reduced) {
      await fold(token);
      if (token !== runId.current) return;
    }
    succeed(entered);
  }, [checkMs, expected, fold, reduced, say, setPhase, succeed, wait]);

  /* Auto-verify on completion, after a short settle so the last digit lands before the row folds. */
  const maybeSubmit = useCallback(() => {
    later(() => {
      const p = phaseRef.current;
      if (valsRef.current.every(Boolean) && p !== "checking" && p !== "ok" && p !== "error") void check(valsRef.current.join(""));
    }, reduced ? 0 : 340);
  }, [check, later, reduced]);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const p = phaseRef.current;
    if (p === "checking" || p === "ok") return;
    if (!valsRef.current.every(Boolean)) {
      focusSlot(firstEmpty());
      return;
    }
    void check(valsRef.current.join(""));
  };

  /* Focus follows the outcome. */
  useEffect(() => {
    if (phase === "ok") {
      const id = window.setTimeout(() => continueRef.current?.focus({ preventScroll: true }), reduced ? 0 : 520);
      return () => window.clearTimeout(id);
    }
    if (phase === "error") focusSlot(0);
  }, [phase, focusSlot, reduced]);

  /* ---------- reset ---------- */

  const reset = useCallback((refocus: boolean) => {
    runId.current += 1; // orphan anything still in flight
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    running.current.forEach((a) => a.cancel());
    running.current = [];
    pending.current = [];
    burstRef.current?.replaceChildren();
    const empty = Array.from({ length: N }, () => "");
    valsRef.current = empty;
    setVals(empty);
    setWired(false);
    setPhase("idle");
    setStatus("");
    if (refocus) requestAnimationFrame(() => focusSlot(0));
  }, [focusSlot, setPhase]);

  useEffect(() => {
    reset(false);
  }, [expected, reset]);

  useEffect(() => () => {
    runId.current += 1;
    timers.current.forEach((t) => window.clearTimeout(t));
    running.current.forEach((a) => a.cancel());
  }, []);

  /* A fold measured against one width is wrong on another, so a resize mid-check starts over. */
  useEffect(() => {
    const onResize = () => { if (phaseRef.current === "checking") reset(false); };
    const onEsc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && phaseRef.current === "ok") reset(true); };
    window.addEventListener("resize", onResize);
    document.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onEsc);
    };
  }, [reset]);

  /* ---------- typing ---------- */

  /* Typing over a wrong code starts again from an empty row. */
  const leaveError = () => {
    if (phaseRef.current !== "error") return false;
    commit(Array.from({ length: N }, () => ""), []);
    setPhase("filling");
    return true;
  };

  const distribute = (str: string, from: number) => {
    const chars = str.slice(0, N).split("");
    const start = chars.length >= N ? 0 : from;
    const next = [...valsRef.current];
    const anims: DigitAnim[] = [];
    let i = start;
    for (const ch of chars) {
      if (i >= N) break;
      anims.push({ i, prev: next[i], next: ch, delay: (i - start) * 60 });
      next[i] = ch;
      i += 1;
    }
    commit(next, anims);
    setPhase("filling");
    focusSlot(Math.min(i, N - 1));
    maybeSubmit();
  };

  const onChange = (i: number, raw: string) => {
    const wasError = leaveError();
    const old = wasError ? "" : valsRef.current[i];
    const typed = raw.replace(/\D/g, "");
    if (!typed) {
      if (old) commit(valsRef.current.map((v, k) => (k === i ? "" : v)), [{ i, prev: old, next: "", delay: 0 }]);
      setPhase("filling");
      return;
    }
    let ch = typed;
    if (old && typed.length === old.length + 1) ch = typed.startsWith(old) ? typed.slice(old.length) : typed.slice(0, 1);
    if (ch.length > 1) {
      distribute(ch, wasError ? 0 : i);
      return;
    }
    const at = wasError ? 0 : i;
    const next = valsRef.current.map((v, k) => (k === at ? ch : v));
    commit(next, [{ i: at, prev: wasError ? "" : old, next: ch, delay: 0 }]);
    setPhase("filling");
    if (at < N - 1) {
      const after = next.findIndex((v, k) => k > at && !v);
      const before = next.findIndex((v) => !v);
      focusSlot(after !== -1 ? after : before !== -1 ? before : at + 1);
    }
    maybeSubmit();
  };

  const clearAt = (i: number) => {
    const old = valsRef.current[i];
    if (!old) return;
    commit(valsRef.current.map((v, k) => (k === i ? "" : v)), [{ i, prev: old, next: "", delay: 0 }]);
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case "Backspace":
        e.preventDefault();
        if (leaveError()) { focusSlot(0); return; }
        if (valsRef.current[i]) clearAt(i);
        else if (i > 0) { clearAt(i - 1); focusSlot(i - 1); }
        setPhase("filling");
        break;
      case "Delete":
        e.preventDefault();
        if (leaveError()) { focusSlot(0); return; }
        clearAt(i);
        break;
      case "ArrowLeft": e.preventDefault(); focusSlot(i - 1); break;
      case "ArrowRight": e.preventDefault(); focusSlot(i + 1); break;
      case "Home": e.preventDefault(); focusSlot(0); break;
      case "End": e.preventDefault(); focusSlot(firstEmpty()); break;
      default: break;
    }
  };

  const onPaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    const only = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!only) return;
    e.preventDefault();
    const wasError = leaveError();
    distribute(only, wasError ? 0 : i);
  };

  /* Clicking into the middle of a half-typed code lands where the next digit goes. */
  const onFocus = (i: number) => {
    inputRefs.current[i]?.select();
    const target = firstEmpty();
    if (redirecting.current || valsRef.current.every(Boolean) || i <= target) return;
    redirecting.current = true;
    focusSlot(target);
    requestAnimationFrame(() => { redirecting.current = false; });
  };

  const onContinueClick = () => {
    reset(true);
    onContinue?.();
  };

  const busy = phase === "checking" || phase === "ok";
  const titleId = `${uid}-title`;
  const helpId = `${uid}-help`;
  const errId = `${uid}-err`;

  return (
    <section
      className={`qo qo-sheet relative w-full max-w-[420px] ${className}`}
      data-theme={theme}
      data-state={phase}
      data-wired={wired ? "" : undefined}
      data-reduced={reduced ? "" : undefined}
      aria-label="Phone verification"
    >
      <style>{CSS}</style>
      <span className="qo-grabber" aria-hidden="true" />

      <form className="qo-form" onSubmit={onSubmit} noValidate>
        <h2 className="qo-title" id={titleId}>
          <span className="qo-swap qo-swap--idle">Verify your number</span>
          <span className="qo-swap qo-swap--ok" aria-hidden={phase !== "ok"}>Verified successfully</span>
        </h2>
        <p className="qo-sub">
          <span className="qo-swap qo-swap--idle">
            Enter the 4-digit code we sent to <b>{destination}</b>.
          </span>
          <span className="qo-swap qo-swap--ok" aria-hidden={phase !== "ok"}>Your number has been verified.</span>
        </p>

        <div ref={wrapRef} className="qo-wrap">
          <div className="qo-wire" aria-hidden="true">
            {WIRES.map((w, i) => (
              <span key={w} ref={(el) => { wireRefs.current[i] = el; }} className="qo-bar" />
            ))}
          </div>

          <div className="qo-code" role="group" aria-labelledby={titleId} aria-describedby={`${helpId} ${errId}`}>
            {vals.map((v, i) => (
              <label
                key={i}
                ref={(el) => { slotRefs.current[i] = el; }}
                className="qo-slot"
                data-filled={v ? "" : undefined}
              >
                <span className="sr-only">Digit {i + 1} of {N}</span>
                <input
                  ref={(el) => { inputRefs.current[i] = el; }}
                  className="qo-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={N}
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  enterKeyHint="done"
                  value={v}
                  disabled={busy}
                  aria-invalid={phase === "error" ? true : undefined}
                  onChange={(e) => onChange(i, e.target.value)}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  onPaste={(e) => onPaste(i, e)}
                  onFocus={() => onFocus(i)}
                />
                <span ref={(el) => { winRefs.current[i] = el; }} className="qo-win" aria-hidden="true">
                  <span ref={(el) => { digitRefs.current[i] = el; }} className="qo-digit">{v}</span>
                </span>
                <span ref={(el) => { glowRefs.current[i] = el; }} className="qo-glow" aria-hidden="true" />
                <svg ref={(el) => { sparkRefs.current[i] = el; }} className="qo-spark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
                  <rect ref={(el) => { arcRefs.current[i] = el; }} className="qo-arc" x="1" y="1" width="62" height="62" rx="15" pathLength={1} strokeLinecap="round" />
                </svg>
              </label>
            ))}
          </div>

          {/* What the four become. Two rings: the second leaves later and travels further. */}
          <div className="qo-seal" aria-hidden="true">
            <span className="qo-ring" />
            <span className="qo-ring qo-ring--wide" />
            <span className="qo-tile">
              <span className="qo-sheen" />
              <svg viewBox="0 0 40 40" fill="none" focusable="false">
                <path className="qo-check" d="M11 20.5 L17.5 27 L29 15" pathLength={1} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </div>

          <div ref={burstRef} className="qo-burst" aria-hidden="true" />
        </div>

        <p className="qo-err" id={errId}>{phase === "error" ? ERROR_MSG : ""}</p>

        <div className="qo-actions">
          <p className="qo-foot" id={helpId} aria-hidden={phase === "ok"}>
            <span className="sr-only">Four digits. You can paste the whole code into any box. </span>
            <span>Use code <b>{expected}</b></span>
          </p>
          <div className="qo-done" inert={phase !== "ok"}>
            <span className="qo-secure">
              <Lock className="size-4" aria-hidden="true" strokeWidth={2} />
              Verified and secure
            </span>
            <button ref={continueRef} type="button" className="qo-cta" onClick={onContinueClick}>
              Continue
            </button>
          </div>
        </div>

        <button type="submit" className="sr-only" disabled={busy}>Verify code</button>
      </form>

      <p className="sr-only" role="status" aria-live="polite">{status}</p>
    </section>
  );
}

const CSS = `
.qo[data-theme="dark"] {
  --qo-card: #16181f; --qo-card-2: #0f1116; --qo-sunk: #1b1d26; --qo-focus-bg: #1c1e2c; --qo-check-bg: #1a1c2a;
  --qo-text: #f1f3f9; --qo-muted: rgba(241,243,249,.60); --qo-strong: rgba(241,243,249,.78);
  --qo-line: rgba(241,243,249,.16); --qo-grab: rgba(241,243,249,.14);
  --qo-iris: #6a5cff; --qo-iris-lift: #aca2ff; --qo-iris-glow: rgba(106,92,255,.38);
  --qo-iris-ring: rgba(106,92,255,.14); --qo-iris-edge: rgba(106,92,255,.66); --qo-iris-haze: rgba(106,92,255,.22);
  --qo-ok: #2fe39b; --qo-ok-lift: #c9ffe8; --qo-ok-text: #2fe39b; --qo-ok-glow: rgba(47,227,155,.30); --qo-ok-haze: rgba(47,227,155,.34);
  --qo-ok-slot: #0f2119; --qo-tile: #0f2a20; --qo-cta: #2fe39b; --qo-cta-text: #032a1c;
  --qo-bad-text: #ff9ba4; --qo-bad-bg: rgba(255,77,94,.13); --qo-bad-edge: rgba(255,77,94,.75);
  --qo-shadow: inset 0 1px 0 rgba(255,255,255,.05), 0 40px 80px -34px rgba(0,0,0,.95), 0 0 0 1px rgba(255,255,255,.04);
  color-scheme: dark;
}
.qo[data-theme="light"] {
  --qo-card: #ffffff; --qo-card-2: #f5f6fb; --qo-sunk: #eef0f6; --qo-focus-bg: #f2f0ff; --qo-check-bg: #f0eeff;
  --qo-text: #14162a; --qo-muted: rgba(20,22,42,.62); --qo-strong: rgba(20,22,42,.86);
  --qo-line: rgba(20,22,42,.14); --qo-grab: rgba(20,22,42,.14);
  --qo-iris: #5b4cf0; --qo-iris-lift: #6a5cff; --qo-iris-glow: rgba(106,92,255,.24);
  --qo-iris-ring: rgba(106,92,255,.14); --qo-iris-edge: rgba(91,76,240,.6); --qo-iris-haze: rgba(106,92,255,.18);
  --qo-ok: #0fae74; --qo-ok-lift: #067a50; --qo-ok-text: #067a50; --qo-ok-glow: rgba(15,174,116,.24); --qo-ok-haze: rgba(15,174,116,.26);
  --qo-ok-slot: #e7f8f0; --qo-tile: #e4f7ee; --qo-cta: #087f55; --qo-cta-text: #ffffff;
  --qo-bad-text: #c42335; --qo-bad-bg: rgba(229,54,74,.08); --qo-bad-edge: rgba(229,54,74,.7);
  --qo-shadow: inset 0 1px 0 #ffffff, 0 34px 70px -34px rgba(40,36,110,.30), 0 0 0 1px rgba(20,22,42,.07);
  color-scheme: light;
}
.qo {
  --qo-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --qo-slot-w: clamp(54px, 16.5vw, 66px);
  /* the 2×2 overhangs the row by 0.725 of a box top and bottom; that much plus air stays clear */
  --qo-fold-clear: calc(var(--qo-slot-w) * 0.725 + 40px);
  --qo-err-reserve: 36px; --qo-err-gap: 14px;
  padding: 16px 24px 26px; border-radius: 30px; overflow: hidden; text-align: center;
  background: linear-gradient(170deg, var(--qo-card), var(--qo-card-2));
  box-shadow: var(--qo-shadow); color: var(--qo-text);
  font-family: Poppins, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 16px; line-height: 1.5; -webkit-font-smoothing: antialiased;
}
.qo *, .qo *::before, .qo *::after { box-sizing: border-box; }
.qo-grabber { display: block; width: 40px; height: 4px; margin: 0 auto 26px; border-radius: 99px; background: var(--qo-grab); }
.qo-form { position: relative; z-index: 1; margin: 0; }
.qo-title, .qo-sub { position: relative; display: grid; }
.qo-swap { grid-area: 1 / 1; transition: opacity .5s var(--qo-ease), transform .5s var(--qo-ease); }
.qo-title { margin: 0 0 10px; font-size: clamp(19px, 5.4vw, 22px); font-weight: 600; letter-spacing: -.01em; line-height: 1.3; }
.qo-sub { margin: 0 0 var(--qo-fold-clear); font-size: 13.5px; line-height: 1.6; color: var(--qo-muted); text-wrap: balance; }
.qo-sub b { font-weight: 600; }
.qo-swap--ok { opacity: 0; transform: translateY(6px); pointer-events: none; }
.qo[data-state="ok"] .qo-swap--idle { opacity: 0; transform: translateY(-6px); transition-duration: .26s; }
.qo[data-state="ok"] .qo-title .qo-swap--ok { opacity: 1; transform: none; color: var(--qo-ok-text); transition-delay: .24s; }
.qo[data-state="ok"] .qo-sub .qo-swap--ok { opacity: 1; transform: none; transition-delay: .3s; }

.qo-wrap { position: relative; isolation: isolate; }
.qo-code { position: relative; z-index: 2; display: flex; justify-content: center; gap: 14px; }
.qo-slot {
  position: relative; width: var(--qo-slot-w); aspect-ratio: 1; border-radius: 16px;
  background: var(--qo-sunk); box-shadow: inset 0 0 0 1px var(--qo-line); cursor: text;
  transition: box-shadow .26s var(--qo-ease), background-color .26s var(--qo-ease);
}
.qo-slot:focus-within { background: var(--qo-focus-bg); box-shadow: inset 0 0 0 1.6px var(--qo-iris), 0 0 0 5px var(--qo-iris-ring); }
.qo-input {
  position: absolute; inset: 0; z-index: 3; width: 100%; height: 100%; padding: 0; border: 0; border-radius: inherit;
  background: transparent; font: inherit; font-size: clamp(20px, 6vw, 25px); font-weight: 600;
  color: transparent; caret-color: transparent; text-align: center; outline: none; -webkit-tap-highlight-color: transparent;
}
.qo-input::selection { background: transparent; }
.qo-input:disabled { cursor: default; }
/* once verified the inputs leave the layout, so no autofill layer can sit over the tile */
.qo[data-state="ok"] .qo-input { display: none; }
.qo-win { position: absolute; inset: 0; z-index: 2; overflow: hidden; border-radius: inherit; contain: paint; }
.qo-digit {
  position: absolute; inset: 0; display: grid; place-items: center; font-size: clamp(20px, 6vw, 25px); font-weight: 600;
  font-variant-numeric: tabular-nums; line-height: 1; color: var(--qo-text); transition: color .3s var(--qo-ease);
}
/* a caret, only in the box that is focused and still empty */
.qo-slot:focus-within:not([data-filled]) .qo-win::after {
  content: ""; position: absolute; left: 50%; top: 30%; width: 2px; height: 40%; margin-left: -1px; border-radius: 2px;
  background: var(--qo-iris-lift); animation: qo-blink 1.1s steps(1, end) infinite;
}
@keyframes qo-blink { 0%, 55% { opacity: 1 } 56%, 100% { opacity: 0 } }
.qo-glow {
  position: absolute; inset: -10%; z-index: 1; pointer-events: none; border-radius: 21px; opacity: 0;
  background: radial-gradient(56% 56% at 50% 50%, var(--qo-iris-glow), transparent 72%);
}
.qo-spark { position: absolute; inset: 0; z-index: 4; width: 100%; height: 100%; overflow: visible; pointer-events: none; opacity: 0; }
.qo-arc { fill: none; stroke: var(--qo-iris); stroke-width: 2; stroke-dasharray: .32 .68; stroke-dashoffset: 1; filter: drop-shadow(0 0 5px var(--qo-iris-glow)); }

.qo-wire { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.qo-bar {
  position: absolute; border-radius: 2px; opacity: 0; transform: scale(0);
  background: var(--qo-iris-lift); box-shadow: 0 0 6px var(--qo-iris-glow), 0 0 14px var(--qo-iris-haze);
  transition: background-color .3s var(--qo-ease), box-shadow .3s var(--qo-ease);
}

/* checking: the boxes take indigo outlines for the fold */
.qo[data-state="checking"] .qo-slot { background: var(--qo-check-bg); box-shadow: inset 0 0 0 1.6px var(--qo-iris-edge); }
/* the circuit closes: edges and filaments hand over to the outcome's colour together */
.qo[data-wired] .qo-slot { background: var(--qo-ok-slot); box-shadow: inset 0 0 0 1.8px var(--qo-ok); }
.qo[data-wired] .qo-digit { color: var(--qo-ok-lift); }
.qo[data-wired] .qo-bar { background: var(--qo-ok-lift); box-shadow: 0 0 8px var(--qo-ok-glow), 0 0 20px var(--qo-ok-haze); }
.qo[data-wired] .qo-glow { background: radial-gradient(56% 56% at 50% 50%, var(--qo-ok-glow), transparent 72%); }

/* error: all four fill, a calm colour change, no shake */
.qo[data-state="error"] .qo-slot, .qo[data-state="error"] .qo-slot:focus-within { background: var(--qo-bad-bg); box-shadow: inset 0 0 0 1.6px var(--qo-bad-edge); }
.qo[data-state="error"] .qo-digit { color: var(--qo-bad-text); }
.qo-err {
  margin: var(--qo-err-gap) 0 0; min-height: var(--qo-err-reserve); font-size: 12.5px; font-weight: 500; line-height: 18px;
  color: var(--qo-bad-text); opacity: 0; transform: translateY(-4px); transition: opacity .3s var(--qo-ease), transform .3s var(--qo-ease);
}
.qo[data-state="error"] .qo-err { opacity: 1; transform: none; }

.qo-seal { position: absolute; inset: 0; z-index: 3; display: grid; place-items: center; pointer-events: none; }
.qo-tile, .qo-ring { grid-area: 1 / 1; border-radius: 16px; }
.qo-tile {
  position: relative; display: grid; place-items: center; width: var(--qo-slot-w); height: var(--qo-slot-w); overflow: hidden;
  background: var(--qo-tile); box-shadow: inset 0 0 0 2px var(--qo-ok), 0 12px 34px -8px var(--qo-ok-glow);
  opacity: 0; transform: scale(.32); transition: opacity .18s linear, transform .66s var(--qo-ease);
}
.qo[data-state="ok"] .qo-tile { opacity: 1; transform: scale(1); transition-delay: .04s; }
.qo-sheen {
  position: absolute; inset: -40%; pointer-events: none; opacity: 0; transform: translateX(-120%);
  background: linear-gradient(74deg, transparent 38%, rgba(255,255,255,.42) 50%, transparent 62%);
}
.qo[data-state="ok"] .qo-sheen { animation: qo-sheen .75s cubic-bezier(.3, 0, .2, 1) .46s both; }
@keyframes qo-sheen { from { opacity: .9; transform: translateX(-120%) } to { opacity: 0; transform: translateX(120%) } }
.qo-tile svg { position: relative; width: 26px; height: 26px; }
.qo-check { stroke: var(--qo-ok-lift); stroke-width: 3.6; stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset .4s var(--qo-ease); }
.qo[data-state="ok"] .qo-check { stroke-dashoffset: 0; transition-delay: .3s; }
.qo-ring { width: var(--qo-slot-w); height: var(--qo-slot-w); box-shadow: 0 0 0 2px var(--qo-ok); opacity: 0; transform: scale(.8); }
.qo-ring--wide { box-shadow: 0 0 0 1px var(--qo-ok); }
.qo[data-state="ok"] .qo-ring { animation: qo-shock .85s cubic-bezier(.2, .7, .3, 1) .08s both; }
.qo[data-state="ok"] .qo-ring--wide { animation: qo-shock-wide 1.15s cubic-bezier(.16, .8, .24, 1) .2s both; }
@keyframes qo-shock { from { opacity: .85; transform: scale(.8) } to { opacity: 0; transform: scale(2.2) } }
@keyframes qo-shock-wide { from { opacity: .45; transform: scale(.9) } to { opacity: 0; transform: scale(3.6) } }
.qo[data-state="ok"][data-reduced] .qo-code { opacity: 0; transition: opacity .2s linear; }

.qo-burst { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; pointer-events: none; }
.qo-mote {
  grid-area: 1 / 1; width: 7px; height: 7px; border-radius: 50%; opacity: 0;
  background: var(--qo-ok); box-shadow: 0 0 7px var(--qo-ok-glow), 0 0 16px var(--qo-ok-haze);
}
.qo-mote--sm { width: 3.5px; height: 3.5px; }
.qo-mote--lg { width: 8px; height: 8px; }
.qo-mote--pale { background: var(--qo-ok-lift); }

/* the helper line and the success row share one cell, so the swap is a cross-fade in place */
.qo-actions { display: grid; margin-top: calc(var(--qo-fold-clear) - var(--qo-err-gap) - var(--qo-err-reserve)); min-height: 40px; }
.qo-foot, .qo-done {
  grid-area: 1 / 1; margin: 0; display: flex; align-items: center; justify-content: center; gap: 8px;
  transition: opacity .4s var(--qo-ease), transform .4s var(--qo-ease);
}
.qo-foot { font-size: 13px; color: var(--qo-muted); }
.qo-foot b { font-weight: 600; letter-spacing: .05em; color: var(--qo-strong); }
.qo-done { flex-direction: column; gap: 14px; opacity: 0; transform: translateY(8px); pointer-events: none; }
.qo[data-state="ok"] .qo-foot { opacity: 0; transform: translateY(-8px); pointer-events: none; }
.qo[data-state="ok"] .qo-done { opacity: 1; transform: none; pointer-events: auto; transition-delay: .44s; }
.qo-secure { display: inline-flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; color: var(--qo-ok-text); }
.qo-cta {
  min-height: 44px; padding: 0 34px; border: 0; border-radius: 99px; background: var(--qo-cta); color: var(--qo-cta-text);
  font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer; transition: transform .24s var(--qo-ease), filter .2s;
}
.qo-cta:hover { filter: brightness(1.07); }
.qo-cta:active { transform: scale(.97); }
.qo-cta:focus-visible { outline: 2px solid var(--qo-ok); outline-offset: 3px; }
.qo .sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0; }

@media (max-height: 700px) {
  .qo { padding: 14px 20px 20px; }
  .qo-grabber { margin-bottom: 18px; }
}
@media (prefers-reduced-motion: reduce) {
  .qo *, .qo *::before, .qo *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
  .qo .qo-swap, .qo .qo-err, .qo .qo-tile, .qo .qo-foot, .qo .qo-done, .qo .qo-code { transition-duration: .2s !important; }
  .qo .qo-tile { transform: none; }
  .qo .qo-ring, .qo .qo-sheen { display: none; }
  .qo .qo-slot:focus-within:not([data-filled]) .qo-win::after { animation: none; }
}
`;
