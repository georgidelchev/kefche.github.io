// Falling Blocks rules (SPEC §20.4 #36): an original falling-block puzzler.
// Seven pieces of four squares fall into a well 10 wide; a full row clears,
// and the stack reaching the top ends the game. Pure and deterministic: time
// is a stream of "tick" actions at 30 a second, the pieces come from the seed
// in bags of seven, and holding a direction or soft drop is a state the
// engine repeats (so a log is short and its choices few). The same seed and
// actions replay the same game: the server's replay, and a race where
// everyone gets the same pieces.
//
// Garbage lines (a race's option, rooms only) arrive as actions from other
// racers through the race relay; the engine refuses them otherwise.
import { rngNext, seedRng, type GameResult, type RaceEngine } from "@kefche/game-sdk";

export const COLS = 10;
/** Rows in the well; the top two are above the view, where pieces appear. */
export const ROWS = 22;
export const HIDDEN = 2;
export const TICKS_PER_SECOND = 30;
export const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Ticks a piece rests on the stack before it locks, and how often moving resets that. */
const LOCK_TICKS = 15;
const LOCK_RESETS = 15;
/** Held sideways: the first step at once, then after this many ticks one step every ARR ticks. */
const DAS = 5;
const ARR = 1;
/** Ticks per row of fall at each level (from level 1); the last repeats. */
const GRAVITY = [30, 26, 22, 18, 15, 12, 10, 8, 6, 5, 4, 4, 3, 3, 3, 2, 2, 2, 2, 1];
const MAX_LEVEL = 20;
/** Points for one to four rows at once, times the level. */
const CLEAR_POINTS = [0, 100, 300, 500, 800];
/** Rows sent to the other racers for one to four rows at once. */
export const ATTACK = [0, 0, 1, 2, 4];
/** The most garbage rows that can wait, and that rise at once. */
const MAX_PENDING = 20;
const MAX_RISE = 8;
/** The cell value of a garbage square. */
export const GARBAGE = 8;

