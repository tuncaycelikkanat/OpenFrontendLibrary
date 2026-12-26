"use client"

// Poll Vote — beUI (https://beui.dev) by Saurabh (starc007). MIT License.
import { createContext, type ReactNode, useCallback, useContext, useMemo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

// Shared motion tokens. Easing curves mirror the CSS custom properties in
// globals.css; springs are the canonical physics used across components.
// Strong custom variants - defaults like `ease-in`/`ease-out` feel weak.

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
/** Accelerating curve for things that fall (a dropped ball, a toppled block). Not for UI entrances. */
export const EASE_IN = [0.55, 0, 1, 0.45] as const;
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
export const EASE_DRAWER = [0.32, 0.72, 0, 1] as const;

/** CSS string form of EASE_OUT for inline style transitions. */
export const EASE_OUT_CSS = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Press feedback on buttons and other tappable surfaces. */
export const SPRING_PRESS = {
  type: "spring",
  stiffness: 500,
  damping: 30,
  mass: 0.6,
} as const;

/** Content swaps - label/icon slots trading places inside a control. */
export const SPRING_SWAP = {
  type: "spring",
  stiffness: 460,
  damping: 30,
  mass: 0.55,
} as const;

/** Overlay panel entrances - modals and sheets summoned by pointer. */
export const SPRING_PANEL = {
  type: "spring",
  stiffness: 420,
  damping: 40,
  mass: 0.5,
} as const;

/** Shared-layout glides - pills, indicators and panels morphing between positions. */
export const SPRING_LAYOUT = {
  type: "spring",
  stiffness: 360,
  damping: 32,
  mass: 0.6,
} as const;

/** Cursor-follow physics for decorative mouse tracking (magnetic, tilt, dock). */
export const SPRING_MOUSE = {
  stiffness: 200,
  damping: 15,
  mass: 0.3,
} as const;

/** Dragged handles and fills (sliders) - critically damped `useSpring` config,
 * so the value follows the pointer butterily and never rebounds off an end. */
export const SPRING_GLIDE = {
  stiffness: 700,
  damping: 50,
  mass: 0.5,
} as const;

/** Shared-surface morphs: a trigger growing into its panel and back on one
 * weighted spring, so opening and closing travel the same path. */
export const SPRING_MORPH = {
  type: "spring",
  duration: 0.5,
  bounce: 0.22,
} as const;

/**
 * A component's messages. Plain strings with `{name}` placeholders, so a
 * dictionary stays JSON-serializable and can be passed from a server layout.
 * There are no plural forms: write messages that read correctly for any count.
 */
export type Messages = Record<string, string>;

/** A language file: component namespace → any subset of that component's messages. */
export type LocaleMessages = Record<string, Partial<Messages>>;

type LocaleContextValue = {
  locale?: string;
  messages: LocaleMessages;
};

const NO_MESSAGES: LocaleMessages = {};

const LocaleContext = createContext<LocaleContextValue>({ messages: NO_MESSAGES });

/** Without a locale, digits stay plain so server and client render the same text. */
export function formatNumber(value: number, locale?: string) {
  return locale ? new Intl.NumberFormat(locale).format(value) : String(value);
}

export interface LocaleProviderProps {
  /** BCP 47 tag, e.g. `de`, `pt-BR`. Drives `Intl` number formatting. */
  locale: string;
  /**
   * Component namespace → translated strings. Missing keys fall back to English.
   * Pass a stable object (a module constant, imported JSON or a memoized value):
   * a new object each render gives every translated component a new `t`.
   */
  messages?: LocaleMessages;
  children: ReactNode;
}

export function LocaleProvider({ locale, messages = NO_MESSAGES, children }: LocaleProviderProps) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): { locale?: string } {
  return { locale: useContext(LocaleContext).locale };
}

/**
 * Resolves a component's strings: `labels` prop, then the provider's
 * messages for `namespace`, then the component's English `defaults`.
 * Numbers passed as values are formatted for the provider's locale.
 */
