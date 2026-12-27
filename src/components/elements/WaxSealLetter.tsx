"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface WaxSealLetterProps extends Omit<React.HTMLAttributes<HTMLElement>, "defaultValue" | "onChange"> {
  /** Who gets the letter. Stands on the envelope. */
  to: string;
  value?: string;
  defaultValue?: string;
  onChange?: (text: string) => void;
  /** Runs when the seal is pressed. Throw or reject, and the letter comes back out. */
  onSend?: (text: string) => void | Promise<void>;
  placeholder?: string;
  maxLength?: number;
}

type Stage = "open" | "in" | "shut" | "sealed";

const WAX =
  "M61 7c9-2 15 3 23 7 9 5 19 7 24 16 4 8 2 17 5 26 3 10 5 19-1 28-5 8-14 10-21 17-7 6-13 14-23 14-9 0-16-6-25-9-9-4-20-5-26-14-5-8-3-18-6-27C8 55 3 45 8 35c4-9 15-11 23-17 9-6 19-9 30-11Z";

const wait = (time: number) => new Promise((done) => setTimeout(done, time));

/** A message field that is also the letter. Press the wax seal and it goes into the envelope. */
export function WaxSealLetter({ to, value, defaultValue = "", onChange, onSend, placeholder = "Dear…", maxLength = 220, className, ...props }: WaxSealLetterProps) {
  const [inner, setInner] = React.useState(defaultValue);
  const text = value ?? inner;
  const [stage, setStage] = React.useState<Stage>("open");
  const [failed, setFailed] = React.useState(false);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const again = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();
  const open = stage === "open";
  const shut = stage === "shut" || stage === "sealed";

  const write = (next: string) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };

  const send = async () => {
    if (!open || !text.trim()) return;
    const quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFailed(false);
    setStage("in");
    try {
      await Promise.all([onSend?.(text), wait(quick ? 0 : 780)]);
      setStage("shut");
      await wait(quick ? 0 : 620);
      setStage("sealed");
      await wait(quick ? 0 : 420);
      again.current?.focus({ preventScroll: true });
    } catch {
      setFailed(true);
      setStage("open");
    }
  };

  const restart = async () => {
    write("");
    setStage("shut");
    await wait(220);
    setStage("in");
    await wait(480);
    setStage("open");
    field.current?.focus({ preventScroll: true });
  };

  return (
    <section aria-label={`Letter to ${to}`} className={cn("relative aspect-[440/520] w-full max-w-[440px] select-none [perspective:1200px]", className)} {...props}>
      <div className={cn("absolute inset-x-0 top-[7%] grid justify-items-center gap-4 text-center text-foreground transition-[opacity,translate] duration-500 motion-reduce:transition-none", stage === "sealed" ? "delay-300" : "invisible translate-y-4 opacity-0")}>
        <p role="status" className="text-[clamp(26px,8vw,36px)] font-semibold leading-none tracking-[-.03em]">{stage === "sealed" && `On its way to ${to}`}</p>
        <button ref={again} type="button" onClick={restart} className="h-12 rounded-full bg-foreground px-6 text-[17px] font-semibold text-background outline-none transition-transform focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-4 focus-visible:ring-offset-background active:scale-95">
          Write another
        </button>
      </div>

      <div className={cn("absolute inset-x-0 bottom-0 h-[53%] transition-transform duration-200 motion-reduce:transition-none", stage === "sealed" && "translate-y-1")}>
        {/* The inside of the envelope. */}
        <div className={cn("absolute inset-0 rounded-[14px] bg-[#12486b] shadow-[0_34px_40px_-24px_rgba(0,0,0,.65)]", !shut && "rounded-t-none")} />

        {/* The flap, hinged on the top edge. */}
        <div
          className={cn(
            "absolute inset-x-0 top-0 h-[62%] origin-top transition-[transform,z-index] duration-[560ms] ease-[cubic-bezier(.5,0,.3,1)] [transform-style:preserve-3d] motion-reduce:transition-none",
            shut ? "z-30 [transform:rotateX(0deg)]" : "z-0 [transform:rotateX(180deg)]",
          )}
        >
          <svg viewBox="0 0 440 170" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible [backface-visibility:hidden]">
            <defs>
              <linearGradient id={`${id}f`} x2="0" y2="1"><stop stopColor="#5db2dd" /><stop offset="1" stopColor="#8fd0ef" /></linearGradient>
              <filter id={`${id}s`} x="-10%" y="-10%" width="120%" height="150%"><feDropShadow dy="5" stdDeviation="5" floodColor="#062536" floodOpacity=".5" /></filter>
            </defs>
            <path d="M14 0h412c12 0 16 10 6 18L238 163c-11 9-25 9-36 0L8 18C-2 10 2 0 14 0Z" fill={`url(#${id}f)`} filter={`url(#${id}s)`} />
            <path d="M12 22l194 144c9 7 19 7 28 0L428 22" fill="none" stroke="#d6f1ff" strokeOpacity=".9" strokeWidth="2" />
          </svg>
          <svg viewBox="0 0 440 170" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <defs>
              <pattern id={`${id}p`} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="22" height="22" fill="#12486b" /><rect width="11" height="22" fill="#1a5d88" /></pattern>
            </defs>
            <path d="M0 0h440L238 163c-11 9-25 9-36 0Z" fill={`url(#${id}p)`} />
          </svg>
        </div>

        {/* The paper. */}
        <div
          className={cn(
            "absolute inset-x-[5%] bottom-[5%] z-10 h-[88%] rounded-[6px] bg-[#fffaf0] shadow-[0_-2px_14px_rgba(5,25,40,.28),inset_0_1px_0_#fff] transition-transform duration-[720ms] ease-[cubic-bezier(.6,-.12,.3,1)] motion-reduce:transition-none",
            open ? "-translate-y-[92%]" : "translate-y-0",
          )}
        >
          <label htmlFor={`${id}t`} className="sr-only">Your letter to {to}</label>
          <textarea
            ref={field}
            id={`${id}t`}
            value={text}
            maxLength={maxLength}
            placeholder={placeholder}
            readOnly={!open}
            tabIndex={open ? undefined : -1}
            onChange={(event) => write(event.target.value)}
            onKeyDown={(event) => (event.metaKey || event.ctrlKey) && event.key === "Enter" && send()}
            style={{ backgroundImage: "repeating-linear-gradient(transparent 0 32px, #b9d6e6 32px 33px)", backgroundPositionY: "11px", backgroundAttachment: "local" }}
            className="block size-full resize-none select-text rounded-[6px] bg-transparent px-[7%] pt-[14px] text-[19px] font-medium leading-[33px] text-[#14303f] outline-none [scrollbar-width:none] placeholder:text-[#14303f]/65 focus-visible:ring-[3px] focus-visible:ring-[#2f8fc4]"
          />
        </div>

        {/* The pocket in front of it. */}
        <svg viewBox="0 0 440 276" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible">
          <defs>
            <linearGradient id={`${id}a`} x2="1"><stop stopColor="#64b7e0" /><stop offset="1" stopColor="#4ba3d0" /></linearGradient>
            <linearGradient id={`${id}b`} x1="1" x2="0"><stop stopColor="#64b7e0" /><stop offset="1" stopColor="#4ba3d0" /></linearGradient>
            <linearGradient id={`${id}c`} x2="0" y2="1"><stop stopColor="#8ed0ef" /><stop offset="1" stopColor="#5cb2dd" /></linearGradient>
            <filter id={`${id}q`} x="-10%" y="-20%" width="120%" height="140%"><feDropShadow dy="-3" stdDeviation="4" floodColor="#062536" floodOpacity=".35" /></filter>
          </defs>
          <path d="M0 10 208 150 0 270Z" fill={`url(#${id}a)`} />
          <path d="M440 10 232 150l208 120Z" fill={`url(#${id}b)`} />
          <path d="M14 276c-13 0-17-10-7-18L200 124c12-9 28-9 40 0l193 134c10 8 6 18-7 18Z" fill={`url(#${id}c)`} filter={`url(#${id}q)`} />
          <path d="M8 256 201 123c11-8 27-8 38 0l193 133" fill="none" stroke="#d6f1ff" strokeOpacity=".85" strokeWidth="2" />
        </svg>
        <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[5%] z-20 truncate px-6 text-center text-[17px] font-semibold text-[#0c3247]">For {to}</p>

        {/* The seal is the button. */}
        <button
          type="button"
          onClick={send}
          disabled={!open || !text.trim()}
          aria-label={`Seal and send to ${to}`}
          className={cn(
            "absolute left-1/2 top-[56%] z-40 aspect-square w-[25%] -translate-x-1/2 -translate-y-1/2 rounded-full outline-none transition-[scale,rotate,translate,opacity] duration-300 focus-visible:ring-[3px] focus-visible:ring-foreground focus-visible:ring-offset-2 motion-reduce:transition-none",
            open && text.trim() && "hover:scale-105 active:scale-95",
            (stage === "in" || stage === "shut") && "-translate-y-[95%] rotate-12 scale-[1.32]",
            stage === "sealed" && "ease-[cubic-bezier(.5,0,.9,.4)] duration-200",
            open && !text.trim() && "opacity-75 saturate-[.35]",
          )}
        >
          <svg viewBox="0 0 120 120" aria-hidden className={cn("size-full overflow-visible transition-[filter] duration-300", stage === "in" || stage === "shut" ? "drop-shadow-[0_26px_12px_rgba(6,20,30,.4)]" : "drop-shadow-[0_5px_4px_rgba(6,20,30,.5)]")}>
            <defs>
              <radialGradient id={`${id}w`} cx=".35" cy=".25" r=".95"><stop stopColor="#ff6a55" /><stop offset=".45" stopColor="#d92a20" /><stop offset="1" stopColor="#8d0f10" /></radialGradient>
            </defs>
            <path d={WAX} fill={`url(#${id}w)`} />
            <path d="M24 34c8-12 20-18 34-20" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="5" strokeLinecap="round" />
            <circle cx="60" cy="61" r="36" fill="#c4221b" stroke="#7d0c0d" strokeWidth="3" />
            <path d="M88 84a37 37 0 0 1-52 4" fill="none" stroke="#ff8d7c" strokeWidth="2.500" strokeLinecap="round" />
            <text x="60" y="69" textAnchor="middle" fontSize="24" fontWeight="700" fill="#fff4ea">{stage === "sealed" ? "Sent" : "Send"}</text>
          </svg>
        </button>
      </div>
      <p role="alert" className={cn("absolute inset-x-0 top-full pt-3 text-center text-[17px] text-foreground", !failed && "sr-only")}>{failed && "The post is closed right now. Your letter is still here."}</p>
    </section>
  );
}

export default WaxSealLetter;
