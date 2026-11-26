// Mini Soccer rules (SPEC §20.5 #48): one against one or two against two on
// a small walled pitch seen from above, a goal at each end; a match lasts 3
// minutes (or 2 or 5), and the most goals wins (level is a draw). A real-time match (Phase 14) on the SDK's
// physics kit (ADR-0054): the ball rolls and bounces off the boards, players
// are heavy balls who run where their person points, dribble by running into
// the ball and kick it. 30 ticks a second, deterministic, so a match against
// bots replays exactly on the server, and online the arena server runs it.
//
// The pitch stands up: seats 0 and 2 defend the bottom goal and attack the
// top one, seats 1 and 3 the other way. After a goal everyone goes back to
// their places and the ball to the middle.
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
export const GOAL_W = 24;
export const BALL_R = 1.8;
export const PLAYER_R = 3.2;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
/** A player's top speed, the kick's, and the ball's (units a second). */
export const RUN = 26;
const KICK = 76;
const BALL_MAX = 95;
/** How close the ball must be to kick it, and how long a kick waits for it. */
const KICK_REACH = PLAYER_R + BALL_R + 1.6;
const KICK_WAIT = 8;
/** A kicked ball flies over players for this many ticks (walls still stop it). */
export const AIR_TICKS = 2;
const ON_GROUND = 1;
const IN_AIR = 2;
/** Ticks after a goal before play goes on. */
export const GOAL_PAUSE = 45;
/** A ball that stays this close to one spot for this many ticks (5 s) is stuck: it goes back to the centre spot. */
const STUCK_NEAR = 6;
export const STUCK_TICKS = 150;
const MAX_TICKS = 5 * 60 * TICKS_PER_SECOND;

export interface Config {
  minutes: number;
}

export const configFrom = (raw: unknown): Config => {
  const m = (raw as { minutes?: unknown } | undefined)?.minutes;
  return { minutes: m === 2 || m === 5 ? m : 3 };
};

/**
 * Where a player runs to (a point on the pitch) or keys (−1, 0, 1 each way);
 * a kick (while held, the next time the ball is close), towards `aim` if
 * given, otherwise the way the player is running, or at the other goal.
 */
export interface Input {
  target: { x: number; y: number } | null;
  dx: number;
  dy: number;
  kick: boolean;
  aim: { x: number; y: number } | null;
}

export interface World {
  /** The match's length in ticks. */
  length: number;
  tick: number;
  rng: RngState;
  /** Ball 0, then a player per seat. */
  physics: PhysicsWorld;
  score: [number, number];
  pause: number;
  /** Each seat's kick: ticks it still waits for the ball, and where to. */
  kicks: { wait: number; aim: { x: number; y: number } | null; held: boolean }[];
  hit: "kick" | "touch" | "board" | "goal" | null;
  /** The side that scored last. */
  scorer: number;
  /** Where the ball has stayed near, and for how many ticks. */
  stuck: number;
  stay: { x: number; y: number };
  /** Ticks the kicked ball still flies over the players. */
  air: number;
}

export interface Snapshot {
  /** The ball (and its ticks in the air), the players, the score, the seconds left, the pause, this tick's sound (1 kick, 2 touch, 3 board, 4 goal) and who scored last. */
  b: [number, number];
  a: number;
  p: [number, number][];
  s: [number, number];
  t: number;
  w: number;
  h: 0 | 1 | 2 | 3 | 4;
  o: number;
}

const TAG_BOARD = 1;
const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Seats 0 and 2 defend the bottom goal (side 0), 1 and 3 the top. */
export const sideOf = (seat: number) => seat % 2;
/** The y of the goal a side attacks. */
export const goalY = (side: number) => (side === 0 ? 0 : HEIGHT);

/** A seat's place at kick-off: one a side in front of goal, or a pair (back and front). */
export function homeOf(seat: number, seats: number): { x: number; y: number } {
  const side = sideOf(seat);
  const pair = seats > 2;
  const back = seat < 2;
  const depth = pair ? (back ? 0.84 : 0.62) : 0.75;
  const x = pair ? WIDTH / 2 + (back ? -8 : 8) * (side === 0 ? 1 : -1) : WIDTH / 2;
  return { x, y: side === 0 ? HEIGHT * depth : HEIGHT * (1 - depth) };
}

