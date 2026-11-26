// Brick Breaker rules (SPEC §20.4 #34): break every brick of a level with
// the ball, keeping it in play with a paddle; clear the chosen number of
// levels before the lives run out. Played alone, or by two together, each
// with a paddle in their half of the bottom (a bot can be the partner). A
// real-time match (Phase 14) on one side (`teamOf`): it's won when the last
// level is cleared and lost when the shared lives run out. 30 ticks a
// second, three steps each, only + − × ÷ and square roots, so a match
// replays exactly on the server, and online the arena server runs it.
//
// Bricks: plain (one hit), strong (two) and steel (they never break, and a
// level is clear without them). A broken brick sometimes drops a power-up
// that a paddle can catch: a wider paddle, three balls, a slower ball or a
// life.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const WIDTH = 60;
export const HEIGHT = 90;
export const COLS = 10;
export const ROWS = 8;
export const BRICK_W = 5.6;
export const BRICK_H = 2.6;
const GAP = 0.4;
/** The top of the bricks, the paddles' line and their sizes. */
export const BRICKS_TOP = 8;
export const PADDLE_Y = 84;
export const PADDLE_H = 1.6;
export const PADDLE_W = 10;
export const BALL_R = 0.9;
export const TICKS_PER_SECOND = 30;
const SUBSTEPS = 3;
const DT = 1 / TICKS_PER_SECOND;
const H = DT / SUBSTEPS;
/** The paddle's top speed with keys, the ball's speed (rising a little each level), and power-ups. */
export const PADDLE_SPEED = 60;
const BALL_SPEED = 48;
const LEVEL_SPEEDUP = 3;
const BALL_MAX = 66;
const DROP_SPEED = 16;
const DROP_CHANCE = 0.14;
const POWER_TICKS = 12 * TICKS_PER_SECOND;
export const POWER_R = 1.4;
/** Lives at the start, and how long a held ball waits before it goes by itself. */
const LIVES = 3;
const HOLD_TICKS = 3 * TICKS_PER_SECOND;
const MAX_TICKS = 25 * 60 * TICKS_PER_SECOND;

export interface Config {
  levels: number;
}

export const configFrom = (raw: unknown): Config => {
  const l = (raw as { levels?: unknown } | undefined)?.levels;
  return { levels: l === 5 || l === 8 ? l : 3 };
};

/** Where a player wants their paddle (x) or keys (−1, 0, 1), and a launch (a held ball goes). */
export interface Input {
  target: number | null;
  dx: number;
  launch: boolean;
}

/** 0 none, 1 plain, 2 strong, 3 strong once hit, 9 steel. */
export type Brick = number;
export type Power = "wide" | "multi" | "slow" | "life";
const POWERS: readonly Power[] = ["wide", "multi", "slow", "life"];
/** The paddle's angle at its very edge (as a sine): where the ball meets it steers it. */
const EDGE = 0.85;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** The seat whose paddle holds it before a launch; −1 in play. */
  held: number;
}

export interface World {
  levels: number;
  level: number;
  tick: number;
  rng: RngState;
  bricks: Brick[];
  paddles: { x: number; w: number; wide: number }[];
  balls: Ball[];
  drops: { x: number; y: number; power: Power }[];
  lives: number;
  score: number;
  /** Ticks the ball stays slow; ticks a held ball has waited. */
  slow: number;
  waiting: number;
  /** Whose paddle gets the next ball. */
  next: number;
  hit: "paddle" | "brick" | "steel" | "wall" | "power" | "lost" | "level" | null;
  done: "won" | "lost" | null;
}

