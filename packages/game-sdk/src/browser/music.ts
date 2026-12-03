// Background music (Phase 16, SPEC §16; owner's answer Q1): generated in code
// from the same soft voices as the sound effects (synth.ts), so there are no
// audio files and no licences. Each mood is a short loop: a bass walking a
// run of chords and a wandering tune, made from a seed so it's the same every
// time, and played note by note on the shared audio context a moment ahead of
// the clock.
// The player starts it once a game is on and stops it when the game is
// paused, ends or closes; it's silent while muted, at no volume, or in a tab
// no one is looking at.
import { Rng } from "../prng";
import { isMuted, sharedAudioContext } from "./sound";
import { renderNote, type MusicVoice } from "./synth";

import type { GameCategory } from "../manifest";

export type MusicMood = "calm" | "gentle" | "bright" | "lively" | "pulse";

interface MoodDef {
  bpm: number;
  /** MIDI note of the key's root (the tune plays an octave above it). */
  root: number;
  /** Scale steps in semitones. */
  scale: readonly number[];
  /** Each bar's chord root, in semitones from the key's root. */
  chords: readonly number[];
  lead: MusicVoice;
  bass: MusicVoice;
  /** The chance of a note on each eighth. */
  density: number;
  /** Bass on beats 1 and 3 (or only 1). */
  walking: boolean;
}

const MAJOR = [0, 2, 4, 7, 9] as const;
const MINOR = [0, 3, 5, 7, 10] as const;

export const MOODS: Readonly<Record<MusicMood, MoodDef>> = {
  calm: {
    bpm: 70,
    root: 57,
    scale: MAJOR,
    chords: [0, 9, 5, 7],
    lead: "kalimba",
    bass: "marimba",
    density: 0.38,
    walking: false,
  },
  gentle: {
    bpm: 64,
    root: 60,
    scale: MAJOR,
    chords: [0, 5, 9, 7],
    lead: "musicbox",
    bass: "marimba",
    density: 0.32,
    walking: false,
  },
  bright: {
    bpm: 84,
    root: 55,
    scale: MAJOR,
    chords: [0, 7, 9, 5],
    lead: "marimba",
    bass: "pluck",
    density: 0.45,
    walking: true,
  },
  lively: {
    bpm: 104,
    root: 60,
    scale: MAJOR,
    chords: [0, 5, 7, 5],
    lead: "marimba",
    bass: "pluck",
    density: 0.55,
    walking: true,
  },
  pulse: {
    bpm: 112,
    root: 57,
    scale: MINOR,
    chords: [0, 8, 3, 10],
    lead: "pluck",
    bass: "marimba",
    density: 0.5,
    walking: true,
  },
};

/** Each category's mood. */
export const CATEGORY_MOOD: Readonly<Record<GameCategory, MusicMood>> = {
  board: "calm",
  strategy: "calm",
  logic: "gentle",
  cards: "bright",
  word: "bright",
  party: "lively",
  arcade: "lively",
  sports: "lively",
  speed: "pulse",
  arenas: "pulse",
};

interface Note {
  /** Eighths from the loop's start. */
  at: number;
  voice: MusicVoice;
  note: number;
  level: number;
}

const BARS = 8;
const EIGHTHS = BARS * 8;

/** The mood's loop: eight bars, the chords twice, the same for a seed every time. */
export function composeLoop(mood: MusicMood): Note[] {
  const m = MOODS[mood];
  const rng = Rng.fromSeed(`music:${mood}`);
  const notes: Note[] = [];
  // The tune walks the scale over two octaves above the root.
  const ladder = [0, 12].flatMap((o) => m.scale.map((s) => m.root + 12 + o + s));
  let step = Math.floor(ladder.length / 3);
  for (let bar = 0; bar < BARS; bar++) {
    const chord = m.root + (m.chords[bar % m.chords.length] ?? 0);
    notes.push({ at: bar * 8, voice: m.bass, note: chord - 12, level: 0.55 });
    if (m.walking) notes.push({ at: bar * 8 + 4, voice: m.bass, note: chord - 5, level: 0.4 });
    for (let e = 0; e < 8; e++) {
      // A note on the bar's first beat more often; rests leave room.
      if (rng.next() > (e === 0 ? m.density + 0.3 : m.density)) continue;
      step = Math.max(0, Math.min(ladder.length - 1, step + rng.int(-2, 2)));
      notes.push({
        at: bar * 8 + e,
        voice: m.lead,
        note: ladder[step] ?? m.root + 12,
        level: e % 2 === 0 ? 0.42 : 0.3,
      });
    }
  }
  return notes;
}

export interface Music {
  /** Starts (or carries on) playing; call once the game is on, after a tap. */
  start(): void;
  /** Stops, fading out. */
  stop(): void;
  dispose(): void;
}

const LOOKAHEAD = 0.25;
const TICK_MS = 60;

/** Music in a mood; `volume` returns 0–1, the player's level for music. */
export function createMusic(mood: MusicMood, volume: () => number): Music {
  const loop = composeLoop(mood);
  const eighth = 60 / MOODS[mood].bpm / 2;
  const buffers = new Map<string, AudioBuffer>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let out: GainNode | null = null;
  let ctx: AudioContext | null = null;
  // Where the loop is: the next eighth to schedule and when it sounds.
  let next = 0;
  let nextAt = 0;

  const buffer = (voice: MusicVoice, note: number): AudioBuffer => {
    const key = `${voice}:${String(note)}`;
    let b = buffers.get(key);
    if (!b) {
      const raw = renderNote(voice, note);
      b = new AudioBuffer({ length: raw.length, numberOfChannels: 1, sampleRate: 44100 });
      b.copyToChannel(raw, 0);
      buffers.set(key, b);
    }
    return b;
  };

  function tick() {
    if (!ctx || !out) return;
    const level = isMuted() || document.hidden ? 0 : volume();
    out.gain.setTargetAtTime(level, ctx.currentTime, 0.15);
    if (level <= 0) {
      // Pick up again from now when it's audible again.
      nextAt = ctx.currentTime + 0.05;
      return;
    }
    while (nextAt < ctx.currentTime + LOOKAHEAD) {
      const at = next % EIGHTHS;
      for (const n of loop) {
        if (n.at !== at) continue;
        const source = new AudioBufferSourceNode(ctx, { buffer: buffer(n.voice, n.note) });
        const level = new GainNode(ctx, { gain: n.level });
        source.connect(level).connect(out);
        source.start(nextAt);
      }
      next++;
      nextAt += eighth;
    }
  }

  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    if (ctx && out) out.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  }

  return {
    start() {
      if (timer !== null) return;
      ctx = sharedAudioContext();
      if (!ctx) return;
      out ??= new GainNode(ctx, { gain: 0 });
      out.connect(ctx.destination);
      nextAt = Math.max(nextAt, ctx.currentTime + 0.1);
      tick();
      timer = setInterval(tick, TICK_MS);
    },
    stop,
    dispose() {
      stop();
      const node = out;
      out = null;
      // Let the fade finish before letting go.
      setTimeout(() => node?.disconnect(), 1500);
    },
  };
}