export type PieceKind = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Each piece's squares in its box at rotation 0, and the box's size. */
const SHAPES: Record<PieceKind, { size: number; cells: readonly (readonly [number, number])[] }> = {
  1: {
    size: 4,
    cells: [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
  }, // a bar
  2: {
    size: 2,
    cells: [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
  }, // a square
  3: {
    size: 3,
    cells: [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  }, // a tee
  4: {
    size: 3,
    cells: [
      [1, 0],
      [2, 0],
      [0, 1],
      [1, 1],
    ],
  }, // a step up
  5: {
    size: 3,
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
    ],
  }, // a step down
  6: {
    size: 3,
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  }, // a hook left
  7: {
    size: 3,
    cells: [
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  }, // a hook right
};
/** Where a rotation tries the piece: as it is, a step aside, then up, then two aside. */
const KICKS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, -1],
  [-2, 0],
  [2, 0],
  [-1, -1],
  [1, -1],
];

export interface Piece {
  kind: PieceKind;
  rot: number;
  /** The box's top-left cell. */
  x: number;
  y: number;
}

export interface Config {
  /** Garbage lines from the other racers (a race in a room only). */
  garbage: boolean;
}

export interface State {
  seed: string;
  garbage: boolean;
  ticks: number;
  /** Row by row from the top, COLS × ROWS: 0 empty, 1–7 a piece's square, 8 garbage. */
  board: number[];
  piece: Piece | null;
  hold: PieceKind | null;
  /** Whether hold was used for the piece in play. */
  held: boolean;
  /** Pieces taken from the bags so far. */
  drawn: number;
  /** Held direction (−1, 0, 1), and ticks it's been held. */
  shift: number;
  shiftTicks: number;
  soft: boolean;
  /** Ticks since the piece last fell, on the stack, and lock resets used. */
  fall: number;
  resting: number;
  resets: number;
  score: number;
  lines: number;
  level: number;
  /** Rows waiting to rise from other racers (each with its hole), and rows sent to them in all. */
  pending: number[];
  sent: number;
  /** The rows cleared by the last piece (for the renderer's sounds and flashes). */
  cleared: number;
  over: boolean;
}

export type Action =
  | { type: "tick" }
  | { type: "shift"; dir: number }
  | { type: "soft"; on: boolean }
  | { type: "rotate"; dir: number }
  | { type: "drop" }
  | { type: "hold" }
  | { type: "garbage"; lines: number; hole: number };

/** A piece's squares on the board at its rotation and place. */
export function cells(piece: Piece): [number, number][] {
  const { size, cells: base } = SHAPES[piece.kind];
  return base.map(([cx, cy]) => {
    let x = cx;
    let y = cy;
    for (let r = 0; r < piece.rot; r++) [x, y] = [size - 1 - y, x];
    return [piece.x + x, piece.y + y];
  });
}

const fits = (board: readonly number[], piece: Piece) =>
  cells(piece).every(
    ([x, y]) => x >= 0 && x < COLS && y >= 0 && y < ROWS && board[y * COLS + x] === 0,
  );

/** Bag `n` of a game: the seven pieces in an order from the seed. */
function bag(seed: string, n: number): PieceKind[] {
  const order: PieceKind[] = [1, 2, 3, 4, 5, 6, 7];
  let rng = seedRng(`${seed}:bag:${String(n)}`);
  for (let i = order.length - 1; i > 0; i--) {
    const [r, next] = rngNext(rng);
    rng = next;
    const j = Math.floor(r * (i + 1));
    const here = order[i];
    const there = order[j];
    if (here !== undefined && there !== undefined) {
      order[i] = there;
      order[j] = here;
    }
  }
  return order;
}

/** The `index`th piece of a game (0 first). */
export const pieceAt = (seed: string, index: number): PieceKind =>
  bag(seed, Math.floor(index / 7))[index % 7] ?? 1;

/** The next `count` pieces after the one in play. */
export const upcoming = (state: State, count: number): PieceKind[] =>
  Array.from({ length: count }, (_, i) => pieceAt(state.seed, state.drawn + i));

const spawnAt = (kind: PieceKind): Piece => ({
  kind,
  rot: 0,
  x: kind === 2 ? 4 : 3,
  y: HIDDEN - 1,
});

/** Where the piece would land, dropped straight down (the ghost piece). */
export function landing(board: readonly number[], piece: Piece): Piece {
  let at = piece;
  for (;;) {
    const below = { ...at, y: at.y + 1 };
    if (!fits(board, below)) return at;
    at = below;
  }
}

const gravityTicks = (level: number) => GRAVITY[Math.min(level, GRAVITY.length) - 1] ?? 1;

/** The next piece from the bags into play; the game ends if it doesn't fit. */
function spawn(state: State, kind?: PieceKind): State {
  const next = kind ?? pieceAt(state.seed, state.drawn);
  const piece = spawnAt(next);
  const drawn = kind === undefined ? state.drawn + 1 : state.drawn;
  if (!fits(state.board, piece)) return { ...state, piece: null, drawn, over: true };
  return { ...state, piece, drawn, fall: 0, resting: 0, resets: 0 };
}

/** Garbage rows rise from the bottom, each full but for its hole; the stack moves up. */
function rise(
  board: readonly number[],
  holes: readonly number[],
): { board: number[]; topped: boolean } {
  const rows = holes.length;
  const topped = board.slice(0, rows * COLS).some((c) => c !== 0);
  const next = board.slice(rows * COLS);
  for (const hole of holes) {
    for (let x = 0; x < COLS; x++) next.push(x === hole ? 0 : GARBAGE);
  }
  return { board: next, topped };
}

/** Locks the piece into the stack, clears full rows, raises garbage, and brings the next piece. */
function lock(state: State): State {
  const { piece } = state;
  if (!piece) return state;
  const board = [...state.board];
  for (const [x, y] of cells(piece)) board[y * COLS + x] = piece.kind;
  // Locked wholly above the view: the stack has reached the top.
  if (cells(piece).every(([, y]) => y < HIDDEN)) {
    return { ...state, board, piece: null, over: true, cleared: 0 };
  }
  const kept: number[] = [];
  let cleared = 0;
  for (let y = 0; y < ROWS; y++) {
    const row = board.slice(y * COLS, (y + 1) * COLS);
    if (row.every((c) => c !== 0)) cleared++;
    else kept.push(...row);
  }
  let next: number[] = [...new Array<number>(cleared * COLS).fill(0), ...kept];
  const lines = state.lines + cleared;
  const level = Math.min(MAX_LEVEL, 1 + Math.floor(lines / 10));
  // Rows cleared cancel waiting garbage first; what's left of the attack goes to the others.
  let pending = state.pending;
  let attack = ATTACK[cleared] ?? 0;
  if (attack > 0 && pending.length > 0) {
    const cancel = Math.min(attack, pending.length);
    pending = pending.slice(cancel);
    attack -= cancel;
  }
  let topped = false;
  if (cleared === 0 && pending.length > 0) {
    const rising = pending.slice(0, MAX_RISE);
    pending = pending.slice(rising.length);
    ({ board: next, topped } = rise(next, rising));
  }
  const after: State = {
    ...state,
    board: next,
    piece: null,
    held: false,
    score: state.score + (CLEAR_POINTS[cleared] ?? 0) * state.level,
    lines,
    level,
    pending,
    sent: state.sent + attack,
    cleared,
  };
  return topped ? { ...after, over: true } : spawn(after);
}

/** Moves the piece if it fits there; a move on the stack restarts its lock (a few times). */
function move(state: State, piece: Piece): State {
  if (!state.piece || !fits(state.board, piece)) return state;
  const grounded = !fits(state.board, { ...piece, y: piece.y + 1 });
  const reset = state.resting > 0 && state.resets < LOCK_RESETS;
  return {
    ...state,
    piece,
    resting: grounded && !reset ? state.resting : 0,
    resets: reset ? state.resets + 1 : state.resets,
  };
}

const sideways = (state: State, dir: number): State =>
  state.piece ? move(state, { ...state.piece, x: state.piece.x + dir }) : state;

export const engine: RaceEngine<State, Action, Config | undefined> = {
  initialState: (config, seed) =>
    spawn({
      seed,
      garbage: config?.garbage === true,
      ticks: 0,
      board: new Array<number>(COLS * ROWS).fill(0),
      piece: null,
      hold: null,
      held: false,
      drawn: 0,
      shift: 0,
      shiftTicks: 0,
      soft: false,
      fall: 0,
      resting: 0,
      resets: 0,
      score: 0,
      lines: 0,
      level: 1,
      pending: [],
      sent: 0,
      cleared: 0,
      over: false,
    }),

  actionMs: (_state, action) => (action.type === "tick" ? TICK_MS : 0),

  apply(state, action) {
    if (state.over) return state;
    const piece = state.piece;
    switch (action.type) {
      case "shift": {
        const dir = (action as { dir?: unknown }).dir;
        if ((dir !== -1 && dir !== 0 && dir !== 1) || dir === state.shift) return state;
        // A new direction steps at once.
        const turned = { ...state, shift: dir, shiftTicks: 0 };
        return dir === 0 ? turned : sideways(turned, dir);
      }
      case "soft": {
        const on = (action as { on?: unknown }).on;
        return typeof on !== "boolean" || on === state.soft
          ? state
          : { ...state, soft: on, fall: 0 };
      }
      case "rotate": {
        const dir = (action as { dir?: unknown }).dir;
        if (!piece || (dir !== 1 && dir !== -1) || piece.kind === 2) return state;
        const rot = (piece.rot + dir + 4) % 4;
        for (const [dx, dy] of KICKS) {
          const turned = { ...piece, rot, x: piece.x + dx, y: piece.y + dy };
          if (fits(state.board, turned)) return move(state, turned);
        }
        return state;
      }
      case "drop": {
        if (!piece) return state;
        const landed = landing(state.board, piece);
        return lock({ ...state, piece: landed, score: state.score + 2 * (landed.y - piece.y) });
      }
      case "hold": {
        if (!piece || state.held) return state;
        const swapped = state.hold === null ? spawn(state) : spawn(state, state.hold);
        return { ...swapped, hold: piece.kind, held: true };
      }
      case "garbage": {
        const { lines, hole } = action as { lines?: unknown; hole?: unknown };
        if (
          !state.garbage ||
          typeof lines !== "number" ||
          typeof hole !== "number" ||
          !Number.isInteger(lines) ||
          !Number.isInteger(hole) ||
          lines < 1 ||
          lines > 4 ||
          hole < 0 ||
          hole >= COLS
        ) {
          return state;
        }
        const room = MAX_PENDING - state.pending.length;
        if (room <= 0) return state;
        return {
          ...state,
          pending: [...state.pending, ...new Array<number>(Math.min(lines, room)).fill(hole)],
        };
      }
      case "tick":
        break;
      default:
        return state;
    }
    // A tick: held sideways repeats, then gravity, then the lock.
    let next: State = { ...state, ticks: state.ticks + 1, cleared: 0 };
    if (next.shift !== 0) {
      const held = next.shiftTicks + 1;
      next = { ...next, shiftTicks: held };
      if (held >= DAS && (held - DAS) % ARR === 0) next = sideways(next, next.shift);
    }
    const current = next.piece;
    if (!current) return next;
    const below = { ...current, y: current.y + 1 };
    if (fits(next.board, below)) {
      const fall = next.fall + 1;
      if (next.soft || fall >= gravityTicks(next.level)) {
        return {
          ...next,
          piece: below,
          fall: 0,
          resting: 0,
          score: next.score + (next.soft ? 1 : 0),
        };
      }
      return { ...next, fall };
    }
    const resting = next.resting + 1;
    return resting >= LOCK_TICKS ? lock(next) : { ...next, resting };
  },

  // Shown to the other racers: rows cleared, out of a long game.
  progress: (state) => Math.min(1, state.lines / 150),

  result: (state): GameResult | null =>
    state.over ? { score: state.score, completed: false } : null,

  score: (state) => state.score,
};
