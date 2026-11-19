// Sky Jumper rules (SPEC §20.4 #38): bounce up an endless tower of
// platforms, steering left and right. Pure and deterministic: time is a
// stream of "tick" actions at 30 a second, steering is an action, and every
// platform comes from the seed, so the same seed and actions replay the same
// climb (the server's replay, and a race where everyone climbs the same tower).
// Only + − × ÷, floor and min/max: the same bits in every browser and Deno.
import { seedRng, rngNext, type GameResult, type RaceEngine } from "@kefche/game-sdk";

/** The tower's width (it wraps: off one side, on at the other) and the view's height. */
export const WIDTH = 60;
export const VIEW_H = 90;
/** The jumper's half width. */
export const JUMPER_R = 2.2;
/** Ticks a second, and how long one is. */
export const TICKS_PER_SECOND = 30;
export const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Per tick: gravity, a bounce's speed, a spring's, and the sideways speed at full steer. */
const GRAVITY = 0.11;
export const BOUNCE = 2.4;
export const SPRING = 4;
const SIDE_SPEED = 0.42;
const SIDE_GRIP = 0.3;
/** Platforms stand on rows this far apart. */
export const ROW = 8.5;
/** The view keeps the highest point this far above its bottom; below the bottom is a fall. */
export const CAMERA_LIFT = 40;
const FALL_MARGIN = 4;
/** How many broken platforms the state remembers (lower ones are out of reach). */
const BROKEN_KEPT = 12;

export type PlatformKind = "plain" | "moving" | "crumbly" | "spring";

export interface Platform {
  row: number;
  kind: PlatformKind;
  /** Its height and width. */
  y: number;
  width: number;
  /** Its centre now (moving ones slide between `from` and `to`). */
  x: number;
  from: number;
  to: number;
}

export interface State {
  seed: string;
  ticks: number;
  /** The jumper's centre across, feet height, and speeds per tick (+ is right and up). */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Steering: −2 (full left) to 2 (full right). */
  steer: number;
  /** The highest the jumper's feet have been; the score is its whole units. */
  top: number;
  score: number;
  bounces: number;
  /** Crumbly platforms already used (their rows), lowest dropped first. */
  broken: number[];
  over: boolean;
}

export type Action = { type: "tick" } | { type: "steer"; dir: number };

const STEERS = new Set([-2, -1, 0, 1, 2]);

/** Platform `row` of a tower (null: an empty row). Row 0 is the ground. */
export function platformAt(seed: string, row: number, ticks: number): Platform | null {
  if (row < 0) return null;
  if (row === 0) {
    const mid = WIDTH / 2;
    return { row, kind: "plain", y: 0, width: WIDTH, x: mid, from: mid, to: mid };
  }
  let rng = seedRng(`${seed}:row:${String(row)}`);
  const next = () => {
    const [value, after] = rngNext(rng);
    rng = after;
    return value;
  };
  const [gap, pick, place, phase, pace] = [next(), next(), next(), next(), next()];
  // Every other row may be empty, more often higher up; never two in a row,
  // so the next platform is always within a bounce.
  if (row > 4 && row % 2 === 1 && gap < Math.min(0.5, row / 300)) return null;
  const width = Math.max(7, 12 - row / 80);
  const half = width / 2;
  const kind: PlatformKind =
    row > 3 && pick < 0.07
      ? "spring"
      : pick < 0.07 + Math.min(0.3, Math.max(0, (row - 30) / 300))
        ? "moving"
        : pick > 1 - Math.min(0.22, Math.max(0, (row - 60) / 400))
          ? "crumbly"
          : "plain";
  const y = row * ROW;
  if (kind !== "moving") {
    const x = half + place * (WIDTH - width);
    return { row, kind, y, width, x, from: x, to: x };
  }
  // A moving platform slides back and forth over part of the width, faster higher up.
  const span = 14 + place * 18;
  const from = half + phase * (WIDTH - width - span);
  const to = from + span;
  const period = Math.max(50, 110 - row / 6) + pace * 30;
  const along = (ticks / period + phase * 2) % 2;
  const k = along < 1 ? along : 2 - along;
  return { row, kind, y, width, x: from + (to - from) * k, from, to };
}

/** Where the view's bottom is, in tower units, for a highest point. */
export const cameraBottom = (top: number) => Math.max(0, top - CAMERA_LIFT);

const wrap = (x: number) => (x < 0 ? x + WIDTH : x >= WIDTH ? x - WIDTH : x);

/** From `b` across to `a`, the short way round the wrapping tower (−WIDTH/2 to WIDTH/2). */
export function across(a: number, b: number): number {
  const d = a - b;
  return d > WIDTH / 2 ? d - WIDTH : d < -WIDTH / 2 ? d + WIDTH : d;
}

export const engine: RaceEngine<State, Action> = {
  initialState: (_config, seed) => ({
    seed,
    ticks: 0,
    x: WIDTH / 2,
    y: 0,
    vx: 0,
    // Every climb starts with a bounce off the ground.
    vy: BOUNCE,
    steer: 0,
    top: 0,
    score: 0,
    bounces: 0,
    broken: [],
    over: false,
  }),

  actionMs: (_state, action) => (action.type === "tick" ? TICK_MS : 0),

  apply(state, action) {
    if (state.over) return state;
    if (action.type === "steer") {
      const dir = (action as { dir?: unknown }).dir;
      return typeof dir === "number" && STEERS.has(dir) && dir !== state.steer
        ? { ...state, steer: dir }
        : state;
    }
    const ticks = state.ticks + 1;
    const vx = state.vx + (state.steer * SIDE_SPEED - state.vx) * SIDE_GRIP;
    const x = wrap(state.x + vx);
    let vy = state.vy - GRAVITY;
    let y = state.y + vy;
    let { bounces, broken } = state;
    // Falling through a row's height onto its platform bounces, highest first.
    if (vy < 0) {
      for (let row = Math.floor(state.y / ROW); row >= Math.ceil(y / ROW) && row >= 0; row--) {
        const platform = platformAt(state.seed, row, ticks);
        if (!platform || broken.includes(row)) continue;
        if (platform.y > state.y || platform.y < y) continue;
        if (Math.abs(across(x, platform.x)) > platform.width / 2 + JUMPER_R * 0.8) continue;
        y = platform.y;
        vy = platform.kind === "spring" ? SPRING : BOUNCE;
        bounces += 1;
        if (platform.kind === "crumbly") broken = [...broken, row].slice(-BROKEN_KEPT);
        break;
      }
    }
    const top = Math.max(state.top, y);
    const over = y < cameraBottom(top) - FALL_MARGIN;
    return {
      ...state,
      ticks,
      x,
      y,
      vx,
      vy,
      top,
      score: Math.floor(top),
      bounces,
      broken,
      over,
    };
  },

  // Shown to the other racers: the height climbed, out of a tall tower.
  progress: (state) => Math.min(1, state.top / 4000),

  result: (state): GameResult | null =>
    state.over ? { score: state.score, completed: false } : null,

  score: (state) => state.score,
};
