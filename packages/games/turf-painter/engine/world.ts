// Turf Painter's world: a square grid of ground. Each player owns some of it
// and moves from square to square, steering in four directions, and can
// sprint for a moment. Off their own ground they paint a trail behind them;
// coming back onto it, the trail and everything it closes in become theirs.
// Running into a trail ends its painter (yours too, so don't cross your
// own), and so does the edge. A player who is out loses all their ground.
// A new life waits a moment on its ground before it starts moving.
import type { GameResult, RngState } from "@kefche/game-sdk";

export const TICKS_PER_SECOND = 30;
export const SNAPSHOTS_PER_SECOND = 15;
/** Squares across and down. */
export const GRID = 100;
export const CAPACITY = 30;
/** A player moves a square every this many ticks (10 a second), or sprinting every SPRINT_EVERY (15 a second). */
export const MOVE_EVERY = 3;
export const SPRINT_EVERY = 2;
/** Sprint charge: a full one lasts 3 s; sprinting spends 3 a tick, and it comes back 1 a tick. */
export const CHARGE_MAX = 3 * 30 * 3;
/** A new player's ground: a square this many across, round where they start. */
export const START_SIZE = 5;
/** The view a player gets: squares round them, in blocks of this many (so its corner moves seldom). */
export const VIEW_HALF = 24;
export const VIEW_BLOCK = 8;
export const VIEW_SIZE = 2 * VIEW_HALF + VIEW_BLOCK;

/** Directions: right, down, left, up. */
export const DX = [1, 0, -1, 0] as const;
export const DY = [0, 1, 0, -1] as const;
export type Direction = 0 | 1 | 2 | 3;
export const opposite = (d: Direction): Direction => ((d + 2) % 4) as Direction;

export interface Player {
  id: number;
  name: string;
  look: number;
  bot: boolean;
  alive: boolean;
  /** The square the head is on, the way it moves, and the way its player last asked for. */
  x: number;
  y: number;
  dir: Direction;
  want: Direction;
  /** Asking to sprint, sprinting now, the charge left, and ticks to the next move. */
  sprint: boolean;
  sprinting: boolean;
  charge: number;
  wait: number;
  /** The trail off their ground, as squares (y × GRID + x) in the order painted. */
  trail: number[];
  /** Squares owned now. */
  land: number;
  /** This life: the most land, players stopped, the tick it began. */
  best: number;
  kills: number;
  bornTick: number;
  /** Who stopped them (null: the edge or their own trail), while out of play. */
  by: number | null;
  lastLife: GameResult | null;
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
  /** Who owns each square (player id, 0 for nobody), and whose trail is on it. */
  ground: number[];
  trails: number[];
  /** Recent knockouts, for the feed (kept a second). */
  knockouts: Knockout[];
}

export const at = (x: number, y: number): number => y * GRID + x;
/** Land as a share of the grid, in tenths of a percent (what the HUD shows). */
export const shareOf = (land: number): number => Math.round((land * 1000) / (GRID * GRID));
/** A view's corner: round the head, snapped to blocks. */
export const viewCorner = (v: number): number =>
  Math.max(0, Math.min(GRID - VIEW_SIZE, Math.floor((v - VIEW_HALF) / VIEW_BLOCK) * VIEW_BLOCK));
