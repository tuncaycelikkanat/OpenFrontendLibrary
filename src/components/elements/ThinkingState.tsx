"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/* ─────────────────────────────────────────────────────────
 * THINKING STATE — an expandable agent trace
 *
 * A header with a shimmering "working" label that settles into
 * a quiet "done" label, and a trace that drops open beneath it
 * on a hairline rail. The run plays once, auto-collapses, and
 * stays expandable afterwards.
 *
 * Variants:
 *   steps      step list — spinner on the live step, checks after
 *   reasoning  short prose thoughts
 *   search     a query line, then clickable sources read
 *   coding     tool trace — reads, edits (+/− counts), commands
 *
 * Props: variant, rows (ThinkingRow[]), activeLabel, doneLabel,
 * query (search), moreLabel (search footer), icon, defaultExpanded,
 * onSettled, className. All content comes from props.
 *
 * Themed with the shadcn variables so it follows light and dark
 * mode. Reduced motion skips the shimmer and the entrance motion.
 *
 * Adapted from Beautiful UI (beautifului.dev), MIT License © 2026 Shane Levine.
 * ───────────────────────────────────────────────────────── */

const KEYFRAMES = `
@keyframes ts-shimmer{from{-webkit-mask-position:150% 0;mask-position:150% 0}to{-webkit-mask-position:-50% 0;mask-position:-50% 0}}
@keyframes ts-up{from{opacity:.4;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
@keyframes ts-fade{from{opacity:.4}to{opacity:1}}
@keyframes ts-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){[style*="ts-shimmer"]{animation:none!important;opacity:0}[style*="ts-up"],[style*="ts-fade"]{animation:none!important}}
`;

const EASE = "cubic-bezier(0.23,1,0.32,1)";
/* hold → open → first rows → all rows → settle → collapse */
const STAGES = [400, 500, 1600, 2400, 1600];

export type ThinkingVariant = "steps" | "reasoning" | "search" | "coding";

/** glyph shown before a row in the coding variant */
export type ThinkingToolKind = "read" | "edit" | "run" | "search";

export type ThinkingRow = {
  /** main text: a step, a thought, a source title or a tool name */
  primary: string;
  /** quieter trailing text: a count, a domain or a file name */
  secondary?: string;
  /** render `secondary` in monospace */
  mono?: boolean;
  /** lines added (coding) */
  add?: number;
  /** lines removed (coding) */
  del?: number;
  /** link target (search) */
  href?: string;
  /** optional favicon URL for a search source */
  iconUrl?: string;
  /** tool glyph (coding) */
  kind?: ThinkingToolKind;
};

export type ThinkingStateProps = {
  variant?: ThinkingVariant;
  /** trace rows, revealed in order while the run plays */
  rows: ThinkingRow[];
  /** shimmering label while working, e.g. "Thinking" */
  activeLabel: string;
  /** settled label, e.g. "Thought for 4 seconds" */
  doneLabel: string;
  /** search query shown above the sources (search variant) */
  query?: string;
  /** quiet footer after the sources, e.g. "+7 more" (search variant) */
  moreLabel?: string;
  /** replaces the default sparkle glyph */
  icon?: ReactNode;
  /** keep the trace open after the run settles */
  defaultExpanded?: boolean;
  /** fires once when the trace has finished */
  onSettled?: () => void;
  /** fires when a coding row is selected or cleared */
  onSelectRow?: (row: ThinkingRow | null) => void;
  className?: string;
};

function useSequence(steps: number[]) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (stage >= steps.length - 1) return;
    const t = setTimeout(() => setStage((s) => s + 1), steps[stage]);
    return () => clearTimeout(t);
  }, [stage, steps]);
  return stage;
}

function Shimmer({ children }: { children: ReactNode }) {
  const mask: CSSProperties = {
    WebkitMaskImage: "linear-gradient(90deg, transparent 35%, #000 50%, transparent 65%)",
    maskImage: "linear-gradient(90deg, transparent 35%, #000 50%, transparent 65%)",
    WebkitMaskSize: "200% 100%",
    maskSize: "200% 100%",
    animation: "ts-shimmer 1.4s linear infinite",
  };
  return (
    <span className="relative inline-grid whitespace-nowrap">
      <span className="col-start-1 row-start-1 text-muted-foreground">{children}</span>
      <span aria-hidden className="col-start-1 row-start-1 text-foreground" style={mask}>
        {children}
      </span>
    </span>
  );
}

