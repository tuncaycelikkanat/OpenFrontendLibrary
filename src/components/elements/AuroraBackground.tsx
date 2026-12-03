"use client";

import React from "react";

/* Template 1 — Animated Background (aurora + grid + noise + vignette).
   Self-contained: injects its own scoped CSS so it works standalone in the
   gallery preview iframes. Original CSS from TEMPLATES.txt, namespaced to .ax-aurora-*. */

const STYLES = `
.ax-aurora-root {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--ax-bg, #04060d);
}
.ax-aurora-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.ax-aurora-aurora {
  position: absolute;
  inset: -20%;
  background:
    radial-gradient(40% 40% at 20% 25%, rgba(34, 211, 238, 0.18), transparent 60%),
    radial-gradient(45% 45% at 80% 20%, rgba(139, 92, 246, 0.18), transparent 60%),
    radial-gradient(50% 50% at 60% 85%, rgba(232, 121, 249, 0.12), transparent 60%),
    radial-gradient(40% 40% at 15% 80%, rgba(59, 130, 246, 0.14), transparent 60%);
  filter: blur(20px);
  animation: ax-aurora-drift 22s ease-in-out infinite alternate;
}
.ax-aurora-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(120, 160, 220, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(120, 160, 220, 0.06) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 80% 70% at 50% 40%, #000 40%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 80% 70% at 50% 40%, #000 40%, transparent 100%);
  animation: ax-grid-pan 40s linear infinite;
}
.ax-aurora-noise {
  position: absolute;
  inset: 0;
  opacity: 0.035;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
.ax-aurora-vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 100% 100% at 50% 0%, transparent 55%, rgba(4, 6, 13, 0.85) 100%);
}
@keyframes ax-aurora-drift {
  0%   { transform: translate3d(0, 0, 0) scale(1); }
  50%  { transform: translate3d(2%, -2%, 0) scale(1.08); }
  100% { transform: translate3d(-2%, 2%, 0) scale(1.03); }
}
@keyframes ax-grid-pan {
  0%   { background-position: 0 0, 0 0; }
  100% { background-position: 48px 96px, 96px 48px; }
}
@media (prefers-reduced-motion: reduce) {
  .ax-aurora-aurora, .ax-aurora-grid { animation: none; }
}
`;

export interface AuroraBackgroundProps {
  children?: React.ReactNode;
  className?: string;
}

export default function AuroraBackground({ children, className = "" }: AuroraBackgroundProps) {
  return (
    <div className={`ax-aurora-root ${className}`}>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <div className="ax-aurora-layer ax-aurora-aurora" />
      <div className="ax-aurora-layer ax-aurora-grid" />
      <div className="ax-aurora-layer ax-aurora-noise" />
      <div className="ax-aurora-layer ax-aurora-vignette" />
      <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-6 text-center">
        {children ?? (
          <>
            <h3 className="text-2xl font-black uppercase tracking-tight text-white/90">Aurora</h3>
            <p className="mt-2 max-w-sm text-sm text-white/60">Animated background layer — drop your content on top.</p>
          </>
        )}
      </div>
    </div>
  );
}
