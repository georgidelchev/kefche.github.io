// Bowling rules (SPEC §20.10 #97): 1–6 bowlers, ten frames of ten-pin.
// Pure and deterministic (SPEC §9.1). A throw is a move: where the ball
// leaves the hand across the lane, its angle, its speed and its hook. The
// engine adds a little scatter from the match's Rng and rolls the ball
// through the standing pins on the SDK's physics kit (ADR-0054), seen from
// above, so every browser and the server's replay knock down the same pins.
// Standing pins go back on their spots before the next throw, as a
// pinsetter does. Units are metres and seconds; y runs down the lane from
// the foul line.
import {
  Rng,
  createWorld,
  detCos,
  detSin,
  makeBall,
  segmentWall,
  stepPhysics,
  type ForceHook,
  type GameResult,
  type PhysicsWorld,
  type RngState,
  type TurnEngine,
} from "@kefche/game-sdk";

export interface Config {
  /** Frames in a game: ten, or five for a short one. */
  frames: number;
}

export const configFrom = (raw: unknown): Config => {
  const f = (raw ?? {}) as { frames?: unknown };
  return { frames: f.frames === 5 ? 5 : 10 };
};

/** The lane: half its width, and the head pin's distance from the foul line. */
export const LANE_HALF = 0.527;
export const HEAD_PIN = 18.29;
/** Where the pin deck ends (the pit beyond), and the side boards that throw pins back. */
export const PIT = HEAD_PIN + 0.95;
export const KICKBACK = 0.72;
export const BALL_R = 0.109;
export const PIN_R = 0.06;
const PIN_SPACING = 0.3048;
/** A pin is down once it has moved this far from its spot. */
const DOWN_SHIFT = 0.02;
/** The physics step, and the longest a throw takes. */
export const STEP = 1 / 60;
const MAX_STEPS = 8 * 60;
/** Throws: across the lane (mm from the middle), angle (tenths of a degree, + to the right), speed (cm/s) and hook. */
export const MAX_X = 400;
export const MAX_ANGLE = 60;
export const MIN_SPEED = 500;
export const MAX_SPEED = 1000;
export const MAX_HOOK = 10;
/** The hook's pull for each step of hook (m/s²), building over the back of the lane where it's dry. */
const HOOK_PULL = 0.12;
/** Pins tumble rather than slide: they lose this much of their speed a second. */
const PIN_DAMPING = 2;
const HOOK_FROM = 7;
const HOOK_FULL = 15;
/** The scatter each throw gets: about this much angle (tenths of a degree) and speed (cm/s). */
const SCATTER_ANGLE = 2;
const SCATTER_SPEED = 8;

/** The ten pins' spots, numbered 1 (head) to 10, as (across, down) in metres. */
export const PIN_SPOTS: readonly (readonly [number, number])[] = (() => {
  const spots: [number, number][] = [];
  const dy = PIN_SPACING * 0.866;
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      spots.push([(i - row / 2) * PIN_SPACING, HEAD_PIN + row * dy]);
    }
  }
  return spots;
})();
/** All ten pins standing, one bit each (pin n is bit n − 1). */
export const ALL_PINS = 0x3ff;

export interface Throw {
  /** Across the lane, mm from the middle (+ right). */
  x: number;
  /** Angle, tenths of a degree (+ to the right). */
  angle: number;
  /** Speed, cm/s. */
  speed: number;
  /** Hook: − curls left, + right, at the back of the lane. */
  hook: number;
}

export type Action = Throw;

export interface State {
  seats: number;
  frames: number;
  rng: RngState;
  /** The frame being bowled (0-based) and whose turn it is. */
  frame: number;
  turn: number;
  /** Per seat, per frame: the pins each throw knocked down. */
  rolls: number[][][];
  /** The pins standing for the throw to come. */
  standing: number;
  /** The last throw as it was rolled (scatter included), the pins it found and knocked. */
  last: { seat: number; thrown: Throw; standing: number; knocked: number; gutter: boolean } | null;
  moves: number;
  over: boolean;
}

/** A throw rolled: which pins went down, whether the ball went in a gutter, and (if asked) every step. */
export interface Roll {
  knocked: number;
  gutter: boolean;
  frames?: { ball: [number, number]; pins: [number, number][] }[];
}

const pinCount = (mask: number) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

// The ball's hook, a sideways pull that builds over the back of the lane;
// and the pins, which tumble to a stop instead of sliding.
const forcesFor =
  (hook: number): ForceHook =>
  (ball, index, dt) => {
    if (index > 0) {
      const keep = Math.max(0, 1 - PIN_DAMPING * dt);
      ball.vx *= keep;
      ball.vy *= keep;
      ball.w *= keep;
      return;
    }
    if (hook === 0) return;
    const along = Math.max(0, Math.min(1, (ball.y - HOOK_FROM) / (HOOK_FULL - HOOK_FROM)));
    ball.vx += hook * HOOK_PULL * along * dt;
  };

/**
 * Rolls `thrown` at the `standing` pins. Deterministic: the same throw at the
 * same pins knocks the same ones everywhere. `record` keeps every step (for
 * drawing the throw).
 */
