// Billiards rules (SPEC §20.10 #99): eight-ball for two, or practice alone.
// Pure and deterministic (SPEC §9.1). A shot is a move: the cue's direction,
// power and spin (follow or draw), and, with the cue ball in hand, where it
// is placed. The engine plays the shot on the SDK's physics kit (ADR-0054),
// every ball on the table, so every browser and the server's replay see the
// same table (Phase 14 Q2). Units are metres; the cloth is TABLE_L × TABLE_W
// with its top-left corner at the origin.
//
// Eight-ball, simply put: the break is from behind the head string; the
// first ball potted after it (without a foul) gives the shooter that group,
// solids (1–7) or stripes (9–15). Pot your group, then the 8. A foul (the cue
// ball potted, nothing hit, or the first ball hit not yours) gives the other
// player the cue ball in hand anywhere. The 8 potted too early, or with a
// foul, loses. Alone: clear the table with the 8 last, in as few shots as you can.
import {
  Rng,
  createWorld,
  detAtan2,
  detCos,
  detSin,
  makeBall,
  segmentWall,
  stepPhysics,
  type GameResult,
  type PhysicsWorld,
  type TurnEngine,
} from "@kefche/game-sdk";

export const TABLE_L = 2.24;
export const TABLE_W = 1.12;
export const BALL_R = 0.028575;
/** The head string (the break is from behind it), the head spot and the foot spot. */
export const HEAD_X = TABLE_L / 4;
export const FOOT: readonly [number, number] = [(TABLE_L * 3) / 4, TABLE_W / 2];
export const HEAD: readonly [number, number] = [HEAD_X, TABLE_W / 2];
/** Where the cushions stop short of the pockets. */
const CORNER_GAP = 0.085;
const SIDE_GAP = 0.066;
/** The pockets: where a ball drops, and how close its centre must come. */
export const POCKETS: readonly (readonly [number, number, number])[] = [
  [-0.012, -0.012, 0.07],
  [TABLE_L / 2, -0.03, 0.062],
  [TABLE_L + 0.012, -0.012, 0.07],
  [-0.012, TABLE_W + 0.012, 0.07],
  [TABLE_L / 2, TABLE_W + 0.03, 0.062],
  [TABLE_L + 0.012, TABLE_W + 0.012, 0.07],
];
/** Shots: direction in tenths of a degree (0 along +x, clockwise on screen), speed in cm/s, spin. */
export const TURNS = 3600;
export const MIN_POWER = 20;
export const MAX_POWER = 800;
export const MAX_SPIN = 3;
/** How much follow or draw changes the cue ball's speed along the shot after it first hits. */
const SPIN_KICK = 0.12;
export const STEP = 1 / 120;
const MAX_STEPS = 25 * 120;

export type Group = "solids" | "stripes";

export interface TableBall {
  /** 0 is the cue ball, 8 the black; 1–7 solids, 9–15 stripes. */
  n: number;
  x: number;
  y: number;
  down: boolean;
}

export interface Shot {
  angle: number;
  power: number;
  spin: number;
  /** With the cue ball in hand: where it's placed, in millimetres. */
  x?: number;
  y?: number;
}

export type Action = Shot;

export interface State {
  seats: number;
  balls: TableBall[];
  turn: number;
  /** Seat 0's group once the table is no longer open (seat 1 has the other). */
  group: Group | null;
  /** The cue ball in hand: behind the head string (the break), anywhere, or not. */
  inHand: "kitchen" | "table" | null;
  broken: boolean;
  /** Shots taken by each seat. */
  shots: number[];
  last: {
    seat: number;
    shot: Shot;
    /** The table before the shot, the balls potted in order, and the foul if there was one. */
    before: TableBall[];
    potted: number[];
    foul: Foul | null;
  } | null;
  /** The winner (alone: whether the table was cleared), once it's over. */
  winner: number | null;
  moves: number;
  over: boolean;
}

export type Foul = "scratch" | "missed" | "wrong-ball";

export const isSolid = (n: number) => n >= 1 && n <= 7;
export const isStripe = (n: number) => n >= 9 && n <= 15;
export const groupOf = (n: number): Group | null =>
  isSolid(n) ? "solids" : isStripe(n) ? "stripes" : null;
