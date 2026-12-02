// Word Builder (SPEC §20.7 #61): 2 to 4 players build words crossword-style
// on a 15 × 15 board from racks of seven letter tiles.
//
// - A play puts one to seven tiles from your rack in one row or column, with
//   no gaps (squares already filled can sit between them). The first play
//   covers the centre square and makes a word of two letters or more; every
//   later one touches a tile already on the board.
// - Every word the play makes, along its line and across it, must be in the
//   language's dictionary (`lexiconOf`, ADR-0050). Offensive words are still
//   words: the blocklist only keeps them from bots.
// - A word scores its letters' values, a letter square doubling or tripling
//   its tile's and a word square doubling or tripling the word, but only on
//   the squares the play covers. Using all seven tiles at once scores 50 more.
//   A blank tile is any letter, and scores nothing.
// - Instead of playing, swap one to seven tiles for new ones while the bag
//   holds seven or more, or pass.
// - The game ends when a player uses their last tile with the bag empty
//   (they gain the value of everyone's tiles left, which each other player
//   loses), or after every player has passed or swapped twice in a row
//   (everyone loses the value of their own tiles). The most points win.
//
// The board, its bonus squares and the tiles are kefche's own (TILES says
// how they were made). The racks and the bag are secret: a view shows only
// the viewer's own rack, and the bag's size. Plays are built by hand, so
// `accepts` checks one; `legalActions` offers a pass, for a clock running out.
// Pure and deterministic.
import {
  ALPHABETS,
  charsOf,
  lexiconOf,
  Rng,
  type GameResult,
  type Lexicon,
  type RngState,
  type TurnEngine,
} from "@kefche/game-sdk";

export const PACKS = ["en", "bg", "de", "es", "fr", "pt", "ru", "ar"] as const;
export type Pack = (typeof PACKS)[number];

export interface Config {
  pack: Pack;
}

export function configFrom(raw: unknown): Config {
  const r = raw as { pack?: unknown } | undefined;
  return { pack: PACKS.find((p) => p === r?.pack) ?? "en" };
}

export const SIZE = 15;
export const CELLS = SIZE * SIZE;
export const CENTRE = 112;
export const RACK = 7;
export const FULL_RACK_BONUS = 50;
/** A blank tile in a rack or the bag. */
export const BLANK = "?";
/** A tile someone else holds, or one still in the bag, in a view. */
export const HIDDEN = "";
/** Blank tiles in each bag. */
export const BLANKS = 2;

export type Bonus = "" | "dl" | "tl" | "dw" | "tw";

// kefche's own layout, the same under every reflection: d, t letter ×2 and
// ×3; D, T word ×2 and ×3. The centre (D) is where the first word goes.
const LAYOUT = [
  "d..T.......T..d",
  ".....D...D.....",
  "...d..t.t..d...",
  "T.d..d.D.d..d.T",
  "....D.....D....",
  ".D.d.t...t.d.D.",
  "..t....d....t..",
  "...D..dDd..D...",
  "..t....d....t..",
  ".D.d.t...t.d.D.",
  "....D.....D....",
  "T.d..d.D.d..d.T",
  "...d..t.t..d...",
  ".....D...D.....",
  "d..T.......T..d",
];
const BONUS_OF: Readonly<Record<string, Bonus>> = { d: "dl", t: "tl", D: "dw", T: "tw" };
/** Each square's bonus, by cell (row × 15 + column). */
export const BONUSES: readonly Bonus[] = LAYOUT.join("")
  .split("")
  .map((ch) => BONUS_OF[ch] ?? "");

/**
 * Each language's tiles: how many, and each one's points. Made from the
 * dictionary itself: each letter's share of the letters in its 2- to
 * 8-letter words gave 98 tiles in proportion (at least one each; English S,
 * which plurals inflate, held to 4; Bulgarian Ь, under 0.1%, left to the
 * blanks), and its points grew with its rarity (the commonest letter's share
 * over its own, to the power 0.7, rounded to 1, 2, 3, 4, 5, 6, 8 or 10).
 * German, Spanish, French, Portuguese, Russian and Arabic were counted the
 * same way in their common words, as their dictionaries list every inflected
 * form; letters under 0.1 % there are left to the blanks (German q, Spanish
 * and Portuguese k and w, Portuguese y, French w, Russian э and ъ).
 */