export function useMessages<T extends Messages>(
  namespace: string,
  defaults: T,
  labels?: Partial<T>,
) {
  const { locale, messages } = useContext(LocaleContext);
  const provided = messages[namespace];
  // Inline `labels={{ … }}` is a new object every render. Keying it by content
  // keeps `t` one identity until a label changes, so effects and memos that
  // depend on `t` don't re-run per render, and render-time reads never lag.
  const labelsKey = labels ? JSON.stringify(labels) : "";
  const stableLabels = useMemo(
    () => (labelsKey ? (JSON.parse(labelsKey) as Partial<T>) : undefined),
    [labelsKey],
  );

  return useCallback(
    (key: keyof T & string, values?: Record<string, string | number>) => {
      const template = stableLabels?.[key] ?? provided?.[key] ?? defaults[key];
      if (!values) return template;
      return template.replace(/\{(\w+)\}/g, (match, name: string) => {
        const value = values[name];
        if (value === undefined) return match;
        return typeof value === "number" ? formatNumber(value, locale) : value;
      });
    },
    [defaults, stableLabels, locale, provided],
  );
}

// One AudioContext for every synthesized sound on the page: the sounds
// library (lib/sounds/), the WheelPicker tick (lib/tick-sound.ts), the casino
// games (lib/game-sounds.ts) and Bookshelf (lib/book-sounds.ts). Browsers cap
// concurrent contexts, and a page can show a date made of several WheelPickers
// next to a game, so they all share this one. It is created on first use and
// closed once every player is disposed.
//
// Every player connects to `audioOutput()` rather than the context's
// destination, so the page-wide volume and mute from `SoundProvider`
// (lib/sound.tsx) reach all of them in one place.

type AudioContextCtor = typeof AudioContext;

let context: AudioContext | null = null;
let master: GainNode | null = null;
let users = 0;

/** Settings one mounted `SoundProvider` asks for. */
export interface SoundSettingsEntry {
  /** Nesting depth: the deepest provider decides. */
  depth: number;
  enabled: boolean;
  volume: number;
}

// Mounted providers in mount order. Module state, so `sound.play()` called
// outside React obeys them too. The deepest provider wins; among equals, the
// one mounted last. Effects run child first, so this can't be "whoever ran
// last".
const providers = new Set<SoundSettingsEntry>();
let allowed = true;
let volume = 1;

function applySettings() {
  let chosen: SoundSettingsEntry | undefined;
  for (const entry of providers) {
    if (!chosen || entry.depth >= chosen.depth) chosen = entry;
  }
  allowed = chosen?.enabled ?? true;
  volume = Math.min(1, Math.max(0, chosen?.volume ?? 1));
  if (master) master.gain.value = volume;
}

/**
 * Registers a provider's settings; call `update` after changing the entry and
 * the returned release function when the provider unmounts.
 */
export function registerSoundSettings(entry: SoundSettingsEntry) {
  providers.add(entry);
  applySettings();
  return {
    update: applySettings,
    release() {
      providers.delete(entry);
      applySettings();
    },
  };
}

/**
 * Registers a sound player. Call the returned function when the player is
 * disposed; the context closes after the last one.
 */
export function retainAudioContext() {
  users++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    users--;
    if (users === 0 && context) {
      void context.close();
      context = null;
      master = null;
    }
  };
}

/**
 * The shared context, created on first call and resumed if suspended. Null
 * during SSR, in browsers without Web Audio, and while sounds are muted or at
 * zero volume.
 */