const other = (g: Group): Group => (g === "solids" ? "stripes" : "solids");

/** A seat's group (null while the table is open). */
export const seatGroup = (state: State, seat: number): Group | null =>
  state.group === null ? null : seat === 0 ? state.group : other(state.group);

/** Whether `seat` has potted its whole group (the 8 is next). */
export function cleared(
  state: { balls: TableBall[]; group: Group | null; seats: number },
  seat: number,
): boolean {
  if (state.seats === 1) return state.balls.every((b) => b.n === 0 || b.n === 8 || b.down);
  const group = state.group === null ? null : seat === 0 ? state.group : other(state.group);
  if (group === null) return false;
  return state.balls.every((b) => groupOf(b.n) !== group || b.down);
}

// The cushions, with gaps at the six pockets, and walls behind the pockets.
const CUSHIONS = (() => {
  const c = { r: 0.004, restitution: 0.78, friction: 0.12 };
  const L = TABLE_L;
  const W = TABLE_W;
  const half = L / 2;
  return [
    segmentWall(CORNER_GAP, 0, half - SIDE_GAP, 0, c),
    segmentWall(half + SIDE_GAP, 0, L - CORNER_GAP, 0, c),
    segmentWall(CORNER_GAP, W, half - SIDE_GAP, W, c),
    segmentWall(half + SIDE_GAP, W, L - CORNER_GAP, W, c),
    segmentWall(0, CORNER_GAP, 0, W - CORNER_GAP, c),
    segmentWall(L, CORNER_GAP, L, W - CORNER_GAP, c),
    // The jaws, angled into each pocket.
    segmentWall(CORNER_GAP, 0, CORNER_GAP - 0.03, -0.035, c),
    segmentWall(0, CORNER_GAP, -0.035, CORNER_GAP - 0.03, c),
    segmentWall(L - CORNER_GAP, 0, L - CORNER_GAP + 0.03, -0.035, c),
    segmentWall(L, CORNER_GAP, L + 0.035, CORNER_GAP - 0.03, c),
    segmentWall(CORNER_GAP, W, CORNER_GAP - 0.03, W + 0.035, c),
    segmentWall(0, W - CORNER_GAP, -0.035, W - CORNER_GAP + 0.03, c),
    segmentWall(L - CORNER_GAP, W, L - CORNER_GAP + 0.03, W + 0.035, c),
    segmentWall(L, W - CORNER_GAP, L + 0.035, W - CORNER_GAP + 0.03, c),
    segmentWall(half - SIDE_GAP, 0, half - SIDE_GAP + 0.012, -0.045, c),
    segmentWall(half + SIDE_GAP, 0, half + SIDE_GAP - 0.012, -0.045, c),
    segmentWall(half - SIDE_GAP, W, half - SIDE_GAP + 0.012, W + 0.045, c),
    segmentWall(half + SIDE_GAP, W, half + SIDE_GAP - 0.012, W + 0.045, c),
    // Behind the pockets: nothing leaves the table.
    segmentWall(-0.12, -0.12, L + 0.12, -0.12, c),
    segmentWall(-0.12, W + 0.12, L + 0.12, W + 0.12, c),
    segmentWall(-0.12, -0.12, -0.12, W + 0.12, c),
    segmentWall(L + 0.12, -0.12, L + 0.12, W + 0.12, c),
  ];
})();

