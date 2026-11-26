// Tennis rules (SPEC §20.10 #97): two players on a court seen from above, a
// net across the middle, tennis scoring (15, 30, 40, deuce, advantage), and
// the first to the chosen number of games wins. A real-time match (Phase 14):
// 30 ticks a second, only + − × ÷ and square roots, so a match against a bot
// replays exactly on the server, and online the arena server runs it.
//
// The court stands up: seat 0 at the bottom, seat 1 at the top. Players run
// to the ball by themselves; what a person chooses is the shot, with a swipe
// (or the keys) before the ball reaches them: its direction is where the ball
// goes, its length how deep and how fast. A stretched or hard shot strays
// more, so going for the lines can go out. Shots are taken after the bounce;
// the serve may land anywhere in the other half of the court.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const WIDTH = 50;
export const HEIGHT = 100;
/** The court's lines (singles), inside the run-off. */
export const COURT = { left: 9, right: 41, top: 12, bottom: 88 } as const;
export const NET_Y = 50;
export const NET_H = 2.8;
export const BALL_R = 0.9;
export const PLAYER_R = 2;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
const GRAVITY = 40;
/** How fast a player runs (units a second), and how far their racket reaches. */
export const RUN_SPEED = 15;
/** Ticks after a shot before the other player starts to run for it. */
const REACTION = 8;
const REACH = 3.8;
const REACH_Z = 8;
/** The bounce keeps this much of the ball's fall, and of its pace. */
const BOUNCE_Z = 0.72;
const BOUNCE_XY = 0.82;
/** Ticks between points, and how long a server may wait before the ball goes in by itself. */
export const POINT_PAUSE = 45;
export const SERVE_WAIT = 90;
const SERVE_Z = 7;
const SERVE_SPEED = 56;
const MAX_TICKS = 15 * 60 * TICKS_PER_SECOND;
/** The shortest swipe that counts (units of the court). */
export const SWIPE_MIN = 3;

export interface Config {
  games: number;
}

export const configFrom = (raw: unknown): Config => {
  const g = (raw as { games?: unknown } | undefined)?.games;
  return { games: g === 2 || g === 4 ? g : 3 };
};

/**
 * A player's shot: the latest swipe (a direction and length in court units,
 * as the court stands, seat 0 at the bottom) and its number, which changes
 * with every swipe. A swipe is used once, for the next shot after it.
 */
export interface Input {
  n: number;
  aim: { x: number; y: number } | null;
}

export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** Why the last point ended: a winner (two bounces), out, or into the net. */
export type Call = "winner" | "out" | "net";

export interface World {
  games: number;
  tick: number;
  rng: RngState;
  ball: Ball;
  players: [{ x: number; y: number }, { x: number; y: number }];
  /** Who hit the ball last; −1 before the serve and after a point. */
  hitter: number;
  bounces: number;
  server: number;
  /** Ticks since the server got the ball; −1 while the ball is in play or between points. */
  serving: number;
  pause: number;
  /** Points in this game, and games won. */
  points: [number, number];
  score: [number, number];
  /** Each player's last swipe used for a shot. */
  used: [number, number];
  /** Ticks since the last shot. */
  since: number;
  /** Ticks each player has stood still (set for the shot). */
  still: [number, number];
  /** Points played in this game (the serve alternates sides). */
  played: number;
  hit: "racket" | "bounce" | "net" | null;
  call: Call | null;
  /** Who won the last point. */
  winner: number;
}

export interface Snapshot {
  /** The ball (x, y, height), both players, games, points, the server, the pause, this tick's sound (1 racket, 2 bounce, 3 net), the last call (1 winner, 2 out, 3 net), who won it, and who hit last (−1 nobody). */
  b: [number, number, number];
  p: [[number, number], [number, number]];
  s: [number, number];
  q: [number, number];
  v: number;
  w: number;
  h: 0 | 1 | 2 | 3;
  c: 0 | 1 | 2 | 3;
  o: number;
  l: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Which way seat's shots go along the court: seat 0 hits up (−y). */
export const forward = (seat: number) => (seat === 0 ? -1 : 1);

/** Where a player may be: their own half, short of the net. */
const half = (seat: number) =>
  seat === 0 ? { y0: NET_Y + 3, y1: HEIGHT - 1 } : { y0: 1, y1: NET_Y - 3 };

/** Where a player waits between shots: behind the middle of their baseline. */
const home = (seat: number) => ({
  x: WIDTH / 2,
  y: seat === 0 ? COURT.bottom + 3 : COURT.top - 3,
});

/** Whether a bounce at (x, y) is inside the court on seat's side (a ball on the line is in). */
export const inCourt = (x: number, y: number, seat: number) =>
  x >= COURT.left - BALL_R &&
  x <= COURT.right + BALL_R &&
  (seat === 0 ? y > NET_Y && y <= COURT.bottom + BALL_R : y < NET_Y && y >= COURT.top - BALL_R);

/** The serve's spots for this point: alternating sides of the centre, the receiver across. */
/** One tick of running towards a spot, within the player's half. */
function walk(p: { x: number; y: number }, to: { x: number; y: number }, seat: number): number {
  const dx = to.x - p.x;
  const dy = to.y - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d === 0) return 0;
  const step = Math.min(d, RUN_SPEED * DT);
  const { y0, y1 } = half(seat);
  p.x = clamp(p.x + (dx / d) * step, 1, WIDTH - 1);
  p.y = clamp(p.y + (dy / d) * step, y0, y1);
  return step;
}

