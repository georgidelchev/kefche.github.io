// Mini Crossword rules (SPEC §20.7 #68): fill a 5 × 5 grid from its across
// and down clues. Solved when every white square holds its letter.
//
// - The puzzles come from each language's bank (content/<lang>.json, made
//   by scripts/generate.mjs from a clue bank written by hand), loaded on
//   its own before the game starts (`CONTENT`, ADR-0060). The daily
//   game takes the day's puzzle from its config (the same for everyone,
//   from the server: daily_crosswords); practice, and a race in a room,
//   pick a practice puzzle by the seed.
// - Help is counted: a check marks the wrong letters (until they change), a
//   reveal shows one square's letter, and revealing the rest gives up.
// Pure and deterministic.
import {
  contentPacks,
  Rng,
  wordOf,
  type GameResult,
  type RaceEngine,
  type WordLang,
} from "@kefche/game-sdk";

export const PACKS = [
  "en",
  "bg",
  "de",
  "es",
  "fr",
  "pt",
  "ru",
  "ar",
] as const satisfies readonly WordLang[];
export type Pack = (typeof PACKS)[number];
export const SIZE = 5;
export const CELLS = SIZE * SIZE;
export const BLACK = "#";

export interface Puzzle {
  id: string;
  /** Five rows of five: the answer's letters, "#" for a black square. */
  rows: string[];
  /** Clues by number. */
  across: Record<string, string>;
  down: Record<string, string>;
}

export interface Bank {
  daily: Puzzle[];
  practice: Puzzle[];
}

/** Each language's puzzles, loaded on their own (ADR-0060). */
export const CONTENT = contentPacks<Pack, Bank>("crossword", {
  en: () => import("../content/en.json"),
  bg: () => import("../content/bg.json"),
  de: () => import("../content/de.json"),
  es: () => import("../content/es.json"),
  fr: () => import("../content/fr.json"),
  pt: () => import("../content/pt.json"),
  ru: () => import("../content/ru.json"),
  ar: () => import("../content/ar.json"),
});

/** A daily puzzle's id, d001 on; practice ones are p001 on. */
export const DAILY_ID = /^d\d{3}$/;

export type Direction = "across" | "down";

export interface Slot {
  number: number;
  dir: Direction;
  /** Square indexes (row * SIZE + column), in reading order. */
  cells: number[];
  clue: string;
}

/** The numbered across and down words of a puzzle, across first for each number. */
export function slotsOf(puzzle: Puzzle): Slot[] {
  const rows = puzzle.rows;
  const white = (r: number, c: number) =>
    r >= 0 && r < SIZE && c >= 0 && c < SIZE && rows[r]?.[c] !== BLACK;
  const slots: Slot[] = [];
  let number = 0;
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!white(r, c)) continue;
      const across = !white(r, c - 1) && white(r, c + 1);
      const down = !white(r - 1, c) && white(r + 1, c);
      if (!across && !down) continue;
      number++;
      const run = (dr: number, dc: number) => {
        const cells: number[] = [];
        for (let rr = r, cc = c; white(rr, cc); rr += dr, cc += dc) cells.push(rr * SIZE + cc);
        return cells;
      };
      if (across)
        slots.push({ number, dir: "across", cells: run(0, 1), clue: puzzle.across[number] ?? "" });
      if (down)
        slots.push({ number, dir: "down", cells: run(1, 0), clue: puzzle.down[number] ?? "" });
    }
  }
  return slots;
}

/** The answer, square by square ("#" for black). */
export const solutionOf = (puzzle: Puzzle): string[] => Array.from(puzzle.rows.join(""));

export interface Daily {
  /** The UTC day, YYYY-MM-DD. */
  day: string;
  /** The day's puzzle in the bank (d001 …). */
  puzzle: string;
}

export interface Config {
  pack: Pack;
  /** Set for the day's puzzle; practice otherwise. */
  daily?: Daily;
}

export const dailyPuzzle = (pack: Pack, id: string): Puzzle | null =>
  CONTENT.of(pack).daily.find((p) => p.id === id) ?? null;

export const configFrom = (raw: unknown): Config => {
  const r = raw as { pack?: unknown; daily?: unknown } | null | undefined;
  const pack = PACKS.find((p) => p === r?.pack) ?? "en";
  const d = r?.daily as { day?: unknown; puzzle?: unknown } | null | undefined;
  const day = typeof d?.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.day) ? d.day : null;
  const id = typeof d?.puzzle === "string" && DAILY_ID.test(d.puzzle) ? d.puzzle : null;
  return day && id && dailyPuzzle(pack, id) ? { pack, daily: { day, puzzle: id } } : { pack };
};