/** The rack: the 8 in the middle, a solid and a stripe in the back corners, the rest from the seed. */
function rack(rng: Rng): TableBall[] {
  const solids = [1, 2, 3, 4, 5, 6, 7];
  const stripes = [9, 10, 11, 12, 13, 14, 15];
  const shuffle = (list: number[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      const a = list[i];
      const b = list[j];
      if (a !== undefined && b !== undefined) {
        list[i] = b;
        list[j] = a;
      }
    }
    return list;
  };
  shuffle(solids);
  shuffle(stripes);
  const solidCorner = rng.next() < 0.5;
  const corners = solidCorner
    ? [solids.pop() ?? 1, stripes.pop() ?? 9]
    : [stripes.pop() ?? 9, solids.pop() ?? 1];
  const rest = shuffle([...solids, ...stripes]);
  const order: number[] = [];
  for (let i = 0; i < 15; i++) {
    if (i === 4) order.push(8);
    else if (i === 10) order.push(corners[0] ?? 1);
    else if (i === 14) order.push(corners[1] ?? 9);
    else order.push(rest.pop() ?? 1);
  }
  const balls: TableBall[] = [{ n: 0, x: HEAD[0], y: HEAD[1], down: false }];
  const dx = 2 * BALL_R * 0.8661;
  const dy = 2 * BALL_R * 1.0005;
  let i = 0;
  for (let row = 0; row < 5; row++) {
    for (let k = 0; k <= row; k++) {
      balls.push({
        n: order[i] ?? 1,
        x: FOOT[0] + row * dx * 1.0005,
        y: FOOT[1] + (k - row / 2) * dy,
        down: false,
      });
      i++;
    }
  }
  return balls;
}

/** What a shot did: where every ball ended, which went down in order, and what the cue ball hit first. */
export interface Played {
  balls: TableBall[];
  potted: number[];
  firstHit: number | null;
  frames?: { n: number; x: number; y: number; down: boolean }[][];
}

/**
 * Plays `shot` on `balls` (the cue ball already where it's struck from).
 * Deterministic: the same shot on the same table ends the same everywhere.
 * `record` keeps the table every few steps (for drawing).
 */
export function play(balls: readonly TableBall[], shot: Shot, record = false): Played {
  const live = balls.filter((b) => !b.down);
  const bodies = live.map((b) => makeBall(b.x, b.y, BALL_R, { restitution: 0.94, friction: 0.04 }));
  const cue = bodies[live.findIndex((b) => b.n === 0)];
  const radians = ((shot.angle / 10) * Math.PI) / 180;
  const ux = detCos(radians);
  const uy = detSin(radians);
  const speed = shot.power / 100;
  if (cue) {
    cue.vx = ux * speed;
    cue.vy = uy * speed;
  }
  const world: PhysicsWorld = createWorld(bodies, CUSHIONS, {
    rolling: 0.2,
    drag: 0.05,
    maxMove: 0.3,
    iterations: 6,
    sleepSpeed: 0.006,
    sleepTicks: 10,
  });
  const potted: number[] = [];
  let firstHit: number | null = null;
  const frames: Played["frames"] = record ? [] : undefined;
  const cueIndex = live.findIndex((b) => b.n === 0);
  for (let step = 0; step < MAX_STEPS; step++) {
    const contacts = stepPhysics(world, STEP);
    if (firstHit === null && cue) {
      for (const contact of contacts) {
        const otherBall =
          contact.a === cueIndex ? contact.b : contact.b === cueIndex ? contact.a : -1;
        if (otherBall >= 0) {
          firstHit = live[otherBall]?.n ?? null;
          // Follow or draw: the cue ball runs on or comes back along the shot.
          const kick = shot.spin * SPIN_KICK * speed;
          cue.vx += ux * kick;
          cue.vy += uy * kick;
          break;
        }
      }
    }
    bodies.forEach((body, i) => {
      if (!body.active) return;
      for (const [px, py, pr] of POCKETS) {
        const dx = body.x - px;
        const dy = body.y - py;
        if (dx * dx + dy * dy < pr * pr) {
          body.active = false;
          potted.push(live[i]?.n ?? -1);
          return;
        }
      }
    });
    if (frames && step % 2 === 0) {
      frames.push(
        live.map((b, i) => ({
          n: b.n,
          x: bodies[i]?.x ?? b.x,
          y: bodies[i]?.y ?? b.y,
          down: !bodies[i]?.active,
        })),
      );
    }
    if (bodies.every((b) => !b.active || b.sleeping)) break;
  }
  const after = balls.map((b) => {
    const i = live.indexOf(b);
    if (i < 0) return b;
    const body = bodies[i];
    return body ? { n: b.n, x: body.x, y: body.y, down: !body.active } : b;
  });
  return frames ? { balls: after, potted, firstHit, frames } : { balls: after, potted, firstHit };
}