function setUpPoint(world: World) {
  const side = world.played % 2 === 0 ? 1 : -1;
  const s = world.server;
  const r = 1 - s;
  // Seat 0 faces up, so their right is +x; seat 1's is −x.
  const sx = WIDTH / 2 + side * (s === 0 ? 6 : -6);
  world.players[s] = { x: sx, y: home(s).y };
  world.players[r] = { x: WIDTH - sx, y: home(r).y };
  world.ball = { x: sx + 1, y: home(s).y, z: SERVE_Z, vx: 0, vy: 0, vz: 0 };
  world.hitter = -1;
  world.bounces = 0;
  world.serving = 0;
}

function winPoint(world: World, seat: number, call: Call) {
  world.call = call;
  world.winner = seat;
  world.hitter = -1;
  world.serving = -1;
  world.pause = POINT_PAUSE;
  world.played++;
  world.points[seat === 0 ? 0 : 1]++;
  const [a, b] = world.points;
  // A game: four points and two clear.
  if ((a >= 4 || b >= 4) && Math.abs(a - b) >= 2) {
    world.score[seat === 0 ? 0 : 1]++;
    world.points = [0, 0];
    world.played = 0;
    world.server = 1 - world.server;
  }
}

/**
 * Where a shot lands, from the shooter's swipe (or the middle of the court
 * without one): the swipe's direction from the ball, at a depth past the net
 * set by its length; longer swipes are faster too.
 */
export function aimOf(
  from: { x: number; y: number },
  seat: number,
  aim: { x: number; y: number } | null,
): { x: number; y: number; speed: number } {
  const fwd = forward(seat);
  if (!aim) return { x: WIDTH / 2, y: NET_Y + fwd * 25, speed: 46 };
  const len = Math.sqrt(aim.x * aim.x + aim.y * aim.y);
  const ahead = Math.max(aim.y * fwd, 0.25 * len);
  const across = clamp(aim.x / ahead, -1.6, 1.6);
  const depth = clamp(10 + len * 0.8, 10, 37);
  const y = NET_Y + fwd * depth;
  return { x: from.x + across * Math.abs(y - from.y), y, speed: Math.min(90, 46 + len * 1.1) };
}

/** The inverse, for bots: a swipe that sends the ball from `from` to land at `to`. */
export function swipeFor(
  from: { x: number; y: number },
  seat: number,
  to: { x: number; y: number },
): { x: number; y: number } {
  const fwd = forward(seat);
  const depth = clamp(Math.abs(to.y - NET_Y), 10, 37);
  const len = Math.max(SWIPE_MIN, (depth - 10) / 0.8);
  const ahead = Math.max(1, Math.abs(to.y - from.y));
  const across = clamp((to.x - from.x) / ahead, -1.6, 1.6);
  // A direction (across, ahead) scaled to the length.
  const norm = Math.sqrt(across * across + 1);
  return { x: (across / norm) * len, y: (fwd / norm) * len };
}

function strike(world: World, seat: number, input: Input | undefined, serve: boolean) {
  const rng = new Rng(world.rng);
  const ball = world.ball;
  const me = world.players[seat] ?? home(seat);
  const fresh = input?.aim && input.n !== world.used[seat] ? input.aim : null;
  if (fresh && input) world.used[seat] = input.n;
  const target = aimOf(ball, seat, fresh);
  // A serve is never as hard as a shot from the rally.
  if (serve) target.speed = Math.min(target.speed, SERVE_SPEED);
  // A stretch for the ball, a shot on the run, and a hard shot all stray more.
  const dx0 = ball.x - me.x;
  const dy0 = ball.y - me.y;
  const stretch = serve ? 0.3 : Math.min(1, Math.sqrt(dx0 * dx0 + dy0 * dy0) / REACH);
  const set = serve ? 1 : Math.min(1, (world.still[seat] ?? 0) / 8);
  const spread = (0.6 + 2.4 * stretch * stretch + 1.6 * (1 - set)) * (target.speed / 50);
  const tx = target.x + (rng.next() + rng.next() - 1) * spread * 2;
  const ty = target.y + (rng.next() + rng.next() - 1) * spread * 1.4;
  world.rng = rng.state;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  let time = Math.sqrt(dx * dx + dy * dy) / target.speed;
  // Over the net: a shot too flat to clear it is lifted (and so slowed).
  const f = (NET_Y - ball.y) / dy;
  if (f > 0 && f < 1) {
    const need = (2 * (NET_H + 1 - ball.z * (1 - f))) / (GRAVITY * f * (1 - f));
    if (time * time < need) time = Math.sqrt(need);
  }
  ball.vx = dx / time;
  ball.vy = dy / time;
  ball.vz = ((GRAVITY * time * time) / 2 - ball.z) / time;
  world.hitter = seat;
  // The receiver is ready for a serve; in a rally they need a moment to read the shot.
  world.since = serve ? REACTION : 0;
  world.bounces = 0;
  world.serving = -1;
  world.hit = "racket";
}