export interface Snapshot {
  /** Level, lives, score; bricks (a string of digits); paddles [x, width]; balls; drops [x, y, power index]; this tick's sound (1 paddle, 2 brick, 3 steel, 4 wall, 5 power, 6 lost, 7 level). */
  l: number;
  v: number;
  s: number;
  k: string;
  p: [number, number][];
  b: [number, number][];
  d: [number, number, number][];
  h: number;
  e: 0 | 1 | 2;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const brickX = (col: number) =>
  (WIDTH - COLS * (BRICK_W + GAP) + GAP) / 2 + col * (BRICK_W + GAP);
export const brickY = (row: number) => BRICKS_TOP + row * (BRICK_H + GAP);

/** Where a paddle may go: the whole width alone, its half of it with two. */
export function lane(seat: number, seats: number, w: number): { x0: number; x1: number } {
  if (seats < 2) return { x0: w / 2, x1: WIDTH - w / 2 };
  return seat === 0
    ? { x0: w / 2, x1: WIDTH / 2 - w / 2 }
    : { x0: WIDTH / 2 + w / 2, x1: WIDTH - w / 2 };
}

/**
 * A level's bricks, from its number and the match's Rng: a shape (a block, a
 * pyramid, rings, a checkerboard, columns…), stronger bricks and steel in
 * later levels, mirrored left to right so it's fair to both paddles.
 */
export function makeLevel(level: number, rng: Rng): Brick[] {
  const bricks: Brick[] = [];
  const shape = (level - 1) % 6;
  const rows = Math.min(ROWS, 3 + level);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS / 2; col++) {
      const c = col;
      let on = row < rows;
      if (shape === 1) on = on && c >= Math.floor(row / 2);
      else if (shape === 2) on = on && (row + c) % 2 === 0;
      else if (shape === 3)
        on = on && (c === 0 || c === 2 || c === 4 || row === 0 || row === rows - 1);
      else if (shape === 4) on = on && row % 3 !== 2;
      else if (shape === 5) on = on && Math.abs(c - 2) + Math.abs(row - (rows - 1) / 2) > 1.2;
      let kind: Brick = 0;
      if (on) {
        const r = rng.next();
        kind = level >= 3 && r < 0.06 ? 9 : r < 0.12 + level * 0.06 ? 2 : 1;
      }
      bricks[row * COLS + col] = kind;
      bricks[row * COLS + (COLS - 1 - col)] = kind;
    }
  }
  return bricks;
}

function startLevel(world: World, rng: Rng) {
  world.bricks = makeLevel(world.level, rng);
  world.drops = [];
  world.slow = 0;
  for (const p of world.paddles) p.wide = 0;
  serve(world);
}

/** A new ball, held on the next player's paddle. */
function serve(world: World) {
  const seat = world.next % world.paddles.length;
  world.next++;
  const p = world.paddles[seat];
  world.balls = [
    { x: p?.x ?? WIDTH / 2, y: PADDLE_Y - PADDLE_H / 2 - BALL_R, vx: 0, vy: 0, held: seat },
  ];
  world.waiting = 0;
}

function speedNow(world: World): number {
  const base = Math.min(BALL_MAX, BALL_SPEED + (world.level - 1) * LEVEL_SPEEDUP);
  return world.slow > 0 ? base * 0.7 : base;
}

function launch(world: World, ball: Ball) {
  const p = world.paddles[ball.held];
  const speed = speedNow(world);
  // Up and a little towards the middle.
  const lean = p && p.x < WIDTH / 2 ? 0.35 : -0.35;
  const len = Math.sqrt(lean * lean + 1);
  ball.vx = (lean / len) * speed;
  ball.vy = (-1 / len) * speed;
  ball.held = -1;
}

const live = (b: Brick) => b === 1 || b === 2 || b === 3;

