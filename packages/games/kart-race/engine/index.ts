// Kart Race rules (SPEC §20.5 #99): 1 to 8 karts, seen from above, three laps
// of a track picked before the start. A kart drives itself forward and
// turns, at most so fast, towards where its person points; off the road the
// grass slows it. Item boxes on the road give one of three items, drawn by
// chance the same way for everyone whatever their place (a fair power-up,
// never one that helps only the last or the first): a boost, an oil patch
// dropped behind, or a spark fired ahead. Oil and sparks spin a kart for a
// second. A lap counts only through every quarter of the track in order.
// First across the line after three laps wins; the race ends when every
// kart is home, when every person is, or 15 seconds after the first. A
// real-time match (Phase 14). 30 ticks a second, only + − × ÷ and square
// roots (turning is a rotation by a fixed cosine and sine), so a race
// replays exactly on the server, and online the arena server runs it.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

import { HALF_WIDTH, TRACK_IDS, TRACKS, type Track, type TrackId } from "./tracks";

export { HALF_WIDTH, TRACK_IDS, TRACKS, type Track, type TrackId };

export const SIZE = 100;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
export const KART_R = 1.8;
/** Top speeds on the road, on grass, and boosted (units a second). */
const TOP = 24;
const GRASS = 11;
const BOOSTED = 34;
const ACCEL = 18;
const SLOW = 30;
/** The most a kart turns in a tick, 5 degrees (150 a second), as its cosine and sine. */
const TURN_COS = 0.9961946980917455;
const TURN_SIN = 0.08715574274765817;
export const LAPS = 3;
/** The countdown before the start: three seconds. */
export const GO_TICKS = 3 * TICKS_PER_SECOND;
/** After the first kart home, the others have this long. */
const AFTER_FIRST = 15 * TICKS_PER_SECOND;
const RACE_TICKS = 180 * TICKS_PER_SECOND;
const MAX_TICKS = GO_TICKS + RACE_TICKS + 10;
export const BOX_R = 1.4;
const BOX_BACK = 3 * TICKS_PER_SECOND;
const BOOST_TICKS = 45;
const SPIN_TICKS = 30;
export const OIL_R = 2;
const OIL_LIFE = 20 * TICKS_PER_SECOND;
/** Ticks before oil can spin the kart that dropped it. */
const OIL_SAFE = 30;
export const SPARK_R = 0.8;
const SPARK_SPEED = 50;
const SPARK_LIFE = 36;

/** Nothing, a boost, oil or a spark. */
export type Item = 0 | 1 | 2 | 3;

export interface Config {
  track: TrackId;
}

export const configFrom = (raw: unknown): Config => {
  const track = (raw as { track?: unknown } | undefined)?.track;
  return { track: TRACK_IDS.find((id) => id === track) ?? "ring" };
};

/** Which way to head (a direction, or 0 to drive straight on) and the item count (each press uses the item held). */
export interface Input {
  hx: number;
  hy: number;
  use: number;
}

export interface Kart {
  x: number;
  y: number;
  /** The way it faces and drives (a unit vector), and its speed. */
  fx: number;
  fy: number;
  v: number;
  /** The track point it's nearest, the last quarter of the track reached in order, and laps begun (0 on the grid). */
  at: number;
  quarter: number;
  lap: number;
  item: Item;
  boost: number;
  spin: number;
  pressed: number;
  /** The tick it finished on (0 still racing). */
  done: number;
}

export interface Oil {
  x: number;
  y: number;
  life: number;
  owner: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  owner: number;
}

export interface World {
  track: TrackId;
  tick: number;
  rng: RngState;
  /** Which seats are people: the race ends once they're all home. */
  people: boolean[];
  /** For bots, drawn at the start: where on the road each likes to drive (−1 to 1 of its half width). */
  lane: number[];
  karts: Kart[];
  /** Ticks until each box is back (0: there). */
  boxes: number[];
  oils: Oil[];
  sparks: Spark[];
  sound: "beep" | "item" | "use" | "spin" | "lap" | "home" | null;
}

export interface Snapshot {
  /** Karts [x, y, facing x, facing y, lap, item, spin, boost, place now, home (1)]. */
  k: [number, number, number, number, number, number, number, number, number, number][];
  /** Boxes there, as bits; oil [x, y]; sparks [x, y]. */
  x: number;
  o: [number, number][];
  s: [number, number][];
  /** Seconds of countdown left (0 racing), and race ticks so far. */
  g: number;
  t: number;
  /** This tick's sound: 1 beep, 2 item, 3 use, 4 spin, 5 lap, 6 home. */
  h: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const quarterOf = (at: number, count: number) => Math.floor((at * 4) / count);

/** The track point nearest (x, y), and the squared distance to it. */
export function nearest(track: Track, x: number, y: number): { at: number; d2: number } {
  let at = 0;
  let d2 = Infinity;
  track.points.forEach(([px, py], i) => {
    const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < d2) {
      d2 = d;
      at = i;
    }
  });
  return { at, d2 };
}

