// Blast Arena rules (SPEC §20.4 #40): a grid of walls and crates, 2 to 4
// players in its corners. Drop a bomb: after a moment it bursts in a cross,
// as far as its fire reaches, stopped by walls; it breaks the first crate in
// each direction and sets off other bombs it reaches. A player caught in the
// fire is out; the last one standing wins (or, after three minutes, those
// still standing share first). Broken crates sometimes leave a power-up: one
// more bomb at a time, a longer fire, or faster feet. A real-time match
// (Phase 14), each for themselves, against bots, two on one device or
// online. 30 ticks a second, deterministic, so it replays exactly on the
// server, and online the arena server runs it.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const COLS = 13;
export const ROWS = 11;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
/** Tiles: empty, a wall that never breaks, a crate. */
export const EMPTY = 0;
export const WALL = 1;
export const CRATE = 2;
/** Cells a second, and how much each speed power-up adds (up to three). */
const SPEED = 3.4;
const SPEED_UP = 0.6;
/** A bomb's fuse and its fire's life, in ticks. */
export const FUSE = 75;
export const FLAME = 15;
const DROP_CHANCE = 0.32;
const MATCH_TICKS = 3 * 60 * TICKS_PER_SECOND;
const MAX_TICKS = MATCH_TICKS + 10;

export type Power = "bomb" | "fire" | "speed";
const POWERS: readonly Power[] = ["bomb", "fire", "speed"];

/** Where a player wants to go (a cell) or keys (0 none, 1 up, 2 right, 3 down, 4 left), and the bomb count (each press adds one). */
export interface Input {
  target: { x: number; y: number } | null;
  dir: number;
  bomb: number;
}

export interface Player {
  x: number;
  y: number;
  /** Bombs at a time, fire reach, speed power-ups. */
  bombs: number;
  fire: number;
  speed: number;
  /** The last bomb press handled. */
  pressed: number;
  out: boolean;
  /** The tick the player went out (−1 still in). */
  outAt: number;
}

export interface Bomb {
  x: number;
  y: number;
  fuse: number;
  fire: number;
  owner: number;
}

export interface World {
  tick: number;
  rng: RngState;
  /** Row-major tiles. */
  tiles: number[];
  /** Power-ups lying on cells (row-major, −1 none, else an index into POWERS). */
  items: number[];
  /** Ticks of fire left on each cell. */
  flames: number[];
  bombs: Bomb[];
  players: Player[];
  hit: "drop" | "boom" | "power" | "out" | null;
}

export interface Snapshot {
  /** Tiles (a digit each); items (−1 as "-", else 0–2); cells on fire (a digit each, 1 burning); bombs [x, y, fuse]; players [x, y, out, bombs, fire, speed]; seconds left; this tick's sound (1 drop, 2 boom, 3 power, 4 out). */
  g: string;
  i: string;
  f: string;
  b: [number, number, number][];
  p: [number, number, number, number, number, number][];
  t: number;
  h: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const at = (x: number, y: number) => y * COLS + x;
/** The four ways: up, right, down, left. */
export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** The corners players start in (cell centres). */
export function cornerOf(seat: number): { x: number; y: number } {
  const corners = [
    [1, 1],
    [COLS - 2, ROWS - 2],
    [COLS - 2, 1],
    [1, ROWS - 2],
  ] as const;
  const [x, y] = corners[seat % 4] ?? [1, 1];
  return { x: x + 0.5, y: y + 0.5 };
}

/** The board: walls round the edge and on every other cell inside, crates on most of the rest (none near the corners). */
export function makeTiles(rng: Rng): number[] {
  const tiles: number[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const edge = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      const pillar = x % 2 === 0 && y % 2 === 0;
      const nearCorner = (dx: number, dy: number) => dx + dy <= 2;
      const safe =
        nearCorner(x - 1, y - 1) ||
        nearCorner(COLS - 2 - x, ROWS - 2 - y) ||
        nearCorner(COLS - 2 - x, y - 1) ||
        nearCorner(x - 1, ROWS - 2 - y);
      tiles.push(edge || pillar ? WALL : !safe && rng.next() < 0.7 ? CRATE : EMPTY);
    }
  }
  return tiles;
}

