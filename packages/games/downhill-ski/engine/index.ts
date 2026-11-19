// Downhill Ski rules (SPEC §20.4 #39): ski a slalom course from the seed as
// fast as you can. Pure and deterministic: time is a stream of "tick" actions
// at 30 a second and steering is an action, so the same seed and actions
// replay the same run (the server's replay, and a race where everyone skis
// the same gates). Turning uses det-math, not Math.sin and Math.cos, so every
// browser and Deno agree to the last bit (ADR-0054).
import {
  detCos,
  detSin,
  rngNext,
  seedRng,
  type GameResult,
  type RaceEngine,
} from "@kefche/game-sdk";

/** The course's width between its fences, and the view's height. */
export const WIDTH = 60;
export const VIEW_H = 90;
export const FENCE = 2;
/** Ticks a second, and how long one is. */
export const TICKS_PER_SECOND = 30;
export const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Per tick: the turn at full steer (radians), the steepest heading, and the slope's pull. */
const TURN = 0.075;
export const MAX_HEADING = 1.3;
const GRAVITY = 0.014;
const DRAG = 0.0085;
const CARVE = 0.012;
/** A missed gate holds the skier still this many ticks (2 s), and a fence leaves this much of the speed. */
export const HOLD = 60;
const BUMP = 0.3;
/** The gates: how many, how far apart down the hill, where the first is, and half a gate's width. */
export const GATES = 30;
export const GATE_GAP = 48;
const FIRST_GATE = 60;
export const GATE_HALF = 6;
/** The finish line, below the last gate. */
export const FINISH = FIRST_GATE + (GATES - 1) * GATE_GAP + 60;

export interface Gate {
  /** Its centre across, and how far down the hill it stands. */
  x: number;
  y: number;
}

export interface State {
  seed: string;
  ticks: number;
  /** The skier: across, down the hill, the heading (0 is straight down, + to the right) and speed per tick. */
  x: number;
  y: number;
  heading: number;
  speed: number;
  /** Steering: −2 (full left) to 2 (full right). */
  steer: number;
  /** Gates passed and missed so far, and times into a fence. */
  passed: number;
  missed: number;
  bumps: number;
  /** Ticks left standing still after a missed gate. */
  held: number;
  finished: boolean;
}

export type Action = { type: "tick" } | { type: "steer"; dir: number };

const STEERS = new Set([-2, -1, 0, 1, 2]);

/** Gate `index` of a course (0 to GATES − 1): they alternate sides, by the seed. */
export function gateAt(seed: string, index: number): Gate {
  const [r] = rngNext(seedRng(`${seed}:gate:${String(index)}`));
  const side = index % 2 === 0 ? 1 : -1;
  return { x: WIDTH / 2 + side * (5 + r * 14), y: FIRST_GATE + index * GATE_GAP };
}

/** A finished run's time, in milliseconds. */
export const runTime = (state: State) => Math.round(state.ticks * TICK_MS);

export const engine: RaceEngine<State, Action> = {
  initialState: (_config, seed) => ({
    seed,
    ticks: 0,
    x: WIDTH / 2,
    y: 0,
    heading: 0,
    speed: 0,
    steer: 0,
    passed: 0,
    missed: 0,
    bumps: 0,
    held: 0,
    finished: false,
  }),

  actionMs: (_state, action) => (action.type === "tick" ? TICK_MS : 0),

  apply(state, action) {
    if (state.finished) return state;
    if (action.type === "steer") {
      const dir = (action as { dir?: unknown }).dir;
      return typeof dir === "number" && STEERS.has(dir) && dir !== state.steer
        ? { ...state, steer: dir }
        : state;
    }
    const ticks = state.ticks + 1;
    // After a missed gate the skier stands still for the hold, then sets off straight down.
    if (state.held > 0) {
      return { ...state, ticks, speed: 0, heading: 0, held: state.held - 1 };
    }
    const heading = Math.max(
      -MAX_HEADING,
      Math.min(MAX_HEADING, state.heading + (state.steer / 2) * TURN),
    );
    const down = detCos(heading);
    const across = detSin(heading);
    // The slope pulls along the skis; air slows a fast skier, and turning across the hill carves speed off.
    let speed = Math.max(
      0,
      state.speed +
        GRAVITY * down -
        DRAG * state.speed * state.speed -
        CARVE * Math.abs(across) * state.speed,
    );
    let x = state.x + speed * across;
    const y = state.y + speed * down;
    let { passed, missed, bumps, held } = state;
    // A fence stops most of the speed.
    if (x < FENCE || x > WIDTH - FENCE) {
      x = Math.max(FENCE, Math.min(WIDTH - FENCE, x));
      speed *= BUMP;
      bumps += 1;
    }
    // A gate crossed this tick: between its flags passes; outside them, the skier is held.
    const index = Math.floor((y - FIRST_GATE) / GATE_GAP);
    if (index >= 0 && index < GATES) {
      const gate = gateAt(state.seed, index);
      if (state.y < gate.y && y >= gate.y) {
        const at = state.x + ((x - state.x) * (gate.y - state.y)) / (y - state.y);
        if (Math.abs(at - gate.x) <= GATE_HALF) passed += 1;
        else {
          missed += 1;
          speed = 0;
          held = HOLD;
        }
      }
    }
    return {
      ...state,
      ticks,
      x,
      y,
      heading,
      speed,
      passed,
      missed,
      bumps,
      held,
      finished: y >= FINISH,
    };
  },

  progress: (state) => Math.min(1, state.y / FINISH),

  result: (state): GameResult | null =>
    state.finished ? { completed: true, timeMs: runTime(state), score: state.passed } : null,

  score: (state) => state.passed,
};