/** How far round a kart is: laps and points, counting back from its quarter. */
export function progressOf(kart: Kart, count: number): number {
  const base = (kart.quarter * count) / 4;
  let diff = kart.at - base;
  if (diff >= count / 2) diff -= count;
  if (diff < -count / 2) diff += count;
  return kart.lap * count + base + diff;
}

/** The grid: two karts a row behind the line, in an order drawn at the start. */
function gridSpot(track: Track, slot: number): { x: number; y: number; fx: number; fy: number } {
  const [x, y] = track.points[0] ?? [50, 50];
  const [fx, fy] = track.tangents[0] ?? [1, 0];
  const back = 3.5 + Math.floor(slot / 2) * 4.5;
  const side = slot % 2 === 0 ? -2.6 : 2.6;
  return { x: x - fx * back - fy * side, y: y - fy * back + fx * side, fx, fy };
}

function turnTowards(kart: Kart, wx: number, wy: number) {
  const dot = kart.fx * wx + kart.fy * wy;
  const cross = kart.fx * wy - kart.fy * wx;
  if (dot >= TURN_COS) {
    kart.fx = wx;
    kart.fy = wy;
    return;
  }
  const s = cross < 0 ? -TURN_SIN : TURN_SIN;
  const fx = kart.fx * TURN_COS - kart.fy * s;
  const fy = kart.fx * s + kart.fy * TURN_COS;
  const l = Math.sqrt(fx * fx + fy * fy) || 1;
  kart.fx = fx / l;
  kart.fy = fy / l;
}

function useItem(world: World, seat: number) {
  const kart = world.karts[seat];
  if (!kart || kart.item === 0) return;
  if (kart.item === 1) kart.boost = BOOST_TICKS;
  else if (kart.item === 2) {
    world.oils.push({
      x: kart.x - kart.fx * (KART_R + OIL_R + 0.5),
      y: kart.y - kart.fy * (KART_R + OIL_R + 0.5),
      life: OIL_LIFE,
      owner: seat,
    });
  } else {
    world.sparks.push({
      x: kart.x + kart.fx * (KART_R + 1),
      y: kart.y + kart.fy * (KART_R + 1),
      vx: kart.fx * SPARK_SPEED,
      vy: kart.fy * SPARK_SPEED,
      life: SPARK_LIFE,
      owner: seat,
    });
  }
  kart.item = 0;
  world.sound = "use";
}

function spinOut(world: World, kart: Kart) {
  kart.spin = SPIN_TICKS;
  kart.boost = 0;
  world.sound = "spin";
}

