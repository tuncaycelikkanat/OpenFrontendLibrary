"use client";

import * as React from "react";
import { Bot, Calendar, Check, MessageSquare, Phone, User, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "blue" | "violet" | "green" | "amber";

export interface FlowNode {
  id: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  tone?: Tone;
  /** Position of the node centre in percent of the canvas (used from 640 px up). */
  x: number;
  y: number;
}
export interface AgentFlowProps extends React.HTMLAttributes<HTMLDivElement> {
  nodes?: FlowNode[];
  /** Pairs of node ids. They light up in this order. */
  links?: [string, string][];
  /** Milliseconds per step. */
  stepDuration?: number;
}

const TONE: Record<Tone, string> = {
  blue: "bg-sky-200 text-sky-950",
  violet: "bg-violet-200 text-violet-950",
  green: "bg-emerald-300 text-emerald-950",
  amber: "bg-amber-200 text-amber-950",
};

const NODES: FlowNode[] = [
  { id: "caller", icon: Phone, title: "Customer calls", detail: "Door repair", tone: "blue", x: 18, y: 27 },
  { id: "agent", icon: Bot, title: "Agent answers", detail: "Picks up in 2 sec", tone: "violet", x: 50, y: 27 },
  { id: "calendar", icon: Calendar, title: "Finds a slot", detail: "Thu, 14:30", tone: "amber", x: 50, y: 73 },
  { id: "text", icon: MessageSquare, title: "Sends a text", detail: "Confirmed", tone: "green", x: 82, y: 73 },
  { id: "human", icon: User, title: "Hands over", detail: "Only if needed", tone: "blue", x: 82, y: 27 },
];
const LINKS: [string, string][] = [["caller", "agent"], ["agent", "calendar"], ["calendar", "text"], ["agent", "human"]];

/** Rounded elbow between two points; straight when they share a row or a column. */
function wire(a: FlowNode, b: FlowNode, w: number, h: number) {
  const x1 = (a.x / 100) * w, y1 = (a.y / 100) * h, x2 = (b.x / 100) * w, y2 = (b.y / 100) * h;
  if (Math.abs(x1 - x2) < 2 || Math.abs(y1 - y2) < 2) return `M${x1} ${y1}L${x2} ${y2}`;
  const mid = (x1 + x2) / 2, r = Math.min(14, Math.abs(mid - x1), Math.abs(y2 - y1) / 2);
  const sx = Math.sign(x2 - x1), sy = Math.sign(y2 - y1);
  return `M${x1} ${y1}H${mid - r * sx}Q${mid} ${y1} ${mid} ${y1 + r * sy}V${y2 - r * sy}Q${mid} ${y2} ${mid + r * sx} ${y2}H${x2}`;
}

export function AgentFlow({ nodes = NODES, links = LINKS, stepDuration = 1300, className, ...props }: AgentFlowProps) {
  const canvas = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const [step, setStep] = React.useState(0);
  const [reduced, setReduced] = React.useState(false);
  const [hovered, setHovered] = React.useState<string | null>(null);
  const total = links.length + 2; // one beat to start, one to rest

  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => { observer.disconnect(); query.removeEventListener("change", update); };
  }, []);

  React.useEffect(() => {
    if (reduced || hovered) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % total), stepDuration);
    return () => window.clearInterval(id);
  }, [reduced, hovered, stepDuration, total]);

  const shown = reduced ? total : step;
  const byId = React.useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const isLinkOn = (i: number) => (hovered ? links[i].includes(hovered) : i < shown);
  const isDone = (id: string) => {
    if (hovered) return id === hovered || links.some((l) => l.includes(hovered) && l.includes(id));
    return links[0]?.[0] === id || links.some((l, i) => l[1] === id && i < shown);
  };
  const current = hovered ?? (shown === 0 ? links[0]?.[0] : links[shown - 1]?.[1]);

  return (
    <div className={cn("w-full overflow-hidden rounded-xl border bg-background p-4 text-foreground sm:p-0", className)} {...props}>
      <style>{`@keyframes af-dash{to{stroke-dashoffset:-20}}`}</style>
      <div ref={canvas} className="relative sm:aspect-[16/9]">
        <div
          aria-hidden="true"
          className="absolute inset-0 hidden text-foreground/15 sm:block"
          style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "20px 20px", backgroundPosition: "10px 10px" }}
        />
        <svg className="absolute inset-0 hidden size-full sm:block" aria-hidden="true">
          {size.w > 0 && links.map(([from, to], i) => {
            const a = byId[from], b = byId[to];
            if (!a || !b) return null;
            const d = wire(a, b, size.w, size.h);
            const on = isLinkOn(i);
            return (
              <g key={`${from}-${to}`} fill="none" strokeWidth={1.5}>
                <path d={d} className="stroke-border" />
                <path
                  d={d}
                  className="stroke-sky-500 transition-opacity duration-500"
                  strokeDasharray="5 5"
                  style={{ opacity: on ? 1 : 0, animation: reduced ? undefined : "af-dash 1s linear infinite" }}
                />
              </g>
            );
          })}
        </svg>
        <ol className="relative flex flex-col gap-3 sm:absolute sm:inset-0 sm:block">
          {nodes.map((n) => {
            const done = isDone(n.id);
            const now = current === n.id;
            return (
              <li
                key={n.id}
                className="sm:absolute sm:w-[29%] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:left-[var(--x)] sm:top-[var(--y)]"
                style={{ "--x": `${n.x}%`, "--y": `${n.y}%` } as React.CSSProperties}
              >
                <div
                  onMouseEnter={() => setHovered(n.id)}
                  onMouseLeave={() => setHovered(null)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg border bg-background p-2.5 shadow-sm transition-[border-color,box-shadow,transform] duration-500",
                    now && "border-sky-500 shadow-lg shadow-sky-500/15 sm:-translate-y-0.5",
                  )}
                >
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-500", done ? TONE[n.tone ?? "blue"] : "bg-muted text-muted-foreground")}>
                    <n.icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{n.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{n.detail}</span>
                  </span>
                  <span className={cn("ml-auto grid size-4 shrink-0 place-items-center rounded-full bg-emerald-500 text-white transition-[opacity,transform] duration-300", done && !now ? "scale-100 opacity-100" : "scale-50 opacity-0")}>
                    <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export default AgentFlow;

