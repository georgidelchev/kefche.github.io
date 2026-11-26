// Bumper Cars rules (SPEC §20.5 #45): 2 to 8 cars on a round platform that
// starts shrinking after thirty seconds. Cars drive where their person
// steers, bounce off each other (the physics kit, ADR-0054), and a boost
// gives a hard shove now and then. A car off the edge is out; the last one
// on wins (after two and a half minutes, those still on share first). A
// real-time match (Phase 14), each for themselves. 30 ticks a second, only
// + − × ÷ and square roots, so a match replays exactly on the server, and
// online the arena server runs it.
import {
  Rng,
  createWorld,
  makeBall,
  stepPhysics,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type PhysicsWorld,
  type RngState,
} from "@kefche/game-sdk";

export const SIZE = 100;
export const CENTRE = SIZE / 2;
/** The platform's radius at first, at the end, and when it shrinks (ticks). */
export const RADIUS = 44;
const RADIUS_END = 14;
const SHRINK_FROM = 30 * 30;
const SHRINK_TO = 120 * 30;
export const CAR_R = 3.2;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
/** Driving: acceleration and top speed (units a second); a boost's push, and the wait after it. */
const ACCEL = 55;
const TOP = 24;
const BOOST = 30;
export const BOOST_WAIT = 75;
const MATCH_TICKS = 150 * TICKS_PER_SECOND;
const MAX_TICKS = MATCH_TICKS + 10;

/** Where to drive (a direction; length up to 1, 0 to coast) and the boost count (each press adds one). */
export interface Input {
  x: number;
  y: number;
  boost: number;
}

export interface World {
  tick: number;
  rng: RngState;
  physics: PhysicsWorld;
  /** Each car: the last boost handled, ticks until the next, out, when. */
  cars: { pressed: number; wait: number; out: boolean; outAt: number; boosted: number }[];
  radius: number;
  hit: "bump" | "boost" | "out" | null;
}

export interface Snapshot {
  /** Cars [x, y, vx, vy, out, boost wait, ticks since boosting]; the platform's radius; seconds left; this tick's sound (1 bump, 2 boost, 3 out). */
  c: [number, number, number, number, number, number, number][];
  r: number;
  t: number;
  h: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Where each car starts: round the platform, facing the middle. */
export function startOf(seat: number, seats: number): { x: number; y: number } {
  // Spots round a ring, as unit vectors from a table (no trigonometry).
  const ring = [
    [0, -1],
    [0, 1],
    [1, 0],
    [-1, 0],
    [0.7071, -0.7071],
    [-0.7071, 0.7071],
    [0.7071, 0.7071],
    [-0.7071, -0.7071],
  ] as const;
  const order = seats <= 2 ? [2, 3] : seats <= 4 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6, 7];
  const [ux, uy] = ring[order[seat] ?? seat] ?? [1, 0];
  return { x: CENTRE + ux * RADIUS * 0.6, y: CENTRE + uy * RADIUS * 0.6 };
}

