// Cell Clash's world: each player is one or more cells that drift towards
// where their player points, grow by soaking up specks, and swallow cells of
// other players clearly smaller than they are. A player can split their
// cells in two, the halves shooting ahead, and the pieces merge again after
// a while. A player whose last cell is swallowed is out. Positions are kept
// in quarter units (what the wire carries).
import type { GameResult, RngState, SpatialGrid } from "@kefche/game-sdk";

export const TICKS_PER_SECOND = 30;
export const SNAPSHOTS_PER_SECOND = 15;
export const ARENA_RADIUS = 1600;
export const CAPACITY = 30;
/** Positions on the wire are whole quarter units. */
export const POSITION_SCALE = 4;

export const START_MASS = 20;
/** A cell splits only from this mass, into halves. */
export const SPLIT_MIN_MASS = 36;
/** The most cells a player can be in. */
export const MAX_CELLS = 16;
/** How fast a split half flies off (units a tick), and how quickly that slows (a tick). */
export const SPLIT_SPEED = 22;
export const SPLIT_DRAG = 0.88;
/** Ticks before split cells can merge again: a base, and more for heavier cells. */
export const MERGE_TICKS = 12 * TICKS_PER_SECOND;
/** A cell swallows another this many times lighter, once it covers most of it. */
export const EAT_RATIO = 1.25;
/** Big cells slowly lose mass, so the biggest don't stay biggest for ever (a tick, above this mass). */
export const DECAY_FROM = 150;
export const DECAY_PER_TICK = 0.00004;

/** Specks the arena keeps scattered. */
export const NATURAL_SPECKS = 700;
export const MAX_SPECKS = 1000;
/** Grid cells: about the largest cell's reach. */
export const CELL_SIZE = 160;

/** How big a cell is. */
export const cellRadius = (mass: number): number => 4 + 6 * Math.sqrt(mass);
/** Units a tick: bigger cells are slower. */
export const cellSpeed = (mass: number): number =>
  260 / (1 + 0.12 * Math.sqrt(mass)) / TICKS_PER_SECOND;
/** How far a player sees: farther as they grow. */
export const viewRadius = (mass: number): number => 900 + 25 * Math.sqrt(mass);
export const speckRadius = (value: number): number => 5 + 2 * value;
/** The biggest cell there can be, for grid queries. */
export const MAX_CELL_RADIUS = cellRadius(40_000);

export const quantize = (v: number): number => Math.round(v * POSITION_SCALE) / POSITION_SCALE;

export interface Cell {
  id: number;
  /** Centre, in quarter units. */
  x: number;
  y: number;
  mass: number;
  /** Left of a split's push (units a tick). */
  vx: number;
  vy: number;
  /** The tick from which it can merge with its player's other cells. */
  mergeAt: number;
}

export interface Player {
  id: number;
  name: string;
  look: number;
  bot: boolean;
  alive: boolean;
  /** Where the player points (radians), and their split count (each new value splits). */
  heading: number;
  splits: number;
  cells: Cell[];
  /** This life: the most mass, players swallowed, the tick it began. */
  best: number;
  kills: number;
  bornTick: number;
  /** Who swallowed their last cell, while out of play. */
  by: number | null;
  /** The life that just ended. */
  lastLife: GameResult | null;
}

export interface Speck {
  id: number;
  x: number;
  y: number;
  value: number;
  /** One of the speck colours (renderer palette). */
  hue: number;
}

export interface Knockout {
  tick: number;
  victim: number;
  by: number | null;
}

export interface World {
  rng: RngState;
  tick: number;
  players: Map<number, Player>;
  nextPlayer: number;
  nextCell: number;
  specks: Map<number, Speck>;
  nextSpeck: number;
  /** Recent knockouts, for the feed (kept a second). */
  knockouts: Knockout[];
  /** Cells by cell id, and specks by speck id, rebuilt every tick. */
  cellGrid: SpatialGrid;
  speckGrid: SpatialGrid;
}

export const SPECK_HUES = 6;

/** A player's whole mass. */
export const massOf = (player: Player): number =>
  player.cells.reduce((sum, cell) => sum + cell.mass, 0);
