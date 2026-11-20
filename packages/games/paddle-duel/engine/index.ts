// Paddle Duel rules (SPEC §20.5 #41): two paddles and a ball, first to the
// target score wins. A real-time match (Phase 14): the world steps in place
// at 30 ticks a second, deterministic (only + − × ÷ and min/max), so a match
// against a bot replays exactly on the server, and online the arena server
// runs it.
//
// The court stands up: seat 0's paddle along the bottom, seat 1's along the
// top. Each paddle moves sideways, towards where its player's finger is or as
// their keys say. A return's angle depends on where the ball meets the
// paddle, and every return is a little faster.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const WIDTH = 60;
export const HEIGHT = 100;
export const PADDLE_W = 13;
export const PADDLE_H = 1.6;
/** The paddles' lines (their faces): seat 0 near the bottom, seat 1 near the top. */
export const LINE = [HEIGHT - 5, 5] as const;
export const BALL_R = 1.2;
export const TICKS_PER_SECOND = 30;
/** Per tick: a paddle's top speed, the serve's speed, each return's gain and the most. */
const PADDLE_SPEED = 1.5;
const SERVE_SPEED = 1.0;
const GAIN = 1.06;
const MAX_SPEED = 3.0;
/** The most a return turns the ball sideways (its across speed per unit of down speed). */
const MAX_SLANT = 1.2;
/** Ticks between a point and the next serve. */
export const SERVE_PAUSE = 30;
/** A match ends by 10 minutes at the latest. */
const MAX_TICKS = 10 * 60 * TICKS_PER_SECOND;

export interface Config {
  /** Points to win. */
  points: number;
}

export const configFrom = (raw: unknown): Config => {
  const p = (raw as { points?: unknown } | undefined)?.points;
  return { points: p === 7 || p === 11 ? p : 5 };
};

/** A player's input: where they want the paddle (a target across), or keys (−1, 0, 1). */
export interface Input {
  target: number | null;
  dir: number;
}

export interface World {
  points: number;
  tick: number;
  rng: RngState;
  /** Paddles' centres across. */
  paddles: [number, number];
  ball: { x: number; y: number; vx: number; vy: number };
  score: [number, number];
  /** Ticks until the next serve (0: in play), and who it goes to. */
  serveIn: number;
  serveTo: number;
  /** Returns in this rally, and what happened this tick (for sounds). */
  rally: number;
  hit: "paddle" | "wall" | "point" | null;
}

/** What a player's screen shows (small JSON for online snapshots). */
export interface Snapshot {
  /** The ball across and down, the paddles, the score, the serve's wait, and this tick's hit. */
  b: [number, number];
  p: [number, number];
  s: [number, number];
  w: number;
  h: 0 | 1 | 2 | 3;
  /** Returns in the rally. */
  r: number;
}

const clampX = (x: number) => Math.max(PADDLE_W / 2, Math.min(WIDTH - PADDLE_W / 2, x));
const round2 = (v: number) => Math.round(v * 100) / 100;

