// Tower Defense Co-op rules (SPEC §20.4 #84): 1 to 4 players hold one map
// together. Creeps walk a fixed path from one edge to another in waves;
// each that gets through costs the team lives (20, shared). Each player has
// their own coins and builds their own towers on the grass beside the path:
// an arrow tower (quick, one creep at a time), a cannon (slow, hits a group)
// and a frost tower (slows the creeps round it). Towers go up two levels.
// Every creep stopped pays every player, and each wave cleared pays a bonus.
// Waves grow with the players: more people, more coins, tougher creeps.
// Clear every wave (6 or 10) to win, together; lose every life and the team
// loses. A real-time match (Phase 14) with one side. 30 ticks a second,
// only + − × ÷ and square roots, so a game replays exactly on the server,
// and online the arena server runs it.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const SIZE = 100;
export const GRID = 10;
export const CELL = SIZE / GRID;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
export const LIVES = 20;
const START_COINS = 60;
/** Ticks to build before the first wave, and between waves. */
const FIRST_BREAK = 15 * TICKS_PER_SECOND;
const BREAK = 6 * TICKS_PER_SECOND;
const MAX_TICKS = 20 * 60 * TICKS_PER_SECOND;

export const MAP_IDS = ["meadow", "canyon"] as const;
export type MapId = (typeof MAP_IDS)[number];
export const WAVE_COUNTS = [6, 10] as const;

/** The path's corners, in cells; the first and the last are just off the grid. */
const PATHS: Record<MapId, readonly (readonly [number, number])[]> = {
  meadow: [
    [-1, 1],
    [7, 1],
    [7, 4],
    [2, 4],
    [2, 8],
    [10, 8],
  ],
  canyon: [
    [2, -1],
    [2, 7],
    [5, 7],
    [5, 2],
    [8, 2],
    [8, 10],
  ],
};

export interface MapShape {
  id: MapId;
  /** The path's corners in units, and the length to each. */
  corners: readonly (readonly [number, number])[];
  lengths: readonly number[];
  total: number;
  /** Cells the path covers (row × GRID + column). */
  path: ReadonlySet<number>;
}

function shape(id: MapId): MapShape {
  const corners = PATHS[id].map(([c, r]) => [c * CELL + CELL / 2, r * CELL + CELL / 2] as const);
  const lengths = [0];
  for (let i = 1; i < corners.length; i++) {
    const [ax, ay] = corners[i - 1] ?? [0, 0];
    const [bx, by] = corners[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.abs(bx - ax) + Math.abs(by - ay));
  }
  const path = new Set<number>();
  const cells = PATHS[id];
  for (let i = 1; i < cells.length; i++) {
    const [ac, ar] = cells[i - 1] ?? [0, 0];
    const [bc, br] = cells[i] ?? [0, 0];
    const steps = Math.abs(bc - ac) + Math.abs(br - ar);
    for (let k = 0; k <= steps; k++) {
      const c = ac + Math.sign(bc - ac) * k;
      const r = ar + Math.sign(br - ar) * k;
      if (c >= 0 && c < GRID && r >= 0 && r < GRID) path.add(r * GRID + c);
    }
  }
  return { id, corners, lengths, total: lengths[lengths.length - 1] ?? 0, path };
}

export const MAPS: Readonly<Record<MapId, MapShape>> = {
  meadow: shape("meadow"),
  canyon: shape("canyon"),
};

/** Where a creep is, a distance s along the path. */
export function pointAt(map: MapShape, s: number): { x: number; y: number } {
  for (let i = 1; i < map.corners.length; i++) {
    if (s > (map.lengths[i] ?? 0) && i < map.corners.length - 1) continue;
    const [ax, ay] = map.corners[i - 1] ?? [0, 0];
    const [bx, by] = map.corners[i] ?? [0, 0];
    const span = (map.lengths[i] ?? 0) - (map.lengths[i - 1] ?? 0) || 1;
    const u = (s - (map.lengths[i - 1] ?? 0)) / span;
    return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u };
  }
  return { x: 0, y: 0 };
}

/** Tower kinds: 1 arrow, 2 cannon, 3 frost. */
export type TowerKind = 1 | 2 | 3;
export const MAX_LEVEL = 3;