export function roll(standing: number, thrown: Throw, record = false): Roll {
  const ball = makeBall(thrown.x / 1000, 0, BALL_R, {
    invMass: 1 / 7,
    restitution: 0.6,
    friction: 0.05,
  });
  // Angle in tenths of a degree, turned with det-math (the same in every engine).
  const a = (thrown.angle / 10) * (Math.PI / 180);
  const sin = detSin(a);
  const cos = detCos(a);
  const speed = thrown.speed / 100;
  ball.vx = speed * sin;
  ball.vy = speed * cos;
  const pins = PIN_SPOTS.map(([x, y], i) => {
    const pin = makeBall(x, y, PIN_R, { invMass: 1 / 1.5, restitution: 0.75, friction: 0.15 });
    pin.active = (standing & (1 << i)) !== 0;
    return pin;
  });
  const world: PhysicsWorld = createWorld(
    [ball, ...pins],
    [
      // The kickbacks either side of the pin deck, and the back of the pit.
      segmentWall(-KICKBACK, HEAD_PIN - 1.2, -KICKBACK, PIT + 0.3, { restitution: 0.4 }),
      segmentWall(KICKBACK, HEAD_PIN - 1.2, KICKBACK, PIT + 0.3, { restitution: 0.4 }),
      segmentWall(-KICKBACK, PIT + 0.3, KICKBACK, PIT + 0.3, { restitution: 0.2 }),
    ],
    { rolling: 0.6, maxMove: 0.25, iterations: 6, sleepSpeed: 0.02 },
  );
  const force = forcesFor(thrown.hook);
  let gutter = false;
  const frames: Roll["frames"] = record ? [] : undefined;
  for (let step = 0; step < MAX_STEPS; step++) {
    // Off the lane before the pin deck: into the gutter, past every pin.
    if (ball.active && ball.y < HEAD_PIN - 0.2 && Math.abs(ball.x) > LANE_HALF) {
      ball.active = false;
      gutter = true;
    }
    // Into the pit: gone.
    for (const body of world.balls) if (body.active && body.y > PIT) body.active = false;
    stepPhysics(world, STEP, force);
    frames?.push({
      ball: gutter
        ? [Math.sign(ball.x) * (LANE_HALF + 0.08), ball.y + speed * STEP]
        : [ball.x, ball.y],
      pins: pins.map((pin) => [pin.x, pin.y]),
    });
    if (gutter) ball.y += speed * STEP;
    const moving = world.balls.some((body) => body.active && !body.sleeping);
    if (!moving && (gutter || !ball.active || ball.y > HEAD_PIN)) break;
  }
  let knocked = 0;
  pins.forEach((pin, i) => {
    if ((standing & (1 << i)) === 0) return;
    const [sx, sy] = PIN_SPOTS[i] ?? [0, 0];
    const dx = pin.x - sx;
    const dy = pin.y - sy;
    if (!pin.active || dx * dx + dy * dy > DOWN_SHIFT * DOWN_SHIFT) knocked |= 1 << i;
  });
  return frames ? { knocked, gutter, frames } : { knocked, gutter };
}

/** Each frame's score so far for one bowler (null where a bonus isn't known yet). */
export function frameScores(
  rolls: readonly (readonly number[])[],
  frames: number,
): (number | null)[] {
  const flat = rolls.flat();
  const scores: (number | null)[] = [];
  let i = 0;
  let total = 0;
  for (let f = 0; f < frames; f++) {
    const first = flat[i];
    if (first === undefined) break;
    const last = f === frames - 1;
    let points: number | null;
    if (first === 10 && !last) {
      const [b1, b2] = [flat[i + 1], flat[i + 2]];
      points = b1 === undefined || b2 === undefined ? null : 10 + b1 + b2;
      i += 1;
    } else if (last) {
      const frame = rolls[f] ?? [];
      const done =
        frame.length === 3 || (frame.length === 2 && (frame[0] ?? 0) + (frame[1] ?? 0) < 10);
      points = done ? frame.reduce((a, b) => a + b, 0) : null;
      i += frame.length;
    } else {
      const second = flat[i + 1];
      if (second === undefined) {
        points = null;
      } else if (first + second === 10) {
        const bonus = flat[i + 2];
        points = bonus === undefined ? null : 10 + bonus;
      } else points = first + second;
      i += 2;
    }
    if (points === null) {
      scores.push(null);
      // Later frames can't have a running total yet.
      for (let rest = f + 1; rest < frames && rolls[rest]?.length; rest++) scores.push(null);
      break;
    }
    total += points;
    scores.push(total);
  }
  return scores;
}

/** A bowler's total so far (frames whose bonus is still to come count their pins). */
export function total(rolls: readonly (readonly number[])[], frames: number): number {
  const known = frameScores(rolls, frames).filter((s): s is number => s !== null);
  const last = known.at(-1) ?? 0;
  const counted = known.length;
  const pending = rolls
    .slice(counted)
    .flat()
    .reduce((a, b) => a + b, 0);
  return last + pending;
}

