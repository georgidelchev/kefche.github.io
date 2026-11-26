// Cell Clash rules (SPEC §20.4 #85), stepped 30 times a second by the arena
// (ArenaHost). Deterministic: randomness only from the world's RngState, and
// trigonometry from det-math, so the same seed, joins and inputs make the
// same world on every engine.
import {
  Rng,
  SpatialGrid,
  detAtan2,
  detCos,
  detSin,
  seedRng,
  type ArenaJoiner,
  type GameResult,
} from "@kefche/game-sdk";

import {
  ARENA_RADIUS,
  CAPACITY,
  CELL_SIZE,
  DECAY_FROM,
  DECAY_PER_TICK,
  EAT_RATIO,
  MAX_CELLS,
  MAX_SPECKS,
  MERGE_TICKS,
  NATURAL_SPECKS,
  SPECK_HUES,
  SPLIT_DRAG,
  SPLIT_MIN_MASS,
  SPLIT_SPEED,
  START_MASS,
  TICKS_PER_SECOND,
  cellRadius,
  cellSpeed,
  massOf,
  quantize,
  speckRadius,
  viewRadius,
  type Cell,
  type Knockout,
  type Player,
  type Speck,
  type World,
} from "./world";

export interface Input {
  /** Where to head, in radians. */
  heading: number;
  /** Split count: each new value splits every cell big enough. */
  split: number;
}

/** What happened in a tick (sounds, the solo arena's result, the server's records). */
export interface Event {
  type: "knockout";
  victim: number;
  by: number | null;
  mass: number;
}

export interface SnapshotCell {
  id: number;
  owner: number;
  x: number;
  y: number;
  mass: number;
}

export interface SnapshotSpeck {
  id: number;
  x: number;
  y: number;
  value: number;
  hue: number;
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
    mass: number;
    best: number;
    kills: number;
    /** 1 for the biggest player in play; 0 while out of play. */
    rank: number;
    /** Players in play. */
    of: number;
    /** Who swallowed them (0: still in play). */
    by: number;
    /** Where the view is centred (their cells' middle). */
    x: number;
    y: number;
  };
  /** Cells in view, by id. */
  cells: SnapshotCell[];
  /** Specks in view, by id. */
  specks: SnapshotSpeck[];
  /** The 10 biggest players in play. */
  board: { id: number; mass: number }[];
  /** Knockouts since the last snapshot. */
  feed: { victim: number; by: number }[];
  /** Names of every player the snapshot mentions, by id. */
  names: SnapshotName[];
}

export function createWorld(seed: string): World {
  const world: World = {
    rng: seedRng(seed),
    tick: 0,
    players: new Map(),
    nextPlayer: 1,
    nextCell: 1,
    specks: new Map(),
    nextSpeck: 1,
    knockouts: [],
    cellGrid: new SpatialGrid(CELL_SIZE),
    speckGrid: new SpatialGrid(CELL_SIZE),
  };
  const rng = new Rng(world.rng);
  let natural = 0;
  while (natural < NATURAL_SPECKS) if (addSpeck(world, rng)) natural++;
  world.rng = rng.state;
  rebuildGrids(world);
  return world;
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
    heading: 0,
    splits: 0,
    cells: [],
    best: START_MASS,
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
  // Leaving isn't a knockout: no feed line (the arena reads the result first).
  world.players.delete(id);
  rebuildGrids(world);
}

export function respawn(world: World, id: number): boolean {
  const player = world.players.get(id);
  if (!player || player.alive) return false;
  spawn(world, player);
  return true;
}

export const alive = (world: World, id: number): boolean => world.players.get(id)?.alive === true;

export function step(world: World, inputs: ReadonlyMap<number, Input>): Event[] {
  const rng = new Rng(world.rng);
  world.tick++;
  for (const player of world.players.values()) {
    if (!player.alive) continue;
    const input = inputs.get(player.id);
    if (input) {
      player.heading = input.heading;
      if (input.split !== player.splits) {
        player.splits = input.split;
        split(world, player);
      }
    }
    move(world, player);
  }
  rebuildGrids(world);
  eatSpecks(world);
  const events = eatCells(world);
  // Scattered specks grow back, a few a tick.
  for (let i = 0; i < 3 && world.specks.size < NATURAL_SPECKS; i++) addSpeck(world, rng);
  world.knockouts = world.knockouts.filter((k) => k.tick > world.tick - TICKS_PER_SECOND);
  world.rng = rng.state;
  return events;
}

