// Word Search rules (SPEC §20.7 #65): a square grid of letters hides words
// from one theme, written in a straight line in any of the eight
// directions (forwards, backwards, up, down and diagonally); the theme and
// its words are listed. Find each word and mark it by selecting its first
// and last letters. The puzzle is solved when every word is found.
//
// - The grid comes from the seed (a race's grid is everyone's): a theme,
//   its words that fit, placed one by one (crossing where letters agree),
//   and the empty cells filled with the language's letters, weighted as
//   they're common, so the filler looks like words. The languages added in
//   Phase 15 draw them from the theme's own words.
// - A cell holds a letter as the language's word games write it (foldWord:
//   é → e, but ä, ñ and й stay letters; an Arabic hamza's seat as the bare
//   letter). Hindi puts a syllable in a cell (an akshara: consonants joined
//   by a virama, with their vowel sign and marks), Japanese a kana, small
//   kana written full size as Japanese word searches do, and Chinese a
//   character.
// - Sizes: 8 × 8 with 6 words, 10 × 10 with 8, 12 × 12 with 10.
// - A selection must be a straight line spelling a word still to find, in
//   either direction; anything else changes nothing.
// Pure and deterministic.
import {
  charsOf,
  foldWord,
  isWordLang,
  Rng,
  wordOf,
  type GameResult,
  type RaceEngine,
} from "@kefche/game-sdk";

import ar from "../content/ar.json";
import bg from "../content/bg.json";
import de from "../content/de.json";
import en from "../content/en.json";
import es from "../content/es.json";
import fr from "../content/fr.json";
import hi from "../content/hi.json";
import ja from "../content/ja.json";
import pt from "../content/pt.json";
import ru from "../content/ru.json";
import zh from "../content/zh.json";

export const PACKS = ["en", "bg", "de", "es", "fr", "pt", "ru", "ar", "hi", "ja", "zh"] as const;
export type Pack = (typeof PACKS)[number];
export const SIZES = [10, 8, 12] as const;
export type Size = (typeof SIZES)[number];

export interface Config {
  pack: Pack;
  size: Size;
}

export const configFrom = (raw: unknown): Config => {
  const r = raw as { pack?: unknown; size?: unknown } | null | undefined;
  return {
    pack: PACKS.find((p) => p === r?.pack) ?? "en",
    size: SIZES.find((s) => s === r?.size) ?? 10,
  };
};

/** Words hidden in a grid of each size. */
export const WORDS_FOR: Readonly<Record<Size, number>> = { 8: 6, 10: 8, 12: 10 };

const THEMES: Readonly<Record<Pack, readonly { id: string; words: readonly string[] }[]>> = {
  en: en.categories,
  bg: bg.categories,
  de: de.categories,
  es: es.categories,
  fr: fr.categories,
  pt: pt.categories,
  ru: ru.categories,
  ar: ar.categories,
  hi: hi.categories,
  ja: ja.categories,
  zh: zh.categories,
};
/** The themes' ids, the same in every pack. */
export const THEME_IDS = en.categories.map((c) => c.id);

/** Marks that join the syllable before them in Hindi: signs, vowel signs, nukta and virama. */
const DEVANAGARI_MARK = /^[ऀ-ःऺ-़ा-ॏ॑-ॗॢॣ]$/u;
const VIRAMA = "्";

/** A Hindi word's syllables (aksharas): a vowel or a consonant cluster, with its marks. */
export function aksharas(word: string): string[] {
  const out: string[] = [];
  for (const ch of word.normalize("NFC")) {
    const last = out.at(-1);
    if (last !== undefined && (DEVANAGARI_MARK.test(ch) || last.endsWith(VIRAMA)))
      out[out.length - 1] = last + ch;
    else out.push(ch);
  }
  return out;
}

/** Small kana written full size, as Japanese word searches write them. */
const SMALL = "ァィゥェォッャュョヮヵヶぁぃぅぇぉっゃゅょゎ";
const FULL = "アイウエオツヤユヨワカケあいうえおつやゆよわ";
const FULL_SIZE: ReadonlyMap<string, string> = new Map(
  charsOf(SMALL).map((ch, i) => [ch, charsOf(FULL)[i] ?? ch]),
);

