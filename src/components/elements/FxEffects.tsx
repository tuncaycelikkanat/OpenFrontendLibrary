"use client";

import React, { useEffect } from "react";

/* Template 5 — Scroll progress bar + cursor glow (bonus, standalone).
   Self-contained. Renders demo content so the scroll progress is visible. */

const STYLES = `
.ax-fx-root {
  position: relative;
  width: 100%;
  min-height: 600px;
  background: var(--ax-bg, #04060d);
  color: #e2e8f0;
  overflow: hidden;
}
#ax-scroll-progress {
  position: fixed; top: 0; left: 0; right: 0; height: 2px; z-index: 100;
  transform-origin: left; transform: scaleX(0);
  background: linear-gradient(90deg, var(--ax-cyan, #22d3ee), var(--ax-violet, #8b5cf6), var(--ax-magenta, #e879f9));
  box-shadow: 0 0 12px rgba(34, 211, 238, 0.55);
}
#ax-cursor-glow {
  position: fixed; top: 0; left: 0; width: 460px; height: 460px;
  margin: -230px 0 0 -230px; z-index: 1; pointer-events: none; opacity: 0;
  transition: opacity 0.4s ease;
  background: radial-gradient(circle, rgba(34, 211, 238, 0.12), transparent 60%);
  --mx: 0px; --my: 0px;
  transform: translate3d(var(--mx), var(--my), 0);
  mix-blend-mode: screen;
}
@media (prefers-reduced-motion: reduce) {
  #ax-cursor-glow { display: none; }
}
`;

export interface FxEffectsProps {
  children?: React.ReactNode;
  className?: string;
}

export default function FxEffects({ children, className = "" }: FxEffectsProps) {
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const glow = document.getElementById("ax-cursor-glow");
    const bar = document.getElementById("ax-scroll-progress");

    const onMove = (e: MouseEvent) => {
      if (glow) {
        glow.style.setProperty("--mx", `${e.clientX}px`);
        glow.style.setProperty("--my", `${e.clientY}px`);
        glow.style.opacity = "1";
      }
    };
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const p = max > 0 ? doc.scrollTop / max : 0;
      if (bar) bar.style.transform = `scaleX(${p})`;
    };
    const hideGlow = () => {
      if (glow) glow.style.opacity = "0";
    };

    if (!prefersReduced) {
      window.addEventListener("mousemove", onMove);
      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("mouseleave", hideGlow);
    }
    onScroll();

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseleave", hideGlow);
    };
  }, []);

  return (
    <div className={`ax-fx-root ${className}`}>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <div id="ax-cursor-glow" aria-hidden="true" />
      <div id="ax-scroll-progress" aria-hidden="true" />

      {children ?? (
        <div className="relative z-10 mx-auto max-w-2xl px-6 py-24 space-y-24 text-center">
          <section>
            <h2 className="text-3xl font-black uppercase tracking-tight text-white">Scroll &amp; Move</h2>
            <p className="mt-4 text-white/60">Scroll to fill the top progress bar. Move your cursor for the glow.</p>
          </section>
          <section className="h-[60vh] flex items-center justify-center rounded-2xl border border-white/10 bg-white/5">
            <span className="text-white/40 font-mono text-sm">Section 02</span>
          </section>
          <section className="h-[60vh] flex items-center justify-center rounded-2xl border border-white/10 bg-white/5">
            <span className="text-white/40 font-mono text-sm">Section 03</span>
          </section>
          <section className="pb-24">
            <span className="text-white/40 font-mono text-sm">End</span>
          </section>
        </div>
      )}
    </div>
  );
}
