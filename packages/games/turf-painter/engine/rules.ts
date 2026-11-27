// Turf Painter rules (SPEC §20.4 #43), stepped 30 times a second by the arena
// (ArenaHost); players move a square every third tick (every second one
// while sprinting). Deterministic:
// randomness only from the world's RngState, and the players in id order.
import { Rng, seedRng, type ArenaJoiner, type GameResult } from "@kefche/game-sdk";

import {
  CAPACITY,
  DX,
  DY,
  GRID,
  MOVE_EVERY,
  SPRINT_EVERY,
  CHARGE_MAX,
  START_SIZE,
  TICKS_PER_SECOND,
  VIEW_SIZE,
  at,
  opposite,
  viewCorner,
  type Direction,
  type Knockout,
  type Player,
  type World,
} from "./world";

export interface Input {
  dir: Direction;
  sprint: boolean;
}

/** What happened in a tick (sounds, the solo arena's result, the server's records). */
export interface Event {
  type: "knockout";
  victim: number;
  by: number | null;
  land: number;
}

export interface SnapshotHead {
  id: number;
  x: number;
  y: number;
  dir: Direction;
  sprinting: boolean;
}

export interface SnapshotTrail {
  id: number;
  /** Squares in the view, as (y − y0) × VIEW_SIZE + (x − x0), in the order painted. */
  cells: number[];
}

export interface SnapshotName {
  id: number;
  name: string;
  look: number;
  bot: boolean;
}

/** What one player sees, as the snapshot codec carries it. */
export interface Snapshot {
  self: {
    alive: boolean;
    land: number;
    best: number;
    kills: number;
    /** 1 for the player with the most land; 0 while out of play. */
    rank: number;
    of: number;
    /** Who stopped them (0: the edge or their own trail, or still in play). */
    by: number;
    /** Sprint charge, 0 to 100. */
    charge: number;
    x: number;
    y: number;
  };
  /** The view's corner (VIEW_SIZE squares each way from it). */
  x0: number;
  y0: number;
  /** Each row of the view as runs: owner, length, owner, length, … */
  rows: number[][];
  trails: SnapshotTrail[];
  heads: SnapshotHead[];
  /** The 10 players with the most land. */
  board: { id: number; land: number }[];
  /** Knockouts since the last snapshot. */
  feed: { victim: number; by: number }[];
  names: SnapshotName[];
}

export function createWorld(seed: string): World {
  return {
    rng: seedRng(seed),
    tick: 0,
    players: new Map(),
    nextPlayer: 1,
    ground: Array.from({ length: GRID * GRID }, () => 0),
    trails: Array.from({ length: GRID * GRID }, () => 0),
    knockouts: [],
  };
}

export function join(world: World, joiner: ArenaJoiner): number | null {
  if (world.players.size >= CAPACITY) return null;
  const id = world.nextPlayer++;
  const player: Player = {
    id,
    name: joiner.name,
    look: joiner.look,
    bot: joiner.bot !== null,
    alive: false,
    x: 0,
    y: 0,
    dir: 0,
    want: 0,
    sprint: false,
    sprinting: false,
    charge: CHARGE_MAX,
    wait: MOVE_EVERY,
    trail: [],
    land: 0,
    best: 0,
    kills: 0,
    bornTick: world.tick,
    by: null,
    lastLife: null,
  };
  world.players.set(id, player);
  spawn(world, player);
  return id;
}

export function leave(world: World, id: number): void {
  const player = world.players.get(id);
  if (player?.alive) clear(world, player);
  world.players.delete(id);
}

export function respawn(world: World, id: number): boolean {
  const player = world.players.get(id);
  if (!player || player.alive) return false;
  spawn(world, player);
  return true;
}

export const alive = (world: World, id: number): boolean => world.players.get(id)?.alive === true;