export function getAudioContext(): AudioContext | null {
  if (!allowed || volume <= 0) return null;
  if (!context) {
    if (typeof window === "undefined") return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  // Browsers may refuse outside a user gesture. Players call this from
  // pointer and key handlers first, so a later call finds it running.
  if (context.state === "suspended") void context.resume().catch(() => undefined);
  return context;
}

/** The node every player connects to: the page-wide volume, then the speakers. */
export function audioOutput(ctx: AudioContext): AudioNode {
  if (master?.context !== ctx) {
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
  }
  return master;
}

const gains = new WeakMap<BaseAudioContext, Map<string, GainNode>>();

/**
 * A player's own level, made once per context and routed into `audioOutput`.
 * Players keep their mix this way without rebuilding nodes on every play, and
 * a context closed and recreated gets fresh ones.
 */
export function playerGain(ctx: AudioContext, key: string, level: number): GainNode {
  let byKey = gains.get(ctx);
  if (!byKey) {
    byKey = new Map();
    gains.set(ctx, byKey);
  }
  let gain = byKey.get(key);
  if (!gain) {
    gain = ctx.createGain();
    gain.gain.value = level;
    gain.connect(audioOutput(ctx));
    byKey.set(key, gain);
  }
  return gain;
}

// Every beUI sound is a short recipe played with Web Audio the moment it is
// asked for. Nothing is downloaded. Recipes are built the way a real tap
// sounds: a contact click (a millisecond of filtered noise), a body that
// rings at a few inharmonic partials of a material and settles in pitch, and
// a little of a small room behind it.

/** Options for one play of a sound. */
export interface PlayOptions {
  /** 0 to 1, multiplied with the page-wide volume from `SoundProvider`. */
  volume?: number;
  /** Pitch multiplier; 1 is the designed pitch. */
  pitch?: number;
}

/** Where a sound renders: the live context, or an offline one for drawing. */
export interface SoundTarget {
  context: BaseAudioContext;
  destination: AudioNode;
  /** Start time on the context clock, in seconds. */
  when: number;
  volume: number;
  pitch: number;
}

/** A plain oscillator with an attack, a decay and an optional glide. */
export interface ToneSpec {
  type?: OscillatorType;
  /** Start frequency in Hz. */
  freq: number;
  /** End frequency in Hz; glides from `freq` over `glide`. */
  to?: number;
  /** Glide time in seconds; defaults to the attack plus decay. */
  glide?: number;
  /** Starts this many times higher and settles to `freq` in about 15 ms, like a struck object. */
  bend?: number;
  /** Delay from the sound's start, in seconds. */
  at?: number;
  /** Fade-in time in seconds. */
  attack?: number;
  /** Time to fade to silence after the attack, in seconds. */
  decay: number;
  gain: number;
}

/** A burst of filtered white noise. */
export interface NoiseSpec {
  filter?: BiquadFilterType;
  /** Filter frequency in Hz. */
  freq: number;
  /** End filter frequency in Hz; sweeps from `freq` over the decay. */
  to?: number;
  q?: number;
  /** Delay from the sound's start, in seconds. */
  at?: number;
  /** Fade-in time in seconds. */
  attack?: number;
  /** Time to fade to silence after the attack, in seconds. */
  decay: number;
  gain: number;
}

/** The contact of a tap: a few milliseconds of band-passed noise with an instant attack. */
export interface ClickSpec {
  /** Band center in Hz: 1-2 kHz is a soft knock, 3-5 kHz a crisp click. */
  freq: number;
  /** Band width; higher is narrower and more tonal. */
  q?: number;
  /** Delay from the sound's start, in seconds. */
  at?: number;
  /** Time to fade to silence, in seconds. */
  decay?: number;
  gain: number;
}

/** How a material rings: partials as [frequency ratio, level], and how fast high ones die. */
export interface Material {
  partials: readonly (readonly [ratio: number, level: number])[];
  /** Higher partials decay in `decay / ratio ** damping`; wood is high, metal low. */
  damping: number;
}

// Partial ratios follow the modes of small struck objects: a free bar for
// wood and metal, a cup for glass, a tuned bar for the mallet.
export const MATERIALS = {
  wood: { partials: [[1, 1], [2.76, 0.3], [5.4, 0.08]], damping: 1.3 },
  plastic: { partials: [[1, 1], [2.43, 0.4], [4.86, 0.14]], damping: 0.9 },
  glass: { partials: [[1, 1], [2.32, 0.42], [4.25, 0.2], [6.63, 0.08]], damping: 0.55 },
  metal: { partials: [[1, 1], [2.76, 0.5], [5.4, 0.26], [8.93, 0.1]], damping: 0.4 },
  mallet: { partials: [[1, 1], [3.99, 0.2], [9.14, 0.05]], damping: 0.8 },
  bell: { partials: [[1, 1], [2.0, 0.34], [2.76, 0.2], [5.4, 0.07]], damping: 0.5 },
} satisfies Record<string, Material>;

/** A struck object: one partial per mode of its material, each with its own decay. */
export interface StrikeSpec {
  /** Fundamental in Hz. */
  freq: number;
  /** A name from `MATERIALS` or your own partials. Default: "plastic". */
  material?: keyof typeof MATERIALS | Material;
  /** Starts this many times higher and settles in about 15 ms. Default: 1.01. */
  bend?: number;
  /** Delay from the sound's start, in seconds. */
  at?: number;
  /** Time for the fundamental to fade to silence, in seconds. */
  decay: number;
  gain: number;
}

export interface Voice {
  tone(spec: ToneSpec): void;
  noise(spec: NoiseSpec): void;
  click(spec: ClickSpec): void;
  strike(spec: StrikeSpec): void;
}

export interface Sound {
  /** Display name, like "Tap". */
  name: string;
  /** Length in seconds; the room tail rings a little past it. */
  duration: number;
  /** Plays the sound now. Silent during SSR and while sounds are muted. */
  play(options?: PlayOptions): void;
  /** Schedules the sound on any context; `play` uses the live one. */
  render(target: SoundTarget): void;
}

export interface SoundRecipe {
  /** Display name, like "Tap". */
  name: string;
  /** Length in seconds; the room tail rings a little past it. */
  duration: number;
  /** Random pitch spread per play (0.04 = ±4%), so repeats don't sound stamped. */
  vary?: number;
  /** How much of the small room the sound is played in, 0 (dry) to 1. Default: 0.12. */
  room?: number;
  /** Adds the sound's layers to the voice on each play. */
  build: (voice: Voice) => void;
}

// Keeps a sum of voices well under clipping at volume 1.
const MASTER_GAIN = 0.16;
const SILENT = 0.0001;
// Time a strike or bend takes to settle onto its pitch.
const SETTLE = 0.015;

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise per context, shared by every noise voice. */
export function noiseBuffer(context: BaseAudioContext) {
  let buffer = noiseBuffers.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(context, buffer);
  }
  return buffer;
}

