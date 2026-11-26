// River Cross rules (SPEC §20.4 #38): hop across a road of traffic and a
// river of drifting logs to the bays on the far bank. A hop is one cell; a
// car on you, or water under you, costs a life; a log carries you, and over
// the edge with it is a life too. Land in an empty bay to fill it and start
// again from the near bank; fill all five to clear the level, and clear the
// chosen levels (3, or 5 or 8) to win. 1 to 4 players together, sharing the
// lives (three, plus one a player): a real-time match (Phase 14) on one side
// (`teamOf`). 30 ticks a second, deterministic, so it replays exactly on the
// server, and online the arena server runs it.
//
// The grid is 11 columns by 13 rows: the bays (row 0), five river lanes, a
// bank, five road lanes and the start (row 12). Each hop is its own input (a
// counter that changes with every tap, swipe or key), so none is lost.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const COLS = 11;
export const ROWS = 13;
export const CELL = 6;
export const WIDTH = COLS * CELL;
export const HEIGHT = ROWS * CELL;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
/** The river's rows, the road's, and the bays' columns. */
export const RIVER = [1, 2, 3, 4, 5] as const;
export const ROAD = [7, 8, 9, 10, 11] as const;
export const START = 12;
export const BAYS = [1, 3, 5, 7, 9] as const;
/** The river's last row, and the road's first and last. */
export const RIVER_END = 5;
export const ROAD_FIRST = 7;
export const ROAD_LAST = 11;
/** A player's half width (in units), and ticks between hops and after a life is lost. */
const HALF = CELL * 0.3;
export const HOP_TICKS = 5;
export const RESPAWN = 30;
const LEVEL_PAUSE = 45;
const MAX_TICKS = 25 * 60 * TICKS_PER_SECOND;

export interface Config {
  levels: number;
}

export const configFrom = (raw: unknown): Config => {
  const l = (raw as { levels?: unknown } | undefined)?.levels;
  return { levels: l === 5 || l === 8 ? l : 3 };
};

/** The last hop asked for: its number (changing with each hop) and direction (0 up, 1 right, 2 down, 3 left). */
export interface Input {
  n: number;
  dir: number;
}

export interface Lane {
  row: number;
  /** Units a second (positive to the right). */
  speed: number;
  /** Each thing's left edge and length (units); cars on the road, logs on the river. */
  things: { x: number; w: number }[];
}

export interface Player {
  x: number;
  row: number;
  /** Ticks until the next hop; until back in play after a lost life (−1 playing). */
  cool: number;
  down: number;
  /** The last hop number done. */
  done: number;
}

export interface World {
  levels: number;
  level: number;
  tick: number;
  rng: RngState;
  lanes: Lane[];
  players: Player[];
  bays: boolean[];
  lives: number;
  score: number;
  pause: number;
  hit: "hop" | "splash" | "crash" | "bay" | "level" | null;
  done: "won" | "lost" | null;
}