/** The ball against one brick, if they overlap: which way it bounces, or null. */
function overlap(ball: Ball, col: number, row: number): "x" | "y" | null {
  const x0 = brickX(col);
  const y0 = brickY(row);
  const cx = clamp(ball.x, x0, x0 + BRICK_W);
  const cy = clamp(ball.y, y0, y0 + BRICK_H);
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  if (dx * dx + dy * dy >= BALL_R * BALL_R) return null;
  // Which face: the one the ball is most outside of.
  const ox = Math.min(Math.abs(ball.x - x0), Math.abs(ball.x - (x0 + BRICK_W)));
  const oy = Math.min(Math.abs(ball.y - y0), Math.abs(ball.y - (y0 + BRICK_H)));
  return ox < oy ? "x" : "y";
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  // Everyone plays together, on one side.
  teamOf: () => 0,

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:brick-breaker`);
    const n = Math.max(1, seats.length);
    const w = n > 1 ? PADDLE_W * 0.85 : PADDLE_W;
    const world: World = {
      levels: configFrom(config).levels,
      level: 1,
      tick: 0,
      rng: rng.state,
      bricks: [],
      paddles: Array.from({ length: n }, (_, seat) => {
        const { x0, x1 } = lane(seat, n, w);
        return { x: (x0 + x1) / 2, w, wide: 0 };
      }),
      balls: [],
      drops: [],
      lives: LIVES,
      score: 0,
      slow: 0,
      waiting: 0,
      next: 0,
      hit: null,
      done: null,
    };
    startLevel(world, rng);
    world.rng = rng.state;
    return world;
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    if (world.done) return;
    const rng = new Rng(world.rng);
    const n = world.paddles.length;
    // Paddles: towards their target (or with the keys), within their lane.
    world.paddles.forEach((p, seat) => {
      const input = inputs[seat];
      if (p.wide > 0) p.wide--;
      const base = n > 1 ? PADDLE_W * 0.85 : PADDLE_W;
      p.w = p.wide > 0 ? base * 1.5 : base;
      const { x0, x1 } = lane(seat, n, p.w);
      if (input?.target !== null && input?.target !== undefined) {
        p.x = clamp(input.target, x0, x1);
      } else {
        p.x = clamp(p.x + (input?.dx ?? 0) * PADDLE_SPEED * DT, x0, x1);
      }
      // A held ball rides on its paddle until launched.
      for (const ball of world.balls) {
        if (ball.held === seat) {
          ball.x = p.x;
          if (input?.launch || world.waiting >= HOLD_TICKS) launch(world, ball);
        }
      }
    });
    if (world.balls.some((b) => b.held >= 0)) world.waiting++;
    if (world.slow > 0) world.slow--;
    const speed = speedNow(world);
    for (let s = 0; s < SUBSTEPS; s++) {
      for (const ball of world.balls) {
        if (ball.held >= 0) continue;
        // Keep the ball's speed what it should be now (slow, faster levels).
        const v = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) || 1;
        ball.vx = (ball.vx / v) * speed;
        ball.vy = (ball.vy / v) * speed;
        // Never too flat: it would take for ever to come back.
        if (Math.abs(ball.vy) < speed * 0.3) {
          ball.vy = (ball.vy < 0 ? -1 : 1) * speed * 0.3;
          const sx = Math.sqrt(speed * speed - ball.vy * ball.vy);
          ball.vx = (ball.vx < 0 ? -1 : 1) * sx;
        }
        // Along x, then along y, each against the walls and the bricks.
        for (const axis of ["x", "y"] as const) {
          if (axis === "x") ball.x += ball.vx * H;
          else ball.y += ball.vy * H;
          if (ball.x < BALL_R) {
            ball.x = BALL_R;
            ball.vx = Math.abs(ball.vx);
            world.hit ??= "wall";
          } else if (ball.x > WIDTH - BALL_R) {
            ball.x = WIDTH - BALL_R;
            ball.vx = -Math.abs(ball.vx);
            world.hit ??= "wall";
          }
          if (ball.y < BALL_R) {
            ball.y = BALL_R;
            ball.vy = Math.abs(ball.vy);
            world.hit ??= "wall";
          }
          const row0 = Math.floor((ball.y - BALL_R - BRICKS_TOP) / (BRICK_H + GAP));
          const row1 = Math.floor((ball.y + BALL_R - BRICKS_TOP) / (BRICK_H + GAP));
          let bounced = false;
          for (let row = Math.max(0, row0); row <= Math.min(ROWS - 1, row1) && !bounced; row++) {
            for (let col = 0; col < COLS && !bounced; col++) {
              const i = row * COLS + col;
              const brick = world.bricks[i] ?? 0;
              if (brick === 0) continue;
              if (overlap(ball, col, row) === null) continue;
              bounced = true;
              // Back out along this axis, and turn round.
              if (axis === "x") {
                ball.x -= ball.vx * H;
                ball.vx = -ball.vx;
              } else {
                ball.y -= ball.vy * H;
                ball.vy = -ball.vy;
              }
              if (brick === 9) {
                world.hit = "steel";
                continue;
              }
              world.hit = "brick";
              if (brick === 2) {
                world.bricks[i] = 3;
                world.score += 5;
                continue;
              }
              world.bricks[i] = 0;
              world.score += brick === 3 ? 20 : 10;
              if (rng.next() < DROP_CHANCE) {
                // A life is the rarest.
                const r = rng.next();
                const power: Power =
                  r < 0.35 ? "wide" : r < 0.65 ? "multi" : r < 0.9 ? "slow" : "life";
                world.drops.push({ x: brickX(col) + BRICK_W / 2, y: brickY(row) + BRICK_H, power });
              }
            }
          }
        }
        // A paddle: where it meets the ball sets the angle.
        if (ball.vy > 0) {
          for (const p of world.paddles) {
            const top = PADDLE_Y - PADDLE_H / 2;
            if (
              ball.y + BALL_R >= top &&
              ball.y - BALL_R <= PADDLE_Y + PADDLE_H / 2 &&
              ball.x >= p.x - p.w / 2 - BALL_R &&
              ball.x <= p.x + p.w / 2 + BALL_R
            ) {
              const off = clamp((ball.x - p.x) / (p.w / 2 + BALL_R), -1, 1);
              // A hair of the match's chance in every hit, so a ball can't
              // loop on the same path for ever off a paddle standing still.
              const ax = clamp(off * EDGE + (rng.next() - 0.5) * 0.06, -EDGE, EDGE);
              const ay = -Math.sqrt(1 - ax * ax);
              ball.vx = ax * speed;
              ball.vy = ay * speed;
              ball.y = top - BALL_R;
              world.hit = "paddle";
            }
          }
        }
      }
    }
    // Balls past the paddles are lost; the last one costs a life.
    const before = world.balls.length;
    world.balls = world.balls.filter((b) => b.y - BALL_R < HEIGHT);
    if (world.balls.length === 0 && before > 0) {
      world.lives--;
      world.hit = "lost";
      if (world.lives <= 0) {
        world.done = "lost";
        world.rng = rng.state;
        return;
      }
      for (const p of world.paddles) p.wide = 0;
      world.slow = 0;
      serve(world);
    }
    // Power-ups fall, and a paddle catches them.
    world.drops = world.drops.filter((d) => {
      d.y += DROP_SPEED * DT;
      const paddle = world.paddles.find(
        (p) =>
          Math.abs(d.y - PADDLE_Y) < PADDLE_H / 2 + POWER_R &&
          Math.abs(d.x - p.x) < p.w / 2 + POWER_R,
      );
      if (!paddle) return d.y < HEIGHT + POWER_R;
      world.hit = "power";
      if (d.power === "wide") paddle.wide = POWER_TICKS;
      else if (d.power === "slow") world.slow = POWER_TICKS;
      else if (d.power === "life") world.lives++;
      else {
        // Each ball in play splits in three.
        const more: Ball[] = [];
        for (const ball of world.balls) {
          if (ball.held >= 0) continue;
          for (const turn of [-0.4, 0.4]) {
            // A small turn, as a rotation by a known sine and cosine.
            const c = 0.92;
            const sn = turn;
            more.push({
              x: ball.x,
              y: ball.y,
              vx: ball.vx * c - ball.vy * sn,
              vy: ball.vx * sn + ball.vy * c,
              held: -1,
            });
          }
        }
        world.balls.push(...more.slice(0, Math.max(0, 9 - world.balls.length)));
      }
      return false;
    });
    // A level is clear when only steel is left.
    if (!world.bricks.some(live)) {
      world.score += 100 * world.level;
      world.hit = "level";
      if (world.level >= world.levels) {
        world.done = "won";
      } else {
        world.level++;
        startLevel(world, rng);
      }
    }
    world.rng = rng.state;
  },

  over: (world) => world.done !== null,

  // Together: everyone first when the last level is cleared, everyone second otherwise.
  placings: (world) => world.paddles.map(() => (world.done === "won" ? 1 : 2)),

  snapshot(world) {
    const hits = ["paddle", "brick", "steel", "wall", "power", "lost", "level"] as const;
    return {
      l: world.level,
      v: world.lives,
      s: world.score,
      k: world.bricks.map((b) => (b === 9 ? "9" : String(b))).join(""),
      p: world.paddles.map((p) => [round2(p.x), round2(p.w)]),
      b: world.balls.map((b) => [round2(b.x), round2(b.y)]),
      d: world.drops.map((d) => [round2(d.x), round2(d.y), POWERS.indexOf(d.power)]),
      h: world.hit ? hits.indexOf(world.hit) + 1 : 0,
      e: world.done === "won" ? 1 : world.done === "lost" ? 2 : 0,
    };
  },

  // Two bytes: the keys (0–2), plus 3 with a launch and 6 with a target; then the target in half units.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dx + 1 + (input.launch ? 3 : 0) + (input.target !== null ? 6 : 0),
        input.target !== null ? Math.round(clamp(input.target, 0, WIDTH) * 2) : 0,
      ]),
    decode(bytes) {
      if (bytes.length !== 2) return null;
      const [a = 99, x = 255] = bytes;
      if (a > 11 || x > WIDTH * 2) return null;
      return { dx: (a % 3) - 1, launch: a % 6 >= 3, target: a >= 6 ? x / 2 : null };
    },
  },
};

/**
 * Where the lowest ball coming down will reach the paddles' line, bouncing
 * off the side walls; null if none is coming down.
 */
export function landing(world: World): number | null {
  let best: { x: number; t: number } | null = null;
  const span = WIDTH - 2 * BALL_R;
  for (const ball of world.balls) {
    if (ball.held >= 0 || ball.vy <= 0) continue;
    const t = (PADDLE_Y - PADDLE_H / 2 - BALL_R - ball.y) / ball.vy;
    if (t < 0) continue;
    let across = ball.x - BALL_R + ball.vx * t;
    across = ((across % (2 * span)) + 2 * span) % (2 * span);
    const x = BALL_R + (across > span ? 2 * span - across : across);
    if (!best || t < best.t) best = { x, t };
  }
  return best ? best.x : null;
}

/**
 * A partner bot (SPEC §9.5): it reads where the ball coming down will reach
 * the paddles and meets it there, a little off centre to angle it at the
 * bricks; otherwise it heads for a falling power-up in its lane, or the
 * middle of it. It launches a held ball after a moment. Weaker bots react
 * later and misjudge more.
 */
const player = (thinkEvery: number, error: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const n = world.paddles.length;
    const p = world.paddles[seat];
    if (!p) return { target: null, dx: 0, launch: false };
    const { x0, x1 } = lane(seat, n, p.w);
    const land = landing(world);
    const launchNow = world.waiting > 15;
    // A fast ball is harder to read.
    const ball = world.balls.find((b) => b.held < 0);
    const speed = ball ? Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) : BALL_SPEED;
    const off = (rng.next() + rng.next() - 1) * error * (speed / BALL_SPEED);
    if (land !== null && land >= x0 - p.w / 2 && land <= x1 + p.w / 2) {
      // Meet it off centre so it goes on towards the bricks still standing
      // (the lowest one in the middle of them).
      let sx = 0;
      let sy = 0;
      let count = 0;
      world.bricks.forEach((b, i) => {
        if (b === 0 || b === 9) return;
        sx += brickX(i % COLS) + BRICK_W / 2;
        sy += brickY(Math.floor(i / COLS)) + BRICK_H;
        count++;
      });
      const tx = count ? sx / count : WIDTH / 2;
      const ty = count ? sy / count : BRICKS_TOP;
      const r = (tx - land) / Math.max(10, PADDLE_Y - ty);
      const ax = clamp(r / Math.sqrt(1 + r * r), -EDGE * 0.95, EDGE * 0.95);
      const contact = (ax / EDGE) * (p.w / 2 + BALL_R);
      return { target: clamp(land - contact + off, x0, x1), dx: 0, launch: launchNow };
    }
    const drop = world.drops.find((d) => d.x >= x0 - p.w / 2 && d.x <= x1 + p.w / 2);
    return {
      target: clamp(drop ? drop.x : (x0 + x1) / 2, x0, x1),
      dx: 0,
      launch: launchNow,
    };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(8, 7),
  medium: player(5, 4),
  hard: player(3, 2),
};