/** One letter of the language, folded (Bulgarian typed phonetically arrives in Cyrillic). */
export function letterOf(pack: Pack, raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const word = wordOf(pack, raw);
  return word !== null && Array.from(word).length === 1 ? word : null;
}

export type Action =
  /** A letter in a square, or "" to clear it. */
  | { cell: number; letter: string }
  /** Marks the wrong letters. */
  | { check: true }
  /** Shows one square's letter. */
  | { reveal: number }
  /** Shows every letter: gives up. */
  | { revealAll: true };

export interface State {
  pack: Pack;
  /** The day, for the daily game; null in practice. */
  day: string | null;
  puzzle: Puzzle;
  /** What's in each square: a letter, "" when empty, "#" for black. */
  letters: string[];
  /** Squares whose letter was revealed (they can't change). */
  revealed: boolean[];
  /** Squares marked wrong by the last check, until they change. */
  wrong: boolean[];
  checks: number;
  reveals: number;
  solved: boolean;
  gaveUp: boolean;
  over: boolean;
}

export function initialState(raw: Config, seed: string): State {
  const config = configFrom(raw);
  const { pack } = config;
  const puzzle =
    (config.daily && dailyPuzzle(pack, config.daily.puzzle)) ??
    Rng.fromSeed(`crossword:${pack}:${seed}`).pick(CONTENT.of(pack).practice);
  const solution = solutionOf(puzzle);
  return {
    pack,
    day: config.daily?.day ?? null,
    puzzle,
    letters: solution.map((ch) => (ch === BLACK ? BLACK : "")),
    revealed: solution.map(() => false),
    wrong: solution.map(() => false),
    checks: 0,
    reveals: 0,
    solved: false,
    gaveUp: false,
    over: false,
  };
}

const isCell = (s: State, cell: unknown): cell is number =>
  typeof cell === "number" &&
  Number.isInteger(cell) &&
  cell >= 0 &&
  cell < CELLS &&
  s.letters[cell] !== BLACK;

/** Done once every white square holds its letter. */
function settled(s: State): State {
  const solution = solutionOf(s.puzzle);
  const solved = s.letters.every((ch, i) => ch === solution[i]);
  return solved ? { ...s, solved: !s.gaveUp, over: true } : s;
}

function apply(s: State, action: Action): State {
  // Actions come from the network too: read each field as unknown.
  const raw = action as Partial<
    Record<"cell" | "letter" | "check" | "reveal" | "revealAll", unknown>
  > | null;
  if (s.over || typeof raw !== "object" || raw === null) return s;
  const solution = solutionOf(s.puzzle);
  if ("cell" in raw) {
    const { cell } = raw;
    if (!isCell(s, cell) || s.revealed[cell] === true) return s;
    const letter = raw.letter === "" ? "" : letterOf(s.pack, raw.letter);
    if (letter === null || letter === s.letters[cell]) return s;
    return settled({
      ...s,
      letters: s.letters.map((ch, i) => (i === cell ? letter : ch)),
      wrong: s.wrong.map((w, i) => (i === cell ? false : w)),
    });
  }
  if (raw.check === true) {
    return {
      ...s,
      checks: s.checks + 1,
      wrong: s.letters.map((ch, i) => ch !== "" && ch !== BLACK && ch !== solution[i]),
    };
  }
  if ("reveal" in raw) {
    const cell = raw.reveal;
    if (!isCell(s, cell) || s.revealed[cell] === true) return s;
    return settled({
      ...s,
      letters: s.letters.map((ch, i) => (i === cell ? (solution[i] ?? ch) : ch)),
      revealed: s.revealed.map((r, i) => r || i === cell),
      wrong: s.wrong.map((w, i) => (i === cell ? false : w)),
      reveals: s.reveals + 1,
    });
  }
  if (raw.revealAll === true) {
    return {
      ...s,
      letters: [...solution],
      revealed: solution.map(
        (ch, i) => ch !== BLACK && ((s.revealed[i] ?? false) || s.letters[i] !== ch),
      ),
      wrong: solution.map(() => false),
      gaveUp: true,
      over: true,
    };
  }
  return s;
}

const whiteCount = (s: State) => s.letters.filter((ch) => ch !== BLACK).length;

function result(s: State): GameResult | null {
  return s.over ? { completed: s.solved } : null;
}

export const engine: RaceEngine<State, Action, Config> = {
  initialState,
  apply,
  // Squares filled, for the others in a race (not whether they're right).
  progress: (s) =>
    s.over && s.solved
      ? 1
      : Math.min(0.99, s.letters.filter((ch) => ch !== "" && ch !== BLACK).length / whiteCount(s)),
  result,
};
