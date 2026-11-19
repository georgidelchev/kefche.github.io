// Basketball Shots rules (SPEC §20.4 #40): a 60-second round of shots at a
// hoop, seen from the side. A shot is the ball's launch speed (from a swipe,
// in cm/s), and the engine flies it on the SDK's physics kit (ADR-0054)
// against the rim, the backboard and the floor, so every browser and the
// server's replay see the same bounce. Time is a stream of "tick" actions at
// 30 a second; up to three balls can be in the air at once.
//
// A basket moves the shooter to the next spot (the last is worth 3), and
// three baskets in a row put the shooter on a streak worth a point more each
// until a miss. Units are metres and seconds, y up from the floor.
import {
  cloneWorld,
  circleWall,
  createWorld,
  makeBall,
  segmentWall,
  stepPhysics,
  type Ball,
  type ForceHook,
  type GameResult,
  type PhysicsWorld,
  type RaceEngine,
} from "@kefche/game-sdk";

export const TICKS_PER_SECOND = 30;
export const TICK_MS = 1000 / TICKS_PER_SECOND;
const DT = 1 / TICKS_PER_SECOND;
/** The round, in ticks. */
export const ROUND_TICKS = 60 * TICKS_PER_SECOND;
/** The hoop: its centre across, the rim's height and inner radius, and the backboard. */
export const HOOP_X = 15.775;
export const RIM_Y = 3.05;
export const RIM_R = 0.26;
export const RIM_THICK = 0.02;
export const BOARD_X = 16.0;
export const BOARD_LOW = 2.95;
export const BOARD_HIGH = 4.1;
export const BALL_R = 0.1;
/** Where a shot leaves the hands. */
export const RELEASE_Y = 2.2;
/** The spots, as distances from the hoop's centre, and what a basket from each is worth. */
export const SPOTS = [2.5, 3.6, 4.6, 5.6, 6.75] as const;
const SPOT_POINTS = [2, 2, 2, 2, 3] as const;
/** Three in a row starts a streak: each basket on it is worth one more. */
export const STREAK = 3;
/** Launch speeds a shot may have (cm/s), the balls in the air at once, and the wait between shots. */
const MIN_SPEED = 300;
const MAX_SPEED = 1300;
export const SLOTS = 3;
const RELOAD_TICKS = 12;
/** A ball leaves play after this long, or once it's out of the picture. */
const BALL_TICKS = 150;
export const VIEW_LEFT = 8.4;

export interface Shot {
  /** The ball's slot in the world. */
  slot: number;
  /** The spot it was shot from, the tick it left, and its height a tick ago. */
  spot: number;
  at: number;
  lastY: number;
  /** Whether it has gone in. */
  made: boolean;
}

export interface State {
  seed: string;
  ticks: number;
  world: PhysicsWorld;
  /** Balls in the air. */
  shots: Shot[];
  /** The shooter's spot (an index into SPOTS), baskets in a row, and the tick the next ball is ready. */
  spot: number;
  run: number;
  ready: number;
  score: number;
  makes: number;
  attempts: number;
  /** What balls hit in the last tick, by wall tag (for sounds): floor, rim, board. */
  hits: number[];
  over: boolean;
}

export type Action = { type: "tick" } | { type: "shoot"; vx: number; vy: number };

/** What a basket from `spot` is worth with `run` baskets just before it. */
export const pointsFor = (spot: number, run: number) =>
  (SPOT_POINTS[spot] ?? 2) + (run >= STREAK ? 1 : 0);

/** Where a shot from `spot` leaves the hands. */
export const releaseX = (spot: number) => HOOP_X - (SPOTS[spot] ?? 4);

/** Wall tags, for sounds. */
export const TAG_FLOOR = 1;
export const TAG_RIM = 2;
export const TAG_BOARD = 3;

const court = (): PhysicsWorld =>
  createWorld(
    Array.from({ length: SLOTS }, () => {
      const ball = makeBall(0, -5, BALL_R, { restitution: 0.72, friction: 0.25 });
      ball.active = false;
      return ball;
    }),
    [
      segmentWall(-10, 0, 30, 0, { restitution: 0.75, friction: 0.4, tag: TAG_FLOOR }),
      circleWall(HOOP_X - RIM_R - RIM_THICK, RIM_Y, RIM_THICK, {
        restitution: 0.55,
        friction: 0.3,
        tag: TAG_RIM,
      }),
      circleWall(HOOP_X + RIM_R + RIM_THICK, RIM_Y, RIM_THICK, {
        restitution: 0.55,
        friction: 0.3,
        tag: TAG_RIM,
      }),
      // The bracket from the rim to the board, and the board itself.
      segmentWall(HOOP_X + RIM_R + RIM_THICK, RIM_Y, BOARD_X, RIM_Y, {
        r: 0.015,
        restitution: 0.5,
        tag: TAG_RIM,
      }),
      segmentWall(BOARD_X, BOARD_LOW, BOARD_X, BOARD_HIGH, {
        r: 0.03,
        restitution: 0.6,
        friction: 0.2,
        tag: TAG_BOARD,
      }),
    ],
    { gravityY: -9.8, drag: 0.02, maxMove: 0.4, iterations: 6 },
  );