interface TowerStats {
  cost: number;
  /** Range at level 1, and what each level adds. */
  range: number;
  damage: number;
  /** Ticks between shots. */
  every: number;
  /** A cannon's blast, round where it hits. */
  splash: number;
  /** A frost tower's slow: ticks, round itself. */
  chill: number;
}

export const TOWERS: Readonly<Record<TowerKind, TowerStats>> = {
  1: { cost: 20, range: 25, damage: 1, every: 10, splash: 0, chill: 0 },
  2: { cost: 35, range: 22, damage: 4, every: 36, splash: 9, chill: 0 },
  3: { cost: 30, range: 18, damage: 0.5, every: 24, splash: 0, chill: 36 },
};

export const rangeOf = (kind: TowerKind, level: number) => TOWERS[kind].range + 2 * (level - 1);
const damageOf = (kind: TowerKind, level: number) => TOWERS[kind].damage * (1 + 0.6 * (level - 1));
/** What going up from this level costs. */
export const upgradeCost = (kind: TowerKind, level: number) =>
  Math.round(TOWERS[kind].cost * 0.8 * level);
/** What selling gives back: 60% of all spent on it. */
export const refundOf = (kind: TowerKind, level: number) => {
  let spent = TOWERS[kind].cost;
  for (let l = 1; l < level; l++) spent += upgradeCost(kind, l);
  return Math.floor(spent * 0.6);
};

/** Creep kinds: 1 walker, 2 runner, 3 brute, 4 the last wave's giant. */
export type CreepKind = 1 | 2 | 3 | 4;
const CREEPS: Readonly<
  Record<CreepKind, { hp: number; speed: number; bounty: number; harm: number }>
> = {
  1: { hp: 6, speed: 14, bounty: 3, harm: 1 },
  2: { hp: 3, speed: 22, bounty: 3, harm: 1 },
  3: { hp: 20, speed: 8, bounty: 8, harm: 2 },
  4: { hp: 80, speed: 7, bounty: 40, harm: 5 },
};
export const CREEP_R = 2;

export interface Config {
  map: MapId;
  waves: number;
}

export const configFrom = (raw: unknown): Config => {
  const r = raw as { map?: unknown; waves?: unknown } | undefined;
  return {
    map: MAP_IDS.find((id) => id === r?.map) ?? "meadow",
    waves: Number(r?.waves) === 10 ? 10 : 6,
  };
};

/** What a player does at a cell: 1–3 build that tower, 4 upgrade, 5 sell; `n` counts actions (each new value is one). */
export interface Input {
  cell: number;
  act: number;
  n: number;
}

export interface Tower {
  cell: number;
  kind: TowerKind;
  level: number;
  owner: number;
  wait: number;
}

export interface Creep {
  /** Its number, so the page can follow it from one snapshot to the next. */
  id: number;
  kind: CreepKind;
  s: number;
  hp: number;
  max: number;
  slow: number;
}

export interface Shot {
  from: number;
  x: number;
  y: number;
}

export interface World {
  map: MapId;
  waves: number;
  players: number;
  tick: number;
  rng: RngState;
  lives: number;
  coins: number[];
  /** Each seat's last action count. */
  acted: number[];
  towers: Tower[];
  creeps: Creep[];
  nextId: number;
  /** The wave under way (0 before the first), creeps still to come in it, and ticks to the next one out (or to the next wave in a break). */
  wave: number;
  queue: CreepKind[];
  timer: number;
  /** In a break (or before the first wave). */
  resting: boolean;
  shots: Shot[];
  stopped: number;
  done: boolean;
  won: boolean;
  sound: "build" | "sell" | "shot" | "boom" | "leak" | "wave" | null;
}