export const TILES: Readonly<Record<Pack, Readonly<Record<string, readonly [number, number]>>>> = {
  en: {
    e: [10, 1],
    s: [4, 1],
    a: [7, 1],
    i: [7, 1],
    r: [7, 1],
    o: [6, 2],
    n: [5, 2],
    t: [5, 2],
    l: [5, 2],
    d: [4, 2],
    u: [4, 2],
    c: [4, 2],
    g: [3, 3],
    p: [3, 3],
    m: [3, 3],
    h: [3, 3],
    b: [3, 3],
    y: [3, 4],
    f: [2, 4],
    k: [2, 4],
    w: [2, 5],
    v: [2, 6],
    z: [1, 10],
    x: [1, 10],
    j: [1, 10],
    q: [1, 10],
  },
  bg: {
    а: [10, 1],
    и: [7, 1],
    е: [7, 1],
    о: [6, 1],
    т: [5, 2],
    л: [5, 2],
    н: [5, 2],
    р: [4, 2],
    в: [4, 2],
    п: [4, 2],
    с: [3, 2],
    я: [3, 3],
    к: [3, 3],
    з: [3, 3],
    м: [3, 3],
    д: [3, 3],
    у: [3, 3],
    х: [2, 3],
    ъ: [2, 4],
    щ: [2, 4],
    б: [2, 4],
    ш: [2, 4],
    ч: [2, 5],
    г: [2, 5],
    ж: [2, 8],
    й: [1, 8],
    ц: [1, 10],
    ф: [1, 10],
    ю: [1, 10],
  },
  de: {
    e: [17, 1],
    n: [8, 2],
    t: [8, 2],
    r: [8, 2],
    s: [6, 2],
    a: [5, 2],
    i: [5, 2],
    l: [5, 2],
    h: [4, 3],
    g: [4, 3],
    u: [3, 3],
    b: [3, 4],
    o: [2, 4],
    m: [2, 4],
    k: [2, 4],
    c: [2, 4],
    f: [2, 4],
    d: [2, 4],
    p: [1, 5],
    z: [1, 6],
    w: [1, 6],
    ä: [1, 8],
    ü: [1, 8],
    v: [1, 10],
    ö: [1, 10],
    j: [1, 10],
    y: [1, 10],
    x: [1, 10],
  },
  es: {
    a: [15, 1],
    e: [10, 1],
    o: [9, 1],
    r: [8, 1],
    s: [7, 2],
    i: [6, 2],
    n: [5, 2],
    t: [5, 2],
    c: [4, 2],
    l: [4, 2],
    d: [4, 2],
    u: [3, 3],
    m: [3, 3],
    p: [2, 3],
    b: [2, 4],
    g: [2, 5],
    v: [1, 5],
    f: [1, 8],
    h: [1, 8],
    j: [1, 8],
    z: [1, 10],
    q: [1, 10],
    y: [1, 10],
    ñ: [1, 10],
    x: [1, 10],
  },
  fr: {
    e: [16, 1],
    r: [9, 2],
    a: [8, 2],
    s: [8, 2],
    i: [7, 2],
    t: [6, 2],
    n: [6, 2],
    o: [5, 2],
    u: [5, 2],
    l: [4, 3],
    c: [4, 3],
    p: [3, 3],
    m: [2, 4],
    d: [2, 4],
    g: [2, 5],
    b: [2, 5],
    v: [1, 5],
    f: [1, 5],
    h: [1, 6],
    z: [1, 10],
    q: [1, 10],
    x: [1, 10],
    y: [1, 10],
    j: [1, 10],
    k: [1, 10],
  },
  pt: {
    a: [15, 1],
    e: [10, 1],
    o: [10, 1],
    r: [8, 1],
    i: [7, 2],
    s: [7, 2],
    t: [5, 2],
    c: [4, 2],
    n: [4, 2],
    d: [4, 2],
    m: [4, 3],
    u: [4, 3],
    l: [3, 3],
    p: [2, 3],
    v: [2, 4],
    g: [2, 4],
    b: [1, 5],
    f: [1, 6],
    h: [1, 6],
    j: [1, 10],
    x: [1, 10],
    z: [1, 10],
    q: [1, 10],
  },
  ru: {
    о: [9, 1],
    а: [9, 1],
    е: [7, 1],
    и: [7, 1],
    т: [6, 1],
    р: [5, 1],
    н: [5, 2],
    л: [5, 2],
    с: [5, 2],
    к: [4, 2],
    у: [4, 2],
    в: [3, 2],
    п: [3, 2],
    д: [3, 2],
    м: [3, 2],
    ы: [2, 3],
    б: [2, 3],
    я: [2, 3],
    ь: [2, 3],
    з: [2, 3],
    г: [1, 4],
    й: [1, 4],
    ч: [1, 4],
    ж: [1, 4],
    ш: [1, 4],
    х: [1, 5],
    ю: [1, 5],
    ц: [1, 8],
    щ: [1, 10],
    ф: [1, 10],
  },
  ar: {
    ا: [13, 1],
    ي: [9, 1],
    ت: [8, 1],
    م: [6, 2],
    ن: [6, 2],
    ر: [5, 2],
    ل: [5, 2],
    و: [5, 2],
    ه: [4, 2],
    ب: [3, 3],
    ع: [3, 3],
    د: [3, 3],
    ك: [3, 3],
    ق: [3, 3],
    س: [3, 3],
    ف: [2, 3],
    ح: [2, 3],
    ة: [2, 4],
    ج: [2, 4],
    خ: [1, 5],
    ط: [1, 5],
    ص: [1, 5],
    ش: [1, 6],
    ض: [1, 6],
    ز: [1, 8],
    ذ: [1, 8],
    غ: [1, 10],
    ث: [1, 10],
    ظ: [1, 10],
    ء: [1, 10],
  },
};