const racing = (world: World) => world.tick > GO_TICKS;

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:kart-race`);
    const track = TRACKS[configFrom(config).track];
    // The grid order by chance: nobody's seat puts them in front.
    const slots = rng.shuffle(seats.map((_, i) => i));
    const lane = seats.map(() => rng.next() * 2 - 1);
    return {
      track: track.id,
      tick: 0,
      rng: rng.state,
      people: seats.map((s) => s.bot === null),
      lane,
      karts: seats.map((_, seat) => {
        const spot = gridSpot(track, slots[seat] ?? seat);
        return {
          ...spot,
          v: 0,
          at: nearest(track, spot.x, spot.y).at,
          quarter: 3,
          lap: 0,
          item: 0,
          boost: 0,
          spin: 0,
          pressed: 0,
          done: 0,
        };
      }),
      boxes: track.boxes.map(() => 0),
      oils: [],
      sparks: [],
      sound: null,
    };
  },

  step(world, inputs) {
    world.tick++;
    world.sound = null;
    const track = TRACKS[world.track];
    const count = track.points.length;
    if (!racing(world)) {
      // The countdown: a beep each second, and the start.
      if ((GO_TICKS - world.tick) % TICKS_PER_SECOND === 0) world.sound = "beep";
      world.karts.forEach((kart, seat) => {
        kart.pressed = inputs[seat]?.use ?? kart.pressed;
      });
      return;
    }
    const rng = new Rng(world.rng);
    world.karts.forEach((kart, seat) => {
      const input = inputs[seat];
      if (kart.boost > 0) kart.boost--;
      if (kart.spin > 0) {
        kart.spin--;
        kart.v *= 0.9;
        kart.pressed = input?.use ?? kart.pressed;
      } else {
        const hx = input?.hx ?? 0;
        const hy = input?.hy ?? 0;
        const hl = Math.sqrt(hx * hx + hy * hy);
        if (hl > 0.15) turnTowards(kart, hx / hl, hy / hl);
        if (input && input.use !== kart.pressed) {
          kart.pressed = input.use;
          useItem(world, seat);
        }
        const road = nearest(track, kart.x, kart.y).d2 <= HALF_WIDTH * HALF_WIDTH;
        const top = kart.boost > 0 ? (road ? BOOSTED : TOP) : road ? TOP : GRASS;
        kart.v =
          kart.v < top ? Math.min(top, kart.v + ACCEL * DT) : Math.max(top, kart.v - SLOW * DT);
      }
      kart.x = clamp(kart.x + kart.fx * kart.v * DT, KART_R, SIZE - KART_R);
      kart.y = clamp(kart.y + kart.fy * kart.v * DT, KART_R, SIZE - KART_R);
    });
    // Karts bump each other apart (those home are out of the way).
    for (let i = 0; i < world.karts.length; i++) {
      for (let j = i + 1; j < world.karts.length; j++) {
        const a = world.karts[i];
        const b = world.karts[j];
        if (!a || !b || a.done > 0 || b.done > 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 4 * KART_R * KART_R) continue;
        const d = Math.sqrt(d2);
        const nx = d > 0 ? dx / d : 1;
        const ny = d > 0 ? dy / d : 0;
        const push = (2 * KART_R - d) / 2;
        a.x = clamp(a.x - nx * push, KART_R, SIZE - KART_R);
        a.y = clamp(a.y - ny * push, KART_R, SIZE - KART_R);
        b.x = clamp(b.x + nx * push, KART_R, SIZE - KART_R);
        b.y = clamp(b.y + ny * push, KART_R, SIZE - KART_R);
      }
    }
    // Where each is on the track, laps, boxes and the finish.
    world.karts.forEach((kart) => {
      kart.at = nearest(track, kart.x, kart.y).at;
      const quarter = quarterOf(kart.at, count);
      if (quarter === (kart.quarter + 1) % 4) {
        kart.quarter = quarter;
        if (quarter === 0) {
          kart.lap++;
          if (kart.lap > LAPS && kart.done === 0) {
            kart.done = world.tick;
            world.sound = "home";
          } else if (kart.lap > 1 && kart.done === 0) world.sound ??= "lap";
        }
      }
      if (kart.done > 0) return;
      track.boxes.forEach(([bx, by], i) => {
        if ((world.boxes[i] ?? 0) > 0 || kart.item !== 0) return;
        const r = KART_R + BOX_R;
        if ((bx - kart.x) * (bx - kart.x) + (by - kart.y) * (by - kart.y) >= r * r) return;
        world.boxes[i] = BOX_BACK;
        // The same chances for every kart, whatever its place.
        kart.item = (1 + Math.floor(rng.next() * 3)) as Item;
        world.sound ??= "item";
      });
    });
    world.boxes = world.boxes.map((b) => (b > 0 ? b - 1 : 0));
    world.oils = world.oils.filter((oil) => {
      oil.life--;
      const hit = world.karts.find((kart, seat) => {
        if (kart.done > 0 || kart.spin > 0) return false;
        if (seat === oil.owner && oil.life > OIL_LIFE - OIL_SAFE) return false;
        const r = KART_R + OIL_R - 0.6;
        return (oil.x - kart.x) * (oil.x - kart.x) + (oil.y - kart.y) * (oil.y - kart.y) < r * r;
      });
      if (hit) spinOut(world, hit);
      return !hit && oil.life > 0;
    });
    world.sparks = world.sparks.filter((spark) => {
      spark.life--;
      for (let s = 0; s < 2; s++) {
        spark.x += spark.vx * (DT / 2);
        spark.y += spark.vy * (DT / 2);
        const hit = world.karts.find((kart, seat) => {
          if (seat === spark.owner || kart.done > 0) return false;
          const r = KART_R + SPARK_R;
          return (
            (spark.x - kart.x) * (spark.x - kart.x) + (spark.y - kart.y) * (spark.y - kart.y) <
            r * r
          );
        });
        if (hit) {
          if (hit.spin === 0) spinOut(world, hit);
          return false;
        }
      }
      return spark.life > 0 && spark.x > 0 && spark.x < SIZE && spark.y > 0 && spark.y < SIZE;
    });
    world.rng = rng.state;
  },

  over(world) {
    if (world.karts.every((k) => k.done > 0)) return true;
    if (world.people.some(Boolean) && world.karts.every((k, i) => !world.people[i] || k.done > 0))
      return true;
    const first = world.karts.reduce((m, k) => (k.done > 0 ? Math.min(m, k.done) : m), Infinity);
    return world.tick >= first + AFTER_FIRST || world.tick >= GO_TICKS + RACE_TICKS;
  },

  // Those home in the order they got there (the same tick shares), then the
  // rest by how far round they are.
  placings(world) {
    const count = TRACKS[world.track].points.length;
    const home = world.karts.filter((k) => k.done > 0).length;
    return world.karts.map((kart) => {
      if (kart.done > 0)
        return 1 + world.karts.filter((o) => o.done > 0 && o.done < kart.done).length;
      const mine = progressOf(kart, count);
      return (
        home + 1 + world.karts.filter((o) => o.done === 0 && progressOf(o, count) > mine).length
      );
    });
  },

  snapshot(world) {
    const places = engine.placings(world);
    return {
      k: world.karts.map((k, i) => [
        round2(k.x),
        round2(k.y),
        round2(k.fx),
        round2(k.fy),
        Math.max(1, Math.min(LAPS, k.lap)),
        k.item,
        k.spin,
        k.boost,
        places[i] ?? 1,
        k.done > 0 ? 1 : 0,
      ]),
      x: world.boxes.reduce((bits, b, i) => (b === 0 ? bits | (1 << i) : bits), 0),
      o: world.oils.map((o) => [round2(o.x), round2(o.y)]),
      s: world.sparks.map((s) => [round2(s.x), round2(s.y)]),
      g: racing(world) ? 0 : Math.ceil((GO_TICKS - world.tick) / TICKS_PER_SECOND),
      t: Math.max(0, world.tick - GO_TICKS),
      h: ["beep", "item", "use", "spin", "lap", "home"].indexOf(world.sound ?? "") + 1,
    };
  },

  // Three bytes: the heading's two parts (−100…100, offset by 128) and the item count.
  inputCodec: {
    encode: (input) => {
      const b = (v: number) => Math.round(clamp(v, -1, 1) * 100) + 128;
      return new Uint8Array([b(input.hx), b(input.hy), input.use & 255]);
    },
    decode(bytes) {
      if (bytes.length !== 3) return null;
      const [hx = 0, hy = 0, n = 0] = bytes;
      if ([hx, hy].some((v) => v < 28 || v > 228)) return null;
      return { hx: (hx - 128) / 100, hy: (hy - 128) / 100, use: n };
    },
  },
};

/**
 * A bot (SPEC §9.5). It heads for a point on the road a little ahead, in its
 * own lane or, the better it is, nearer the inside of the bend coming, off
 * by its skill; it fires a spark at a kart close ahead of its nose, drops
 * oil with a kart close behind, and saves a boost for a straight. Weaker
 * bots think less often, look less far ahead (so they run wide in the
 * bends), keep to their lane, and wander more.
 */
const driver = (
  thinkEvery: number,
  ahead: number,
  error: number,
  apex: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const me = world.karts[seat];
    const track = TRACKS[world.track];
    const count = track.points.length;
    const idle = { hx: 0, hy: 0, use: me?.pressed ?? 0 };
    if (!me) return idle;
    const i = (me.at + ahead) % count;
    const [px, py] = track.points[i] ?? [50, 50];
    const [tx, ty] = track.tangents[i] ?? [1, 0];
    // The inside of the bend ahead: which way the road turns, and how much.
    const [ax, ay] = track.tangents[(me.at + 4) % count] ?? [1, 0];
    const [bx, by] = track.tangents[(me.at + 16) % count] ?? [1, 0];
    const bend = clamp((ax * by - ay * bx) * 3, -1, 1);
    const lane = (apex * bend + (1 - apex) * (world.lane[seat] ?? 0) * 0.5) * HALF_WIDTH * 0.75;
    const off = (rng.next() + rng.next() - 1) * error;
    let dx = px - ty * lane - me.x;
    let dy = py + tx * lane - me.y;
    const dl = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= dl;
    dy /= dl;
    const hx = dx - dy * off;
    const hy = dy + dx * off;
    const hl = Math.sqrt(hx * hx + hy * hy) || 1;
    let use = me.pressed;
    if (me.item !== 0 && racing(world)) {
      const mine = progressOf(me, count);
      const rivals = world.karts.filter((k, j) => j !== seat && k.done === 0);
      let fire: boolean;
      if (me.item === 1) {
        // A boost on a straight: the road ahead runs the way it faces.
        const [fx, fy] = track.tangents[(me.at + 12) % count] ?? [1, 0];
        fire = fx * me.fx + fy * me.fy > 0.95;
      } else if (me.item === 2) {
        fire = rivals.some((k) => {
          const gap = mine - progressOf(k, count);
          return gap > 0 && gap < 8;
        });
      } else {
        fire = rivals.some((k) => {
          const rx = k.x - me.x;
          const ry = k.y - me.y;
          const d = Math.sqrt(rx * rx + ry * ry) || 1;
          return d < 25 && (rx * me.fx + ry * me.fy) / d > 0.97;
        });
      }
      if (fire) use = (me.pressed + 1) & 255;
    }
    return { hx: hx / hl, hy: hy / hl, use };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: driver(8, 4, 0.7, 0),
  medium: driver(5, 6, 0.3, 0.5),
  hard: driver(2, 7, 0.05, 1),
};