function serve(world: World): void {
  const rng = new Rng(world.rng);
  // Towards the player who lost the point, at an angle from the match's Rng.
  const slant = (rng.next() - 0.5) * 0.9;
  world.rng = rng.state;
  const down = world.serveTo === 0 ? 1 : -1;
  world.ball = { x: WIDTH / 2, y: HEIGHT / 2, vx: slant * SERVE_SPEED, vy: down * SERVE_SPEED };
  world.rally = 0;
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,

  createWorld(config, _seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:paddle-duel`);
    const serveTo = rng.next() < 0.5 ? 0 : 1;
    return {
      points: configFrom(config).points,
      tick: 0,
      rng: rng.state,
      paddles: [WIDTH / 2, WIDTH / 2],
      ball: { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0 },
      score: [0, 0],
      serveIn: SERVE_PAUSE * 2,
      serveTo,
      rally: 0,
      hit: null,
    };
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    // The paddles: towards a target at top speed, or as the keys say.
    for (const seat of [0, 1] as const) {
      const input = inputs[seat];
      if (!input) continue;
      const x = world.paddles[seat];
      const move =
        input.target !== null
          ? Math.max(-PADDLE_SPEED, Math.min(PADDLE_SPEED, input.target - x))
          : input.dir * PADDLE_SPEED;
      world.paddles[seat] = clampX(x + move);
    }
    if (world.serveIn > 0) {
      world.serveIn--;
      if (world.serveIn === 0) serve(world);
      return;
    }
    const ball = world.ball;
    let x = ball.x + ball.vx;
    const y = ball.y + ball.vy;
    // The side walls.
    if (x < BALL_R) {
      x = 2 * BALL_R - x;
      ball.vx = -ball.vx;
      world.hit = "wall";
    } else if (x > WIDTH - BALL_R) {
      x = 2 * (WIDTH - BALL_R) - x;
      ball.vx = -ball.vx;
      world.hit = "wall";
    }
    // A paddle: the ball crossing its line this tick, moving towards it, within its width.
    for (const seat of [0, 1] as const) {
      const towards = seat === 0 ? ball.vy > 0 : ball.vy < 0;
      const face = seat === 0 ? LINE[0] - BALL_R : LINE[1] + BALL_R;
      const crosses = seat === 0 ? ball.y <= face && y >= face : ball.y >= face && y <= face;
      if (!towards || !crosses) continue;
      const t = (face - ball.y) / (y - ball.y);
      const at = ball.x + (x - ball.x) * t;
      const offset = at - world.paddles[seat];
      if (Math.abs(offset) > PADDLE_W / 2 + BALL_R) continue;
      const speed = Math.min(MAX_SPEED, Math.abs(ball.vy) * GAIN);
      const slant = Math.max(
        -MAX_SLANT,
        Math.min(MAX_SLANT, (offset / (PADDLE_W / 2)) * MAX_SLANT),
      );
      ball.vy = seat === 0 ? -speed : speed;
      ball.vx = slant * speed;
      ball.x = at;
      ball.y = face;
      world.rally++;
      world.hit = "paddle";
      return;
    }
    ball.x = x;
    ball.y = y;
    // Past a paddle: a point to the other player, and the serve goes to the loser.
    const lost = y > HEIGHT + BALL_R ? 0 : y < -BALL_R ? 1 : null;
    if (lost !== null) {
      const winner = lost === 0 ? 1 : 0;
      world.score[winner]++;
      world.hit = "point";
      world.serveTo = lost;
      world.serveIn = SERVE_PAUSE;
      ball.vx = 0;
      ball.vy = 0;
      ball.x = WIDTH / 2;
      ball.y = HEIGHT / 2;
    }
  },

  over: (world) => world.score[0] >= world.points || world.score[1] >= world.points,

  placings: (world) =>
    world.score[0] === world.score[1] ? [1, 1] : world.score[0] > world.score[1] ? [1, 2] : [2, 1],

  snapshot: (world) => ({
    b: [round2(world.ball.x), round2(world.ball.y)],
    p: [round2(world.paddles[0]), round2(world.paddles[1])],
    s: [world.score[0], world.score[1]],
    w: world.serveIn,
    h: world.hit === "paddle" ? 1 : world.hit === "wall" ? 2 : world.hit === "point" ? 3 : 0,
    r: world.rally,
  }),

  // Two bytes: the keys' direction (0–2) plus 3 when there's a target, and the target in half units.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dir + 1 + (input.target === null ? 0 : 3),
        input.target === null ? 0 : Math.round(Math.max(0, Math.min(WIDTH, input.target)) * 2),
      ]),
    decode(bytes) {
      if (bytes.length !== 2) return null;
      const [a = 9, b = 255] = bytes;
      if (a > 5 || b > WIDTH * 2) return null;
      return { dir: (a % 3) - 1, target: a >= 3 ? b / 2 : null };
    },
  },
};

/** Where the ball will cross `line` (across), bouncing off the walls; null when it's going away. */
export function landing(world: World, seat: 0 | 1): number | null {
  const { x, y, vx, vy } = world.ball;
  const face = seat === 0 ? LINE[0] - BALL_R : LINE[1] + BALL_R;
  if (world.serveIn > 0 || vy === 0 || (seat === 0 ? vy < 0 : vy > 0)) return null;
  const ticks = (face - y) / vy;
  // Unfold the bounces off the side walls.
  const span = WIDTH - 2 * BALL_R;
  let across = x - BALL_R + vx * ticks;
  across = ((across % (2 * span)) + 2 * span) % (2 * span);
  return BALL_R + (across > span ? 2 * span - across : across);
}

/**
 * A bot (SPEC §9.5): it reads where the ball will land, wrong by a spread
 * that grows with the ball's speed, and heads there in its own time (it
 * thinks only every few ticks).
 */
const player = (thinkEvery: number, error: number, aim: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const side = seat === 0 ? 0 : 1;
    const land = landing(world, side);
    if (land === null) return { target: WIDTH / 2 + (rng.next() - 0.5) * 6, dir: 0 };
    const speed = Math.abs(world.ball.vy) / SERVE_SPEED;
    const miss = (rng.next() + rng.next() + rng.next() - 1.5) * 2 * error * (1 + 0.8 * (speed - 1));
    // Aim to meet it off-centre now and then, to send it off at an angle.
    const angle = (rng.next() - 0.5) * aim;
    return { target: Math.max(0, Math.min(WIDTH, land + miss - angle)), dir: 0 };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(10, 6, 2),
  medium: player(6, 3.6, 6),
  hard: player(4, 2.3, 9),
};