/** A tile's points (a blank, or a letter with no tiles, scores nothing). */
export const valueOf = (pack: Pack, letter: string): number => TILES[pack][letter]?.[1] ?? 0;

/** The letters a blank can be: the whole alphabet. */
export const lettersOf = (pack: Pack): string[] => charsOf(ALPHABETS[pack]);

export interface Placed {
  cell: number;
  letter: string;
  /** A blank tile played as `letter`. */
  blank?: true;
}

export type Action = { place: Placed[] } | { exchange: string[] } | { pass: true };

export interface Word {
  word: string;
  cells: number[];
  points: number;
}

export interface Play {
  seat: number;
  kind: "place" | "exchange" | "pass";
  /** The words a placement made, its main word first. */
  words: Word[];
  score: number;
  /** Tiles placed or swapped. */
  tiles: number;
  /** The squares a placement covered. */
  cells: number[];
}

export interface State {
  players: number;
  config: Config;
  /** Each square's letter, "" while empty. */
  board: string[];
  /** Squares holding a blank tile. */
  blanks: number[];
  /** Each seat's tiles; others' are HIDDEN in a view. */
  racks: string[][];
  /** The tiles still to draw, the next last; all HIDDEN in a view. */
  bag: string[];
  /** Shuffles the bag after a swap; zeros in a view. */
  rng: RngState;
  scores: number[];
  turn: number;
  /** Turns in a row without a placement. */
  idle: number;
  plays: Play[];
  /** The end's adjustments for tiles left, once the game is over. */
  final: number[] | null;
  moves: number;
}

export const over = (s: State): boolean => s.final !== null;

const row = (cell: number): number => Math.floor(cell / SIZE);
const col = (cell: number): number => cell % SIZE;
const valid = (cell: number): boolean => Number.isInteger(cell) && cell >= 0 && cell < CELLS;

/** The bag a game starts with, in order. */
export function fullBag(pack: Pack): string[] {
  const bag: string[] = [];
  for (const [letter, [count]] of Object.entries(TILES[pack])) {
    for (let i = 0; i < count; i++) bag.push(letter);
  }
  for (let i = 0; i < BLANKS; i++) bag.push(BLANK);
  return bag;
}

