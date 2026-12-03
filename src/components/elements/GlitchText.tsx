"use client";

import React from "react";

/* Template 3 — Glitch + gradient colorful text.
   Self-contained, scoped to .ax-glitch / .ax-gradient-text / .ax-glow-text. */

const STYLES = `
.ax-glitch-wrap {
  position: relative;
  width: 100%;
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--ax-bg, #04060d);
  padding: 1rem;
}
.ax-glitch {
  position: relative;
  display: inline-block;
  font-size: clamp(2.5rem, 9vw, 6rem);
  font-weight: 900;
  letter-spacing: 0.02em;
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
  background: linear-gradient(110deg, var(--ax-cyan, #22d3ee), var(--ax-blue, #3b82f6) 35%, var(--ax-violet, #8b5cf6) 65%, var(--ax-magenta, #e879f9));
  background-size: 220% 220%;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
  animation: ax-gradient-shift 9s ease infinite;
  filter: drop-shadow(0 0 18px rgba(34, 211, 238, 0.35)) drop-shadow(0 0 38px rgba(139, 92, 246, 0.2));
}
.ax-glitch::before,
.ax-glitch::after {
  content: attr(data-text);
  position: absolute;
  inset: 0;
  background: var(--ax-bg, #04060d);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
  clip-path: inset(0 0 0 0);
}
.ax-glitch::before {
  left: 2px;
  text-shadow: -2px 0 var(--ax-magenta, #e879f9);
  animation: ax-glitch-1 3.6s infinite linear alternate-reverse;
}
.ax-glitch::after {
  left: -2px;
  text-shadow: 2px 0 var(--ax-cyan, #22d3ee);
  animation: ax-glitch-2 2.8s infinite linear alternate-reverse;
}
@keyframes ax-gradient-shift {
  0%, 100% { background-position: 0% 50%; }
  50%      { background-position: 100% 50%; }
}
@keyframes ax-glitch-1 {
  0%   { clip-path: inset(10% 0 85% 0); }
  20%  { clip-path: inset(80% 0 5% 0); }
  40%  { clip-path: inset(40% 0 45% 0); }
  60%  { clip-path: inset(65% 0 20% 0); }
  80%  { clip-path: inset(20% 0 70% 0); }
  100% { clip-path: inset(50% 0 35% 0); }
}
@keyframes ax-glitch-2 {
  0%   { clip-path: inset(75% 0 10% 0); }
  20%  { clip-path: inset(15% 0 70% 0); }
  40%  { clip-path: inset(55% 0 30% 0); }
  60%  { clip-path: inset(30% 0 60% 0); }
  80%  { clip-path: inset(85% 0 5% 0); }
  100% { clip-path: inset(40% 0 45% 0); }
}
@media (prefers-reduced-motion: reduce) {
  .ax-glitch, .ax-glitch::before, .ax-glitch::after { animation: none; }
}
`;

export interface GlitchTextProps {
  text?: string;
  children?: React.ReactNode;
  className?: string;
}

export default function GlitchText({ text = "Tuncay", children, className = "" }: GlitchTextProps) {
  const content = (typeof children === "string" ? children : text) || "Tuncay";
  return (
    <div className={`ax-glitch-wrap ${className}`}>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <span className="ax-glitch" data-text={content}>
        {content}
      </span>
    </div>
  );
}