export interface Snapshot {
  /** Lives, the wave and the waves, each player's coins, seconds to the next wave (0 in one). */
  l: number;
  v: number;
  w: number;
  c: number[];
  n: number;
  /** Towers [cell, kind, level, owner]; creeps [id, x, y, kind, health out of 100, slowed]; this tick's shots [tower cell, x, y]. */
  t: [number, number, number, number][];
  e: [number, number, number, number, number, number][];
  f: [number, number, number][];
  /** This tick's sound: 1 build, 2 sell, 3 shot, 4 boom, 5 leak, 6 wave; the end (1 won, 2 lost). */
  h: number;
  d: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** The creeps of wave w: walkers, then runners from wave 3 and brutes from wave 5, more with more players; the last wave ends with a giant. */
export function waveOf(w: number, players: number, waves: number): CreepKind[] {
  const count = Math.round((6 + 2 * w) * (0.7 + 0.3 * players));
  const out: CreepKind[] = [];
  for (let i = 0; i < count; i++) {
    if (w >= 5 && i % 4 === 3) out.push(3);
    else if (w >= 3 && i % 3 === 1) out.push(2);
    else out.push(1);
  }
  if (w === waves) out.push(4);
  return out;
}

/**
 * How many times a creep's health it has: growing faster each wave, and by
 * 110% for each player past the first (each earns from every creep, so a
 * bigger team builds more).
 */
const toughness = (w: number, players: number) =>
  (1 + 0.6 * (w - 1) + 0.1 * (w - 1) * (w - 1)) * (1 + 1.1 * (players - 1));

function act(world: World, seat: number, input: Input) {
  const map = MAPS[world.map];
  const cell = input.cell;
  if (cell < 0 || cell >= GRID * GRID || map.path.has(cell)) return;
  const at = world.towers.findIndex((t) => t.cell === cell);
  const tower = world.towers[at];
  const coins = world.coins[seat] ?? 0;
  if (input.act >= 1 && input.act <= 3 && !tower) {
    const kind = input.act as TowerKind;
    if (coins < TOWERS[kind].cost) return;
    world.coins[seat] = coins - TOWERS[kind].cost;
    world.towers.push({ cell, kind, level: 1, owner: seat, wait: 0 });
    world.sound = "build";
  } else if (input.act === 4 && tower?.owner === seat && tower.level < MAX_LEVEL) {
    const cost = upgradeCost(tower.kind, tower.level);
    if (coins < cost) return;
    world.coins[seat] = coins - cost;
    tower.level++;
    world.sound = "build";
  } else if (input.act === 5 && tower?.owner === seat) {
    world.coins[seat] = coins + refundOf(tower.kind, tower.level);
    world.towers.splice(at, 1);
    world.sound = "sell";
  }
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  teamOf: () => 0,

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const { map, waves } = configFrom(config);
    const rng = Rng.fromSeed(`${seed}:tower-defense`);
    return {
      map,
      waves,
      players: seats.length,
      tick: 0,
      rng: rng.state,
      lives: LIVES,
      coins: seats.map(() => START_COINS),
      acted: seats.map(() => 0),
      towers: [],
      creeps: [],
      nextId: 1,
      wave: 0,
      queue: [],
      timer: FIRST_BREAK,
      resting: true,
      shots: [],
      stopped: 0,
      done: false,
      won: false,
      sound: null,
    };
  },