function initialState(raw: Config, seats: number, seed: string): State {
  const config = configFrom(raw);
  const rng = Rng.fromSeed(`word-builder:${seed}`);
  const bag = rng.shuffle(fullBag(config.pack));
  const racks = Array.from({ length: seats }, () => bag.splice(-RACK, RACK));
  return {
    players: seats,
    config,
    board: Array.from({ length: CELLS }, () => ""),
    blanks: [],
    racks,
    bag,
    rng: rng.state,
    scores: Array.from({ length: seats }, () => 0),
    turn: 0,
    idle: 0,
    plays: [],
    final: null,
    moves: 0,
  };
}

/** Whether a rack holds these tiles (a blank tile as BLANK). */
export function holds(rack: readonly string[], tiles: readonly string[]): boolean {
  const left = [...rack];
  for (const t of tiles) {
    const at = left.indexOf(t);
    if (at < 0) return false;
    left.splice(at, 1);
  }
  return true;
}

/** A rack without these tiles (which it holds). */
function without(rack: readonly string[], tiles: readonly string[]): string[] {
  const left = [...rack];
  for (const t of tiles) {
    const at = left.indexOf(t);
    if (at >= 0) left.splice(at, 1);
  }
  return left;
}

/** The rack tile a placed tile uses. */
export const tileOf = (p: Placed): string => (p.blank ? BLANK : p.letter);

export type Verdict =
  | { ok: true; words: Word[]; score: number }
  | {
      ok: false;
      /**
       * cells: off the board, taken, twice or not a letter; line: not in one
       * row or column; gap: an empty square between; centre: the first play
       * misses the centre; touch: nothing on the board touched; short: no
       * word of two letters; word: not in the dictionary (`word` says which).
       */
      reason: "cells" | "line" | "gap" | "centre" | "touch" | "short" | "word";
      word?: string;
    };

/**
 * Judges a placement on a board: where its tiles go, the words they make and
 * what they score. The rack is checked separately (`holds`).
 */
export function judge(
  pack: Pack,
  board: readonly string[],
  blanks: readonly number[],
  tiles: readonly Placed[],
  lexicon: Lexicon = lexiconOf(pack, "all"),
): Verdict {
  const letters = new Set(lettersOf(pack));
  const cells = tiles.map((t) => t.cell);
  if (
    tiles.length === 0 ||
    tiles.length > RACK ||
    new Set(cells).size !== cells.length ||
    tiles.some((t) => !valid(t.cell) || board[t.cell] !== "" || !letters.has(t.letter))
  )
    return { ok: false, reason: "cells" };
  const first = cells[0] ?? 0;
  const across = cells.every((c) => row(c) === row(first));
  const down = cells.every((c) => col(c) === col(first));
  if (!across && !down) return { ok: false, reason: "line" };
  const placed = new Map(tiles.map((t) => [t.cell, t]));
  const at = (cell: number): string => placed.get(cell)?.letter ?? board[cell] ?? "";
  const step = (dir: "across" | "down") => (dir === "across" ? 1 : SIZE);
  const inLine = (from: number, to: number, dir: "across" | "down") =>
    valid(to) && (dir === "down" || row(from) === row(to));
  // One tile: its main line is the one with a neighbour (across first).
  const dir: "across" | "down" =
    tiles.length > 1
      ? across
        ? "across"
        : "down"
      : [first - 1, first + 1].some((c) => inLine(first, c, "across") && at(c) !== "")
        ? "across"
        : "down";
  const d = step(dir);
  const lo = Math.min(...cells);
  const hi = Math.max(...cells);
  for (let c = lo; c <= hi; c += d) if (at(c) === "") return { ok: false, reason: "gap" };
  const empty = board.every((l) => l === "");
  if (empty) {
    if (!placed.has(CENTRE)) return { ok: false, reason: "centre" };
  } else {
    const touches = cells.some((c) =>
      [c - 1, c + 1, c - SIZE, c + SIZE].some(
        (n) => inLine(c, n, Math.abs(n - c) === 1 ? "across" : "down") && board[n] !== "",
      ),
    );
    if (!touches) return { ok: false, reason: "touch" };
  }
  const blank = new Set(blanks);
  /** The word through `cell` along a direction, if it has two letters or more. */
  const wordAt = (cell: number, dirOf: "across" | "down"): Word | null => {
    const s = step(dirOf);
    let start = cell;
    while (inLine(start, start - s, dirOf) && at(start - s) !== "") start -= s;
    const span: number[] = [];
    for (
      let c = start;
      valid(c) && at(c) !== "" && (span.length === 0 || inLine(c - s, c, dirOf));
      c += s
    )
      span.push(c);
    if (span.length < 2) return null;
    let sum = 0;
    let times = 1;
    for (const c of span) {
      const tile = placed.get(c);
      const worth = tile
        ? tile.blank
          ? 0
          : valueOf(pack, tile.letter)
        : blank.has(c)
          ? 0
          : valueOf(pack, at(c));
      const bonus = tile ? BONUSES[c] : "";
      sum += worth * (bonus === "dl" ? 2 : bonus === "tl" ? 3 : 1);
      if (bonus === "dw") times *= 2;
      if (bonus === "tw") times *= 3;
    }
    return { word: span.map(at).join(""), cells: span, points: sum * times };
  };
  const words: Word[] = [];
  const main = wordAt(first, dir);
  if (main) words.push(main);
  const other = dir === "across" ? "down" : "across";
  for (const c of cells) {
    const cross = wordAt(c, other);
    if (cross) words.push(cross);
  }
  if (words.length === 0) return { ok: false, reason: "short" };
  const wrong = words.find((w) => !lexicon.has(w.word));
  if (wrong) return { ok: false, reason: "word", word: wrong.word };
  const score =
    words.reduce((n, w) => n + w.points, 0) + (tiles.length === RACK ? FULL_RACK_BONUS : 0);
  return { ok: true, words, score };
}

