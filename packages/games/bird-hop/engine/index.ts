// Bird Hop rules (SPEC §20.4 #37): tap to hop, and fly through the gaps for
// as long as you can. Pure and deterministic: time is a stream of "tick"
// actions at 30 a second, a hop is an action, and every gap comes from the
// seed, so the same seed and actions replay the same flight (the server's
// replay, and a race where everyone flies the same gaps).
import { seedRng, rngNext, type GameResult, type RaceEngine } from "@kefche/game-sdk";

/** The world's height, in units; the bird flies at BIRD_X. */
export const HEIGHT = 100;
export const BIRD_X = 30;
export const BIRD_R = 3.4;
/** Ticks a second, and how long one is. */
export const TICKS_PER_SECOND = 30;
export const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Per tick: the scroll, gravity, a hop's lift, and the fastest fall. */
export const SPEED = 1.35;
const GRAVITY = 0.3;
const HOP = -2.55;
const MAX_FALL = 3.8;
/** The gaps: how wide a column is, how far apart, where the first stands, how tall a gap is. */
export const COLUMN_W = 11;
export const SPACING = 48;
const FIRST_X = 100;
const GAP_START = 36;
const GAP_MIN = 25;
const GAP_SHRINK = 0.35;
const GAP_MARGIN = 14;

export interface Gap {
  /** The column's left edge, in world units from the start. */
  x: number;
  /** The gap's top and bottom. */
  top: number;
  bottom: number;
}

export interface State {
  seed: string;
  ticks: number;
  /** The bird's height (from the top) and speed (per tick, + downwards). */
  y: number;
  vy: number;
  /** Gaps flown through. */
  score: number;
  hops: number;
  over: boolean;
}

export type Action = { type: "tick" } | { type: "hop" };

/** The `index`th gap of a flight: the same for everyone on the same seed. */
export function gapAt(seed: string, index: number): Gap {
  const [r] = rngNext(seedRng(`${seed}:gap:${String(index)}`));
  const size = Math.max(GAP_MIN, GAP_START - index * GAP_SHRINK);
  const centre = GAP_MARGIN + size / 2 + r * (HEIGHT - 2 * GAP_MARGIN - size);
  return { x: FIRST_X + index * SPACING, top: centre - size / 2, bottom: centre + size / 2 };
}

/** How far the world has scrolled after `ticks` ticks. */
export const scrolled = (ticks: number) => ticks * SPEED;

// Whether a circle of the bird's size at (cx, cy) touches a rectangle.
function touches(cx: number, cy: number, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = cx - Math.max(x0, Math.min(cx, x1));
  const dy = cy - Math.max(y0, Math.min(cy, y1));
  return dx * dx + dy * dy < BIRD_R * BIRD_R;
}

// Whether the bird at (bx, by) touches a column above or below its gap.
const hits = (bx: number, by: number, gap: Gap) =>
  touches(bx, by, gap.x, -HEIGHT, gap.x + COLUMN_W, gap.top) ||
  touches(bx, by, gap.x, gap.bottom, gap.x + COLUMN_W, 2 * HEIGHT);

export const engine: RaceEngine<State, Action> = {
  initialState: (_config, seed) => ({
    seed,
    ticks: 0,
    y: HEIGHT * 0.42,
    // Every flight starts with a hop.
    vy: HOP,
    score: 0,
    hops: 0,
    over: false,
  }),

  actionMs: (_state, action) => (action.type === "tick" ? TICK_MS : 0),

  apply(state, action) {
    if (state.over) return state;
    if (action.type === "hop") {
      // Only one hop a tick counts.
      return state.vy === HOP ? state : { ...state, vy: HOP, hops: state.hops + 1 };
    }
    const ticks = state.ticks + 1;
    const vy = Math.min(MAX_FALL, state.vy + GRAVITY);
    let y = state.y + vy;
    // The sky stops the bird; the ground ends the flight.
    const ceiling = BIRD_R;
    const atCeiling = y < ceiling;
    if (atCeiling) y = ceiling;
    const x = BIRD_X + scrolled(ticks);
    const index = Math.floor((x - FIRST_X + BIRD_R) / SPACING);
    let crashed = y + BIRD_R >= HEIGHT;
    for (const i of [index - 1, index]) {
      if (i >= 0 && hits(x, y, gapAt(state.seed, i))) crashed = true;
    }
    // A gap is flown through once the bird is past its column.
    const passed = Math.max(0, Math.floor((x - BIRD_R - COLUMN_W - FIRST_X) / SPACING) + 1);
    return {
      ...state,
      ticks,
      y: crashed ? Math.min(y, HEIGHT - BIRD_R) : y,
      vy: atCeiling ? 0 : vy,
      score: Math.max(state.score, passed),
      over: crashed,
    };
  },

  // Shown to the other racers: the gaps flown, out of a long flight.
  progress: (state) => Math.min(1, state.score / 60),

  result: (state): GameResult | null =>
    state.over ? { score: state.score, completed: false } : null,

  score: (state) => state.score,
};