/** Whether the cue ball may be placed at (x, y): on the cloth, clear of other balls, and behind the head string for a break. */
export function canPlace(state: State, x: number, y: number): boolean {
  if (state.inHand === null) return false;
  const margin = BALL_R + 0.002;
  if (x < margin || y < margin || x > TABLE_L - margin || y > TABLE_W - margin) return false;
  if (state.inHand === "kitchen" && x > HEAD_X) return false;
  return state.balls.every(
    (b) =>
      b.n === 0 || b.down || (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) > 4 * margin * margin,
  );
}

const validShot = (state: State, action: unknown): action is Shot => {
  if (typeof action !== "object" || action === null) return false;
  const { angle, power, spin, x, y } = action as Partial<Shot>;
  const int = (v: unknown, low: number, high: number) =>
    typeof v === "number" && Number.isInteger(v) && v >= low && v <= high;
  if (
    !int(angle, 0, TURNS - 1) ||
    !int(power, MIN_POWER, MAX_POWER) ||
    !int(spin, -MAX_SPIN, MAX_SPIN)
  ) {
    return false;
  }
  const keys = Object.keys(action).length;
  if (state.inHand === null) return keys === 3;
  return (
    keys === 5 &&
    int(x, 0, 3000) &&
    int(y, 0, 2000) &&
    canPlace(state, (x ?? 0) / 1000, (y ?? 0) / 1000)
  );
};

/** A spot for a ball put back on the table: the foot spot, or the nearest free point behind it. */
function spotFor(
  balls: readonly TableBall[],
  [sx, sy]: readonly [number, number],
): [number, number] {
  for (let k = 0; k < 40; k++) {
    const x = sx + k * 2 * BALL_R;
    const free = balls.every(
      (b) => b.down || (b.x - x) * (b.x - x) + (b.y - sy) * (b.y - sy) > 4.1 * BALL_R * BALL_R,
    );
    if (free && x < TABLE_L - BALL_R) return [x, sy];
  }
  return [sx, sy];
}