const validThrow = (action: unknown): action is Throw => {
  if (typeof action !== "object" || action === null) return false;
  const { x, angle, speed, hook } = action as Partial<Throw>;
  const int = (v: unknown, low: number, high: number) =>
    typeof v === "number" && Number.isInteger(v) && v >= low && v <= high;
  return (
    Object.keys(action).length === 4 &&
    int(x, -MAX_X, MAX_X) &&
    int(angle, -MAX_ANGLE, MAX_ANGLE) &&
    int(speed, MIN_SPEED, MAX_SPEED) &&
    int(hook, -MAX_HOOK, MAX_HOOK)
  );
};

// Throws a clock running out (or a stand-in) may make: straight down, or from either side.
const STAND_IN_THROWS: Throw[] = [
  { x: 0, angle: 0, speed: 800, hook: 0 },
  { x: 150, angle: -5, speed: 800, hook: 0 },
  { x: -150, angle: 5, speed: 800, hook: 0 },
  { x: 250, angle: -6, speed: 750, hook: -3 },
];

/** Whether `seat` has finished `frame`'s throws, given its rolls there. */
function frameDone(frame: readonly number[], last: boolean): boolean {
  const [a = 0, b = 0] = frame;
  if (!last) return frame.length === 2 || a === 10;
  if (frame.length === 3) return true;
  return frame.length === 2 && a + b < 10;
}

/** The pins standing for the next throw of a frame (a fresh rack after a strike or spare in the tenth). */
function nextStanding(standing: number, knocked: number, last: boolean) {
  const left = standing & ~knocked;
  return last && left === 0 ? ALL_PINS : left;
}

// The next bowler, or the next frame after the last one, or the end.
function nextBowler(state: State): State {
  const turn = (state.turn + 1) % state.seats;
  if (turn !== 0) return { ...state, turn, standing: ALL_PINS };
  const frame = state.frame + 1;
  if (frame >= state.frames) return { ...state, standing: ALL_PINS, over: true };
  return { ...state, turn, frame, standing: ALL_PINS };
}

export const engine: TurnEngine<State, Action, Config | undefined> = {
  initialState(config, seats, seed) {
    const { frames } = configFrom(config);
    return {
      seats,
      frames,
      rng: Rng.fromSeed(`${seed}:bowling`).state,
      frame: 0,
      turn: 0,
      rolls: Array.from({ length: seats }, () => Array.from({ length: frames }, () => [])),
      standing: ALL_PINS,
      last: null,
      moves: 0,
      over: false,
    };
  },

  legalActions: (state, seat) => (state.over || seat !== state.turn ? [] : STAND_IN_THROWS),

  accepts: (state, seat, action): action is Action =>
    !state.over && seat === state.turn && validThrow(action),

  applyAction(state, seat, action) {
    if (state.over || seat !== state.turn || !validThrow(action)) return state;
    const rng = new Rng(state.rng);
    const jitter = (size: number) => Math.round((rng.next() + rng.next() - 1) * size);
    const thrown: Throw = {
      x: action.x,
      angle: Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, action.angle + jitter(SCATTER_ANGLE))),
      speed: Math.max(MIN_SPEED, Math.min(MAX_SPEED, action.speed + jitter(SCATTER_SPEED))),
      hook: action.hook,
    };
    const { knocked, gutter } = roll(state.standing, thrown);
    const pins = pinCount(knocked);
    const lastFrame = state.frame === state.frames - 1;
    const mine = state.rolls[seat] ?? [];
    const frame = [...(mine[state.frame] ?? []), pins];
    const rolls = state.rolls.map((seatRolls, s) =>
      s === seat ? seatRolls.map((f, i) => (i === state.frame ? frame : f)) : seatRolls,
    );
    const base: State = {
      ...state,
      rng: rng.state,
      rolls,
      standing: nextStanding(state.standing, knocked, lastFrame),
      last: { seat, thrown, standing: state.standing, knocked, gutter },
      moves: state.moves + 1,
    };
    return frameDone(frame, lastFrame) ? nextBowler(base) : base;
  },

  currentSeats: (state) => (state.over ? [] : [state.turn]),

  // An absent bowler's frame passes with no pins (SPEC §10.5).
  skipTurn(state, seat) {
    if (state.over || seat !== state.turn) return state;
    const rolls = state.rolls.map((seatRolls, s) =>
      s === seat
        ? seatRolls.map((f, i) => (i === state.frame ? (f.length === 0 ? [0, 0] : [...f, 0]) : f))
        : seatRolls,
    );
    return nextBowler({ ...state, rolls, last: null });
  },

  result(state): GameResult | null {
    if (!state.over) return null;
    return {
      completed: true,
      outcome: standings(state),
      ...(state.seats === 1 ? { score: total(state.rolls[0] ?? [], state.frames) } : {}),
    };
  },
};

/** Per seat: the highest total wins; a tie for the top is shared. */
export function standings(state: State): number[] {
  if (state.seats === 1) return [1];
  const totals = state.rolls.map((r) => total(r, state.frames));
  const best = Math.max(...totals);
  const leaders = totals.filter((t) => t === best).length;
  return totals.map((t) => (t === best ? (leaders === 1 ? 1 : 0.5) : 0));
}

export { pinCount };