// The boards, with a goal mouth in the middle of each end, and the goals' backs.
function boards() {
  const b = { restitution: 0.75, friction: 0.05, tag: TAG_BOARD, r: 0.4 };
  const g0 = (WIDTH - GOAL_W) / 2;
  const g1 = (WIDTH + GOAL_W) / 2;
  return [
    segmentWall(0, 0, 0, HEIGHT, b),
    segmentWall(WIDTH, 0, WIDTH, HEIGHT, b),
    segmentWall(0, 0, g0, 0, b),
    segmentWall(g1, 0, WIDTH, 0, b),
    segmentWall(0, HEIGHT, g0, HEIGHT, b),
    segmentWall(g1, HEIGHT, WIDTH, HEIGHT, b),
    circleWall(g0, 0, 0.6, b),
    circleWall(g1, 0, 0.6, b),
    circleWall(g0, HEIGHT, 0.6, b),
    circleWall(g1, HEIGHT, 0.6, b),
    // Each goal's back and sides, so the ball never leaves the world.
    segmentWall(g0, -6, g1, -6, b),
    segmentWall(g0, -6, g0, 0, b),
    segmentWall(g1, -6, g1, 0, b),
    segmentWall(g0, HEIGHT + 6, g1, HEIGHT + 6, b),
    segmentWall(g0, HEIGHT, g0, HEIGHT + 6, b),
    segmentWall(g1, HEIGHT, g1, HEIGHT + 6, b),
  ];
}

