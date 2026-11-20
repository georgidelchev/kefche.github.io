// Mini Golf rules (SPEC §20.10 #98): 1–8 players round kefche's own 18 holes
// (or the first nine), taking turns or all putting the same hole at once.
// Pure and deterministic (SPEC §9.1). A putt is a direction and a speed;
// the engine rolls the ball on the SDK's physics kit (ADR-0054) against the
// hole's borders and obstacles, so every browser and the server's replay
// see the same roll. Fewest strokes wins. Each player's ball is their own:
// balls don't meet.
import {
  circleWall,
  createWorld,
  detAtan2,
  detCos,
  detSin,
  makeBall,
  polylineWalls,
  segmentWall,
  stepPhysics,
  type ForceHook,
  type GameResult,
  type PhysicsWorld,
  type TurnEngine,
  type Wall,
} from "@kefche/game-sdk";

import { HOLES, type Area, type Hole, type Point } from "./holes";

export { HOLES, type Area, type Hole, type Point };

export interface Config {
  /** All 18 holes, or the first nine. */
  holes: number;
  /** Taking turns, or everyone putting the same hole at once. */
  play: "turns" | "together";
}

export const configFrom = (raw: unknown): Config => {
  const c = (raw ?? {}) as { holes?: unknown; play?: unknown };
  return { holes: c.holes === 9 ? 9 : 18, play: c.play === "together" ? "together" : "turns" };
};

export const BALL_R = 0.025;
export const CUP_R = 0.06;
/** A ball this slow over the cup drops in (m/s); faster ones roll over it unless dead centre. */
const CAPTURE = 1.4;
const CAPTURE_CENTRE = 2.4;
/** Putts: speed in cm/s, direction in tenths of a degree (0 is up the page, clockwise). */
export const MIN_POWER = 5;
export const MAX_POWER = 600;
export const TURNS = 3600;
/** The green's friction (m/s²), and sand's on top of it. */
const ROLLING = 0.45;
const SAND = 2.6;
/** The physics step, and the longest a putt rolls. */
export const STEP = 1 / 60;
const MAX_STEPS = 30 * 60;
/** Six putts at most a hole; a ball not holed by then is picked up and scores seven. */
export const MAX_PUTTS = 6;
export const PICKED_UP = 7;

export interface Ball {
  x: number;
  y: number;
  strokes: number;
  done: boolean;
}

export interface Putt {
  /** Tenths of a degree, 0 up the page, clockwise. */
  angle: number;
  /** cm/s. */
  power: number;
}

export type Action = Putt;

export type Outcome = "holed" | "water" | "stopped";

export interface State {
  seats: number;
  holes: number;
  play: Config["play"];
  /** The hole being played (0-based) and, taking turns, whose turn it is. */
  hole: number;
  turn: number;
  balls: Ball[];
  /** Per seat, the strokes taken on each hole finished. */
  cards: number[][];
  last: {
    seat: number;
    hole: number;
    from: Point;
    putt: Putt;
    outcome: Outcome;
    to: Point;
  } | null;
  moves: number;
  over: boolean;
}

/** A putt rolled: where it ended and how, and (if asked) every step. */
export interface Roll {
  to: Point;
  outcome: Outcome;
  frames?: Point[];
}

const inside = (a: Area, x: number, y: number) => x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1;

// The hole's walls, built once per hole (they never change).
const walls = new Map<number, Wall[]>();
function wallsOf(index: number): Wall[] {
  const known = walls.get(index);
  if (known) return known;
  const hole = HOLES[index];
  if (!hole) return [];
  const built: Wall[] = [
    ...polylineWalls(hole.border, true, { r: 0.02, restitution: 0.72, friction: 0.08 }),
    ...(hole.walls ?? []).map(([ax, ay, bx, by]) =>
      segmentWall(ax, ay, bx, by, { r: 0.03, restitution: 0.72, friction: 0.08 }),
    ),
    ...(hole.posts ?? []).map(([x, y, r]) =>
      circleWall(x, y, r, { restitution: 0.72, friction: 0.08 }),
    ),
    ...(hole.bumpers ?? []).map(([x, y, r]) =>
      circleWall(x, y, r, { restitution: 1.25, friction: 0, tag: 1 }),
    ),
  ];
  walls.set(index, built);
  return built;
}