// A small, soft room: 8 early reflections, then a diffuse tail that falls
// 60 dB in 0.3 s and darkens as it fades, the way air and soft walls
// absorb highs first. Generated once per context.
const ROOM_LENGTH = 0.3;
// The convolver's equal-power normalization leaves the room about 15 dB
// under the dry sound; this brings `room: 0.12` to a tail heard only as space.
const ROOM_GAIN = 6;
const roomBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function roomBuffer(context: BaseAudioContext) {
  let buffer = roomBuffers.get(context);
  if (!buffer) {
    const rate = context.sampleRate;
    const length = Math.ceil(ROOM_LENGTH * rate);
    buffer = context.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let smooth = 0;
      for (let i = Math.floor(0.004 * rate); i < length; i++) {
        const t = i / rate;
        // One-pole low-pass whose cutoff closes over the tail.
        const brightness = 0.7 * Math.exp(-t / 0.08) + 0.08;
        smooth += brightness * (Math.random() * 2 - 1 - smooth);
        data[i] = smooth * Math.exp(-t / 0.043);
      }
      for (let r = 0; r < 8; r++) {
        const at = Math.floor((0.005 + Math.random() * 0.022) * rate);
        data[at] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - r * 0.05);
      }
    }
    roomBuffers.set(context, buffer);
  }
  return buffer;
}