export const engine: MatchEngine<World, Input, undefined, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,

  createWorld(_config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:bumper-cars`);
    const balls = seats.map((_, seat) => {
      const at = startOf(seat, seats.length);
      return makeBall(at.x, at.y, CAR_R, { invMass: 1, restitution: 0.6, friction: 0.02 });
    });
    return {
      tick: 0,
      rng: rng.state,
      physics: createWorld(balls, [], {
        drag: 0.6,
        rolling: 6,
        maxMove: 0.3,
        iterations: 6,
        sleepSpeed: 0.05,
      }),
      cars: seats.map(() => ({ pressed: 0, wait: 0, out: false, outAt: -1, boosted: 999 })),
      radius: RADIUS,
      hit: null,
    };
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    // The platform shrinks, steadily, from thirty seconds to two minutes.
    if (world.tick > SHRINK_FROM) {
      const k = Math.min(1, (world.tick - SHRINK_FROM) / (SHRINK_TO - SHRINK_FROM));
      world.radius = RADIUS + (RADIUS_END - RADIUS) * k;
    }
    world.cars.forEach((car, seat) => {
      const ball = world.physics.balls[seat];
      if (!ball || car.out) return;
      const input = inputs[seat];
      if (car.wait > 0) car.wait--;
      car.boosted++;
      let ux = input?.x ?? 0;
      let uy = input?.y ?? 0;
      const len = Math.sqrt(ux * ux + uy * uy);
      if (len > 1) {
        ux /= len;
        uy /= len;
      }
      // Accelerate the way it's steered, up to the top speed (a boost goes over it).
      ball.vx += ux * ACCEL * DT;
      ball.vy += uy * ACCEL * DT;
      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      const cap = car.boosted < 20 ? TOP + BOOST : TOP;
      if (speed > cap) {
        ball.vx = (ball.vx / speed) * cap;
        ball.vy = (ball.vy / speed) * cap;
      }
      if (input && input.boost !== car.pressed) {
        car.pressed = input.boost;
        if (car.wait === 0 && len > 0.2) {
          ball.vx += (ux / Math.max(len, 1e-6)) * BOOST * Math.min(1, len);
          ball.vy += (uy / Math.max(len, 1e-6)) * BOOST * Math.min(1, len);
          car.wait = BOOST_WAIT;
          car.boosted = 0;
          world.hit = "boost";
        }
      }
      ball.sleeping = false;
      ball.still = 0;
    });
    const contacts = stepPhysics(world.physics, DT);
    if (contacts.some((c) => c.b >= 0 && c.impulse > 4)) world.hit ??= "bump";
    // Off the edge: out (the car drops from the world).
    world.cars.forEach((car, seat) => {
      const ball = world.physics.balls[seat];
      if (!ball || car.out) return;
      const dx = ball.x - CENTRE;
      const dy = ball.y - CENTRE;
      if (dx * dx + dy * dy > world.radius * world.radius) {
        car.out = true;
        car.outAt = world.tick;
        ball.active = false;
        world.hit = "out";
      }
    });
  },

  over(world) {
    const left = world.cars.filter((c) => !c.out).length;
    return left <= 1 || world.tick >= MATCH_TICKS;
  },

  // Those still on share first; the rest by how long they lasted.
  placings: (world) =>
    world.cars.map((car) => {
      const lasted = (c: { out: boolean; outAt: number }) => (c.out ? c.outAt : Infinity);
      return 1 + world.cars.filter((o) => lasted(o) > lasted(car)).length;
    }),

  snapshot(world) {
    return {
      c: world.cars.map((car, seat) => {
        const b = world.physics.balls[seat];
        return [
          round2(b?.x ?? 0),
          round2(b?.y ?? 0),
          round2(b?.vx ?? 0),
          round2(b?.vy ?? 0),
          car.out ? 1 : 0,
          car.wait,
          Math.min(99, car.boosted),
        ];
      }),
      r: round2(world.radius),
      t: Math.max(0, Math.ceil((MATCH_TICKS - world.tick) / TICKS_PER_SECOND)),
      h: world.hit === "bump" ? 1 : world.hit === "boost" ? 2 : world.hit === "out" ? 3 : 0,
    };
  },

  // Three bytes: the direction's two parts (−100…100, offset by 128) and the boost count.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        Math.round(Math.max(-1, Math.min(1, input.x)) * 100) + 128,
        Math.round(Math.max(-1, Math.min(1, input.y)) * 100) + 128,
        input.boost & 255,
      ]),
    decode(bytes) {
      if (bytes.length !== 3) return null;
      const [x = 0, y = 0, n = 0] = bytes;
      if (x < 28 || x > 228 || y < 28 || y > 228) return null;
      return { x: (x - 128) / 100, y: (y - 128) / 100, boost: n };
    },
  },
};

/**
 * A bot (SPEC §9.5). Near the edge, it heads back towards the middle.
 * Otherwise it picks the rival nearest the edge it can reach, comes at it
 * from the middle's side (so the shove sends it outwards), and boosts when
 * lined up and close. Weaker bots react later, aim worse and boost less.
 */
const player = (
  thinkEvery: number,
  error: number,
  boostChance: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const car = world.cars[seat];
    const me = world.physics.balls[seat];
    if (!car || !me || car.out) return { x: 0, y: 0, boost: car?.pressed ?? 0 };
    const off = () => (rng.next() + rng.next() - 1) * error;
    const unit = (x: number, y: number) => {
      const l = Math.sqrt(x * x + y * y) || 1;
      return { x: x / l, y: y / l };
    };
    const fromCentre = Math.sqrt(
      (me.x - CENTRE) * (me.x - CENTRE) + (me.y - CENTRE) * (me.y - CENTRE),
    );
    // Too near the edge (moving outwards counts): back in.
    const outward = ((me.x - CENTRE) * me.vx + (me.y - CENTRE) * me.vy) / (fromCentre || 1);
    if (fromCentre + Math.max(0, outward) * 0.5 > world.radius - CAR_R * 3) {
      const back = unit(CENTRE - me.x + off(), CENTRE - me.y + off());
      return { ...back, boost: car.pressed };
    }
    // The rival most worth shoving: near the edge and near us.
    let best: { x: number; y: number; vx: number; vy: number } | null = null;
    let bestScore = Infinity;
    world.cars.forEach((other, i) => {
      const b = world.physics.balls[i];
      if (i === seat || other.out || !b) return;
      const theirs = Math.sqrt((b.x - CENTRE) * (b.x - CENTRE) + (b.y - CENTRE) * (b.y - CENTRE));
      const dist = Math.sqrt((b.x - me.x) * (b.x - me.x) + (b.y - me.y) * (b.y - me.y));
      const score = dist - theirs * 0.8;
      if (score < bestScore) {
        bestScore = score;
        best = b;
      }
    });
    const target = best as { x: number; y: number; vx: number; vy: number } | null;
    if (!target) return { ...unit(CENTRE - me.x, CENTRE - me.y), boost: car.pressed };
    // Aim at a point a little beyond the rival, away from the middle.
    const out = unit(target.x - CENTRE, target.y - CENTRE);
    const lead = 0.25;
    const aimX = target.x + target.vx * lead + out.x * CAR_R + off();
    const aimY = target.y + target.vy * lead + out.y * CAR_R + off();
    const dir = unit(aimX - me.x, aimY - me.y);
    const dist = Math.sqrt(
      (target.x - me.x) * (target.x - me.x) + (target.y - me.y) * (target.y - me.y),
    );
    // Lined up (rival between us and the edge) and close: boost.
    const lined = dir.x * out.x + dir.y * out.y > 0.5;
    const boost =
      car.wait === 0 && dist < 18 && lined && rng.next() < boostChance
        ? (car.pressed + 1) & 255
        : car.pressed;
    return { ...dir, boost };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 6, 0.2),
  medium: player(6, 3, 0.5),
  hard: player(3, 1.2, 0.9),
};