  step(world, inputs) {
    if (world.done) return;
    world.tick++;
    world.sound = null;
    world.shots = [];
    const map = MAPS[world.map];
    inputs.forEach((input, seat) => {
      if (!input || input.n === world.acted[seat]) return;
      world.acted[seat] = input.n;
      act(world, seat, input);
    });
    // Waves: a break, then the creeps come out one by one.
    world.timer--;
    if (world.resting && world.timer <= 0) {
      world.resting = false;
      world.wave++;
      world.queue = waveOf(world.wave, world.players, world.waves);
      world.timer = 0;
      world.sound ??= "wave";
    }
    if (world.queue.length > 0 && world.timer <= 0) {
      const kind = world.queue.shift() ?? 1;
      const hp = CREEPS[kind].hp * toughness(world.wave, world.players);
      world.creeps.push({ id: world.nextId, kind, s: 0, hp, max: hp, slow: 0 });
      world.nextId = (world.nextId % 9999) + 1;
      // Runners come close together, brutes further apart.
      world.timer = kind === 2 ? 9 : kind === 3 ? 27 : kind === 4 ? 30 : 18;
    }
    // Creeps walk; those through cost lives.
    world.creeps = world.creeps.filter((creep) => {
      const speed = CREEPS[creep.kind].speed * (creep.slow > 0 ? 0.5 : 1);
      if (creep.slow > 0) creep.slow--;
      creep.s += speed * DT;
      if (creep.s < map.total) return true;
      world.lives = Math.max(0, world.lives - CREEPS[creep.kind].harm);
      world.sound ??= "leak";
      return false;
    });
    // Towers fire at the creep furthest along within range.
    const spots = world.creeps.map((c) => pointAt(map, c.s));
    for (const tower of world.towers) {
      if (tower.wait > 0) {
        tower.wait--;
        continue;
      }
      const tx = (tower.cell % GRID) * CELL + CELL / 2;
      const ty = Math.floor(tower.cell / GRID) * CELL + CELL / 2;
      const range = rangeOf(tower.kind, tower.level);
      let target = -1;
      world.creeps.forEach((creep, i) => {
        const p = spots[i];
        if (!p || creep.hp <= 0) return;
        const d2 = (p.x - tx) * (p.x - tx) + (p.y - ty) * (p.y - ty);
        if (d2 > range * range) return;
        if (target < 0 || creep.s > (world.creeps[target]?.s ?? 0)) target = i;
      });
      const hit = spots[target];
      if (!hit) continue;
      const stats = TOWERS[tower.kind];
      const damage = damageOf(tower.kind, tower.level);
      tower.wait = stats.every;
      world.shots.push({ from: tower.cell, x: round2(hit.x), y: round2(hit.y) });
      if (tower.kind === 2) {
        world.creeps.forEach((creep, i) => {
          const p = spots[i];
          if (!p) return;
          const d2 = (p.x - hit.x) * (p.x - hit.x) + (p.y - hit.y) * (p.y - hit.y);
          if (d2 <= stats.splash * stats.splash) creep.hp -= damage;
        });
        world.sound ??= "boom";
      } else if (tower.kind === 3) {
        // Frost: every creep in range slowed, and a little hurt.
        world.creeps.forEach((creep, i) => {
          const p = spots[i];
          if (!p) return;
          const d2 = (p.x - tx) * (p.x - tx) + (p.y - ty) * (p.y - ty);
          if (d2 > range * range) return;
          creep.slow = stats.chill;
          creep.hp -= damage;
        });
      } else {
        const creep = world.creeps[target];
        if (creep) creep.hp -= damage;
        world.sound ??= "shot";
      }
    }
    // Creeps stopped pay every player.
    world.creeps = world.creeps.filter((creep) => {
      if (creep.hp > 0) return true;
      world.stopped++;
      world.coins = world.coins.map((c) => c + CREEPS[creep.kind].bounty);
      return false;
    });
    if (world.lives <= 0) {
      world.done = true;
      world.won = false;
      return;
    }
    if (!world.resting && world.queue.length === 0 && world.creeps.length === 0) {
      if (world.wave >= world.waves) {
        world.done = true;
        world.won = true;
        return;
      }
      // A wave cleared: a bonus for everyone, and a break.
      if (world.wave > 0) world.coins = world.coins.map((c) => c + 10 + world.wave);
      world.timer = BREAK;
      world.resting = true;
    }
  },

  over: (world) => world.done,

  // Together: everyone first when the waves are cleared, everyone second when the lives run out.
  placings: (world) => world.coins.map(() => (world.won ? 1 : 2)),

  snapshot(world) {
    const map = MAPS[world.map];
    return {
      l: world.lives,
      v: world.wave,
      w: world.waves,
      c: [...world.coins],
      n: world.resting && !world.done ? Math.max(0, Math.ceil(world.timer / TICKS_PER_SECOND)) : 0,
      t: world.towers.map((t) => [t.cell, t.kind, t.level, t.owner]),
      e: world.creeps.map((c) => {
        const p = pointAt(map, c.s);
        return [
          c.id,
          round2(p.x),
          round2(p.y),
          c.kind,
          Math.max(1, Math.round((100 * c.hp) / c.max)),
          c.slow > 0 ? 1 : 0,
        ];
      }),
      f: world.shots.map((s) => [s.from, s.x, s.y]),
      h: ["build", "sell", "shot", "boom", "leak", "wave"].indexOf(world.sound ?? "") + 1,
      d: !world.done ? 0 : world.won ? 1 : 2,
    };
  },