// One convolver per output node, shared by every play: building one is the
// expensive part, sending to it is cheap.
const rooms = new WeakMap<AudioNode, ConvolverNode>();

function roomFor(context: BaseAudioContext, destination: AudioNode) {
  let room = rooms.get(destination);
  if (!room) {
    room = context.createConvolver();
    room.buffer = roomBuffer(context);
    room.connect(destination);
    rooms.set(destination, room);
  }
  return room;
}

/** A linear attack to `peak`, then an exponential fall to silence. */
function envelope(param: AudioParam, start: number, attack: number, decay: number, peak: number) {
  param.setValueAtTime(0, start);
  param.linearRampToValueAtTime(Math.max(peak, SILENT), start + attack);
  param.exponentialRampToValueAtTime(SILENT, start + attack + decay);
}

function voiceFor(target: SoundTarget, output: AudioNode): Voice {
  const { context, when, pitch } = target;
  // Partials above this only add hiss on small speakers, or alias near Nyquist.
  const ceiling = Math.min(12000, context.sampleRate * 0.45);

  const tone: Voice["tone"] = ({ type = "sine", freq, to, glide, bend, at = 0, attack = 0.002, decay, gain }) => {
    const start = when + at;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    const base = freq * pitch;
    osc.frequency.setValueAtTime(base * (bend ?? 1), start);
    if (bend !== undefined) osc.frequency.exponentialRampToValueAtTime(base, start + SETTLE);
    if (to !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(to * pitch, start + Math.max(glide ?? attack + decay, SETTLE));
    }
    envelope(amp.gain, start, attack, decay, gain);
    osc.connect(amp).connect(output);
    osc.start(start);
    osc.stop(start + attack + decay + 0.02);
  };

  const noise: Voice["noise"] = ({ filter = "bandpass", freq, to, q = 1, at = 0, attack = 0.002, decay, gain }) => {
    const start = when + at;
    const source = context.createBufferSource();
    const shape = context.createBiquadFilter();
    const amp = context.createGain();
    source.buffer = noiseBuffer(context);
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(freq * pitch, start);
    if (to !== undefined) {
      shape.frequency.exponentialRampToValueAtTime(to * pitch, start + attack + decay);
    }
    envelope(amp.gain, start, attack, decay, gain);
    source.connect(shape).connect(amp).connect(output);
    // A random offset into the buffer keeps each burst a little different.
    source.start(start, Math.random() * 0.5);
    source.stop(start + attack + decay + 0.02);
  };

  return {
    tone,
    noise,
    click({ freq, q = 2, at = 0, decay = 0.005, gain }) {
      // A little spread on the band, so no two contacts are identical.
      noise({ freq: freq * (0.94 + Math.random() * 0.12), q, at, attack: 0.0005, decay, gain });
    },
    strike({ freq, material = "plastic", bend = 1.01, at = 0, decay, gain }) {
      const { partials, damping } = typeof material === "string" ? MATERIALS[material] : material;
      for (const [ratio, level] of partials) {
        if (freq * ratio * pitch * bend > ceiling) continue;
        tone({
          // Real objects are never perfectly tuned; a hair of detune per partial.
          freq: freq * ratio * (1 + (Math.random() * 2 - 1) * 0.003),
          bend,
          at,
          attack: 0.001,
          decay: decay / ratio ** damping,
          gain: gain * level,
        });
      }
    },
  };
}