function Icon({ children, size = 14, sw = 2, className = "" }: { children: ReactNode; size?: number; sw?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      {children}
    </svg>
  );
}

const TOOL_GLYPHS: Record<ThinkingToolKind, ReactNode> = {
  read: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </>
  ),
  edit: <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" />,
  run: <path d="M4 17l6-5-6-5M12 19h8" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
};

function SourceMark({ iconUrl }: { iconUrl?: string }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground ring-1 ring-border">
      {iconUrl ? (
        <img src={iconUrl} alt="" className="size-full object-cover" />
      ) : (
        <Icon size={10} sw={2.2}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.5 12h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </Icon>
      )}
    </span>
  );
}

export function ThinkingState({
  variant = "steps",
  rows,
  activeLabel,
  doneLabel,
  query,
  moreLabel,
  icon,
  defaultExpanded = false,
  onSettled,
  onSelectRow,
  className = "",
}: ThinkingStateProps) {
  const stage = useSequence(STAGES);
  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  const autoExpanded = defaultExpanded || (stage >= 1 && stage < 4);
  const expanded = manualExpanded ?? autoExpanded;
  const working = stage < 3;
  /* with defaultExpanded the first row is on screen from the first frame */
  const first = defaultExpanded ? 1 : 0;
  const visible = stage < 1 ? Math.min(first, rows.length) : stage < 2 ? Math.min(Math.max(first, 1), rows.length) : stage === 2 ? Math.min(2, rows.length) : rows.length;

  /* the rail grows with the trace */
  const traceRef = useRef<HTMLDivElement>(null);
  const [railHeight, setRailHeight] = useState(0);
  useLayoutEffect(() => {
    if (traceRef.current) setRailHeight(traceRef.current.offsetHeight);
  }, [visible, expanded, variant, stage]);

  const settledRef = useRef(false);
  useEffect(() => {
    if (working || settledRef.current) return;
    settledRef.current = true;
    onSettled?.();
  }, [working, onSettled]);

  const rowBase = "flex min-h-7 w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-left";
  const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div
      className={`flex w-full max-w-[380px] flex-col text-foreground ${className}`}
      style={{ minHeight: working || expanded ? 176 : undefined, transition: `min-height 400ms ${EASE}` }}
    >
      <style dangerouslySetInnerHTML={{ __html: KEYFRAMES }} />

      {/* header */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setManualExpanded((current) => !(current ?? autoExpanded))}
        className={`-mx-1.5 flex w-fit items-center gap-2 rounded-lg px-1.5 py-1 transition-colors duration-100 hover:bg-muted ${focusRing}`}
      >
        <span className={`flex shrink-0 transition-colors duration-200 ${working ? "text-foreground/70" : "text-muted-foreground"}`}>
          {icon ?? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
            </svg>
          )}
        </span>
        <span role="status" aria-live="polite" className="text-[13px] font-medium">
          {working ? (
            <Shimmer>{activeLabel}</Shimmer>
          ) : (
            <span className="whitespace-nowrap text-muted-foreground" style={{ animation: "ts-fade 350ms ease-out both" }}>
              {doneLabel}
            </span>
          )}
        </span>
        <Icon size={14} sw={2.2} className="text-muted-foreground transition-transform duration-300">
          <path d="M6 9l6 6 6-6" style={{ transformOrigin: "center", transform: expanded ? "rotate(180deg)" : "none", transition: `transform 300ms ${EASE}` }} />
        </Icon>
      </button>

      {/* trace */}
      <div
        className="grid transition-[grid-template-rows,opacity] duration-300"
        style={{ gridTemplateRows: expanded ? "1fr" : "0fr", opacity: expanded ? 1 : 0, transitionTimingFunction: EASE }}
        aria-hidden={!expanded}
      >
        <div className="overflow-hidden">
          <div className="relative ml-[5px] mt-1 pl-4">
            <span
              aria-hidden
              className="absolute left-[3px] w-px bg-border"
              style={{ top: -6, height: railHeight ? railHeight - 2 : 0, transition: `height 500ms ${EASE}` }}
            />
            <div ref={traceRef} className="flex flex-col gap-1 py-1">
              {variant === "search" && query && (
                <div className="flex h-6 items-center gap-2 px-1.5" style={{ animation: expanded ? `ts-up 300ms ${EASE} both` : undefined }}>
                  <Icon size={14} className="text-muted-foreground">{TOOL_GLYPHS.search}</Icon>
                  <span className="truncate text-[12.5px] text-muted-foreground">{query}</span>
                </div>
              )}

              {rows.slice(0, visible).map((row, i) => {
                const live = variant === "steps" && working && i === visible - 1;
                const content = (
                  <>
                    {variant === "steps" &&
                      (live ? (
                        <span
                          aria-hidden
                          className="size-3 shrink-0 rounded-full border-[1.5px] border-border border-t-foreground/70"
                          style={{ animation: "ts-spin 700ms linear infinite" }}
                        />
                      ) : (
                        <Icon size={14} sw={2.5} className="text-muted-foreground">
                          <path d="M20 6L9 17l-5-5" />
                        </Icon>
                      ))}
                    {variant === "search" && <SourceMark iconUrl={row.iconUrl} />}
                    {variant === "coding" && row.kind && (
                      <Icon size={13} className="text-muted-foreground">{TOOL_GLYPHS[row.kind]}</Icon>
                    )}
                    <span
                      className={`min-w-0 text-[12.5px] ${
                        variant === "reasoning"
                          ? "whitespace-normal leading-relaxed text-muted-foreground"
                          : `truncate font-medium text-foreground ${variant === "search" ? "underline decoration-transparent underline-offset-2 transition-colors duration-200 group-hover/src:decoration-foreground/40" : ""}`
                      }`}
                    >
                      {row.primary}
                    </span>
                    {row.secondary && (
                      <span className={`min-w-0 shrink truncate text-[11.5px] text-muted-foreground ${row.mono ? "font-mono" : ""}`}>
                        {row.secondary}
                      </span>
                    )}
                    {(row.add !== undefined || row.del !== undefined) && (
                      <span className="ml-auto shrink-0 font-mono text-[11px] tabular-nums">
                        {row.add !== undefined && <span className="text-emerald-600 dark:text-emerald-400">+{row.add}</span>}{" "}
                        {row.del !== undefined && <span className="text-rose-600 dark:text-rose-400">−{row.del}</span>}
                      </span>
                    )}
                  </>
                );
                const style = { animation: `ts-up 320ms ${EASE} ${i * 120}ms both` };
                const key = `${row.primary}-${i}`;

                if (variant === "search") {
                  return (
                    <a
                      key={key}
                      href={row.href}
                      target="_blank"
                      rel="noreferrer"
                      tabIndex={expanded ? 0 : -1}
                      className={`group/src ${rowBase} transition-colors duration-150 hover:bg-muted ${focusRing}`}
                      style={style}
                    >
                      {content}
                    </a>
                  );
                }

                if (variant === "coding") {
                  const on = selected === i;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      tabIndex={expanded ? 0 : -1}
                      onClick={() => {
                        setSelected(on ? null : i);
                        onSelectRow?.(on ? null : row);
                      }}
                      className={`${rowBase} transition-colors duration-150 ${on ? "bg-muted" : "hover:bg-muted/60"} ${focusRing}`}
                      style={style}
                    >
                      {content}
                    </button>
                  );
                }

                return (
                  <div key={key} className={rowBase} style={style}>
                    {content}
                  </div>
                );
              })}

              {variant === "search" && moreLabel && stage >= 3 && (
                <span className="px-1.5 text-[12px] text-muted-foreground" style={{ animation: "ts-fade 300ms ease-out both" }}>
                  {moreLabel}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


const DEMO_ROWS: ThinkingRow[] = [
  { primary: "Scanning repository structure", secondary: "12 files", mono: true },
  { primary: "Verifying component exports", secondary: "122 modules", mono: true },
  { primary: "Running production build", secondary: "1.47s", mono: true },
];

export default function ThinkingStatePreview(props: Partial<ThinkingStateProps>) {
  return (
    <div className="w-full max-w-md">
      <ThinkingState variant="steps" rows={props.rows ?? DEMO_ROWS} {...props} />
    </div>
  );
}