function kickOff(world: World) {
  const [ball, ...players] = world.physics.balls;
  const n = players.length;
  if (ball) {
    Object.assign(ball, {
      x: WIDTH / 2,
      y: HEIGHT / 2,
      vx: 0,
      vy: 0,
      w: 0,
      sleeping: false,
      still: 0,
    });
  }
  players.forEach((p, seat) => {
    const home = homeOf(seat, n);
    Object.assign(p, { x: home.x, y: home.y, vx: 0, vy: 0, w: 0, sleeping: false, still: 0 });
  });
  world.kicks = world.kicks.map(() => ({ wait: 0, aim: null, held: false }));
  world.stuck = 0;
  world.stay = { x: WIDTH / 2, y: HEIGHT / 2 };
  world.air = 0;
  if (ball) ball.layers = ON_GROUND;
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  teamOf: (seat) => sideOf(seat),

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:mini-soccer`);
    const ball = makeBall(WIDTH / 2, HEIGHT / 2, BALL_R, {
      invMass: 1,
      restitution: 0.8,
      friction: 0.05,
    });
    const players = seats.map(() =>
      makeBall(WIDTH / 2, HEIGHT / 2, PLAYER_R, {
        invMass: 1 / 5,
        restitution: 0.3,
        friction: 0.1,
      }),
    );
    const world: World = {
      length: configFrom(config).minutes * 60 * TICKS_PER_SECOND,
      tick: 0,
      rng: rng.state,
      physics: createWorld([ball, ...players], boards(), {
        drag: 1.1,
        rolling: 10,
        maxMove: 0.3,
        iterations: 6,
        sleepSpeed: 0.05,
      }),
      score: [0, 0],
      pause: GOAL_PAUSE,
      kicks: seats.map(() => ({ wait: 0, aim: null, held: false })),
      hit: null,
      scorer: -1,
      stuck: 0,
      stay: { x: WIDTH / 2, y: HEIGHT / 2 },
      air: 0,
    };
    kickOff(world);
    return world;
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    const [ball, ...players] = world.physics.balls;
    if (!ball) return;
    if (world.pause > 0) {
      world.pause--;
      if (world.pause === 0) kickOff(world);
      return;
    }
    // Players: a velocity towards their target (or the keys), at most their top speed.
    players.forEach((p, seat) => {
      const input = inputs[seat];
      let vx = 0;
      let vy = 0;
      if (input?.target) {
        vx = (clamp(input.target.x, PLAYER_R, WIDTH - PLAYER_R) - p.x) / DT;
        vy = (clamp(input.target.y, PLAYER_R, HEIGHT - PLAYER_R) - p.y) / DT;
      } else if (input) {
        vx = input.dx * RUN;
        vy = input.dy * RUN;
      }
      const speed = Math.sqrt(vx * vx + vy * vy);
      if (speed > RUN) {
        vx = (vx / speed) * RUN;
        vy = (vy / speed) * RUN;
      }
      Object.assign(p, { vx, vy, w: 0, sleeping: false, still: 0 });
      // A kick waits a moment for the ball, from when it's pressed.
      const kick = world.kicks[seat];
      if (kick) {
        const pressed = input?.kick === true;
        if (pressed && !kick.held) {
          kick.wait = KICK_WAIT;
          kick.aim = input.aim;
        }
        kick.held = pressed;
      }
    });
    // A kicked ball in the air passes over players; it lands after a few ticks.
    if (world.air > 0) world.air--;
    ball.layers = world.air > 0 ? IN_AIR : ON_GROUND;
    const contacts = stepPhysics(world.physics, DT);
    for (const p of players) {
      p.x = clamp(p.x, PLAYER_R, WIDTH - PLAYER_R);
      p.y = clamp(p.y, PLAYER_R, HEIGHT - PLAYER_R);
    }
    for (const contact of contacts) {
      if (contact.a !== 0 && contact.b !== 0) continue;
      if (contact.b > 0 || contact.a > 0) world.hit ??= "touch";
      else if (contact.tag === TAG_BOARD && contact.impulse > 3) world.hit ??= "board";
    }
    // Kicks: the ball close, sent the way the kicker chose.
    players.forEach((p, seat) => {
      const kick = world.kicks[seat];
      if (!kick || kick.wait <= 0) return;
      kick.wait--;
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      if (dx * dx + dy * dy > KICK_REACH * KICK_REACH) return;
      let ax: number;
      let ay: number;
      if (kick.aim) {
        ax = kick.aim.x - ball.x;
        ay = kick.aim.y - ball.y;
      } else if (p.vx !== 0 || p.vy !== 0) {
        ax = p.vx;
        ay = p.vy;
      } else {
        ax = WIDTH / 2 - ball.x;
        ay = goalY(sideOf(seat)) - ball.y;
      }
      const len = Math.sqrt(ax * ax + ay * ay) || 1;
      ball.vx = (ax / len) * KICK;
      ball.vy = (ay / len) * KICK;
      ball.sleeping = false;
      ball.still = 0;
      kick.wait = 0;
      world.air = AIR_TICKS;
      world.hit = "kick";
    });
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed > BALL_MAX) {
      ball.vx = (ball.vx / speed) * BALL_MAX;
      ball.vy = (ball.vy / speed) * BALL_MAX;
    }
    // Stuck (pinned against a board, between players, in a goal mouth): back to the centre spot.
    const sx = ball.x - world.stay.x;
    const sy = ball.y - world.stay.y;
    if (sx * sx + sy * sy < STUCK_NEAR * STUCK_NEAR) world.stuck++;
    else {
      world.stuck = 0;
      world.stay = { x: ball.x, y: ball.y };
    }
    if (world.stuck >= STUCK_TICKS) {
      world.stuck = 0;
      world.stay = { x: WIDTH / 2, y: HEIGHT / 2 };
      Object.assign(ball, { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0, sleeping: false, still: 0 });
      world.hit = "board";
    }
    // A goal: the ball wholly past an end line (only possible through a goal mouth).
    const scored = ball.y < -BALL_R ? 0 : ball.y > HEIGHT + BALL_R ? 1 : null;
    if (scored !== null) {
      world.score[scored]++;
      world.scorer = scored;
      world.hit = "goal";
      world.pause = GOAL_PAUSE;
    }
  },

  over: (world) => world.tick >= world.length,

  placings(world) {
    const [a, b] = world.score;
    const left = a === b ? 1 : a > b ? 1 : 2;
    const right = a === b ? 1 : b > a ? 1 : 2;
    return world.kicks.map((_, seat) => (sideOf(seat) === 0 ? left : right));
  },

  snapshot(world) {
    const [ball, ...players] = world.physics.balls;
    return {
      b: [round2(ball?.x ?? 0), round2(ball?.y ?? 0)],
      a: world.air,
      p: players.map((p) => [round2(p.x), round2(p.y)]),
      s: [world.score[0], world.score[1]],
      t: Math.max(0, Math.ceil((world.length - world.tick) / TICKS_PER_SECOND)),
      w: world.pause,
      h:
        world.hit === "kick"
          ? 1
          : world.hit === "touch"
            ? 2
            : world.hit === "board"
              ? 3
              : world.hit === "goal"
                ? 4
                : 0,
      o: world.scorer,
    };
  },

  // Five bytes: the keys (0–2 each way, ×3), plus 9 with a target, 18 with a
  // kick and 36 with an aim; then the target and the aim in half units.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dx +
          1 +
          (input.dy + 1) * 3 +
          (input.target ? 9 : 0) +
          (input.kick ? 18 : 0) +
          (input.aim ? 36 : 0),
        input.target ? Math.round(clamp(input.target.x, 0, WIDTH) * 2) : 0,
        input.target ? Math.round(clamp(input.target.y, 0, HEIGHT) * 2) : 0,
        input.aim ? Math.round(clamp(input.aim.x, 0, WIDTH) * 2) : 0,
        input.aim ? Math.round(clamp(input.aim.y, 0, HEIGHT) * 2) : 0,
      ]),
    decode(bytes) {
      if (bytes.length !== 5) return null;
      const [a = 99, tx = 255, ty = 255, ax = 255, ay = 255] = bytes;
      if (a > 71 || tx > WIDTH * 2 || ty > HEIGHT * 2 || ax > WIDTH * 2 || ay > HEIGHT * 2) {
        return null;
      }
      const keys = a % 9;
      return {
        dx: (keys % 3) - 1,
        dy: Math.floor(keys / 3) - 1,
        target: a % 18 >= 9 ? { x: tx / 2, y: ty / 2 } : null,
        kick: a % 36 >= 18,
        aim: a >= 36 ? { x: ax / 2, y: ay / 2 } : null,
      };
    },
  },
};

/**
 * A bot (SPEC §9.5). The one of a side nearer the ball goes for it: from its
 * own half's goal side it gets between the ball and its goal; otherwise it
 * gets behind the ball as seen from a point in the other goal, runs through
 * it and kicks when lined up. Its partner holds its place, a little towards
 * the ball. A stronger bot reacts sooner, aims better and kicks from further.
 */
const player = (
  thinkEvery: number,
  error: number,
  shoot: number,
  press: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const [ball, ...players] = world.physics.balls;
    const me = players[seat];
    const still: Input = { target: null, dx: 0, dy: 0, kick: false, aim: null };
    if (!ball || !me || world.pause > 0) return still;
    const off = () => (rng.next() + rng.next() - 1) * error;
    const side = sideOf(seat);
    const n = players.length;
    // Of a pair, the one nearer the ball plays it; the other holds its place.
    const mate = n > 2 ? players[seat >= 2 ? seat - 2 : seat + 2] : undefined;
    const dist = (p: { x: number; y: number }) =>
      Math.sqrt((p.x - ball.x) * (p.x - ball.x) + (p.y - ball.y) * (p.y - ball.y));
    if (mate && dist(mate) < dist(me) - 2) {
      const home = homeOf(seat, n);
      return {
        ...still,
        target: { x: home.x + (ball.x - home.x) * 0.4, y: home.y + (ball.y - home.y) * 0.3 },
      };
    }
    // A kick is a press: let go in between.
    const held = world.kicks[seat]?.held === true;
    const ownY = goalY(1 - side);
    const theirY = goalY(side);
    const up = side === 0 ? -1 : 1;
    // A rival will get there first: between the ball and its own goal.
    const rivals = players.filter((_, s) => sideOf(s) !== side);
    const theirs = Math.min(...rivals.map(dist));
    if (theirs < 10 && theirs < dist(me) - 1.5) {
      // Close enough to its goal: press, right in front of the ball, and clear it.
      if (Math.abs(ball.y - ownY) < press) {
        const gx = WIDTH / 2 - ball.x;
        const gy = ownY - ball.y;
        const gl = Math.sqrt(gx * gx + gy * gy) || 1;
        const gap = PLAYER_R + BALL_R + 0.8;
        return {
          target: { x: ball.x + (gx / gl) * gap + off() * 0.5, y: ball.y + (gy / gl) * gap },
          dx: 0,
          dy: 0,
          kick: !held && dist(me) < KICK_REACH - 0.6,
          aim: { x: WIDTH / 2 + off() * 4, y: goalY(side) },
        };
      }
      const keep = 0.3 + off() * 0.02;
      return {
        ...still,
        target: {
          x: WIDTH / 2 + (ball.x - WIDTH / 2) * (1 - keep) * 0.8 + off() * 3,
          y: ownY + (ball.y - ownY) * keep,
        },
      };
    }
    // On the wrong side of the ball (between it and the other goal): get back
    // round it, goal side.
    // Within reach: kick it at the other goal, from wherever it stands (the
    // kick goes where it's aimed).
    if (dist(me) < KICK_REACH - 0.6 && Math.abs(ball.y - theirY) < shoot + 40) {
      return {
        target: { x: ball.x, y: ball.y - up * 2 },
        dx: 0,
        dy: 0,
        kick: !held,
        aim: { x: WIDTH / 2 + (rng.next() - 0.5) * GOAL_W * 0.7 + off(), y: theirY },
      };
    }
    const behind = (ball.y - me.y) * up > -1;
    // Too near its own end line to get round: straight at it, and clear it.
    if (!behind && Math.abs(ball.y - ownY) < PLAYER_R * 2 + BALL_R) {
      return {
        target: { x: ball.x, y: ball.y },
        dx: 0,
        dy: 0,
        kick: !held && dist(me) < KICK_REACH - 0.6,
        aim: { x: me.x < ball.x ? WIDTH : 0, y: ball.y + up * 30 },
      };
    }
    if (!behind) {
      const sx = ball.x + (me.x < ball.x ? -1 : 1) * (PLAYER_R + BALL_R + 2);
      return { ...still, target: { x: sx, y: ball.y - up * (PLAYER_R + 3) } };
    }
    // A point to shoot at in the other goal; the spot behind the ball for it.
    const aimX = WIDTH / 2 + (rng.next() - 0.5) * GOAL_W * 0.7 + off();
    const ax = aimX - ball.x;
    const ay = theirY - ball.y;
    const al = Math.sqrt(ax * ax + ay * ay) || 1;
    const spotX = ball.x - (ax / al) * (PLAYER_R + BALL_R + 0.5);
    const spotY = ball.y - (ay / al) * (PLAYER_R + BALL_R + 0.5);
    const lined = (me.x - spotX) * (me.x - spotX) + (me.y - spotY) * (me.y - spotY) < 6 + error * 2;
    // Within reach, it kicks: a shot when near enough the goal (or now and
    // then from further), a clearance near its own.
    const close = dist(me) < KICK_REACH - 0.6;
    const range = Math.abs(theirY - ball.y);
    const danger = Math.abs(ball.y - ownY) < 25;
    const kick = !held && close && (range < shoot || danger || rng.next() < 0.2);
    return {
      target: lined
        ? { x: ball.x + (ax / al) * 4, y: ball.y + (ay / al) * 4 }
        : {
            x: clamp(spotX + off() * 0.3, PLAYER_R, WIDTH - PLAYER_R),
            y: clamp(spotY + off() * 0.3, PLAYER_R, HEIGHT - PLAYER_R),
          },
      dx: 0,
      dy: 0,
      kick,
      aim: { x: aimX, y: theirY },
    };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 3.5, 30, 25),
  medium: player(6, 2, 45, 45),
  hard: player(3, 0.8, 65, 70),
};