/** Each cell big enough splits in two, the new half shooting ahead. */
function split(world: World, player: Player): void {
  const fx = detCos(player.heading);
  const fy = detSin(player.heading);
  const born: Cell[] = [];
  for (const cell of player.cells) {
    if (player.cells.length + born.length >= MAX_CELLS) break;
    if (cell.mass < SPLIT_MIN_MASS) continue;
    const half = cell.mass / 2;
    cell.mass = half;
    const r = cellRadius(half);
    const merge = world.tick + MERGE_TICKS + Math.floor(half / 4);
    cell.mergeAt = merge;
    born.push({
      id: world.nextCell++,
      x: quantize(cell.x + fx * r),
      y: quantize(cell.y + fy * r),
      mass: half,
      vx: fx * SPLIT_SPEED,
      vy: fy * SPLIT_SPEED,
      mergeAt: merge,
    });
  }
  player.cells.push(...born);
}

function move(world: World, player: Player): void {
  const fx = detCos(player.heading);
  const fy = detSin(player.heading);
  // The middle of the player's cells, by mass: split cells drift back together.
  const total = massOf(player);
  let mx = 0;
  let my = 0;
  for (const cell of player.cells) {
    mx += cell.x * cell.mass;
    my += cell.y * cell.mass;
  }
  mx /= total || 1;
  my /= total || 1;
  for (const cell of player.cells) {
    const speed = cellSpeed(cell.mass);
    let dx = fx * speed + cell.vx;
    let dy = fy * speed + cell.vy;
    if (player.cells.length > 1) {
      const px = mx - cell.x;
      const py = my - cell.y;
      const d = Math.sqrt(px * px + py * py);
      if (d > 1) {
        dx += (px / d) * speed * 0.3;
        dy += (py / d) * speed * 0.3;
      }
    }
    cell.vx *= SPLIT_DRAG;
    cell.vy *= SPLIT_DRAG;
    if (Math.abs(cell.vx) < 0.05) cell.vx = 0;
    if (Math.abs(cell.vy) < 0.05) cell.vy = 0;
    // Big cells slowly lose mass.
    if (cell.mass > DECAY_FROM) cell.mass -= cell.mass * DECAY_PER_TICK;
    place(cell, cell.x + dx, cell.y + dy);
  }
  // A player's cells keep apart until they can merge; then they merge.
  for (let i = 0; i < player.cells.length; i++) {
    for (let j = i + 1; j < player.cells.length; j++) {
      const a = player.cells[i];
      const b = player.cells[j];
      if (!a || !b || a.mass <= 0 || b.mass <= 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const ra = cellRadius(a.mass);
      const rb = cellRadius(b.mass);
      const ready = world.tick >= a.mergeAt && world.tick >= b.mergeAt;
      if (ready) {
        if (d < Math.max(ra, rb) * 0.6) {
          const [big, small] = a.mass >= b.mass ? [a, b] : [b, a];
          big.mass += small.mass;
          small.mass = 0;
        }
        continue;
      }
      const overlap = ra + rb - d;
      if (overlap <= 0) continue;
      // Pushed apart, the lighter cell further.
      const nx = d > 0 ? dx / d : 1;
      const ny = d > 0 ? dy / d : 0;
      const share = b.mass / (a.mass + b.mass);
      place(a, a.x - nx * overlap * share * 0.5, a.y - ny * overlap * share * 0.5);
      place(b, b.x + nx * overlap * (1 - share) * 0.5, b.y + ny * overlap * (1 - share) * 0.5);
    }
  }
  player.cells = player.cells.filter((c) => c.mass > 0);
}

/** Puts a cell at (x, y), kept inside the arena. */
function place(cell: Cell, x: number, y: number): void {
  const limit = ARENA_RADIUS - cellRadius(cell.mass);
  const d = Math.sqrt(x * x + y * y);
  const scale = d > limit && d > 0 ? Math.max(0, limit) / d : 1;
  cell.x = quantize(x * scale);
  cell.y = quantize(y * scale);
}

function eatSpecks(world: World): void {
  for (const player of world.players.values()) {
    if (!player.alive) continue;
    for (const cell of player.cells) {
      const r = cellRadius(cell.mass);
      const eaten: number[] = [];
      world.speckGrid.forEach(cell.x, cell.y, r + 10, (id, _x, _y, d2) => {
        const speck = world.specks.get(id);
        if (speck && d2 <= (r + speckRadius(speck.value) * 0.5) ** 2) eaten.push(id);
      });
      for (const id of eaten) {
        const speck = world.specks.get(id);
        if (!speck) continue;
        world.specks.delete(id);
        cell.mass += speck.value;
      }
    }
    player.best = Math.max(player.best, Math.round(massOf(player)));
  }
}

/** Cells swallow clearly smaller cells of other players that they mostly cover. */
function eatCells(world: World): Event[] {
  const owners = new Map<number, Player>();
  const cells = new Map<number, Cell>();
  for (const player of world.players.values()) {
    if (!player.alive) continue;
    for (const cell of player.cells) {
      owners.set(cell.id, player);
      cells.set(cell.id, cell);
    }
  }
  const swallowed = new Set<number>();
  // The biggest cells eat first; ties by id.
  const order = [...cells.values()].sort((a, b) => b.mass - a.mass || a.id - b.id);
  for (const eater of order) {
    if (swallowed.has(eater.id)) continue;
    const owner = owners.get(eater.id);
    const r = cellRadius(eater.mass);
    const prey: Cell[] = [];
    world.cellGrid.forEach(eater.x, eater.y, r, (id) => {
      const other = cells.get(id);
      if (!other || swallowed.has(id) || owners.get(id) === owner) return;
      if (eater.mass < other.mass * EAT_RATIO) return;
      const dx = other.x - eater.x;
      const dy = other.y - eater.y;
      const reach = r - cellRadius(other.mass) * 0.35;
      if (dx * dx + dy * dy < reach * reach) prey.push(other);
    });
    prey.sort((a, b) => a.id - b.id);
    for (const other of prey) {
      swallowed.add(other.id);
      eater.mass += other.mass;
      other.mass = 0;
      const victim = owners.get(other.id);
      if (victim && owner) victim.by = owner.id;
    }
  }
  const events: Event[] = [];
  for (const player of world.players.values()) {
    if (!player.alive) continue;
    player.cells = player.cells.filter((c) => c.mass > 0);
    player.best = Math.max(player.best, Math.round(massOf(player)));
    if (player.cells.length > 0) {
      player.by = null;
      continue;
    }
    const by = player.by !== null ? (world.players.get(player.by) ?? null) : null;
    events.push({ type: "knockout", victim: player.id, by: by?.id ?? null, mass: player.best });
    knockOut(world, player, by);
  }
  return events;
}

function knockOut(world: World, player: Player, by: Player | null): void {
  player.alive = false;
  player.by = by?.id ?? null;
  player.lastLife = lifeResult(world, player);
  if (by) by.kills++;
  world.knockouts.push({
    tick: world.tick,
    victim: player.id,
    by: by?.id ?? null,
  } satisfies Knockout);
}

function lifeResult(world: World, player: Player): GameResult {
  return {
    score: player.best,
    timeMs: Math.round(((world.tick - player.bornTick) * 1000) / TICKS_PER_SECOND),
    completed: true,
  };
}

/** A player's result: their last life once it's over, or null while it goes on. */
export function result(world: World, id: number): GameResult | null {
  const player = world.players.get(id);
  if (!player) return null;
  return player.alive ? lifeResult(world, player) : player.lastLife;
}

function spawn(world: World, player: Player): void {
  const rng = new Rng(world.rng);
  // A clear spot: the first of a few tries with no cell centre within 500 units.
  let x = 0;
  let y = 0;
  for (let attempt = 0; attempt < 20; attempt++) {
    const angle = rng.next() * Math.PI * 2;
    const r = Math.sqrt(rng.next()) * ARENA_RADIUS * 0.8;
    x = quantize(detCos(angle) * r);
    y = quantize(detSin(angle) * r);
    if (world.cellGrid.query(x, y, 500).length === 0) break;
  }
  world.rng = rng.state;
  Object.assign(player, {
    alive: true,
    heading: detAtan2(-y, -x),
    cells: [{ id: world.nextCell++, x, y, mass: START_MASS, vx: 0, vy: 0, mergeAt: 0 }],
    best: START_MASS,
    kills: 0,
    bornTick: world.tick,
    by: null,
  });
  rebuildGrids(world);
}

function rebuildGrids(world: World): void {
  world.cellGrid.clear();
  for (const player of world.players.values()) {
    if (!player.alive) continue;
    for (const cell of player.cells) world.cellGrid.insert(cell.id, cell.x, cell.y);
  }
  world.speckGrid.clear();
  for (const speck of world.specks.values()) world.speckGrid.insert(speck.id, speck.x, speck.y);
}

function addSpeck(world: World, rng: Rng): boolean {
  if (world.specks.size >= MAX_SPECKS) return false;
  const angle = rng.next() * Math.PI * 2;
  const r = Math.sqrt(rng.next()) * (ARENA_RADIUS - 30);
  const value = rng.next() < 0.8 ? 1 : 2;
  const speck: Speck = {
    id: world.nextSpeck++,
    x: quantize(detCos(angle) * r),
    y: quantize(detSin(angle) * r),
    value,
    hue: rng.int(0, SPECK_HUES - 1),
  };
  world.specks.set(speck.id, speck);
  return true;
}

/** Where a player's cells are, together: the mass-weighted middle. */
export function middleOf(player: Player): { x: number; y: number } {
  const total = massOf(player);
  let x = 0;
  let y = 0;
  for (const cell of player.cells) {
    x += cell.x * cell.mass;
    y += cell.y * cell.mass;
  }
  return total > 0 ? { x: quantize(x / total), y: quantize(y / total) } : { x: 0, y: 0 };
}

/** What participant `id` sees now. */
export function snapshot(world: World, id: number): Snapshot {
  const me = world.players.get(id);
  const ranked = [...world.players.values()]
    .filter((p) => p.alive)
    .map((p) => ({ p, mass: Math.round(massOf(p)) }))
    .sort((a, b) => b.mass - a.mass || a.p.id - b.p.id);
  const centre = me?.alive ? middleOf(me) : { x: 0, y: 0 };
  const myMass = me?.alive ? massOf(me) : START_MASS;
  const view = viewRadius(myMass);
  const cells: SnapshotCell[] = [];
  for (const player of world.players.values()) {
    if (!player.alive) continue;
    for (const cell of player.cells) {
      const reach = view + cellRadius(cell.mass);
      if ((cell.x - centre.x) ** 2 + (cell.y - centre.y) ** 2 > reach * reach) continue;
      cells.push({
        id: cell.id,
        owner: player.id,
        x: cell.x,
        y: cell.y,
        mass: Math.max(1, Math.round(cell.mass)),
      });
    }
  }
  cells.sort((a, b) => a.id - b.id);
  const specks = world.speckGrid
    .query(centre.x, centre.y, view + 20)
    .map((speckId) => world.specks.get(speckId))
    .filter((speck): speck is Speck => speck !== undefined)
    .map(({ id: speckId, x, y, value, hue }) => ({ id: speckId, x, y, value, hue }))
    .sort((a, b) => a.id - b.id);
  const board = ranked.slice(0, 10).map((r) => ({ id: r.p.id, mass: r.mass }));
  const feed = world.knockouts
    .filter((k) => k.tick > world.tick - TICKS_PER_SECOND / 15)
    .map((k) => ({ victim: k.victim, by: k.by ?? 0 }));
  const mentioned = new Set<number>([
    ...cells.map((c) => c.owner),
    ...board.map((b) => b.id),
    ...feed.flatMap((f) => (f.by ? [f.victim, f.by] : [f.victim])),
  ]);
  const names = [...mentioned]
    .map((pid) => world.players.get(pid))
    .filter((p): p is Player => p !== undefined)
    .map((p) => ({ id: p.id, name: p.name, look: p.look, bot: p.bot }))
    .sort((a, b) => a.id - b.id);
  const rank = me?.alive ? ranked.findIndex((r) => r.p === me) + 1 : 0;
  return {
    self: {
      alive: me?.alive === true,
      mass: me?.alive ? Math.round(massOf(me)) : 0,
      best: me?.best ?? 0,
      kills: me?.kills ?? 0,
      rank,
      of: ranked.length,
      by: me?.by ?? 0,
      x: centre.x,
      y: centre.y,
    },
    cells,
    specks,
    board,
    feed,
    names,
  };
}