export function step(world: World, inputs: ReadonlyMap<number, Input>): Event[] {
  world.tick++;
  const moving: Player[] = [];
  for (const player of world.players.values()) {
    if (!player.alive) continue;
    const input = inputs.get(player.id);
    if (input) {
      player.want = input.dir;
      player.sprint = input.sprint;
    }
    player.sprinting = player.sprint && player.charge >= 3;
    player.charge = player.sprinting ? player.charge - 3 : Math.min(CHARGE_MAX, player.charge + 1);
    player.wait--;
    if (player.wait <= 0) {
      player.wait = player.sprinting ? SPRINT_EVERY : MOVE_EVERY;
      moving.push(player);
    }
  }
  const events: Event[] = [];
  if (moving.length > 0) {
    const out = new Map<Player, Player | null>();
    const all = [...world.players.values()].filter((p) => p.alive);
    for (const p of moving) {
      if (p.want !== opposite(p.dir) || p.trail.length === 0) p.dir = p.want;
      // Back the way it came only on its own ground (where there's no trail to hit).
      const x = p.x + DX[p.dir];
      const y = p.y + DY[p.dir];
      if (x < 0 || y < 0 || x >= GRID || y >= GRID) {
        out.set(p, null);
        continue;
      }
      p.x = x;
      p.y = y;
    }
    for (const p of moving) {
      if (out.has(p)) continue;
      const c = at(p.x, p.y);
      const painter = world.trails[c] ?? 0;
      if (painter === p.id) out.set(p, null);
      else if (painter !== 0) {
        const victim = world.players.get(painter);
        if (victim?.alive && !out.has(victim)) out.set(victim, p);
      }
      // Heads meeting: whoever is off their own ground is out, by the other
      // (on one's own ground, a head is safe).
      for (const q of all) {
        if (q === p || out.has(q) || out.has(p)) continue;
        if (q.x !== p.x || q.y !== p.y) continue;
        const owner = world.ground[c] ?? 0;
        if (owner !== p.id) out.set(p, q);
        if (owner !== q.id) out.set(q, p);
      }
    }
    for (const [victim, by] of out) {
      events.push({ type: "knockout", victim: victim.id, by: by?.id ?? null, land: victim.best });
      knockOut(world, victim, by);
    }
    for (const p of moving) {
      if (!p.alive) continue;
      const c = at(p.x, p.y);
      if (world.ground[c] === p.id) {
        if (p.trail.length > 0) capture(world, p);
      } else {
        world.trails[c] = p.id;
        p.trail.push(c);
      }
    }
  }
  world.knockouts = world.knockouts.filter((k) => k.tick > world.tick - TICKS_PER_SECOND);
  return events;
}

/** The trail becomes the player's ground, and so does everything it closes in. */
function capture(world: World, p: Player): void {
  const take = (c: number) => {
    const owner = world.ground[c] ?? 0;
    if (owner === p.id) return;
    const before = world.players.get(owner);
    if (before) before.land--;
    world.ground[c] = p.id;
    p.land++;
  };
  for (const c of p.trail) {
    take(c);
    if (world.trails[c] === p.id) world.trails[c] = 0;
  }
  p.trail = [];
  // Within the player's ground's box (one square wider), everything not
  // reachable from the box's edge without crossing their ground is closed in.
  let x0 = GRID;
  let y0 = GRID;
  let x1 = -1;
  let y1 = -1;
  for (let c = 0; c < GRID * GRID; c++) {
    if (world.ground[c] !== p.id) continue;
    const x = c % GRID;
    const y = Math.floor(c / GRID);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  x0 = Math.max(0, x0 - 1);
  y0 = Math.max(0, y0 - 1);
  x1 = Math.min(GRID - 1, x1 + 1);
  y1 = Math.min(GRID - 1, y1 + 1);
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const outside = new Uint8Array(w * h);
  const queue: number[] = [];
  const visit = (x: number, y: number) => {
    const i = (y - y0) * w + (x - x0);
    if (outside[i] || world.ground[at(x, y)] === p.id) return;
    outside[i] = 1;
    queue.push(x, y);
  };
  for (let x = x0; x <= x1; x++) {
    visit(x, y0);
    visit(x, y1);
  }
  for (let y = y0; y <= y1; y++) {
    visit(x0, y);
    visit(x1, y);
  }
  for (let q = 0; q < queue.length; q += 2) {
    const x = queue[q] ?? 0;
    const y = queue[q + 1] ?? 0;
    if (x > x0) visit(x - 1, y);
    if (x < x1) visit(x + 1, y);
    if (y > y0) visit(x, y - 1);
    if (y < y1) visit(x, y + 1);
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!outside[(y - y0) * w + (x - x0)]) take(at(x, y));
    }
  }
  p.best = Math.max(p.best, p.land);
}

