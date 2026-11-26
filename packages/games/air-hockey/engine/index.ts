// Air Hockey rules (SPEC §20.5 #49): two mallets and a puck on a rink with a
// goal at each end; first to the target score wins. A real-time match
// (Phase 14) on the SDK's physics kit (ADR-0054): the puck glides and bounces
// off the boards, and the mallets are heavy balls each player drives towards
// where their finger is. 30 ticks a second, deterministic, so a match against
// a bot replays exactly on the server, and online the arena server runs it.
//
// The rink stands up: seat 0 defends the bottom goal and keeps to the bottom
// half, seat 1 the top. After a goal the puck waits, still, in the half of
// the player who conceded.
import {
  Rng,
  circleWall,
  createWorld,
  makeBall,
  segmentWall,
  stepPhysics,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type PhysicsWorld,
  type RngState,
} from "@kefche/game-sdk";

export const WIDTH = 60;
export const HEIGHT = 100;
export const GOAL_W = 28;
export const PUCK_R = 2.6;
export const MALLET_R = 4.2;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
/** A mallet's top speed (units a second), and how fast the puck may go. */
const MALLET_SPEED = 55;
const PUCK_MAX = 120;
/** Ticks after a goal before play goes on. */
export const GOAL_PAUSE = 30;
/** A puck kept in one half this long (8 s) goes to the other player, as at a real table. */
export const POSSESSION = 8 * 30;
const MAX_TICKS = 10 * 60 * TICKS_PER_SECOND;

export interface Config {
  points: number;
}

export const configFrom = (raw: unknown): Config => {
  const p = (raw as { points?: unknown } | undefined)?.points;
  return { points: p === 7 || p === 10 ? p : 5 };
};

/** Where a player wants their mallet (a point on the rink), or keys (−1, 0, 1 each way). */
export interface Input {
  target: { x: number; y: number } | null;
  dx: number;
  dy: number;
}

export interface World {
  points: number;
  tick: number;
  rng: RngState;
  physics: PhysicsWorld;
  score: [number, number];
  /** Ticks until play goes on after a goal. */
  pause: number;
  /** Which half the puck is in (0 bottom, 1 top), and for how many ticks. */
  half: number;
  halfTicks: number;
  hit: "mallet" | "board" | "goal" | null;
}

export interface Snapshot {
  /** The puck, both mallets, the score, the pause, and this tick's hit (1 mallet, 2 board, 3 goal). */
  k: [number, number];
  m: [[number, number], [number, number]];
  s: [number, number];
  w: number;
  h: 0 | 1 | 2 | 3;
}

const TAG_BOARD = 1;
const round2 = (v: number) => Math.round(v * 100) / 100;

// The boards, with a goal mouth in the middle of each end, and the goals' backs.
function boards() {
  const b = { restitution: 0.88, friction: 0.02, tag: TAG_BOARD, r: 0.4 };
  const g0 = (WIDTH - GOAL_W) / 2;
  const g1 = (WIDTH + GOAL_W) / 2;
  return [
    segmentWall(0, 0, 0, HEIGHT, b),
    segmentWall(WIDTH, 0, WIDTH, HEIGHT, b),
    segmentWall(0, 0, g0, 0, b),
    segmentWall(g1, 0, WIDTH, 0, b),
    segmentWall(0, HEIGHT, g0, HEIGHT, b),
    segmentWall(g1, HEIGHT, WIDTH, HEIGHT, b),
    // The posts, so a puck at the corner of a goal mouth bounces cleanly.
    circleWall(g0, 0, 0.6, b),
    circleWall(g1, 0, 0.6, b),
    circleWall(g0, HEIGHT, 0.6, b),
    circleWall(g1, HEIGHT, 0.6, b),
    // Behind each goal, so the puck never leaves the world.
    segmentWall(g0 - 2, -8, g1 + 2, -8, b),
    segmentWall(g0 - 2, HEIGHT + 8, g1 + 2, HEIGHT + 8, b),
  ];
}

/** Where each mallet may go: its own half, inside the boards. */
const reach = (seat: number) =>
  seat === 0
    ? { y0: HEIGHT / 2 + MALLET_R, y1: HEIGHT - MALLET_R }
    : { y0: MALLET_R, y1: HEIGHT / 2 - MALLET_R };