/** Turns a recipe into a playable sound. */
export function defineSound({ name, duration, vary = 0, room = 0.12, build }: SoundRecipe): Sound {
  const render = (target: SoundTarget) => {
    const { context, destination } = target;
    const output = context.createGain();
    output.gain.value = MASTER_GAIN * target.volume;
    output.connect(destination);
    if (room > 0) {
      const send = context.createGain();
      send.gain.value = room * ROOM_GAIN;
      output.connect(send).connect(roomFor(context, destination));
    }
    build(voiceFor(target, output));
  };

  return {
    name,
    duration,
    render,
    play({ volume = 1, pitch = 1 } = {}) {
      const context = getAudioContext();
      if (!context || volume <= 0) return;
      const spread = vary ? 1 + (Math.random() * 2 - 1) * vary : 1;
      render({
        context,
        // The page-wide volume is applied there.
        destination: audioOutput(context),
        when: context.currentTime + 0.005,
        volume,
        pitch: pitch * spread,
      });
    },
  };
}

export interface SoundSettings {
  /** False mutes every beUI sound under the provider. */
  enabled: boolean;
  /** 0 to 1, scales every beUI sound. */
  volume: number;
}

const SoundContext = createContext<SoundSettings & { depth: number }>({
  enabled: true,
  volume: 1,
  depth: 0,
});

/**
 * App-wide sound settings. `enabled={false}` mutes every beUI sound, from
 * component `sound` props and `useSound` to the games, Wheel Picker and
 * Bookshelf, and `volume` scales them all. Without a provider, sounds play at
 * full volume. A nested provider overrides the one around it.
 */