/** A word's cells in the grid: a letter each (a syllable in Hindi, a kana, a character). */
export function cellsOf(pack: Pack, word: string): string[] {
  if (pack === "en" || pack === "bg") return charsOf(word);
  if (isWordLang(pack)) return charsOf(wordOf(pack, word) ?? foldWord(pack, word));
  if (pack === "hi") return aksharas(word);
  const chars = charsOf(word.normalize("NFC"));
  return pack === "ja" ? chars.map((ch) => FULL_SIZE.get(ch) ?? ch) : chars;
}

/** Filler letters, most common first, repeated by how common they are. */
const FILLER: Readonly<Partial<Record<Pack, string>>> = {
  en: "eeeeeeeeeeeeaaaaaaaaarrrrrrrriiiiiiiioooooooottttttttnnnnnnnsssssslllllcccccuuuudddppmmhhggbbffyywkvxzjq",
  bg: "ааааааааооооооооееееееееииииииииттттттнннннннррррррссссссвввввллллкккккдддддпппппммммззззяяяббггууччъъжжйшщцфхьюя",
};

const FILLERS = new Map<string, readonly string[]>();
/**
 * The cells filler comes from: the list above, or every cell of the theme's
 * words, so a Chinese grid is full of its other words' characters, near
 * misses for a two-character word.
 */
function fillerOf(pack: Pack, theme: number): readonly string[] {
  const given = FILLER[pack];
  if (given !== undefined) return charsOf(given);
  const key = `${pack}:${String(theme)}`;
  let cells = FILLERS.get(key);
  if (!cells) {
    cells = (THEMES[pack][theme]?.words ?? []).flatMap((w) => cellsOf(pack, w));
    FILLERS.set(key, cells);
  }
  return cells;
}

/** The eight directions, as [row step, column step]. */
export const DIRECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
  [0, -1],
  [-1, 0],
  [-1, -1],
  [1, -1],
];

export interface Placed {
  word: string;
  /** Its first and last cells (row * size + column). */
  from: number;
  to: number;
}

export interface Action {
  from: number;
  to: number;
}

export interface State {
  pack: Pack;
  size: Size;
  theme: number;
  /** The grid, row by row. */
  letters: string[];
  words: Placed[];
  /** Where each word was found (its first and last cells as selected), or null. */
  found: (Action | null)[];
  /** Selections that matched nothing (for the summary). */
  misses: number;
}

/** Tries to place a word; returns its cells, or null if it doesn't fit there. */
function fit(
  grid: (string | null)[],
  size: number,
  word: string[],
  row: number,
  col: number,
  [dr, dc]: readonly [number, number],
): number[] | null {
  const cells: number[] = [];
  for (let i = 0; i < word.length; i++) {
    const r = row + dr * i;
    const c = col + dc * i;
    if (r < 0 || r >= size || c < 0 || c >= size) return null;
    const cell = r * size + c;
    const there = grid[cell];
    if (there !== null && there !== word[i]) return null;
    cells.push(cell);
  }
  return cells;
}

