// Beach Volleyball rules (SPEC §20.10 #100): one against one or two against
// two, seen from the side: a net in the middle of the sand, a light ball, and
// players who run and jump to knock it over. A real-time match (Phase 14):
// 30 ticks a second (four steps each), only + − × ÷ and square roots, so a
// match against bots replays exactly on the server, and online the arena
// server runs it.
//
// Seats 0 and 2 play on the left, 1 and 3 on the right. A point is won when
// the ball lands on the other side, or the other side touches it more than
// three times in a row. The side that wins a point serves the next one: the
// ball drops onto their server's head. First to 7 (or 5 or 11), two clear.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const WIDTH = 100;
export const HEIGHT = 75;
/** The sand's top, the net (in the middle, up to NET_TOP), and the sizes. */
export const GROUND = 68;
export const NET_X = 50;
export const NET_TOP = GROUND - 16;
export const NET_HALF = 0.6;
export const BALL_R = 2.4;
export const PLAYER_R = 5.2;
export const TICKS_PER_SECOND = 30;
const SUBSTEPS = 4;
const DT = 1 / TICKS_PER_SECOND;
const H = DT / SUBSTEPS;
/** A player's running speed and jump, and how strongly they fall (units a second). */
export const RUN = 34;
const JUMP = 72;
const PLAYER_G = 240;
/** The ball: its fall, its top speed, and the least speed a touch sends it off with. */
const BALL_G = 110;
const BALL_MAX = 120;
const POP = 62;
/** A touch's speed: this much of how hard the ball and player met, plus a base. */
const HIT_KEEP = 0.5;
const HIT_BASE = 42;
/** After a point, and before the serve drops. */
export const POINT_PAUSE = 45;
const SERVE_HOLD = 20;
const SERVE_HEIGHT = 26;
/** A side may touch the ball this many times in a row. */
export const TOUCHES = 3;
const MAX_TICKS = 15 * 60 * TICKS_PER_SECOND;

export interface Config {
  points: number;
}

export const configFrom = (raw: unknown): Config => {
  const p = (raw as { points?: unknown } | undefined)?.points;
  return { points: p === 5 || p === 11 ? p : 7 };
};

/** Where a player wants to stand (x) or keys (−1, 0, 1), and whether they jump. */
export interface Input {
  target: number | null;
  dx: number;
  jump: boolean;
}

export interface Player {
  x: number;
  /** The player's base: GROUND when standing, above it in a jump. */
  y: number;
  vx: number;
  vy: number;
  /** Touching the ball in the last step (a touch counts when it starts). */
  touching: boolean;
}

export interface World {
  points: number;
  tick: number;
  rng: RngState;
  ball: { x: number; y: number; vx: number; vy: number };
  players: Player[];
  score: [number, number];
  /** The side serving, and each side's next server (an index into its seats). */
  serving: number;
  turn: [number, number];
  /** Ticks the ball waits above the server; −1 once it's in play. */
  hold: number;
  pause: number;
  /** The side of the net the ball is on, how many touches that side has made, and who touched last. */
  side: number;
  touches: number;
  last: number;
  hit: "touch" | "net" | "sand" | null;
  call: "sand" | "touches" | null;
  winner: number;
}

