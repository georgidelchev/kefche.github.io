// Race mode's rules (Phase 5 step 10), pure so they're easy to check: the
// host's check of a finished player (replaying their moves on the race's
// seed), and the ranking. The engine config is the room's options
// (features/games/options.ts).
import { replay, unpackActions, type PackedLog, type RaceEngine } from "@kefche/game-sdk";

/** A player's game as the replay found it. */
export interface Checked {
  score: number;
  progress: number;
  /** The game itself ended: solved, stuck or out. */
  finished: boolean;
  /** The goal was reached (a solved puzzle, a 2048 tile). */
  completed: boolean;
  /** The log unpacked, replayed and used only moves a race allows. */
  valid: boolean;
}

const INVALID: Checked = { score: 0, progress: 0, finished: true, completed: false, valid: false };

/** The host's check: the player's own moves, replayed from the seed every player shares. */
export function checkRace(
  engine: RaceEngine<unknown, unknown, unknown>,
  config: unknown,
  seed: string,
  log: PackedLog,
): Checked {
  const actions = unpackActions(log);
  if (!actions) return INVALID;
  // Anything in the log may be malformed: the engine reads it inside the try.
  try {
    if (engine.allowedInRace && !actions.every((a) => engine.allowedInRace?.(a) ?? true)) {
      return INVALID;
    }
    const state = replay(engine, config, seed, actions);
    const result = engine.result(state);
    return {
      score: engine.score?.(state) ?? result?.score ?? 0,
      progress: engine.progress(state),
      finished: result !== null,
      completed: result?.completed ?? false,
      valid: true,
    };
  } catch {
    // Moves the engine can't even read.
    return INVALID;
  }
}

export interface Standing {
  member: string;
  name: string;
  score: number;
  progress: number;
  finished: boolean;
  completed: boolean;
  /** From the race's start to the finish, once the host checked it. */
  timeMs: number | null;
  /** Null until the host checked it. */
  valid: boolean | null;
}

/**
 * Best first. "time" (Sudoku): solved puzzles by time, then the rest by
 * progress. "score": by score, then progress. Results that failed the check
 * come last.
 */
export function rank(rows: readonly Standing[], ranking: "score" | "time"): Standing[] {
  return [...rows].sort(compare(ranking));
}

/** Below 0 when `a` ranks ahead of `b`, 0 when they're level. */
function compare(ranking: "score" | "time") {
  const time = (r: Standing) => r.timeMs ?? Number.POSITIVE_INFINITY;
  return (a: Standing, b: Standing): number => {
    if ((a.valid === false) !== (b.valid === false)) return a.valid === false ? 1 : -1;
    if (ranking === "time") {
      if (a.completed !== b.completed) return a.completed ? -1 : 1;
      if (a.completed) return time(a) - time(b);
      return b.progress - a.progress;
    }
    // Level scores share a place: in a survival game the first to crash
    // mustn't win a tie for having finished sooner.
    return b.score - a.score || b.progress - a.progress;
  };
}

/** Each row's place: one more than the rows ahead of it, so level rows share a place (1, 1, 3). */
export function places(rows: readonly Standing[], ranking: "score" | "time"): number[] {
  const order = compare(ranking);
  return rows.map((row) => 1 + rows.filter((other) => order(other, row) < 0).length);
}