const cellOf = (p: { x: number; y: number }) => ({ x: Math.floor(p.x), y: Math.floor(p.y) });

/** Whether a cell can be walked into: empty, and no bomb (unless the walker is on it). */
function open(world: World, x: number, y: number, from: { x: number; y: number }): boolean {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  if (world.tiles[at(x, y)] !== EMPTY) return false;
  const bomb = world.bombs.some((b) => b.x === x && b.y === y);
  return !bomb || (from.x === x && from.y === y);
}

/** The way a player at `p` should step to head for `target`: along the longer axis if it's open, else the other. */
export function wayTo(
  world: World,
  p: { x: number; y: number },
  target: { x: number; y: number },
): number {
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  if (Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4) return 0;
  const cell = cellOf(p);
  const horizontal = dx > 0 ? 2 : 4;
  const vertical = dy > 0 ? 3 : 1;
  const first = Math.abs(dx) >= Math.abs(dy) ? horizontal : vertical;
  const second = first === horizontal ? vertical : horizontal;
  const ok = (dir: number) => {
    const [ddx, ddy] = DIRS[dir - 1] ?? [0, 0];
    return open(world, cell.x + ddx, cell.y + ddy, cell);
  };
  const secondNeeded = first === horizontal ? Math.abs(dy) >= 0.4 : Math.abs(dx) >= 0.4;
  if (ok(first) || !secondNeeded) return first;
  return ok(second) ? second : first;
}

/** One tick of walking: along the grid, turning only at cell centres. */
function walk(world: World, p: Player, dir: number) {
  if (dir === 0) return;
  const [dx, dy] = DIRS[dir - 1] ?? [0, 0];
  let step = (SPEED + p.speed * SPEED_UP) * DT;
  const cell = cellOf(p);
  const cx = cell.x + 0.5;
  const cy = cell.y + 0.5;
  // Off centre on the other axis: slide to the centre first (corners round off).
  if (dx !== 0 && Math.abs(p.y - cy) > 0.001) {
    const move = Math.min(step, Math.abs(p.y - cy));
    p.y += p.y < cy ? move : -move;
    step -= move;
  } else if (dy !== 0 && Math.abs(p.x - cx) > 0.001) {
    const move = Math.min(step, Math.abs(p.x - cx));
    p.x += p.x < cx ? move : -move;
    step -= move;
  }
  if (step <= 0) return;
  // Forward: up to the centre of this cell freely, beyond it only into an open cell.
  const ahead = open(world, cell.x + dx, cell.y + dy, cell);
  if (dx !== 0) {
    const limit = ahead ? Infinity : Math.max(0, (cx - p.x) * dx);
    p.x += dx * Math.min(step, limit);
  } else {
    const limit = ahead ? Infinity : Math.max(0, (cy - p.y) * dy);
    p.y += dy * Math.min(step, limit);
  }
}

/** A bomb bursts: fire in a cross, crates broken, other bombs set off at once. */
function burst(world: World, bomb: Bomb, rng: Rng) {
  world.bombs = world.bombs.filter((b) => b !== bomb);
  const burn = (x: number, y: number) => {
    world.flames[at(x, y)] = FLAME;
    world.items[at(x, y)] = -1;
    const chained = world.bombs.find((b) => b.x === x && b.y === y);
    if (chained) burst(world, chained, rng);
  };
  burn(bomb.x, bomb.y);
  for (const [dx, dy] of DIRS) {
    for (let r = 1; r <= bomb.fire; r++) {
      const x = bomb.x + dx * r;
      const y = bomb.y + dy * r;
      const tile = world.tiles[at(x, y)];
      if (tile === WALL || tile === undefined) break;
      if (tile === CRATE) {
        world.tiles[at(x, y)] = EMPTY;
        world.flames[at(x, y)] = FLAME;
        if (rng.next() < DROP_CHANCE)
          world.items[at(x, y)] = Math.floor(rng.next() * POWERS.length);
        break;
      }
      burn(x, y);
    }
  }
  world.hit = "boom";
}

