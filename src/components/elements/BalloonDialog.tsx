"use client";
// By AppVibed. Live demo and props: https://appvibed.com/components/balloon-dialog
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type BalloonDialogProps = { open: boolean; onClose: () => void; title: ReactNode; children?: ReactNode; /** Buttons at the bottom. */ actions?: ReactNode; /** Close when the space around it is pressed. */ dismissable?: boolean; closeLabel?: string; colors?: string[]; paper?: string; veil?: string; ink?: string; className?: string };

const css = `
.bln::backdrop{background:var(--bln-veil);animation:bln-fade .3s both}
@keyframes bln-fade{from{opacity:0}}
@keyframes bln-land{0%{transform:translateY(-115vh)}62%{transform:translateY(16px)}82%{transform:translateY(-7px)}100%{transform:none}}
@keyframes bln-fall{0%{transform:none}22%{transform:translateY(-14px) rotate(-2deg)}100%{transform:translateY(120vh) rotate(9deg)}}
@keyframes bln-sway{0%,100%{transform:rotate(-1.3deg)}50%{transform:rotate(1.3deg)}}
@keyframes bln-bob{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-9px) rotate(3deg)}}
@keyframes bln-pop{0%{transform:scale(1);opacity:1}45%{transform:scale(1.32);opacity:1}46%,100%{transform:scale(1.5);opacity:0}}
@keyframes bln-bits{0%,20%{opacity:0;transform:scale(.4)}30%{opacity:1}100%{opacity:0;transform:scale(1.7)}}
.bln-ride{animation:bln-land .9s cubic-bezier(.25,.7,.3,1) both}.bln-sway{animation:bln-sway 5s ease-in-out infinite;transform-origin:50% -120px}
.bln-b{animation:bln-bob 3.6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}.bln-bits{opacity:0;transform-box:fill-box;transform-origin:50% 50%}
.bln-out .bln-ride{animation:bln-fall .75s .16s cubic-bezier(.5,0,.9,.6) both}.bln-out::backdrop{opacity:0;transition:opacity .6s .3s}
.bln-out .bln-b{animation:bln-pop .22s both;animation-delay:var(--d)}.bln-out .bln-bits{animation:bln-bits .5s both;animation-delay:var(--d)}
@media (prefers-reduced-motion:reduce){.bln-ride,.bln-sway,.bln-b,.bln-out .bln-ride,.bln-out .bln-b,.bln-out .bln-bits{animation:none}}
`;
/** x, y, size of each balloon and the point of the card its string is tied to. */
const FLOCK = [[92, 74, 46, 90], [178, 44, 52, 150], [262, 78, 44, 210], [338, 48, 50, 270], [420, 72, 47, 330]];

export function BalloonDialog({ open, onClose, title, children, actions, dismissable = true, closeLabel = "Close", colors = ["#ff3d5a", "#ffd22e", "#2f7bff", "#ff7ab8", "#1fc77e"], paper = "#ffffff", veil = "rgba(20,16,48,.62)", ink = "#17132b", className = "" }: BalloonDialogProps) {
  const box = useRef<HTMLDialogElement>(null), [out, setOut] = useState(false), id = useId();
  useEffect(() => {
    const d = box.current!;
    if (open) { setOut(false); if (!d.open) d.showModal(); return; }
    if (!d.open) return;
    /* pop, drop, then really close */
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches; setOut(true);
    const t = window.setTimeout(() => { d.close(); setOut(false); }, calm ? 0 : 860);
    return () => window.clearTimeout(t);
  }, [open]);
  return (
    <dialog ref={box} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (dismissable && e.target === e.currentTarget) onClose(); }} className={`bln fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 ${out ? "bln-out" : ""} ${className}`} style={{ color: ink, ["--bln-veil" as string]: veil }}>
      <style>{css}</style>
      <div className="pointer-events-none grid h-full place-items-center overflow-y-auto p-4">
        <div className="bln-ride pointer-events-auto w-full max-w-[460px]"><div className="bln-sway">
          <svg viewBox="0 0 510 210" aria-hidden className="-mb-2 block w-full overflow-visible">
            {FLOCK.map(([x, y, r, to], i) => <g key={i} style={{ ["--d" as string]: `${i * 0.035}s` }}><g className="bln-b" style={{ animationDelay: `${-i * 0.7}s` }}><path d={`M${x} ${y + r * 1.24}Q${x + (i % 2 ? 14 : -14)} 160 ${to + 45} 212`} fill="none" stroke="#fff" strokeWidth="4" /><path d={`M${x} ${y + r * 1.2}l-9 13h18z`} fill={colors[i % colors.length]} /><ellipse cx={x} cy={y} rx={r} ry={r * 1.2} fill={colors[i % colors.length]} /><path d={`M${x - r * 0.52} ${y - r * 0.28}q4-${r * 0.42} ${r * 0.4}-${r * 0.55}`} fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="9" strokeLinecap="round" /></g><g className="bln-bits" stroke={colors[i % colors.length]} strokeWidth="11" strokeLinecap="round">{[0, 1, 2, 3, 4, 5, 6].map((k) => <path key={k} d={`M${x + Math.round(Math.cos(k * 0.9) * r * 0.7)} ${y + Math.round(Math.sin(k * 0.9) * r * 0.7)}L${x + Math.round(Math.cos(k * 0.9) * r * 1.1)} ${y + Math.round(Math.sin(k * 0.9) * r * 1.1)}`} />)}</g></g>)}
          </svg>
          <div className="relative rounded-[34px] px-6 pb-6 pt-7 sm:px-8 sm:pb-8" style={{ background: paper }}>
            <button type="button" onClick={onClose} aria-label={closeLabel} className="absolute right-4 top-4 grid size-11 place-items-center rounded-full outline-offset-2 transition-transform hover:rotate-90" style={{ background: ink }}><svg viewBox="0 0 20 20" className="size-4" aria-hidden><path d="M3 3l14 14M17 3L3 17" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></svg></button>
            <h2 id={id} className="max-w-[12ch] text-[clamp(38px,8vw,54px)] font-black leading-[.86] tracking-[-.075em]">{title}</h2>
            {children && <div className="mt-4 text-[18px] font-medium leading-[1.4]">{children}</div>}
            {actions && <div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
          </div>
        </div></div>
      </div>
    </dialog>
  );
}

export default BalloonDialog;