export interface Snapshot {
  /** The ball, the players, the score, the pause, the serving side, this tick's sound (1 touch, 2 net, 3 sand), the call (1 landed, 2 four touches), who won it, and the touches so far. */
  b: [number, number];
  p: [number, number][];
  s: [number, number];
  w: number;
  v: number;
  h: 0 | 1 | 2 | 3;
  c: 0 | 1 | 2;
  o: number;
  t: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Seats 0 and 2 on the left (0), 1 and 3 on the right (1). */
export const sideOf = (seat: number) => seat % 2;
/** Which way a side sends the ball over the net: the left side to +x. */
export const toward = (side: number) => (side === 0 ? 1 : -1);

/** Where a player may stand: their half of the sand, short of the net. */
export const range = (seat: number) =>
  sideOf(seat) === 0
    ? { x0: PLAYER_R, x1: NET_X - NET_HALF - PLAYER_R }
    : { x0: NET_X + NET_HALF + PLAYER_R, x1: WIDTH - PLAYER_R };

/** A seat's place on its side: one player stands in the middle, two front and back. */
export function homeOf(seat: number, seats: number): number {
  const side = sideOf(seat);
  const pair = seats > 2;
  const back = seat < 2;
  const fromNet = pair ? (back ? 34 : 14) : 24;
  return NET_X - toward(side) * fromNet;
}

/** Seats on the side, in seat order. */
const seatsOn = (world: World, side: number) =>
  world.players.flatMap((_, seat) => (sideOf(seat) === side ? [seat] : []));

function setUpServe(world: World) {
  const n = world.players.length;
  world.players.forEach((p, seat) => {
    Object.assign(p, { x: homeOf(seat, n), y: GROUND, vx: 0, vy: 0, touching: false });
  });
  const team = seatsOn(world, world.serving);
  const server = team[world.turn[world.serving === 0 ? 0 : 1] % team.length] ?? world.serving;
  const p = world.players[server];
  // The server stands back a little; the ball waits above their head.
  const x = NET_X - toward(world.serving) * 30;
  if (p) p.x = x;
  world.ball = { x, y: GROUND - PLAYER_R - SERVE_HEIGHT, vx: 0, vy: 0 };
  world.hold = SERVE_HOLD;
  world.side = world.serving;
  world.touches = 0;
  world.last = -1;
}

function winPoint(world: World, side: number, call: "sand" | "touches") {
  world.call = call;
  world.winner = side;
  world.score[side === 0 ? 0 : 1]++;
  world.pause = POINT_PAUSE;
  world.hold = -1;
  // The side that wins the point serves; a side winning back the serve moves its server on.
  if (world.serving !== side) {
    world.serving = side;
    world.turn[side === 0 ? 0 : 1]++;
  }
}

/** The ball against the net (a post with a round top): pushed out, bouncing a little. */
function netBounce(ball: World["ball"]): boolean {
  const cy = clamp(ball.y, NET_TOP, GROUND);
  const dx = ball.x - NET_X;
  const dy = ball.y - cy;
  const reach = BALL_R + NET_HALF;
  const d2 = dx * dx + dy * dy;
  if (d2 >= reach * reach) return false;
  const d = Math.sqrt(d2) || 1;
  const nx = d2 === 0 ? (ball.vx > 0 ? -1 : 1) : dx / d;
  const ny = d2 === 0 ? 0 : dy / d;
  ball.x = NET_X + nx * reach;
  ball.y = cy + ny * reach;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= 1.6 * vn * nx;
    ball.vy -= 1.6 * vn * ny;
  }
  return true;
}

/**
 * The ball against a player's top half: pushed out, and leaving straight out
 * from where it met them, faster the harder they met (running or jumping
 * into it hits harder). False when they don't meet.
 */
function meet(ball: World["ball"], p: Omit<Player, "touching"> & { touching: boolean }): boolean {
  const dx = ball.x - p.x;
  const dy = ball.y - p.y;
  const reach = BALL_R + PLAYER_R;
  const d2 = dx * dx + dy * dy;
  if (d2 >= reach * reach || ball.y >= p.y + 0.5) return false;
  const d = Math.sqrt(d2) || 1;
  const nx = dx / d;
  const ny = Math.min(dy / d, -0.05);
  const nl = Math.sqrt(nx * nx + ny * ny);
  const ux = nx / nl;
  const uy = ny / nl;
  ball.x = p.x + ux * reach;
  ball.y = p.y + uy * reach;
  const rvx = ball.vx - p.vx;
  const rvy = ball.vy - p.vy;
  if (!p.touching || rvx * ux + rvy * uy < 0) {
    const speed = clamp(HIT_KEEP * Math.sqrt(rvx * rvx + rvy * rvy) + HIT_BASE, POP, BALL_MAX);
    ball.vx = ux * speed;
    ball.vy = uy * speed;
  }
  return true;
}