export const engine: MatchEngine<World, Input, undefined, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,

  createWorld(_config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:blast-arena`);
    const tiles = makeTiles(rng);
    return {
      tick: 0,
      rng: rng.state,
      tiles,
      items: tiles.map(() => -1),
      flames: tiles.map(() => 0),
      bombs: [],
      players: seats.map((_, seat) => ({
        ...cornerOf(seat),
        bombs: 1,
        fire: 2,
        speed: 0,
        pressed: 0,
        out: false,
        outAt: -1,
      })),
      hit: null,
    };
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    const rng = new Rng(world.rng);
    for (let i = 0; i < world.flames.length; i++) {
      const f = world.flames[i] ?? 0;
      if (f > 0) world.flames[i] = f - 1;
    }
    world.players.forEach((p, seat) => {
      if (p.out) return;
      const input = inputs[seat];
      const dir = input?.target ? wayTo(world, p, input.target) : (input?.dir ?? 0);
      walk(world, p, dir);
      // A new bomb press drops one where the player stands, if they have one to spare.
      if (input && input.bomb !== p.pressed) {
        p.pressed = input.bomb;
        const cell = cellOf(p);
        const mine = world.bombs.filter((b) => b.owner === seat).length;
        if (mine < p.bombs && !world.bombs.some((b) => b.x === cell.x && b.y === cell.y)) {
          world.bombs.push({ ...cell, fuse: FUSE, fire: p.fire, owner: seat });
          world.hit ??= "drop";
        }
      }
      // A power-up underfoot.
      const cell = cellOf(p);
      const item = world.items[at(cell.x, cell.y)] ?? -1;
      if (item >= 0) {
        world.items[at(cell.x, cell.y)] = -1;
        const power = POWERS[item];
        if (power === "bomb") p.bombs = Math.min(5, p.bombs + 1);
        else if (power === "fire") p.fire = Math.min(6, p.fire + 1);
        else p.speed = Math.min(3, p.speed + 1);
        world.hit = "power";
      }
    });
    for (const bomb of [...world.bombs]) {
      if (!world.bombs.includes(bomb)) continue;
      bomb.fuse--;
      if (bomb.fuse <= 0) burst(world, bomb, rng);
    }
    // Fire catches whoever stands in it.
    for (const p of world.players) {
      if (p.out) continue;
      const cell = cellOf(p);
      if ((world.flames[at(cell.x, cell.y)] ?? 0) > 0) {
        p.out = true;
        p.outAt = world.tick;
        world.hit = "out";
      }
    }
    world.rng = rng.state;
  },

  over(world) {
    const standing = world.players.filter((p) => !p.out).length;
    return standing <= 1 || world.tick >= MATCH_TICKS;
  },

  // Those still standing share first; the rest by how long they lasted.
  placings: (world) =>
    world.players.map((p) => {
      const lasted = (q: Player) => (q.out ? q.outAt : Infinity);
      return 1 + world.players.filter((q) => lasted(q) > lasted(p)).length;
    }),

  snapshot(world) {
    return {
      g: world.tiles.join(""),
      i: world.items.map((i) => (i < 0 ? "-" : String(i))).join(""),
      f: world.flames.map((f) => (f > 0 ? "1" : "0")).join(""),
      b: world.bombs.map((b) => [b.x, b.y, b.fuse]),
      p: world.players.map((p) => [
        round2(p.x),
        round2(p.y),
        p.out ? 1 : 0,
        p.bombs,
        p.fire,
        p.speed,
      ]),
      t: Math.max(0, Math.ceil((MATCH_TICKS - world.tick) / TICKS_PER_SECOND)),
      h:
        world.hit === "drop"
          ? 1
          : world.hit === "boom"
            ? 2
            : world.hit === "power"
              ? 3
              : world.hit === "out"
                ? 4
                : 0,
    };
  },

  // Four bytes: the keys' way (0–4) plus 5 with a target; the target (tenths of a cell); the bomb count.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dir + (input.target ? 5 : 0),
        input.target ? Math.round(Math.max(0, Math.min(COLS, input.target.x)) * 10) : 0,
        input.target ? Math.round(Math.max(0, Math.min(ROWS, input.target.y)) * 10) : 0,
        input.bomb & 255,
      ]),
    decode(bytes) {
      if (bytes.length !== 4) return null;
      const [a = 99, x = 255, y = 255, n = 0] = bytes;
      if (a > 9 || x > COLS * 10 || y > ROWS * 10) return null;
      return { dir: a % 5, target: a >= 5 ? { x: x / 10, y: y / 10 } : null, bomb: n };
    },
  },
};

/** The cells each bomb's fire will reach, and in how many ticks (chains burst with the first). */
export function dangerMap(world: World, extra?: Bomb): number[] {
  const when = world.tiles.map(() => Infinity);
  const bombs = extra ? [...world.bombs, extra] : world.bombs;
  // A bomb reached by an earlier one's fire bursts with it.
  const fuse = bombs.map((b) => b.fuse);
  let changed = true;
  const reach = (b: Bomb) => {
    const cells = [[b.x, b.y]];
    for (const [dx, dy] of DIRS) {
      for (let r = 1; r <= b.fire; r++) {
        const x = b.x + dx * r;
        const y = b.y + dy * r;
        const tile = world.tiles[at(x, y)];
        if (tile === WALL || tile === undefined) break;
        cells.push([x, y]);
        if (tile === CRATE) break;
      }
    }
    return cells;
  };
  const reaches = bombs.map(reach);
  while (changed) {
    changed = false;
    bombs.forEach((_, i) => {
      for (const [x, y] of reaches[i] ?? []) {
        bombs.forEach((other, j) => {
          if (other.x === x && other.y === y && (fuse[j] ?? 0) > (fuse[i] ?? 0)) {
            fuse[j] = fuse[i] ?? 0;
            changed = true;
          }
        });
      }
    });
  }
  bombs.forEach((_, i) => {
    for (const [x, y] of reaches[i] ?? []) {
      const k = at(x ?? 0, y ?? 0);
      when[k] = Math.min(when[k] ?? Infinity, fuse[i] ?? 0);
    }
  });
  // Fire still burning.
  world.flames.forEach((f, k) => {
    if (f > 0) when[k] = 0;
  });
  return when;
}

/**
 * Cells reachable on foot from `start`, with their distance and first step
 * (breadth first), never through a cell that will be on fire when the walker
 * gets there (`danger`: when each cell's fire comes; `perTick`: cells a tick).
 */
function paths(world: World, start: { x: number; y: number }, danger: number[], perTick: number) {
  const dist = world.tiles.map(() => -1);
  const first = world.tiles.map(() => 0);
  const queue: [number, number][] = [[start.x, start.y]];
  dist[at(start.x, start.y)] = 0;
  while (queue.length) {
    const [x, y] = queue.shift() ?? [0, 0];
    DIRS.forEach(([dx, dy], d) => {
      const nx = x + dx;
      const ny = y + dy;
      const k = at(nx, ny);
      if ((dist[k] ?? 0) >= 0 || !open(world, nx, ny, start)) return;
      // On fire while passing: from a little before arriving until a little after leaving.
      const arrive = ((dist[at(x, y)] ?? 0) + 1) / perTick;
      const fire = danger[k] ?? Infinity;
      if (fire !== Infinity && fire < arrive + 1 / perTick + 3 && fire + FLAME > arrive - 3) return;
      dist[k] = (dist[at(x, y)] ?? 0) + 1;
      first[k] = x === start.x && y === start.y ? d + 1 : (first[at(x, y)] ?? 0);
      queue.push([nx, ny]);
    });
  }
  return { dist, first };
}

/**
 * A bot (SPEC §9.5). Standing where a bomb's fire will reach, it runs for
 * the nearest cell no fire will reach (in time). Otherwise, next to a crate
 * or with a rival in line within its fire, it drops a bomb, if it can then
 * still get clear; and it heads for the nearest power-up, crate or rival.
 * Weaker bots react later and sometimes don't look before dropping.
 */
const player = (thinkEvery: number, careless: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const me = world.players[seat];
    const idle = { target: null, dir: 0, bomb: me?.pressed ?? 0 };
    if (!me || me.out) return idle;
    const here = cellOf(me);
    const steps = (SPEED + me.speed * SPEED_UP) / TICKS_PER_SECOND;
    const danger = dangerMap(world);
    const { dist, first } = paths(world, here, danger, steps);
    // Towards cell k by the path: the centre of the next cell on the way.
    const toward = (k: number) => {
      const [dx, dy] = DIRS[(first[k] ?? 1) - 1] ?? [0, 0];
      return { x: here.x + dx + 0.5, y: here.y + dy + 0.5 };
    };
    // Safe cells: no fire will reach them before (or while) we'd be there.
    const safeFrom = (danger: number[]) => {
      let best = -1;
      dist.forEach((d, k) => {
        if (d < 0) return;
        if ((danger[k] ?? Infinity) !== Infinity) return;
        if (best < 0 || d < (dist[best] ?? 0)) best = k;
      });
      return best;
    };
    const hereDanger = danger[at(here.x, here.y)] ?? Infinity;
    if (hereDanger !== Infinity) {
      const safe = safeFrom(danger);
      return safe >= 0 ? { ...idle, target: toward(safe) } : idle;
    }
    // Drop a bomb by a crate or a rival in line, if a way out stays open.
    const nearCrate = DIRS.some(([dx, dy]) => world.tiles[at(here.x + dx, here.y + dy)] === CRATE);
    const rivalInLine = world.players.some((q, i) => {
      if (i === seat || q.out) return false;
      const c = cellOf(q);
      return (
        (c.x === here.x && Math.abs(c.y - here.y) <= me.fire) ||
        (c.y === here.y && Math.abs(c.x - here.x) <= me.fire)
      );
    });
    const mine = world.bombs.filter((b) => b.owner === seat).length;
    if (
      (nearCrate || rivalInLine) &&
      mine < me.bombs &&
      !world.bombs.some((b) => b.x === here.x && b.y === here.y)
    ) {
      const withBomb = dangerMap(world, { ...here, fuse: FUSE, fire: me.fire, owner: seat });
      const after = paths(world, here, withBomb, steps);
      let way = -1;
      after.dist.forEach((d, k) => {
        if (d < 0 || (withBomb[k] ?? Infinity) !== Infinity) return;
        if (way < 0 || d < (after.dist[way] ?? 0)) way = k;
      });
      const time = way >= 0 ? (after.dist[way] ?? 0) / steps : Infinity;
      if ((way >= 0 && time < FUSE * 0.7) || rng.next() < careless) {
        const [dx, dy] = DIRS[(after.first[way] ?? 1) - 1] ?? [0, 0];
        return {
          target: way >= 0 ? { x: here.x + dx + 0.5, y: here.y + dy + 0.5 } : null,
          dir: 0,
          bomb: (me.pressed + 1) & 255,
        };
      }
    }
    // Head for a power-up, else next to a crate, else a rival; never into fire's way.
    let goal = -1;
    let goalScore = Infinity;
    dist.forEach((d, k) => {
      if (d <= 0 || (danger[k] ?? Infinity) !== Infinity) return;
      const x = k % COLS;
      const y = Math.floor(k / COLS);
      let score = Infinity;
      if ((world.items[k] ?? -1) >= 0) score = d - 6;
      else if (DIRS.some(([dx, dy]) => world.tiles[at(x + dx, y + dy)] === CRATE)) score = d;
      else if (
        world.players.some((q, i) => i !== seat && !q.out && cellOf(q).x === x && cellOf(q).y === y)
      )
        score = d + 2;
      if (score < goalScore) {
        goalScore = score;
        goal = k;
      }
    });
    if (goal < 0) {
      // No crates left: by safe paths, to the reachable cell nearest a rival.
      const rival = world.players.find((q, i) => i !== seat && !q.out);
      if (!rival) return idle;
      const rc = cellOf(rival);
      let near = -1;
      let nearBy = Infinity;
      dist.forEach((d, k) => {
        if (d <= 0 || (danger[k] ?? Infinity) !== Infinity) return;
        const by = Math.abs((k % COLS) - rc.x) + Math.abs(Math.floor(k / COLS) - rc.y);
        if (by < nearBy) {
          nearBy = by;
          near = k;
        }
      });
      return near >= 0 ? { ...idle, target: toward(near) } : idle;
    }
    return { ...idle, target: toward(goal) };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 0.15),
  medium: player(6, 0.05),
  hard: player(3, 0),
};
