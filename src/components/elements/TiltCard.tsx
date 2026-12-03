"use client";

import React, { useRef } from "react";

/* Template 4 — 3D tilt glass card.
   Self-contained, scoped to .ax-card / .ax-reveal. Accepts children; falls back
   to a demo card when no props/children are supplied (gallery injection). */

const STYLES = `
.ax-tilt-perspective {
  perspective: 1200px;
  width: 100%;
  display: flex;
  justify-content: center;
  padding: 1rem;
}
.ax-glass {
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(140, 170, 220, 0.12);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-radius: 1.1rem;
}
.ax-card {
  position: relative;
  width: 100%;
  max-width: 22rem;
  background: linear-gradient(155deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));
  border: 1px solid rgba(140, 170, 220, 0.12);
  border-radius: 1.1rem;
  overflow: hidden;
  transition:
    transform 0.5s cubic-bezier(0.16, 1, 0.3, 1),
    border-color 0.4s ease,
    box-shadow 0.5s ease;
}
.ax-card::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(135deg, rgba(34, 211, 238, 0.6), transparent 40%, transparent 60%, rgba(139, 92, 246, 0.5));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0;
  transition: opacity 0.45s ease;
  pointer-events: none;
}
.ax-card:hover {
  transform: translateY(-8px);
  border-color: rgba(34, 211, 238, 0.35);
  box-shadow: 0 24px 60px -20px rgba(34, 211, 238, 0.25), 0 0 40px -10px rgba(139, 92, 246, 0.25);
}
.ax-card:hover::before { opacity: 1; }
`;

export interface TiltCardProps {
  title?: string;
  description?: string;
  href?: string;
  badge?: string;
  children?: React.ReactNode;
  className?: string;
}

export default function TiltCard({
  title,
  description,
  href,
  badge,
  children,
  className = "",
}: TiltCardProps) {
  const ref = useRef<HTMLAnchorElement>(null);

  const onMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `translateY(-8px) rotateX(${py * -8}deg) rotateY(${px * 8}deg)`;
    el.style.setProperty("--gx", `${(px + 0.5) * 100}%`);
    el.style.setProperty("--gy", `${(py + 0.5) * 100}%`);
  };
  const onLeave = () => {
    const el = ref.current;
    if (el) el.style.transform = "";
  };

  return (
    <div className="ax-tilt-perspective">
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <a
        ref={ref}
        href={href ?? "#"}
        target="_blank"
        rel="noopener noreferrer"
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        className={`ax-card group block p-6 will-change-transform ${className}`}
        style={{
          transformStyle: "preserve-3d",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background:
              "radial-gradient(420px circle at var(--gx,50%) var(--gy,50%), rgba(34,211,238,0.14), transparent 45%)",
          }}
        />

        {children ? (
          <div className="relative">{children}</div>
        ) : (
          <div className="relative">
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-lg font-semibold text-white font-mono group-hover:text-cyan-300 transition-colors">
                {title ?? "Tilt Card"}
              </h3>
            </div>
            <p className="relative text-slate-400 text-sm mb-5 leading-relaxed">
              {description ?? "A 3D tilt glass card that follows your cursor with a glowing halo."}
            </p>
            {badge && (
              <span className="relative inline-block px-3 py-1 rounded-full text-xs bg-cyan-500/15 border border-cyan-400/30 text-cyan-200">
                {badge}
              </span>
            )}
          </div>
        )}
      </a>
    </div>
  );
}