export const engine: TurnEngine<State, Action> = {
  initialState(_config, seats, seed) {
    const rng = Rng.fromSeed(`${seed}:billiards`);
    return {
      seats,
      balls: rack(rng),
      turn: 0,
      group: null,
      inHand: "kitchen",
      broken: false,
      shots: Array.from({ length: seats }, () => 0),
      last: null,
      winner: null,
      moves: 0,
      over: false,
    };
  },

  legalActions(state, seat) {
    if (state.over || seat !== state.turn) return [];
    // Stand-ins: a firm shot at the nearest ball, placing the cue ball on the head spot when in hand.
    const cueBall = state.balls.find((b) => b.n === 0);
    const at: [number, number] = state.inHand
      ? [HEAD[0], HEAD[1]]
      : [cueBall?.x ?? HEAD[0], cueBall?.y ?? HEAD[1]];
    const far = (b: TableBall) => (b.x - at[0]) * (b.x - at[0]) + (b.y - at[1]) * (b.y - at[1]);
    const targets = state.balls.filter((b) => b.n !== 0 && !b.down).sort((a, b) => far(a) - far(b));
    const place =
      state.inHand && canPlace(state, HEAD[0], HEAD[1])
        ? { x: Math.round(HEAD[0] * 1000), y: Math.round(HEAD[1] * 1000) }
        : null;
    if (state.inHand && !place) return [];
    return targets.slice(0, 3).map((b) => {
      const degrees = (detAtan2(b.y - at[1], b.x - at[0]) * 180) / Math.PI;
      const angle = Math.round(((degrees + 360) % 360) * 10) % TURNS;
      return { angle, power: 300, spin: 0, ...(place ?? {}) };
    });
  },

  accepts: (state, seat, action): action is Action =>
    !state.over && seat === state.turn && validShot(state, action),

  applyAction(state, seat, action) {
    if (state.over || seat !== state.turn || !validShot(state, action)) return state;
    const before = state.inHand
      ? state.balls.map((b) =>
          b.n === 0
            ? { ...b, x: (action.x ?? 0) / 1000, y: (action.y ?? 0) / 1000, down: false }
            : b,
        )
      : state.balls;
    const shot: Shot = { angle: action.angle, power: action.power, spin: action.spin };
    const { balls: rolled, potted, firstHit } = play(before, shot);
    let balls = rolled;
    const shots = state.shots.map((n, s) => (s === seat ? n + 1 : n));
    const breaking = !state.broken;
    const mine = seatGroup(state, seat);
    const eightLegal = cleared(state, seat);
    // The 8 on the break goes back on the foot spot.
    const breakEight = breaking && potted.includes(8);
    if (breakEight) {
      const [x, y] = spotFor(balls, FOOT);
      balls = balls.map((b) => (b.n === 8 ? { n: 8, x, y, down: false } : b));
    }
    const objects = potted.filter((n) => n !== 0 && !(breakEight && n === 8));
    const scratch = potted.includes(0);
    let foul: Foul | null = null;
    if (scratch) foul = "scratch";
    else if (firstHit === null) foul = "missed";
    else if (!breaking && state.seats > 1) {
      const wrong =
        mine === null ? firstHit === 8 : firstHit === 8 ? !eightLegal : groupOf(firstHit) !== mine;
      if (wrong) foul = "wrong-ball";
    }
    if (scratch) {
      // The cue ball comes back for the next shot, in hand.
      balls = balls.map((b) => (b.n === 0 ? { ...b, x: HEAD[0], y: HEAD[1], down: false } : b));
    }
    const last = { seat, shot: action, before, potted, foul };
    const base: State = {
      ...state,
      balls,
      shots,
      broken: true,
      last,
      moves: state.moves + 1,
      inHand: null,
    };
    // The 8 down (not on the break): a win if it was next and clean, otherwise a loss.
    if (objects.includes(8)) {
      const won = eightLegal && foul === null && cleared({ ...base, group: state.group }, seat);
      // Alone it's practice: an 8 down too early goes back on the foot spot, as a foul.
      if (state.seats === 1 && !won) {
        const kept = base.balls.map((b) => (b.n === 8 ? { ...b, down: true } : b));
        const [x, y] = spotFor(kept, FOOT);
        const balls8 = kept.map((b) => (b.n === 8 ? { n: 8, x, y, down: false } : b));
        return {
          ...base,
          balls: balls8,
          inHand: "table",
          last: { ...last, foul: foul ?? "wrong-ball" },
        };
      }
      const winner = state.seats === 1 ? (won ? 0 : null) : won ? seat : 1 - seat;
      return { ...base, winner, over: true };
    }
    // The first ball potted on an open table (after the break) gives that group.
    let group = state.group;
    if (group === null && !breaking && foul === null && state.seats > 1) {
      const first = objects.map(groupOf).find((g) => g !== null) ?? null;
      if (first) group = seat === 0 ? first : other(first);
    }
    const next: State = { ...base, group };
    const ownPotted = objects.some((n) => {
      const g = groupOf(n);
      if (state.seats === 1) return true;
      const now = seatGroup(next, seat);
      return now === null ? g !== null : g === now;
    });
    if (state.seats === 1) return { ...next, inHand: foul ? "table" : null };
    if (foul) return { ...next, turn: 1 - seat, inHand: "table" };
    return ownPotted ? next : { ...next, turn: 1 - seat };
  },

  currentSeats: (state) => (state.over ? [] : [state.turn]),

  // An absent player's turn passes, with the cue ball in hand for the other.
  skipTurn: (state, seat) =>
    state.over || seat !== state.turn || state.seats === 1
      ? state
      : { ...state, turn: 1 - seat, inHand: state.broken ? "table" : "kitchen", last: null },

  result(state): GameResult | null {
    if (!state.over) return null;
    if (state.seats === 1) {
      return {
        completed: state.winner === 0,
        outcome: [state.winner === 0 ? 1 : 0],
        score: state.shots[0] ?? 0,
      };
    }
    return { completed: true, outcome: [0, 1].map((s) => (s === state.winner ? 1 : 0)) };
  },
};