/**
 * Rolls a putt on hole `index` from `from`. Deterministic: the same putt from
 * the same spot ends in the same place everywhere. `record` keeps every step.
 */
export function roll(index: number, from: Point, putt: Putt, record = false): Roll {
  const hole = HOLES[index];
  if (!hole) return { to: from, outcome: "stopped" };
  const ball = makeBall(from[0], from[1], BALL_R, { restitution: 0.8, friction: 0.05 });
  const radians = ((putt.angle / 10) * Math.PI) / 180;
  const speed = putt.power / 100;
  ball.vx = speed * detSin(radians);
  ball.vy = -speed * detCos(radians);
  const world: PhysicsWorld = createWorld([ball], wallsOf(index), {
    rolling: ROLLING,
    maxMove: 0.3,
    sleepSpeed: 0.015,
    sleepTicks: 6,
  });
  const forces: ForceHook = (b, _i, dt) => {
    for (const slope of hole.slopes ?? []) {
      if (inside(slope, b.x, b.y)) {
        b.vx += slope.ax * dt;
        b.vy += slope.ay * dt;
      }
    }
    for (const trap of hole.sand ?? []) {
      if (inside(trap, b.x, b.y)) {
        const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (v > 0) {
          const keep = Math.max(0, v - SAND * dt) / v;
          b.vx *= keep;
          b.vy *= keep;
        }
      }
    }
  };
  const frames: Point[] | undefined = record ? [] : undefined;
  const [cx, cy] = hole.cup;
  for (let step = 0; step < MAX_STEPS; step++) {
    stepPhysics(world, STEP, forces);
    frames?.push([ball.x, ball.y]);
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const near = dx * dx + dy * dy;
    const v = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (
      (near < CUP_R * CUP_R && v < CAPTURE) ||
      (near < (CUP_R * CUP_R) / 4 && v < CAPTURE_CENTRE)
    ) {
      frames?.push([cx, cy]);
      return frames
        ? { to: [cx, cy], outcome: "holed", frames }
        : { to: [cx, cy], outcome: "holed" };
    }
    if ((hole.water ?? []).some((pond) => inside(pond, ball.x, ball.y))) {
      return frames ? { to: from, outcome: "water", frames } : { to: from, outcome: "water" };
    }
    if (ball.sleeping) break;
  }
  const to: Point = [ball.x, ball.y];
  return frames ? { to, outcome: "stopped", frames } : { to, outcome: "stopped" };
}

const validPutt = (action: unknown): action is Putt => {
  if (typeof action !== "object" || action === null) return false;
  const { angle, power } = action as Partial<Putt>;
  return (
    Object.keys(action).length === 2 &&
    typeof angle === "number" &&
    Number.isInteger(angle) &&
    angle >= 0 &&
    angle < TURNS &&
    typeof power === "number" &&
    Number.isInteger(power) &&
    power >= MIN_POWER &&
    power <= MAX_POWER
  );
};

const teed = (state: { seats: number }, index: number): Ball[] => {
  const [x, y] = HOLES[index]?.tee ?? [0, 0];
  return Array.from({ length: state.seats }, () => ({ x, y, strokes: 0, done: false }));
};

/** Putts a clock running out (or a stand-in) may make: towards the cup, softly or firmly. */
function standIns(state: State, seat: number): Putt[] {
  const ball = state.balls[seat];
  const hole = HOLES[state.hole];
  if (!ball || !hole) return [];
  const dx = hole.cup[0] - ball.x;
  const dy = hole.cup[1] - ball.y;
  // Clockwise from up the page.
  const degrees = (detAtan2(dx, -dy) * 180) / Math.PI;
  const angle = Math.round(((degrees + 360) % 360) * 10) % TURNS;
  return [
    { angle, power: 150 },
    { angle, power: 300 },
    { angle: (angle + 150) % TURNS, power: 250 },
  ];
}