export interface Snapshot {
  /** Level, lives, score; lanes [row, [x, w]...] (positions only); players [x, row, down]; bays filled; this tick's sound (1 hop, 2 splash, 3 crash, 4 bay, 5 level); over. */
  l: number;
  v: number;
  s: number;
  n: [number, number, number[]][];
  p: [number, number, number][];
  b: string;
  h: number;
  e: 0 | 1 | 2;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
/** Things wrap round a little beyond the edges. */
const SPAN = WIDTH + 24;
const wrapX = (x: number) => ((((x + 12) % SPAN) + SPAN) % SPAN) - 12;
/** A player's start: spread along the near bank. */
export const startX = (seat: number, seats: number) =>
  (Math.round(((COLS - 1) * (seat + 1)) / (seats + 1)) + 0.5) * CELL;

/** A level's lanes: faster each level, logs a little shorter, more cars. */
export function makeLanes(level: number, rng: Rng): Lane[] {
  const lanes: Lane[] = [];
  const pace = 1 + (level - 1) * 0.15;
  RIVER.forEach((row, i) => {
    const dir = i % 2 === 0 ? 1 : -1;
    const speed = dir * (4 + rng.next() * 4) * pace;
    const w = (3.5 - (i % 2) * 0.5 - Math.min(1, (level - 1) * 0.2) + rng.next()) * CELL;
    const things: { x: number; w: number }[] = [];
    const count = 3;
    for (let k = 0; k < count; k++) things.push({ x: (k * SPAN) / count + rng.next() * CELL, w });
    lanes.push({ row, speed, things });
  });
  ROAD.forEach((row, i) => {
    const dir = i % 2 === 0 ? -1 : 1;
    const speed = dir * (4 + rng.next() * 5) * pace;
    const w = (i === 2 ? 2 : 1) * CELL * 0.9;
    const count = Math.min(5, 2 + Math.floor(level / 2) + (i % 2));
    const things: { x: number; w: number }[] = [];
    for (let k = 0; k < count; k++)
      things.push({ x: (k * SPAN) / count + rng.next() * CELL * 2, w });
    lanes.push({ row, speed, things });
  });
  return lanes;
}

const laneAt = (world: World, row: number) => world.lanes.find((l) => l.row === row);

/** Whether a span overlaps a thing in a lane (with wrapping). */
function under(lane: Lane, x: number, half: number): { x: number; w: number } | undefined {
  return lane.things.find((t) => {
    for (const shift of [0, SPAN, -SPAN]) {
      const left = t.x + shift;
      if (x + half > left && x - half < left + t.w) return true;
    }
    return false;
  });
}

function respawn(world: World, seat: number, delay: number) {
  const p = world.players[seat];
  if (!p) return;
  p.x = startX(seat, world.players.length);
  p.row = START;
  p.down = delay;
  p.cool = 0;
}

function startLevel(world: World, rng: Rng) {
  world.lanes = makeLanes(world.level, rng);
  world.bays = BAYS.map(() => false);
  world.players.forEach((_, seat) => {
    respawn(world, seat, LEVEL_PAUSE);
  });
}

/** Whether a player at (x, row) is in danger now: a car, or water with no log. */
export function danger(world: World, x: number, row: number): boolean {
  const lane = laneAt(world, row);
  if (!lane) return false;
  const isRiver = row <= RIVER_END;
  if (isRiver) {
    // On a log: its middle must be under you (a little edge is not enough).
    return !under(lane, x, -HALF * 0.2);
  }
  return under(lane, x, HALF) !== undefined;
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  // Everyone plays together, on one side.
  teamOf: () => 0,

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:river-cross`);
    const n = Math.max(1, seats.length);
    const world: World = {
      levels: configFrom(config).levels,
      level: 1,
      tick: 0,
      rng: rng.state,
      lanes: [],
      players: Array.from({ length: n }, (_, seat) => ({
        x: startX(seat, n),
        row: START,
        cool: 0,
        down: 0,
        done: 0,
      })),
      bays: [],
      lives: 2 + n,
      score: 0,
      pause: 0,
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
    // Traffic and logs move.
    for (const lane of world.lanes) {
      for (const thing of lane.things) thing.x = wrapX(thing.x + lane.speed * DT);
    }
    world.players.forEach((p, seat) => {
      if (p.down > 0) {
        p.down--;
        return;
      }
      if (p.cool > 0) p.cool--;
      // A new hop (a changed number), when ready.
      const input = inputs[seat];
      if (input && input.n !== p.done && p.cool === 0) {
        p.done = input.n;
        p.cool = HOP_TICKS;
        const dx = input.dir === 1 ? 1 : input.dir === 3 ? -1 : 0;
        const dy = input.dir === 0 ? -1 : input.dir === 2 ? 1 : 0;
        const row = Math.max(0, Math.min(START, p.row + dy));
        const x = p.x + dx * CELL;
        if (x > HALF && x < WIDTH - HALF) p.x = x;
        if (row !== p.row) {
          p.row = row;
          // Hops along the rows snap to the column; on the river, logs set where you are.
          if (row > RIVER_END) p.x = (Math.floor(p.x / CELL) + 0.5) * CELL;
        }
        world.hit ??= "hop";
      }
      // A log carries whoever is on it (the lane hopped into, from this tick).
      const lane = laneAt(world, p.row);
      if (lane && p.row <= RIVER_END) p.x += lane.speed * DT;
      // The bays: an empty one is filled; anywhere else on that row is a life.
      if (p.row === 0) {
        const col = Math.floor(p.x / CELL);
        const bay = BAYS.indexOf(col as (typeof BAYS)[number]);
        if (bay >= 0 && !world.bays[bay]) {
          world.bays[bay] = true;
          world.score += 50;
          world.hit = "bay";
          respawn(world, seat, 0);
          return;
        }
        world.lives--;
        world.hit = "splash";
        respawn(world, seat, RESPAWN);
        return;
      }
      // Off the edge with a log, under a car, or in the water.
      const off = p.x < 0 || p.x > WIDTH;
      if (off || danger(world, p.x, p.row)) {
        world.lives--;
        world.hit = p.row <= RIVER_END ? "splash" : "crash";
        respawn(world, seat, RESPAWN);
      }
    });
    if (world.lives <= 0) {
      world.done = "lost";
      world.rng = rng.state;
      return;
    }
    if (world.bays.every(Boolean)) {
      world.score += 200 * world.level;
      world.hit = "level";
      if (world.level >= world.levels) world.done = "won";
      else {
        world.level++;
        startLevel(world, rng);
      }
    }
    world.rng = rng.state;
  },

  over: (world) => world.done !== null,

  // Together: everyone first when the last level is cleared, everyone second otherwise.
  placings: (world) => world.players.map(() => (world.done === "won" ? 1 : 2)),

  snapshot(world) {
    const hits = ["hop", "splash", "crash", "bay", "level"] as const;
    return {
      l: world.level,
      v: world.lives,
      s: world.score,
      n: world.lanes.map((lane) => [
        lane.row,
        round2(lane.things[0]?.w ?? 0),
        lane.things.map((t) => round2(t.x)),
      ]),
      p: world.players.map((p) => [round2(p.x), p.row, p.down]),
      b: world.bays.map((b) => (b ? "1" : "0")).join(""),
      h: world.hit ? hits.indexOf(world.hit) + 1 : 0,
      e: world.done === "won" ? 1 : world.done === "lost" ? 2 : 0,
    };
  },

  // One byte: the hop's number (0–63) and direction (×64).
  inputCodec: {
    encode: (input) => new Uint8Array([(input.n & 63) + (input.dir & 3) * 64]),
    decode(bytes) {
      if (bytes.length !== 1) return null;
      const [a = 0] = bytes;
      return { n: a & 63, dir: Math.floor(a / 64) };
    },
  },
};

/**
 * A bot (SPEC §9.5): it hops up when the cell above will be safe as it
 * lands and a moment after, sideways towards an empty bay (or away from
 * trouble) when not, and back down when where it stands is about to turn
 * dangerous. Weaker bots look less far ahead and think less often.
 */
const player = (thinkEvery: number, ahead: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const p = world.players[seat];
    if (!p || p.down > 0 || p.cool > 0) return { n: p?.done ?? 0, dir: 0 };
    const hop = (dir: number) => ({ n: (p.done + 1) & 63, dir });
    // How many of the next `ticks` ticks (x, row) stays safe (the world moving on).
    const safeFor = (x: number, row: number, ticks: number) => {
      if (row === 0) {
        const bay = BAYS.indexOf(Math.floor(x / CELL) as (typeof BAYS)[number]);
        return bay >= 0 && !world.bays[bay] ? ticks : 0;
      }
      const lane = laneAt(world, row);
      if (!lane) return ticks;
      const river = row <= RIVER_END;
      for (let t = 1; t <= ticks; t++) {
        const shift = lane.speed * DT * t;
        const moved = {
          ...lane,
          things: lane.things.map((th) => ({ ...th, x: wrapX(th.x + shift) })),
        };
        const px = river ? x + shift : x;
        if (px < HALF || px > WIDTH - HALF) return t - 1;
        const hit = river ? !under(moved, px, -HALF * 0.2) : under(moved, px, HALF) !== undefined;
        if (hit) return t - 1;
      }
      return ticks;
    };
    const safeAt = (x: number, row: number, ticks: number) => safeFor(x, row, ticks) >= ticks;
    const look = Math.round(ahead * TICKS_PER_SECOND);
    // Where it stands is judged further ahead, to leave a doomed log in time.
    const stay = look * 2.5;
    const upX = p.row - 1 > RIVER_END ? (Math.floor(p.x / CELL) + 0.5) * CELL : p.x;
    if (safeAt(upX, p.row - 1, look)) return hop(0);
    // Towards the nearest empty bay's column, if that's safe.
    const empty = BAYS.filter((_, i) => !world.bays[i]).map((c) => (c + 0.5) * CELL);
    const goal = empty.reduce(
      (best, x) => (Math.abs(x - p.x) < Math.abs(best - p.x) ? x : best),
      empty[0] ?? WIDTH / 2,
    );
    const side = goal > p.x + CELL / 2 ? 1 : goal < p.x - CELL / 2 ? -1 : rng.next() < 0.5 ? 1 : -1;
    // On a log drifting away from the bay it wants, while the lane below
    // flows towards it: down, to ride that one across.
    const here = laneAt(world, p.row);
    const below = laneAt(world, p.row + 1);
    if (
      here &&
      below &&
      p.row >= 1 &&
      p.row + 1 <= RIVER_END &&
      Math.abs(goal - p.x) > CELL * 1.5 &&
      (goal - p.x) * here.speed < 0 &&
      (goal - p.x) * below.speed > 0 &&
      safeAt(p.x, p.row + 1, look)
    ) {
      return hop(2);
    }
    const staying = safeAt(p.x, p.row, stay);
    if (safeAt(p.x + side * CELL, p.row, stay)) {
      if (!staying || rng.next() < 0.3) return hop(side > 0 ? 1 : 3);
    }
    // Staying is going to be fatal: of the moves (staying too), the one that stays safe longest.
    if (!staying) {
      const snap = (row: number) => (row > RIVER_END ? (Math.floor(p.x / CELL) + 0.5) * CELL : p.x);
      const moves = [
        { dir: -1, time: safeFor(p.x, p.row, stay) },
        { dir: 1, time: p.x + CELL < WIDTH - HALF ? safeFor(p.x + CELL, p.row, stay) : -1 },
        { dir: 3, time: p.x - CELL > HALF ? safeFor(p.x - CELL, p.row, stay) : -1 },
        { dir: 0, time: safeFor(snap(p.row - 1), p.row - 1, stay) },
        { dir: 2, time: p.row < START ? safeFor(snap(p.row + 1), p.row + 1, stay) : -1 },
      ];
      const best = moves.reduce((a, b) => (b.time > a.time ? b : a));
      if (best.dir >= 0) return hop(best.dir);
    }
    return { n: p.done, dir: 0 };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(8, 0.4),
  medium: player(5, 0.7),
  hard: player(3, 0.8),
};