const placePuck = (world: World, side: number) => {
  const puck = world.physics.balls[0];
  if (!puck) return;
  Object.assign(puck, {
    x: WIDTH / 2,
    y: side === 0 ? HEIGHT * 0.7 : HEIGHT * 0.3,
    vx: 0,
    vy: 0,
    w: 0,
    active: true,
    sleeping: false,
    still: 0,
  });
};

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,

  createWorld(config, _seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:air-hockey`);
    const puck = makeBall(WIDTH / 2, HEIGHT / 2, PUCK_R, {
      invMass: 1,
      restitution: 0.92,
      friction: 0.02,
    });
    const mallets = [0, 1].map((seat) =>
      makeBall(WIDTH / 2, seat === 0 ? HEIGHT * 0.88 : HEIGHT * 0.12, MALLET_R, {
        invMass: 1 / 8,
        restitution: 0.6,
        friction: 0.02,
      }),
    );
    const world: World = {
      points: configFrom(config).points,
      tick: 0,
      rng: rng.state,
      physics: createWorld([puck, ...mallets], boards(), {
        drag: 0.25,
        maxMove: 0.3,
        iterations: 6,
        sleepSpeed: 0.05,
      }),
      score: [0, 0],
      pause: GOAL_PAUSE,
      half: 0,
      halfTicks: 0,
      hit: null,
    };
    // The first serve: to a side from the seed.
    placePuck(world, rng.next() < 0.5 ? 0 : 1);
    world.rng = rng.state;
    return world;
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    const [puck, ...mallets] = world.physics.balls;
    if (!puck) return;
    // Mallets: a velocity towards the target (or the keys), at most their top speed.
    mallets.forEach((mallet, seat) => {
      const input = inputs[seat];
      const { y0, y1 } = reach(seat);
      let vx = 0;
      let vy = 0;
      if (input?.target) {
        const tx = Math.max(MALLET_R, Math.min(WIDTH - MALLET_R, input.target.x));
        const ty = Math.max(y0, Math.min(y1, input.target.y));
        vx = (tx - mallet.x) / DT;
        vy = (ty - mallet.y) / DT;
      } else if (input) {
        vx = input.dx * MALLET_SPEED;
        vy = input.dy * MALLET_SPEED;
      }
      const speed = Math.sqrt(vx * vx + vy * vy);
      if (speed > MALLET_SPEED) {
        vx = (vx / speed) * MALLET_SPEED;
        vy = (vy / speed) * MALLET_SPEED;
      }
      mallet.vx = vx;
      mallet.vy = vy;
      mallet.w = 0;
      mallet.sleeping = false;
      mallet.still = 0;
    });
    if (world.pause > 0) {
      world.pause--;
      puck.vx = 0;
      puck.vy = 0;
    }
    const contacts = stepPhysics(world.physics, DT);
    // Mallets stay in their halves (the puck may push them a little, never across).
    mallets.forEach((mallet, seat) => {
      const { y0, y1 } = reach(seat);
      mallet.x = Math.max(MALLET_R, Math.min(WIDTH - MALLET_R, mallet.x));
      mallet.y = Math.max(y0, Math.min(y1, mallet.y));
    });
    const speed = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy);
    if (speed > PUCK_MAX) {
      puck.vx = (puck.vx / speed) * PUCK_MAX;
      puck.vy = (puck.vy / speed) * PUCK_MAX;
    }
    for (const contact of contacts) {
      if (contact.a !== 0 && contact.b !== 0) continue;
      if (contact.b > 0 || contact.a > 0) world.hit = "mallet";
      else if (contact.tag === TAG_BOARD && contact.impulse > 2) world.hit ??= "board";
    }
    // Possession: kept in one half too long, the puck goes to the other player.
    const half = puck.y > HEIGHT / 2 ? 0 : 1;
    world.halfTicks = half === world.half ? world.halfTicks + 1 : 0;
    world.half = half;
    if (world.halfTicks > POSSESSION && world.pause === 0) {
      world.pause = GOAL_PAUSE / 2;
      world.halfTicks = 0;
      placePuck(world, half === 0 ? 1 : 0);
      world.half = half === 0 ? 1 : 0;
    }
    // A goal: the puck past an end line (only possible through a goal mouth).
    const scored = puck.y > HEIGHT + PUCK_R ? 1 : puck.y < -PUCK_R ? 0 : null;
    if (scored !== null) {
      world.score[scored]++;
      world.hit = "goal";
      world.pause = GOAL_PAUSE;
      placePuck(world, scored === 0 ? 1 : 0);
    }
  },

  over: (world) => world.score[0] >= world.points || world.score[1] >= world.points,

  placings: (world) =>
    world.score[0] === world.score[1] ? [1, 1] : world.score[0] > world.score[1] ? [1, 2] : [2, 1],

  snapshot(world) {
    const [puck, m0, m1] = world.physics.balls;
    const at = (b: typeof puck): [number, number] => [round2(b?.x ?? 0), round2(b?.y ?? 0)];
    return {
      k: at(puck),
      m: [at(m0), at(m1)],
      s: [world.score[0], world.score[1]],
      w: world.pause,
      h: world.hit === "mallet" ? 1 : world.hit === "board" ? 2 : world.hit === "goal" ? 3 : 0,
    };
  },

  // Three bytes: the keys (0–2 each way, ×3) plus 9 with a target, then the target in half units.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dx + 1 + (input.dy + 1) * 3 + (input.target ? 9 : 0),
        input.target ? Math.round(Math.max(0, Math.min(WIDTH, input.target.x)) * 2) : 0,
        input.target ? Math.round(Math.max(0, Math.min(HEIGHT, input.target.y)) * 2) : 0,
      ]),
    decode(bytes) {
      if (bytes.length !== 3) return null;
      const [a = 99, x = 255, y = 255] = bytes;
      if (a > 17 || x > WIDTH * 2 || y > HEIGHT * 2) return null;
      const keys = a % 9;
      return {
        dx: (keys % 3) - 1,
        dy: Math.floor(keys / 3) - 1,
        target: a >= 9 ? { x: x / 2, y: y / 2 } : null,
      };
    },
  },
};

/**
 * A bot (SPEC §9.5) with two jobs. When the puck comes at its goal, it
 * meets it on a line in front of the goal, where the puck will cross
 * (bouncing off the boards). When the puck is slow, or going away, in its
 * half, it gets behind it and strikes it at the other goal. It reacts every
 * few ticks and misjudges by a spread that narrows with difficulty.
 */
const player = (thinkEvery: number, error: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const [puck, ...mallets] = world.physics.balls;
    const me = mallets[seat];
    if (!puck || !me) return { target: null, dx: 0, dy: 0 };
    const off = () => (rng.next() + rng.next() - 1) * error;
    const toward = seat === 0 ? 1 : -1;
    const guardY = seat === 0 ? HEIGHT - 12 : 12;
    const mine = seat === 0 ? puck.y > HEIGHT / 2 : puck.y < HEIGHT / 2;
    const coming = puck.vy * toward > 8;
    // A fast puck is harder to read.
    const speed = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy);
    if (coming) {
      const hurry = 1 + speed / 35;
      // Where it will cross the guard line, unfolding bounces off the side boards.
      const ticks = (guardY - puck.y) / puck.vy;
      const span = WIDTH - 2 * PUCK_R;
      let across = puck.x - PUCK_R + puck.vx * Math.max(0, ticks);
      across = ((across % (2 * span)) + 2 * span) % (2 * span);
      const x = PUCK_R + (across > span ? 2 * span - across : across);
      return { target: { x: x + off() * hurry, y: guardY }, dx: 0, dy: 0 };
    }
    if (mine) {
      // Behind the puck as seen from a point in the other goal (or that point
      // mirrored in a side board, for a bank shot), then through it.
      const theirY = seat === 0 ? 0 : HEIGHT;
      let aimX = WIDTH / 2 + (rng.next() - 0.5) * GOAL_W * 0.7;
      const bank = rng.next();
      if (bank < 0.2) aimX = -aimX;
      else if (bank < 0.4) aimX = 2 * WIDTH - aimX;
      const dx = puck.x - aimX;
      const dy = puck.y - theirY;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const ux = dx / d;
      const uy = dy / d;
      const gap = MALLET_R + PUCK_R;
      const behindX = puck.x + ux * gap;
      const behindY = puck.y + uy * gap;
      const offRink =
        behindX < MALLET_R ||
        behindX > WIDTH - MALLET_R ||
        behindY < MALLET_R ||
        behindY > HEIGHT - MALLET_R;
      const lined = (me.x - behindX) * (me.x - behindX) + (me.y - behindY) * (me.y - behindY) < 9;
      if (offRink) {
        // A puck against the boards: knock it out towards the middle.
        return {
          target: { x: puck.x + (puck.x < WIDTH / 2 ? -2 : 2), y: puck.y - toward * 2 },
          dx: 0,
          dy: 0,
        };
      }
      return lined
        ? { target: { x: puck.x - ux * 8 + off(), y: puck.y - uy * 8 + off() }, dx: 0, dy: 0 }
        : { target: { x: behindX + off() * 0.3, y: behindY + off() * 0.3 }, dx: 0, dy: 0 };
    }
    // Otherwise wait in front of the goal, across from the puck.
    return {
      target: { x: WIDTH / 2 + (puck.x - WIDTH / 2) * 0.45 + off(), y: guardY },
      dx: 0,
      dy: 0,
    };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(10, 10),
  medium: player(6, 5),
  hard: player(3, 2),
};