/** The points of the tiles in a rack (blanks and hidden tiles score nothing). */
export const rackPoints = (pack: Pack, rack: readonly string[]): number =>
  rack.reduce((n, t) => n + valueOf(pack, t), 0);

/** Swapping needs a full rack's worth of tiles in the bag. */
export const canExchange = (s: State): boolean => s.bag.length >= RACK;

/** A placement as the engine reads it: tiles with whole cells and single letters. */
function placementOf(raw: unknown): Placed[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > RACK) return null;
  const out: Placed[] = [];
  for (const item of raw as unknown[]) {
    if (typeof item !== "object" || item === null) return null;
    const { cell, letter, blank } = item as { cell?: unknown; letter?: unknown; blank?: unknown };
    if (typeof cell !== "number" || typeof letter !== "string") return null;
    if (blank !== undefined && blank !== true) return null;
    out.push(blank ? { cell, letter, blank: true } : { cell, letter });
  }
  return out;
}

function accepts(s: State, seat: number, action: unknown): action is Action {
  if (over(s) || seat !== s.turn || typeof action !== "object" || action === null) return false;
  const rack = s.racks[seat] ?? [];
  if ("pass" in action) return (action as { pass?: unknown }).pass === true;
  if ("exchange" in action) {
    const tiles = (action as { exchange?: unknown }).exchange;
    return (
      Array.isArray(tiles) &&
      tiles.length > 0 &&
      tiles.length <= RACK &&
      tiles.every((t) => typeof t === "string") &&
      canExchange(s) &&
      holds(rack, tiles)
    );
  }
  const tiles = placementOf((action as { place?: unknown }).place);
  return (
    tiles !== null &&
    holds(rack, tiles.map(tileOf)) &&
    judge(s.config.pack, s.board, s.blanks, tiles).ok
  );
}

/** Draws up to `n` tiles from the end of the bag. */
function draw(bag: readonly string[], n: number): { drawn: string[]; bag: string[] } {
  const take = Math.min(n, bag.length);
  return { drawn: bag.slice(bag.length - take), bag: bag.slice(0, bag.length - take) };
}