function clear(world: World, p: Player): void {
  for (let c = 0; c < GRID * GRID; c++) {
    if (world.ground[c] === p.id) world.ground[c] = 0;
  }
  for (const c of p.trail) if (world.trails[c] === p.id) world.trails[c] = 0;
  p.trail = [];
  p.land = 0;
}

function knockOut(world: World, p: Player, by: Player | null): void {
  p.alive = false;
  p.by = by?.id ?? null;
  p.lastLife = lifeResult(world, p);
  if (by) by.kills++;
  world.knockouts.push({ tick: world.tick, victim: p.id, by: by?.id ?? null } satisfies Knockout);
  clear(world, p);
}

function lifeResult(world: World, p: Player): GameResult {
  return {
    score: p.best,
    timeMs: Math.round(((world.tick - p.bornTick) * 1000) / TICKS_PER_SECOND),
    completed: true,
  };
}

/** A player's result: their last life once it's over, or null while it goes on. */
export function result(world: World, id: number): GameResult | null {
  const player = world.players.get(id);
  if (!player) return null;
  return player.alive ? lifeResult(world, player) : player.lastLife;
}

/** New ground at least this far from the edge. */
const SPAWN_MARGIN = 10;
/** A new life waits this long on its ground before it moves (time to see where it is). */
const START_WAIT = 45;

function spawn(world: World, p: Player): void {
  const rng = new Rng(world.rng);
  const half = Math.floor(START_SIZE / 2);
  // A clear spot: the first of a few tries with nobody's ground or trail near.
  let cx = Math.floor(GRID / 2);
  let cy = Math.floor(GRID / 2);
  for (let attempt = 0; attempt < 30; attempt++) {
    const x = rng.int(SPAWN_MARGIN, GRID - 1 - SPAWN_MARGIN);
    const y = rng.int(SPAWN_MARGIN, GRID - 1 - SPAWN_MARGIN);
    let free = true;
    for (let dy = -half - 2; dy <= half + 2 && free; dy++) {
      for (let dx = -half - 2; dx <= half + 2; dx++) {
        const c = at(x + dx, y + dy);
        if ((world.ground[c] ?? 0) !== 0 || (world.trails[c] ?? 0) !== 0) {
          free = false;
          break;
        }
      }
    }
    cx = x;
    cy = y;
    if (free) break;
  }
  world.rng = rng.state;
  // Facing the middle, along the longer way to it.
  const mx = Math.floor(GRID / 2) - cx;
  const my = Math.floor(GRID / 2) - cy;
  const dir: Direction = Math.abs(mx) >= Math.abs(my) ? (mx >= 0 ? 0 : 2) : my >= 0 ? 1 : 3;
  Object.assign(p, {
    alive: true,
    x: cx,
    y: cy,
    dir,
    want: dir,
    sprint: false,
    sprinting: false,
    charge: CHARGE_MAX,
    wait: START_WAIT,
    trail: [],
    land: 0,
    best: 0,
    kills: 0,
    bornTick: world.tick,
    by: null,
  });
  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const c = at(cx + dx, cy + dy);
      const owner = world.ground[c] ?? 0;
      const before = world.players.get(owner);
      if (before && before !== p) before.land--;
      // Another's trail under the new ground is wiped (it was too close).
      const painter = world.trails[c] ?? 0;
      if (painter !== 0) {
        const q = world.players.get(painter);
        if (q) q.trail = q.trail.filter((t) => t !== c);
        world.trails[c] = 0;
      }
      world.ground[c] = p.id;
      p.land++;
    }
  }
  p.best = p.land;
}