  // Three bytes: the cell, the action and the action count.
  inputCodec: {
    encode: (input) => new Uint8Array([input.cell & 255, input.act & 255, input.n & 255]),
    decode(bytes) {
      if (bytes.length !== 3) return null;
      const [cell = 0, a = 0, n = 0] = bytes;
      if (cell >= GRID * GRID || a > 5) return null;
      return { cell, act: a, n };
    },
  },
};

/** How much of the path a tower of this kind at this cell would reach: path points every 2.5 units within its range. */
export function coverage(map: MapShape, cell: number, kind: TowerKind): number {
  const tx = (cell % GRID) * CELL + CELL / 2;
  const ty = Math.floor(cell / GRID) * CELL + CELL / 2;
  const r = rangeOf(kind, 1);
  let n = 0;
  for (let s = 0; s <= map.total; s += 2.5) {
    const p = pointAt(map, s);
    if ((p.x - tx) * (p.x - tx) + (p.y - ty) * (p.y - ty) <= r * r) n++;
  }
  return n;
}

const COVER: Record<MapId, Record<TowerKind, number[]>> = {
  meadow: { 1: [], 2: [], 3: [] },
  canyon: { 1: [], 2: [], 3: [] },
};
for (const id of MAP_IDS) {
  for (const kind of [1, 2, 3] as const) {
    COVER[id][kind] = Array.from({ length: GRID * GRID }, (_, cell) =>
      MAPS[id].path.has(cell) ? 0 : coverage(MAPS[id], cell, kind),
    );
  }
}

/** The towers a bot builds, in turn. */
const PLAN: readonly TowerKind[] = [1, 1, 2, 3, 1, 2, 1, 3, 2, 1];

/**
 * A bot teammate (SPEC §9.5): it builds the next tower of its plan where it
 * reaches most of the path, once it has the coins, and the better it is,
 * the more it upgrades the towers it has. Weaker bots think less often and
 * choose among fewer cells (an easy one takes any cell that reaches the
 * path), and the easy one never upgrades.
 */
const builder = (
  thinkEvery: number,
  choices: number,
  upgrades: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const n = world.acted[seat] ?? 0;
    const idle = { cell: 0, act: 0, n };
    if (world.done) return idle;
    const coins = world.coins[seat] ?? 0;
    const mine = world.towers.filter((t) => t.owner === seat);
    const taken = new Set(world.towers.map((t) => t.cell));
    const kind = PLAN[mine.length % PLAN.length] ?? 1;
    const cover = COVER[world.map][kind];
    const free = cover.flatMap((c, cell) => (c > 0 && !taken.has(cell) ? [cell] : []));
    // Upgrade the tower that reaches most, now and then, and whenever there's no room left.
    if (mine.length > 0 && (free.length === 0 || (mine.length >= 3 && rng.next() < upgrades))) {
      let best: Tower | null = null;
      for (const t of mine) {
        if (t.level >= MAX_LEVEL) continue;
        if (
          !best ||
          (COVER[world.map][t.kind][t.cell] ?? 0) > (COVER[world.map][best.kind][best.cell] ?? 0)
        )
          best = t;
      }
      if (best && coins >= upgradeCost(best.kind, best.level)) {
        return { cell: best.cell, act: 4, n: (n + 1) & 255 };
      }
      if (best) return idle;
    }
    if (coins < TOWERS[kind].cost || free.length === 0) return idle;
    // Some cells by chance (all of them for the best bot), and the one reaching most.
    let cell = -1;
    for (let i = 0; i < Math.min(choices, free.length); i++) {
      const pick =
        choices >= free.length ? (free[i] ?? 0) : (free[Math.floor(rng.next() * free.length)] ?? 0);
      if (cell < 0 || (cover[pick] ?? 0) > (cover[cell] ?? 0)) cell = pick;
    }
    return { cell, act: kind, n: (n + 1) & 255 };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: builder(90, 1, 0),
  medium: builder(30, 8, 0.3),
  hard: builder(15, 100, 0.5),
};