function finish(s: State, out: number | null): State {
  const left = s.racks.map((r) => rackPoints(s.config.pack, r));
  const final = left.map((points, seat) =>
    seat === out ? left.reduce((n, p) => n + p, 0) : -points,
  );
  return { ...s, final, scores: s.scores.map((v, seat) => v + (final[seat] ?? 0)) };
}

const next = (s: State, seat: number): number => (seat + 1) % s.players;

function idleTurn(s: State, seat: number, play: Play): State {
  const moved = { ...s, idle: s.idle + 1, plays: [...s.plays, play], turn: next(s, seat) };
  return moved.idle >= 2 * s.players ? finish(moved, null) : moved;
}

function applyAction(s: State, seat: number, action: Action): State {
  if (!accepts(s, seat, action)) return s;
  const base = { ...s, moves: s.moves + 1 };
  const rack = s.racks[seat] ?? [];
  if ("pass" in action)
    return idleTurn(base, seat, { seat, kind: "pass", words: [], score: 0, tiles: 0, cells: [] });
  if ("exchange" in action) {
    const kept = without(rack, action.exchange);
    const { drawn, bag } = draw(s.bag, action.exchange.length);
    const rng = new Rng(s.rng);
    const shuffled = rng.shuffle([...bag, ...action.exchange]);
    const racks = s.racks.map((r, i) => (i === seat ? [...kept, ...drawn] : r));
    return idleTurn({ ...base, racks, bag: shuffled, rng: rng.state }, seat, {
      seat,
      kind: "exchange",
      words: [],
      score: 0,
      tiles: action.exchange.length,
      cells: [],
    });
  }
  const tiles = placementOf(action.place) ?? [];
  const verdict = judge(s.config.pack, s.board, s.blanks, tiles);
  if (!verdict.ok) return s;
  const board = [...s.board];
  for (const t of tiles) board[t.cell] = t.letter;
  const kept = without(rack, tiles.map(tileOf));
  const { drawn, bag } = draw(s.bag, tiles.length);
  const filled = [...kept, ...drawn];
  const scores = s.scores.map((v, i) => (i === seat ? v + verdict.score : v));
  const placed: State = {
    ...base,
    board,
    blanks: [...s.blanks, ...tiles.filter((t) => t.blank).map((t) => t.cell)],
    racks: s.racks.map((r, i) => (i === seat ? filled : r)),
    bag,
    scores,
    idle: 0,
    turn: next(s, seat),
    plays: [
      ...s.plays,
      {
        seat,
        kind: "place",
        words: verdict.words,
        score: verdict.score,
        tiles: tiles.length,
        cells: tiles.map((t) => t.cell),
      },
    ],
  };
  return filled.length === 0 && bag.length === 0 ? finish(placed, seat) : placed;
}

/** A pass, for a clock running out: plays are built by hand and checked by `accepts`. */
function legalActions(s: State, seat: number): Action[] {
  return over(s) || seat !== s.turn ? [] : [{ pass: true }];
}

function currentSeats(s: State): number[] {
  return over(s) ? [] : [s.turn];
}

function result(s: State): GameResult | null {
  if (!over(s)) return null;
  const best = Math.max(...s.scores);
  const top = s.scores.filter((v) => v === best).length;
  return {
    completed: true,
    outcome: s.scores.map((v) => (v === best ? (top === 1 ? 1 : 0.5) : 0)),
  };
}

/** Only your own rack shows, and the bag's size; everything once the game is over. */
function view(s: State, seat: number | null): State {
  if (over(s)) return s;
  return {
    ...s,
    racks: s.racks.map((r, i) => (i === seat ? r : r.map(() => HIDDEN))),
    bag: s.bag.map(() => HIDDEN),
    rng: [0, 0, 0, 0],
  };
}

/** Which tiles a player swapped is theirs alone; placements and passes are public. */
function viewAction(action: Action, seat: number, viewer: number | null): Action | null {
  return "exchange" in action && viewer !== seat
    ? { exchange: action.exchange.map(() => HIDDEN) }
    : action;
}

export const engine: TurnEngine<State, Action, Config> = {
  initialState,
  legalActions,
  accepts,
  applyAction,
  currentSeats,
  result,
  view,
  viewAction,
};