// The net slows a ball dropping through it.
const net: ForceHook = (ball) => {
  if (
    ball.y < RIM_Y &&
    ball.y > RIM_Y - 0.45 &&
    ball.x > HOOP_X - RIM_R &&
    ball.x < HOOP_X + RIM_R
  ) {
    ball.vx *= 0.96;
    if (ball.vy < -1.5) ball.vy *= 0.96;
  }
};

const done = (ball: Ball, shot: Shot, ticks: number) =>
  ball.sleeping || ticks - shot.at > BALL_TICKS || ball.x < VIEW_LEFT - 1 || ball.x > BOARD_X + 2;

export const engine: RaceEngine<State, Action> = {
  initialState: (_config, seed) => ({
    seed,
    ticks: 0,
    world: court(),
    shots: [],
    spot: 0,
    run: 0,
    ready: 0,
    score: 0,
    makes: 0,
    attempts: 0,
    hits: [],
    over: false,
  }),

  actionMs: (_state, action) => (action.type === "tick" ? TICK_MS : 0),

  apply(state, action) {
    if (state.over) return state;
    if (action.type === "shoot") {
      const { vx, vy } = action as { vx?: unknown; vy?: unknown };
      if (
        typeof vx !== "number" ||
        typeof vy !== "number" ||
        !Number.isInteger(vx) ||
        !Number.isInteger(vy) ||
        vx <= 0 ||
        vy <= 0 ||
        state.ticks >= ROUND_TICKS ||
        state.ticks < state.ready
      ) {
        return state;
      }
      const speed = Math.sqrt(vx * vx + vy * vy);
      if (speed < MIN_SPEED || speed > MAX_SPEED) return state;
      const slot = state.world.balls.findIndex((ball) => !ball.active);
      if (slot < 0) return state;
      const world = cloneWorld(state.world);
      const ball = world.balls[slot];
      if (!ball) return state;
      Object.assign(ball, {
        x: releaseX(state.spot),
        y: RELEASE_Y,
        vx: vx / 100,
        vy: vy / 100,
        // A little backspin, as a shooter's wrist gives it.
        w: 12,
        active: true,
        sleeping: false,
        still: 0,
      });
      return {
        ...state,
        world,
        shots: [
          ...state.shots,
          { slot, spot: state.spot, at: state.ticks, lastY: RELEASE_Y, made: false },
        ],
        ready: state.ticks + RELOAD_TICKS,
        attempts: state.attempts + 1,
      };
    }
    const ticks = state.ticks + 1;
    const world = cloneWorld(state.world);
    const contacts = stepPhysics(world, DT, net);
    const hits = contacts.filter((c) => c.tag > 0 && c.impulse > 0.4).map((c) => c.tag);
    let { spot, run, score, makes } = state;
    const shots: Shot[] = [];
    for (const shot of state.shots) {
      const ball = world.balls[shot.slot];
      if (!ball) continue;
      let made = shot.made;
      // In: dropping through the rim's height between its inner edges, from above.
      if (
        !made &&
        shot.lastY >= RIM_Y &&
        ball.y < RIM_Y &&
        ball.vy < 0 &&
        ball.x > HOOP_X - RIM_R &&
        ball.x < HOOP_X + RIM_R
      ) {
        made = true;
        score += pointsFor(shot.spot, run);
        run += 1;
        makes += 1;
        spot = (spot + 1) % SPOTS.length;
      }
      if (done(ball, shot, ticks)) {
        ball.active = false;
        // A ball that never went in ends the streak.
        if (!made) run = 0;
        continue;
      }
      shots.push({ ...shot, made, lastY: ball.y });
    }
    const over = ticks >= ROUND_TICKS && shots.length === 0;
    return { ...state, ticks, world, shots, spot, run, score, makes, hits, over };
  },

  // Shown to the other racers: how far through the round.
  progress: (state) => Math.min(1, state.ticks / ROUND_TICKS),

  result: (state): GameResult | null =>
    state.over ? { score: state.score, completed: true } : null,

  score: (state) => state.score,
};