/** What participant `id` sees now. */
export function snapshot(world: World, id: number): Snapshot {
  const me = world.players.get(id);
  const ranked = [...world.players.values()]
    .filter((p) => p.alive)
    .sort((a, b) => b.land - a.land || a.id - b.id);
  const cx = me?.alive ? me.x : Math.floor(GRID / 2);
  const cy = me?.alive ? me.y : Math.floor(GRID / 2);
  const x0 = viewCorner(cx);
  const y0 = viewCorner(cy);
  const rows: number[][] = [];
  for (let y = y0; y < y0 + VIEW_SIZE; y++) {
    const runs: number[] = [];
    for (let x = x0; x < x0 + VIEW_SIZE; x++) {
      const owner = world.ground[at(x, y)] ?? 0;
      if (runs.length > 0 && runs[runs.length - 2] === owner) {
        runs[runs.length - 1] = (runs[runs.length - 1] ?? 0) + 1;
      } else runs.push(owner, 1);
    }
    rows.push(runs);
  }
  const inView = (c: number) => {
    const x = c % GRID;
    const y = Math.floor(c / GRID);
    return x >= x0 && x < x0 + VIEW_SIZE && y >= y0 && y < y0 + VIEW_SIZE;
  };
  const trails: SnapshotTrail[] = [];
  const heads: SnapshotHead[] = [];
  for (const p of world.players.values()) {
    if (!p.alive) continue;
    const cells = p.trail
      .filter(inView)
      .map((c) => (Math.floor(c / GRID) - y0) * VIEW_SIZE + ((c % GRID) - x0));
    if (cells.length > 0) trails.push({ id: p.id, cells });
    if (inView(at(p.x, p.y))) {
      heads.push({ id: p.id, x: p.x, y: p.y, dir: p.dir, sprinting: p.sprinting });
    }
  }
  const board = ranked.slice(0, 10).map((p) => ({ id: p.id, land: p.land }));
  const feed = world.knockouts
    .filter((k) => k.tick > world.tick - TICKS_PER_SECOND / 15)
    .map((k) => ({ victim: k.victim, by: k.by ?? 0 }));
  const mentioned = new Set<number>([
    ...rows.flatMap((runs) => runs.filter((_, i) => i % 2 === 0 && runs[i] !== 0)),
    ...trails.map((t) => t.id),
    ...heads.map((h) => h.id),
    ...board.map((b) => b.id),
    ...feed.flatMap((f) => (f.by ? [f.victim, f.by] : [f.victim])),
  ]);
  const names = [...mentioned]
    .map((pid) => world.players.get(pid))
    .filter((p): p is Player => p !== undefined)
    .map((p) => ({ id: p.id, name: p.name, look: p.look, bot: p.bot }))
    .sort((a, b) => a.id - b.id);
  return {
    self: {
      alive: me?.alive === true,
      land: me?.alive ? me.land : 0,
      best: me?.best ?? 0,
      kills: me?.kills ?? 0,
      rank: me?.alive ? ranked.indexOf(me) + 1 : 0,
      of: ranked.length,
      by: me?.by ?? 0,
      charge: me?.alive ? Math.round((me.charge * 100) / CHARGE_MAX) : 0,
      x: cx,
      y: cy,
    },
    x0,
    y0,
    rows,
    trails: trails.sort((a, b) => a.id - b.id),
    heads: heads.sort((a, b) => a.id - b.id),
    board,
    feed,
    names,
  };
}