/** One tick of the ball in the air or bouncing: returns what it met. */
function fly(ball: Ball): "bounce" | null {
  ball.x += ball.vx * DT;
  ball.y += ball.vy * DT;
  ball.vz -= GRAVITY * DT;
  ball.z += ball.vz * DT;
  if (ball.z <= 0 && ball.vz < 0) {
    ball.z = 0;
    ball.vz = -ball.vz * BOUNCE_Z;
    ball.vx *= BOUNCE_XY;
    ball.vy *= BOUNCE_XY;
    return "bounce";
  }
  return null;
}

/**
 * Where seat should run to meet a ball coming at them: the first point after
 * its bounce they can reach in time, or its last before the second bounce.
 * Null when the ball will land out (or isn't theirs), so they let it go.
 */
export function meetingPoint(world: World, seat: number): { x: number; y: number } | null {
  if (world.hitter !== 1 - seat) return null;
  const ball = { ...world.ball };
  const me = world.players[seat];
  if (!me) return null;
  let bounces = world.bounces;
  let last: { x: number; y: number } | null = null;
  for (let t = 1; t <= 120; t++) {
    if (fly(ball) === "bounce") {
      bounces++;
      if (bounces === 1 && !inCourt(ball.x, ball.y, seat)) return null;
      if (bounces >= 2) break;
    }
    if (bounces === 1 && ball.z <= REACH_Z) {
      const dx = ball.x - me.x;
      const dy = ball.y - me.y;
      const reach = RUN_SPEED * t * DT + REACH * 0.7;
      last = { x: ball.x, y: ball.y };
      if (dx * dx + dy * dy <= reach * reach) return last;
    }
  }
  return last;
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,

  createWorld(config, _seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:tennis`);
    const server = rng.next() < 0.5 ? 0 : 1;
    const world: World = {
      games: configFrom(config).games,
      tick: 0,
      rng: rng.state,
      ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 },
      players: [home(0), home(1)],
      hitter: -1,
      bounces: 0,
      server,
      serving: -1,
      pause: 0,
      points: [0, 0],
      score: [0, 0],
      used: [0, 0],
      still: [0, 0],
      since: 0,
      played: 0,
      hit: null,
      call: null,
      winner: -1,
    };
    setUpPoint(world);
    return world;
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    // Between points: the ball rolls on, players walk back, then the next serve.
    if (world.pause > 0) {
      world.pause--;
      fly(world.ball);
      world.players.forEach((p, seat) => {
        walk(p, home(seat), seat);
      });
      if (world.pause === 0) setUpPoint(world);
      return;
    }
    const ball = world.ball;
    // The serve: when the server swipes, or by itself after a wait.
    if (world.serving >= 0) {
      world.serving++;
      const s = world.server;
      const input = inputs[s];
      const swiped = input?.aim && input.n !== world.used[s];
      if ((swiped && world.serving > 6) || world.serving >= SERVE_WAIT) {
        strike(world, s, input, true);
      }
      return;
    }
    // Players run: to meet a ball coming at them, otherwise back home.
    world.since++;
    world.players.forEach((p, seat) => {
      const meet = world.since > REACTION ? meetingPoint(world, seat) : null;
      const moved = walk(p, meet ?? (world.hitter === seat ? home(seat) : p), seat);
      world.still[seat] = moved < 0.1 ? (world.still[seat] ?? 0) + 1 : 0;
    });
    const before = { y: ball.y, z: ball.z };
    const bounced = fly(ball) === "bounce";
    const h = world.hitter;
    const r = 1 - h;
    // The net: crossing below its top.
    if ((before.y - NET_Y) * (ball.y - NET_Y) < 0) {
      const f = (NET_Y - before.y) / (ball.y - before.y);
      if (before.z + (ball.z - before.z) * f < NET_H) {
        ball.y = NET_Y - (ball.vy > 0 ? 0.6 : -0.6);
        ball.vx *= 0.2;
        ball.vy *= -0.15;
        world.hit = "net";
        winPoint(world, r, "net");
        return;
      }
    }
    if (bounced) {
      world.bounces++;
      world.hit = "bounce";
      if (world.bounces === 1 && !inCourt(ball.x, ball.y, r)) {
        winPoint(world, r, "out");
        return;
      }
      if (world.bounces >= 2) {
        winPoint(world, h, "winner");
        return;
      }
    }
    // The receiver's racket: after the bounce, within reach, where the ball
    // comes closest (so a player who got there in time hits it cleanly).
    if (world.bounces === 1 && ball.z <= REACH_Z) {
      const p = world.players[r] ?? home(r);
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const nx = dx + ball.vx * DT;
      const ny = dy + ball.vy * DT;
      const d2 = dx * dx + dy * dy;
      if (d2 <= REACH * REACH && (d2 <= 1.5 || nx * nx + ny * ny >= d2)) {
        strike(world, r, inputs[r], false);
        return;
      }
    }
    // Past every fence after a good bounce: the receiver never got to it.
    if (ball.y < -4 || ball.y > HEIGHT + 4 || ball.x < -4 || ball.x > WIDTH + 4) {
      winPoint(world, h, "winner");
    }
  },

  over: (world) => world.score[0] >= world.games || world.score[1] >= world.games,

  placings(world) {
    // Out of time (or a draw by games): points in the current game decide, then a tie.
    const [a, b] = world.score;
    if (a !== b) return a > b ? [1, 2] : [2, 1];
    const [pa, pb] = world.points;
    return pa === pb ? [1, 1] : pa > pb ? [1, 2] : [2, 1];
  },

  snapshot(world) {
    const { ball, players } = world;
    const at = (p: { x: number; y: number }): [number, number] => [round2(p.x), round2(p.y)];
    return {
      b: [round2(ball.x), round2(ball.y), round2(ball.z)],
      p: [at(players[0]), at(players[1])],
      s: [world.score[0], world.score[1]],
      q: [world.points[0], world.points[1]],
      v: world.server,
      w: world.pause,
      h: world.hit === "racket" ? 1 : world.hit === "bounce" ? 2 : world.hit === "net" ? 3 : 0,
      c: world.call === "winner" ? 1 : world.call === "out" ? 2 : world.call === "net" ? 3 : 0,
      o: world.winner,
      l: world.hitter,
    };
  },

  // Three bytes: the swipe's number (0–127) plus 128 with a swipe, then the
  // swipe across (half units) and along (units), each offset by 128.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        (input.n & 127) + (input.aim ? 128 : 0),
        input.aim ? clamp(Math.round(input.aim.x * 2) + 128, 0, 255) : 128,
        input.aim ? clamp(Math.round(input.aim.y) + 128, 0, 255) : 128,
      ]),
    decode(bytes) {
      if (bytes.length !== 3) return null;
      const [a = 0, x = 128, y = 128] = bytes;
      return {
        n: a & 127,
        aim: a >= 128 ? { x: (x - 128) / 2, y: y - 128 } : null,
      };
    },
  },
};

/**
 * A bot (SPEC §9.5): runs like anyone, and picks its shot as the ball comes:
 * a stronger bot aims nearer the lines, away from where its rival stands,
 * deeper and harder, and misjudges less. It also serves after a moment.
 */
const player = (
  thinkEvery: number,
  margin: number,
  noise: number,
  daring: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const used = world.used[seat] ?? 0;
    const n = (used + 1) & 127;
    const serving = world.serving >= 0 && world.server === seat;
    const coming = world.hitter === 1 - seat;
    if (!(serving && world.serving > 20) && !coming) return { n: used, aim: null };
    const them = world.players[1 - seat] ?? home(1 - seat);
    const from = serving
      ? world.ball
      : (meetingPoint(world, seat) ?? world.players[seat] ?? home(seat));
    // Away from the rival: the far side of the court from them, sometimes short.
    const wide = rng.next() < daring;
    const side = them.x > WIDTH / 2 ? -1 : 1;
    const x = wide
      ? side > 0
        ? COURT.right - margin
        : COURT.left + margin
      : WIDTH / 2 + (rng.next() - 0.5) * (COURT.right - COURT.left - 2 * margin);
    const short = rng.next() < daring * 0.3;
    const depth = short ? 14 : 36 - margin;
    const to = {
      x: x + (rng.next() + rng.next() - 1) * noise,
      y: NET_Y + forward(seat) * (depth + (rng.next() + rng.next() - 1) * noise),
    };
    return { n, aim: swipeFor(from, seat, to) };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(8, 6, 7, 0.3),
  medium: player(6, 5, 3, 0.45),
  hard: player(4, 3.5, 1.5, 0.75),
};