/** One small step of the ball alone (also used to predict it): the boards at the sides and the net. */
function flyBall(ball: World["ball"], h: number): "net" | null {
  ball.vy += BALL_G * h;
  ball.x += ball.vx * h;
  ball.y += ball.vy * h;
  if (ball.x < BALL_R) {
    ball.x = BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.9;
  } else if (ball.x > WIDTH - BALL_R) {
    ball.x = WIDTH - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.9;
  }
  return netBounce(ball) ? "net" : null;
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  teamOf: (seat) => sideOf(seat),

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:beach-volley`);
    const serving = rng.next() < 0.5 ? 0 : 1;
    const world: World = {
      points: configFrom(config).points,
      tick: 0,
      rng: rng.state,
      ball: { x: 0, y: 0, vx: 0, vy: 0 },
      players: seats.map(() => ({ x: 0, y: GROUND, vx: 0, vy: 0, touching: false })),
      score: [0, 0],
      serving,
      turn: [0, 0],
      hold: 0,
      pause: 0,
      side: serving,
      touches: 0,
      last: -1,
      hit: null,
      call: null,
      winner: -1,
    };
    setUpServe(world);
    return world;
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    if (world.pause > 0) {
      world.pause--;
      if (world.pause === 0) setUpServe(world);
      return;
    }
    // Players: run towards their target (or with the keys), jump from the sand.
    world.players.forEach((p, seat) => {
      const input = inputs[seat];
      const { x0, x1 } = range(seat);
      if (input?.target !== null && input?.target !== undefined) {
        p.vx = clamp((clamp(input.target, x0, x1) - p.x) / DT, -RUN, RUN);
      } else {
        p.vx = (input?.dx ?? 0) * RUN;
      }
      if (input?.jump && p.y >= GROUND) p.vy = -JUMP;
    });
    for (let s = 0; s < SUBSTEPS; s++) {
      for (const [seat, p] of world.players.entries()) {
        const { x0, x1 } = range(seat);
        p.x = clamp(p.x + p.vx * H, x0, x1);
        if (p.y < GROUND || p.vy < 0) {
          p.vy += PLAYER_G * H;
          p.y += p.vy * H;
          if (p.y >= GROUND) {
            p.y = GROUND;
            p.vy = 0;
          }
        }
      }
      // Teammates don't stand inside each other.
      for (let a = 0; a < world.players.length; a++) {
        for (let b = a + 2; b < world.players.length; b += 2) {
          const pa = world.players[a];
          const pb = world.players[b];
          if (!pa || !pb) continue;
          const gap = pb.x - pa.x;
          const need = PLAYER_R * 1.6;
          if (Math.abs(gap) < need && Math.abs(pa.y - pb.y) < PLAYER_R) {
            const push = (need - Math.abs(gap)) / 2;
            const dir = gap >= 0 ? 1 : -1;
            pa.x = clamp(pa.x - dir * push, range(a).x0, range(a).x1);
            pb.x = clamp(pb.x + dir * push, range(b).x0, range(b).x1);
          }
        }
      }
      if (world.hold > 0) continue;
      const ball = world.ball;
      if (flyBall(ball, H) === "net") world.hit ??= "net";
      // Over the net: the other side's touches start again.
      const side = ball.x < NET_X ? 0 : 1;
      if (side !== world.side) {
        world.side = side;
        world.touches = 0;
        world.last = -1;
      }
      // A touch: the ball against the top half of a player.
      for (const [seat, p] of world.players.entries()) {
        if (!meet(ball, p)) {
          p.touching = false;
          continue;
        }
        if (!p.touching) {
          p.touching = true;
          world.hit = "touch";
          // A touch on the other side of the net can't happen; count this side's.
          if (sideOf(seat) === world.side) {
            world.touches++;
            world.last = seat;
          }
          if (world.touches > TOUCHES) {
            winPoint(world, 1 - world.side, "touches");
            return;
          }
        }
      }
      // The sand: a point to the other side.
      if (ball.y + BALL_R >= GROUND) {
        ball.y = GROUND - BALL_R;
        world.hit = "sand";
        winPoint(world, ball.x < NET_X ? 1 : 0, "sand");
        return;
      }
    }
    if (world.hold > 0) world.hold--;
  },

  over(world) {
    const [a, b] = world.score;
    return (a >= world.points || b >= world.points) && Math.abs(a - b) >= 2;
  },

  placings(world) {
    const [a, b] = world.score;
    const left = a === b ? 1 : a > b ? 1 : 2;
    const right = a === b ? 1 : b > a ? 1 : 2;
    return world.players.map((_, seat) => (sideOf(seat) === 0 ? left : right));
  },

  snapshot(world) {
    return {
      b: [round2(world.ball.x), round2(world.ball.y)],
      p: world.players.map((p) => [round2(p.x), round2(p.y)]),
      s: [world.score[0], world.score[1]],
      w: world.pause,
      v: world.serving,
      h: world.hit === "touch" ? 1 : world.hit === "net" ? 2 : world.hit === "sand" ? 3 : 0,
      c: world.call === "sand" ? 1 : world.call === "touches" ? 2 : 0,
      o: world.winner,
      t: world.touches,
    };
  },

  // Two bytes: the keys (0–2) plus 3 for a jump and 6 with a target, then the
  // target in half units.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dx + 1 + (input.jump ? 3 : 0) + (input.target !== null ? 6 : 0),
        input.target !== null ? Math.round(clamp(input.target, 0, WIDTH) * 2) : 0,
      ]),
    decode(bytes) {
      if (bytes.length !== 2) return null;
      const [a = 99, x = 255] = bytes;
      if (a > 11 || x > WIDTH * 2) return null;
      return {
        dx: (a % 3) - 1,
        jump: a % 6 >= 3,
        target: a >= 6 ? x / 2 : null,
      };
    },
  },
};
/** Where the ball meets a player of `side` at head height, as it comes down: where and how fast. */
export interface Landing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ticks: number;
}

/**
 * Where the ball will come down to a player's head height on `side`, after
 * bounces off the boards and the net; null if it won't before it's past.
 */
export function landing(world: World, side: number): Landing | null {
  const ball = { ...world.ball };
  const headY = GROUND - PLAYER_R - BALL_R * 0.6;
  for (let t = 1; t <= 150; t++) {
    for (let s = 0; s < SUBSTEPS; s++) flyBall(ball, H);
    if (ball.vy > 0 && ball.y >= headY) {
      const mine = side === 0 ? ball.x < NET_X : ball.x > NET_X;
      return mine ? { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, ticks: t } : null;
    }
  }
  return null;
}

/**
 * Where the ball, as it flies now, would go down after meeting a player
 * standing still at `px` on `side` (the same touch as in play), and how
 * many seconds after the touch: null if they don't meet it, or it comes down
 * on their own side.
 */
export function sendFrom(
  world: World,
  side: number,
  px: number,
): { x: number; seconds: number } | null {
  const ball = { ...world.ball };
  const p = { x: px, y: GROUND, vx: 0, vy: 0, touching: false };
  let touched = -1;
  for (let t = 0; t < 240 * SUBSTEPS; t++) {
    flyBall(ball, H);
    if (touched < 0 && meet(ball, p)) touched = t;
    if (ball.y + BALL_R >= GROUND) {
      const over = side === 0 ? ball.x > NET_X : ball.x < NET_X;
      return touched >= 0 && over ? { x: ball.x, seconds: (t - touched + 1) * H } : null;
    }
  }
  return null;
}

/**
 * A bot (SPEC §9.5): reads where the ball will come down on its side, tries
 * standing at a dozen distances behind it, and keeps one that sends the ball
 * over the net: a stronger bot the one its rivals are least likely to reach
 * in time (far from them, and fast), a weaker one any that goes over, and
 * the weakest misreads more. Of two on a
 * side, the one nearer the ball takes it. It reacts every few ticks.
 */
const player = (
  thinkEvery: number,
  error: number,
  choosy: number,
  spike: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const side = sideOf(seat);
    const n = world.players.length;
    const me = world.players[seat];
    const home = homeOf(seat, n);
    if (!me || world.pause > 0) return { target: home, dx: 0, jump: false };
    // A fast ball is harder to read, and so is one far away.
    const speed = Math.sqrt(world.ball.vx * world.ball.vx + world.ball.vy * world.ball.vy);
    const land = landing(world, side);
    const far = land ? Math.abs(land.x - me.x) : 0;
    const off = () => (rng.next() + rng.next() - 1) * error * (1 + speed / 40 + far / 10);
    // The ball is theirs (or coming down on the far side): back to place.
    if (!land) return { target: home + off(), dx: 0, jump: false };
    // Of a pair, the one nearer where it comes down plays it.
    const mate = world.players[seat >= 2 ? seat - 2 : seat + 2];
    if (mate && Math.abs(mate.x - land.x) < Math.abs(me.x - land.x) - 1) {
      return { target: home, dx: 0, jump: false };
    }
    const rivals = world.players.filter((_, s) => sideOf(s) !== side);
    const options: { behind: number; score: number }[] = [];
    for (let behind = 0.5; behind <= 6.5; behind += 0.5) {
      const sent = sendFrom(world, side, land.x - toward(side) * behind);
      if (sent === null) continue;
      // Seconds to spare for the nearest rival to get there (less is better for us).
      const run = Math.min(...rivals.map((r) => Math.abs(r.x - sent.x))) / RUN;
      options.push({ behind, score: run - sent.seconds + rng.next() * (1 - choosy) * 2 });
    }
    options.sort((a, b) => b.score - a.score);
    const behind = options[0]?.behind ?? 2;
    // A ball coming down near the net: jump into it from behind, to send it
    // flat and fast over the net (a spike).
    const ball = world.ball;
    const nearNet = Math.abs(land.x - NET_X) < 16;
    const rising = ball.vy > 0 && ball.y > GROUND - 34 && ball.y < GROUND - 16;
    const under = Math.abs(ball.x - toward(side) * 3 - me.x) < 4;
    const jump = nearNet && rising && under && me.y >= GROUND && rng.next() < spike;
    if (nearNet && rng.next() < spike) {
      return { target: land.x - toward(side) * 3 + off(), dx: 0, jump };
    }
    return { target: land.x - toward(side) * behind + off(), dx: 0, jump: false };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 2.4, 0.2, 0.1),
  medium: player(6, 1.4, 0.6, 0.5),
  hard: player(4, 0.6, 1, 0.9),
};