export function SoundProvider({
  enabled = true,
  volume = 1,
  children,
}: Partial<SoundSettings> & { children: ReactNode }) {
  const depth = useContext(SoundContext).depth + 1;
  const value = useMemo(() => ({ enabled, volume, depth }), [enabled, volume, depth]);

  // Module-level as well (lib/audio-context.ts), so players outside React
  // and `sound.play()` obey it too.
  const entry = useRef<SoundSettingsEntry>({ depth, enabled, volume });
  const registration = useRef<ReturnType<typeof registerSoundSettings> | null>(null);
  useEffect(() => {
    registration.current = registerSoundSettings(entry.current);
    return () => {
      registration.current?.release();
      registration.current = null;
    };
  }, []);
  useEffect(() => {
    Object.assign(entry.current, { depth, enabled, volume });
    registration.current?.update();
  }, [depth, enabled, volume]);

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSoundSettings(): SoundSettings {
  return useContext(SoundContext);
}

export interface UseSoundOptions {
  /** False makes `play` do nothing, for a component's `sound` prop. */
  enabled?: boolean;
  /** 0 to 1 for this sound, on top of the provider volume. */
  volume?: number;
}

/**
 * A stable `play()` for one sound. It does nothing while disabled or muted,
 * and keeps the shared audio context warm only while it can play.
 */
export function useSound(sound: Sound, { enabled = true, volume = 1 }: UseSoundOptions = {}) {
  const settings = useSoundSettings();
  const on = enabled && settings.enabled && settings.volume > 0 && volume > 0;
  // Read by the stable callback, so a caller's effects don't re-run when
  // the settings change.
  const latest = useRef({ on, volume, sound });
  useLayoutEffect(() => {
    latest.current = { on, volume, sound };
  });

  useEffect(() => {
    if (!on) return;
    return retainAudioContext();
  }, [on]);

  return useCallback((options?: PlayOptions) => {
    const current = latest.current;
    if (!current.on) return;
    current.sound.play({ ...options, volume: (options?.volume ?? 1) * current.volume });
  }, []);
}

/** A crisp detent, like a dial clicking into a notch, for tabs, segmented controls and menu choices. */
export const selectSound = defineSound({
  name: "Select",
  duration: 0.05,
  room: 0.08,
  build: (v) => {
    v.click({ freq: 4500, q: 2.5, decay: 0.003, gain: 0.45 });
    v.strike({ freq: 1700, material: "metal", decay: 0.028, gain: 0.3 });
    v.strike({ freq: 520, material: "wood", bend: 1.15, decay: 0.012, gain: 0.25 });
  },
});

// beui.dev/micro-interactions/poll-vote


export const pollVoteMessages = {
  poll: "Poll",
  percent: "{label}, {percent}%",
  voted: "You voted for {label}",
  votes: "{count} votes",
};

export type PollVoteMessages = typeof pollVoteMessages;

export type PollOption = {
  /** Unique key for the choice, passed to `onValueChange` on a vote. */
  id: string;
  /** Text shown on the choice's row. */
  label: string;
  /** Votes before the viewer's; their vote adds 1 to the share. */
  votes: number;
};

export interface PollVoteProps {
  /** The choices, each with an id, label and vote count before the viewer's vote. */
  options: PollOption[];
  /** The viewer's choice, or null before they vote. */
  value?: string | null;
  /** The initial choice when uncontrolled. Default: null */
  defaultValue?: string | null;
  /** Called with the option id when the viewer votes or changes their vote. */
  onValueChange?: (value: string | null) => void;
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<PollVoteMessages>;
  /** Play a crisp select on a vote. Off by default; a `SoundProvider` can mute it app-wide. */
  sound?: boolean;
  /** Classes merged onto the root fieldset. */
  className?: string;
}

// After a first vote your bar fills first and the rest follow a beat apart.
const STAGGER = 0.06;
const COUNT = { duration: 0.7, ease: EASE_OUT } as const;
const DRAW = { duration: 0.26, ease: EASE_OUT, delay: 0.08 } as const;
const FADE = { duration: 0.2, ease: EASE_OUT } as const;
// Clearing drains the bars quickly; exits are faster than entrances.
const DRAIN = { duration: 0.22, ease: EASE_IN } as const;

/** A number that counts up (or down) to its value. */
function Count({
  value,
  delay,
  reduce,
  format,
}: {
  value: number;
  delay: number;
  reduce: boolean;
  format: (value: number) => string;
}) {
  const shown = useMotionValue(value);
  const text = useTransform(shown, (current) => format(Math.round(current)));
  useEffect(() => {
    const controls = animate(shown, value, reduce ? { duration: 0 } : { ...COUNT, delay });
    return () => controls.stop();
  }, [value, delay, reduce, shown]);
  return <motion.span className="tabular-nums">{text}</motion.span>;
}

/** The radio ring: fills with a pop and draws a check when it is your pick. */
function Mark({ on, reduce }: { on: boolean; reduce: boolean }) {
  return (
    <span
      className={cn(
        "relative grid size-4 shrink-0 place-items-center rounded-full border transition-colors duration-200",
        on ? "border-primary" : "border-muted-foreground/40",
      )}
    >
      <motion.span
        className="absolute -inset-px rounded-full bg-primary"
        initial={false}
        animate={{ scale: on || reduce ? 1 : 0, opacity: on ? 1 : 0 }}
        transition={on ? { scale: SPRING_PRESS, opacity: FADE } : { duration: 0.14, ease: EASE_IN }}
      />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="relative size-2.5 text-primary-foreground"
      >
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          initial={false}
          animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
          transition={reduce ? { duration: 0 } : on ? DRAW : { duration: 0.1 }}
        />
      </svg>
    </span>
  );
}

/**
 * A poll you answer with one tap. Your pick's ring fills and draws a check,
 * your bar fills first and the rest follow in a wave, each percentage slides
 * in and counts up, and the vote total ticks over. Picking another option
 * moves every bar at once.
 */
export function PollVote({
  options,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  labels,
  sound = false,
  className,
}: PollVoteProps) {
  const t = useMessages("PollVote", pollVoteMessages, labels);
  const reduce = Boolean(useReducedMotion());
  const [internal, setInternal] = useState<string | null>(defaultValue);
  const value = valueProp === undefined ? internal : valueProp;
  const voted = value !== null;
  const play = useSound(selectSound, { enabled: sound });

  // Remember the vote before this one: a first vote fills in a wave, a
  // moved vote shifts every bar together.
  const [last, setLast] = useState(value);
  const [from, setFrom] = useState<string | null>(value);
  if (last !== value) {
    setFrom(last);
    setLast(value);
  }
  const moved = from !== null && voted;

  const base = options.reduce((sum, option) => sum + option.votes, 0);
  const total = base + (voted ? 1 : 0);
  const share = (option: PollOption) =>
    total === 0 ? 0 : ((option.votes + (option.id === value ? 1 : 0)) / total) * 100;
  const chosen = options.find((option) => option.id === value);
  const chosenIndex = options.findIndex((option) => option.id === value);

  return (
    <fieldset aria-label={t("poll")} className={cn("flex w-full max-w-xs min-w-0 flex-col gap-2", className)}>
      {options.map((option, index) => {
        const mine = option.id === value;
        const percent = voted ? share(option) : 0;
        // Your row leads; the others follow in order.
        const order = mine ? 0 : index < chosenIndex ? index + 1 : index;
        const delay = reduce || moved || !voted ? 0 : order * STAGGER;
        return (
          <motion.button
            key={option.id}
            type="button"
            aria-pressed={mine}
            aria-label={voted ? t("percent", { label: option.label, percent: Math.round(percent) }) : option.label}
            whileTap={reduce || mine ? undefined : { scale: 0.98 }}
            transition={SPRING_PRESS}
            onClick={() => {
              if (mine) return;
              play();
              if (valueProp === undefined) setInternal(option.id);
              onValueChange?.(option.id);
            }}
            className={cn(
              "relative isolate flex h-10 items-center justify-between gap-3 overflow-hidden rounded-full border px-3 text-left text-sm transition-colors duration-200",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
              mine ? "border-primary/40 font-medium text-foreground" : "border-border text-foreground",
              !voted && "hover:bg-muted/60",
            )}
          >
            {/* The bar: a full-width layer scaled from the left to its share. */}
            <motion.span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 -z-10 origin-left transition-colors duration-200",
                mine ? "bg-primary/15" : "bg-muted",
              )}
              initial={false}
              animate={{ scaleX: percent / 100 }}
              transition={reduce ? { duration: 0 } : voted ? { ...SPRING_LAYOUT, delay } : DRAIN}
            />
            <span className="flex min-w-0 items-center gap-2.5">
              <Mark on={mine} reduce={reduce} />
              <span className="truncate">{option.label}</span>
            </span>
            {/* The share slides in from the right as it starts counting. */}
            <motion.span
              aria-hidden="true"
              className={cn("shrink-0", mine ? "text-primary" : "text-muted-foreground")}
              initial={false}
              animate={{ opacity: voted ? 1 : 0, x: voted || reduce ? 0 : 6 }}
              transition={voted ? { ...FADE, delay } : { duration: 0.14, ease: EASE_IN }}
            >
              <Count value={percent} delay={delay} reduce={reduce} format={(current) => `${current}%`} />
            </motion.span>
          </motion.button>
        );
      })}
      <span className="px-1 text-xs text-muted-foreground">
        <Count value={total} delay={0} reduce={reduce} format={(count) => t("votes", { count })} />
      </span>
      <span aria-live="polite" className="sr-only">
        {chosen ? t("voted", { label: chosen.label }) : ""}
      </span>
    </fieldset>
  );
}

const DEMO_POLL_OPTIONS: PollOption[] = [
  { id: "motion", label: "Motion / Framer", votes: 48 },
  { id: "gsap", label: "GSAP Timeline", votes: 31 },
  { id: "css", label: "Pure CSS Transitions", votes: 21 },
];

export default function BeuiPollVotePreview(props: Partial<PollVoteProps>) {
  return (
    <div className="w-full max-w-md">
      <PollVote options={props.options ?? DEMO_POLL_OPTIONS} {...props} />
    </div>
  );
}