export function initialState(raw: Config, seed: string): State {
  const { pack, size } = configFrom(raw);
  const rng = Rng.fromSeed(`word-search:${pack}:${String(size)}:${seed}`);
  const theme = rng.int(0, THEMES[pack].length - 1);
  const pool = rng.shuffle(
    (THEMES[pack][theme]?.words ?? []).filter((w) => cellsOf(pack, w).length <= size),
  );
  const grid: (string | null)[] = Array.from({ length: size * size }, () => null);
  const words: Placed[] = [];
  for (const word of pool) {
    if (words.length >= WORDS_FOR[size]) break;
    const letters = cellsOf(pack, word);
    // Random spots and directions until one fits (most do within a few tries).
    for (let attempt = 0; attempt < 300; attempt++) {
      const dir = DIRECTIONS[rng.int(0, DIRECTIONS.length - 1)] ?? [0, 1];
      const cells = fit(grid, size, letters, rng.int(0, size - 1), rng.int(0, size - 1), dir);
      if (!cells) continue;
      cells.forEach((cell, i) => {
        grid[cell] = letters[i] ?? null;
      });
      words.push({ word, from: cells[0] ?? 0, to: cells.at(-1) ?? 0 });
      break;
    }
  }
  const filler = fillerOf(pack, theme);
  const letters = grid.map((l) => l ?? rng.pick(filler));
  // The new packs' filler, drawn from the theme, would often spell a short
  // word again; it's drawn again there (English and Bulgarian keep their grids).
  if (FILLER[pack] === undefined) {
    for (let tries = 0; tries < 400; tries++) {
      const cell = spelledAgain(pack, size, letters, words, grid);
      if (cell === null) break;
      letters[cell] = rng.pick(filler);
    }
  }
  return { pack, size, theme, letters, words, found: words.map(() => null), misses: 0 };
}

/** A filler cell on a line that spells a word somewhere it wasn't placed, or null. */
function spelledAgain(
  pack: Pack,
  size: number,
  letters: readonly string[],
  words: readonly Placed[],
  placed: readonly (string | null)[],
): number | null {
  for (const w of words) {
    const want = cellsOf(pack, w.word);
    const home = new Set(line(size, w.from, w.to));
    for (let from = 0; from < size * size; from++) {
      if (letters[from] !== want[0]) continue;
      for (const [dr, dc] of DIRECTIONS) {
        const r = Math.floor(from / size) + dr * (want.length - 1);
        const c = (from % size) + dc * (want.length - 1);
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const cells = line(size, from, r * size + c) ?? [];
        if (cells.every((x) => home.has(x))) continue;
        if (cells.some((x, i) => letters[x] !== want[i])) continue;
        const free = cells.find((x) => placed[x] === null);
        if (free !== undefined) return free;
      }
    }
  }
  return null;
}

/** The cells from one cell to another, if they make a straight line (in one of the eight directions). */
export function line(size: number, from: number, to: number): number[] | null {
  const r0 = Math.floor(from / size);
  const c0 = from % size;
  const dr = Math.floor(to / size) - r0;
  const dc = (to % size) - c0;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  return Array.from({ length: steps + 1 }, (_, i) => (r0 + sr * i) * size + c0 + sc * i);
}

export const isSolved = (s: State): boolean => s.found.every((f) => f !== null);

/**
 * The word a selection marks, if any: a word still to find that its letters
 * spell, either way round (wherever it is, even where the filler happens
 * to spell it again).
 */
export function matched(s: State, from: number, to: number): number | null {
  const cells = line(s.size, from, to);
  if (!cells) return null;
  const spelled = cells.map((c) => s.letters[c] ?? "").join("");
  const back = [...cells]
    .reverse()
    .map((c) => s.letters[c] ?? "")
    .join("");
  const index = s.words.findIndex((w, i) => {
    if (s.found[i] !== null) return false;
    const cells = cellsOf(s.pack, w.word).join("");
    return cells === spelled || cells === back;
  });
  return index < 0 ? null : index;
}

// A replayed log can hold anything, so the action is checked as it arrived.
function apply(s: State, raw: Action): State {
  const action: unknown = raw;
  if (isSolved(s) || typeof action !== "object" || action === null) return s;
  const { from, to } = action as { from?: unknown; to?: unknown };
  const n = s.size * s.size;
  if (
    typeof from !== "number" ||
    typeof to !== "number" ||
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= n ||
    to >= n ||
    from === to ||
    !line(s.size, from, to)
  )
    return s;
  const index = matched(s, from, to);
  if (index === null) return { ...s, misses: s.misses + 1 };
  return { ...s, found: s.found.map((f, i) => (i === index ? { from, to } : f)) };
}

function result(s: State): GameResult | null {
  return isSolved(s) ? { completed: true } : null;
}

export const engine: RaceEngine<State, Action, Config> = {
  initialState,
  apply,
  progress: (s) => s.found.filter((f) => f !== null).length / Math.max(1, s.words.length),
  result,
};