// The next seat to putt, taking turns: the next one round still playing the hole.
function nextTurn(state: State, after: number): number {
  for (let i = 1; i <= state.seats; i++) {
    const seat = (after + i) % state.seats;
    if (!state.balls[seat]?.done) return seat;
  }
  return after;
}

// Every ball is in (or picked up): the next hole, or the end.
function nextHole(state: State): State {
  const cards = state.cards.map((card, seat) => [...card, state.balls[seat]?.strokes ?? PICKED_UP]);
  const hole = state.hole + 1;
  if (hole >= state.holes) return { ...state, cards, over: true };
  return { ...state, cards, hole, turn: 0, balls: teed(state, hole) };
}

export const engine: TurnEngine<State, Action, Config | undefined> = {
  initialState(config, seats) {
    const { holes, play } = configFrom(config);
    return {
      seats,
      holes,
      play,
      hole: 0,
      turn: 0,
      balls: teed({ seats }, 0),
      cards: Array.from({ length: seats }, () => []),
      last: null,
      moves: 0,
      over: false,
    };
  },

  legalActions: (state, seat) =>
    engine.currentSeats(state).includes(seat) ? standIns(state, seat) : [],

  accepts: (state, seat, action): action is Action =>
    engine.currentSeats(state).includes(seat) && validPutt(action),

  applyAction(state, seat, action) {
    if (!engine.currentSeats(state).includes(seat) || !validPutt(action)) return state;
    const ball = state.balls[seat];
    if (!ball) return state;
    const from: Point = [ball.x, ball.y];
    const { to, outcome } = roll(state.hole, from, action);
    // Water costs the putt and a stroke more.
    const strokes = ball.strokes + (outcome === "water" ? 2 : 1);
    const holed = outcome === "holed";
    const pickedUp = !holed && strokes >= MAX_PUTTS;
    const moved: Ball = {
      x: to[0],
      y: to[1],
      strokes: pickedUp ? PICKED_UP : strokes,
      done: holed || pickedUp,
    };
    const balls = state.balls.map((b, s) => (s === seat ? moved : b));
    const base: State = {
      ...state,
      balls,
      last: { seat, hole: state.hole, from, putt: action, outcome, to },
      moves: state.moves + 1,
    };
    if (balls.every((b) => b.done)) return nextHole(base);
    return state.play === "turns" ? { ...base, turn: nextTurn(base, seat) } : base;
  },

  currentSeats(state) {
    if (state.over) return [];
    if (state.play === "together") {
      return state.balls.flatMap((ball, seat) => (ball.done ? [] : [seat]));
    }
    return [state.turn];
  },

  // An absent player's ball is picked up on this hole (SPEC §10.5).
  skipTurn(state, seat) {
    if (!engine.currentSeats(state).includes(seat)) return state;
    const balls = state.balls.map((b, s) =>
      s === seat ? { ...b, strokes: PICKED_UP, done: true } : b,
    );
    const base: State = { ...state, balls, last: null };
    if (balls.every((b) => b.done)) return nextHole(base);
    return state.play === "turns" ? { ...base, turn: nextTurn(base, seat) } : base;
  },

  result(state): GameResult | null {
    if (!state.over) return null;
    return {
      completed: true,
      outcome: standings(state),
      ...(state.seats === 1 ? { score: totalOf(state.cards[0] ?? []) } : {}),
    };
  },
};

export const totalOf = (card: readonly number[]) => card.reduce((a, b) => a + b, 0);

/** The course's par for the holes played. */
export const parOf = (holes: number) =>
  HOLES.slice(0, holes).reduce((sum, hole) => sum + hole.par, 0);

/** Per seat: the fewest strokes wins; a tie for the lead is shared. */
export function standings(state: State): number[] {
  if (state.seats === 1) return [1];
  const totals = state.cards.map(totalOf);
  const best = Math.min(...totals);
  const leaders = totals.filter((t) => t === best).length;
  return totals.map((t) => (t === best ? (leaders === 1 ? 1 : 0.5) : 0));
}
