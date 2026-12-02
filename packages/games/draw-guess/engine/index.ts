// Draw & Guess (SPEC §20.6 #51): 3 to 10 players take turns drawing, each
// once a round, for 1 to 3 rounds.
//
// - The drawer chooses one of three words (from the game's pack, in an order
//   from the seed) and draws it; the drawing is streamed to the others as it's
//   made (the table's relay) and never recorded.
// - Everyone else guesses, as many times as they like up to 12 a turn: a
//   guess is one word in the language's letters (in Hindi, Japanese and
//   Chinese, its script: `textOf`). It's right when it's the word, folded,
//   or one of the other spellings the pack lists for it (a Japanese word's
//   reading in kana, a Spanish word's Latin American name). A guess one
//   letter away (two for a word of 8 letters or more) is close: only its
//   guesser and the drawer see it, with a hint.
// - The first to guess scores 10, then 8, 7, 6, and 5 for everyone after;
//   the drawer scores 4 for each player who guesses. The turn ends when all
//   have guessed, or when the drawer's clock runs out (or they give up).
// - The most points win; a tie is shared.
//
// The word is secret: a view shows it only to the drawer and those who have
// guessed it, the drawer's choices only to the drawer, a right guess's text
// only to its guesser and the drawer, and an offensive guess (the blocklist,
// ADR-0050, or `isBlockedText` in the languages without word lists) only to
// its guesser. Guesses don't wait their turn: they're side actions
// (`acceptsSide`), so they leave the drawer's clock alone. The drawer's
// moves are the only turn moves: choosing, and ending the turn, which is
// what a clock running out plays. Pure and deterministic.
import {
  charsOf,
  isTextLang,
  lexiconOf,
  Rng,
  textLength,
  textOf,
  wordOf,
  type GameResult,
  type TurnEngine,
} from "@kefche/game-sdk";
import { isBlockedText } from "@kefche/lexicons/text-blocked";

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

export interface Config {
  pack: Pack;
  rounds: 1 | 2 | 3;
}

export function configFrom(raw: unknown): Config {
  const r = raw as { pack?: unknown; rounds?: unknown } | undefined;
  return {
    pack: PACKS.find((p) => p === r?.pack) ?? "en",
    rounds: r?.rounds === 1 ? 1 : r?.rounds === 3 ? 3 : 2,
  };
}

interface Content {
  words: readonly string[];
  /** Other spellings that guess a word, by the word. */
  also?: Readonly<Record<string, readonly string[]>>;
}

const CONTENT: Readonly<Record<Pack, Content>> = { en, bg, de, es, fr, pt, ru, ar, hi, ja, zh };

/** Each pack's words, in order, as the drawer sees them. */
export const WORDS: Readonly<Record<Pack, readonly string[]>> = {
  en: en.words,
  bg: bg.words,
  de: de.words,
  es: es.words,
  fr: fr.words,
  pt: pt.words,
  ru: ru.words,
  ar: ar.words,
  hi: hi.words,
  ja: ja.words,
  zh: zh.words,
};

/** A typed word as the pack's language reads it: folded, or null if it isn't one. */
const keyOf = (pack: Pack, raw: string): string | null =>
  isTextLang(pack) ? textOf(pack, raw) : wordOf(pack, raw);

/** The folded spellings that guess a pack's word: the word, then the others listed for it. */
export function answersOf(pack: Pack, word: string): string[] {
  const keys = [word, ...(CONTENT[pack].also?.[word] ?? [])].map((w) => keyOf(pack, w));
  return [...new Set(keys.filter((k) => k !== null))];
}

/** How many letters a word shows as blanks. */
const lengthOf = (pack: Pack, word: string): number =>
  isTextLang(pack) ? textLength(word) : charsOf(keyOf(pack, word) ?? word).length;

export const CHOICES = 3;
/** Guesses a player may make in one turn. */
export const MAX_GUESSES = 12;
/** The longest guess, in letters. */
export const MAX_GUESS = 24;
/** Points for the first, second, … to guess; everyone after scores the last. */
export const GUESS_POINTS = [10, 8, 7, 6, 5] as const;
/** The drawer's points for each player who guesses. */
export const DRAWER_POINTS = 4;
const LAST_POINTS = 5;
/** What a view shows instead of a choice, or a word or guess it hides. */
export const HIDDEN_CHOICE = -1;
export const HIDDEN = "";

export type Action = { choose: number } | { end: true } | { guess: string; turn: number };

export interface Guess {
  seat: number;
  /** The guess, folded; HIDDEN in a view that may not see it. */
  text: string;
  mark: "wrong" | "close" | "right";
  /** On the blocklist: shown only to its guesser. */
  blocked: boolean;
}

export interface Turn {
  drawer: number;
  word: string;
  /** Who guessed it, in order. */
  found: number[];
}

export interface State {
  players: number;
  config: Config;
  /** Word indexes in the order they're offered; empty in a view. */
  order: number[];
  /** Turns played so far; the current one's drawer is turn % players. */
  turn: number;
  phase: "choose" | "draw";
  /** The drawer's choices (word indexes); HIDDEN_CHOICE to anyone else. */
  choices: number[];
  /** The word being drawn; HIDDEN to those who mayn't see it. */
  word: string;
  /** Its letters, which everyone sees as blanks. */
  length: number;
  found: number[];
  guesses: Guess[];
  scores: number[];
  history: Turn[];
  moves: number;
}

export const turns = (s: State): number => s.config.rounds * s.players;
export const over = (s: State): boolean => s.turn >= turns(s);
export const drawerOf = (s: State): number => s.turn % s.players;

function choicesFor(order: readonly number[], turn: number): number[] {
  return order.slice(turn * CHOICES, turn * CHOICES + CHOICES);
}

function initialState(raw: Config, seats: number, seed: string): State {
  const config = configFrom(raw);
  const order = Rng.fromSeed(`draw-guess:${seed}`).shuffle(WORDS[config.pack].map((_, i) => i));
  return {
    players: seats,
    config,
    order,
    turn: 0,
    phase: "choose",
    choices: choicesFor(order, 0),
    word: "",
    length: 0,
    found: [],
    guesses: [],
    scores: Array.from({ length: seats }, () => 0),
    history: [],
    moves: 0,
  };
}

/** How many single-letter edits turn one word into another (Levenshtein). */
export function distance(a: string, b: string): number {
  const x = charsOf(a);
  const y = charsOf(b);
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const next = [i];
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      next.push(Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + cost));
    }
    row = next;
  }
  return row[y.length] ?? 0;
}

/** Whether a wrong guess is close enough to say so. */
export function isClose(guess: string, word: string): boolean {
  const n = charsOf(word).length;
  if (n < 4) return false;
  return distance(guess, word) <= (n >= 8 ? 2 : 1);
}

/** A guess as the engine reads it: one word of the pack's letters, or null. */
export function guessOf(pack: Pack, raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > MAX_GUESS * 4) return null;
  const word = keyOf(pack, raw);
  return word !== null && charsOf(word).length <= MAX_GUESS ? word : null;
}

function legalActions(s: State, seat: number): Action[] {
  if (over(s) || seat !== drawerOf(s)) return [];
  if (s.phase === "choose") return s.choices.map((_, choose) => ({ choose }));
  return [{ end: true }];
}

function acceptsSide(s: State, seat: number, action: unknown): action is Action {
  if (over(s) || s.phase !== "draw" || typeof action !== "object" || action === null) return false;
  const { guess, turn } = action as { guess?: unknown; turn?: unknown };
  return (
    turn === s.turn &&
    seat >= 0 &&
    seat < s.players &&
    seat !== drawerOf(s) &&
    !s.found.includes(seat) &&
    s.guesses.filter((g) => g.seat === seat).length < MAX_GUESSES &&
    guessOf(s.config.pack, guess) !== null
  );
}

function nextTurn(s: State): State {
  const done: Turn = { drawer: drawerOf(s), word: s.word, found: s.found };
  const turn = s.turn + 1;
  return {
    ...s,
    turn,
    phase: "choose",
    choices: choicesFor(s.order, turn),
    word: "",
    length: 0,
    found: [],
    guesses: [],
    history: [...s.history, done],
  };
}

function applyAction(s: State, seat: number, action: Action): State {
  if ("guess" in action) {
    if (!acceptsSide(s, seat, action)) return s;
    const pack = s.config.pack;
    const text = guessOf(pack, action.guess) ?? "";
    const answers = answersOf(pack, s.word);
    const right = answers.includes(text);
    const guess: Guess = {
      seat,
      text,
      mark: right ? "right" : answers.some((a) => isClose(text, a)) ? "close" : "wrong",
      blocked: isTextLang(pack) ? isBlockedText(pack, text) : lexiconOf(pack, "blocked").has(text),
    };
    const moved = { ...s, moves: s.moves + 1, guesses: [...s.guesses, guess] };
    if (!right) return moved;
    const order = s.found.length;
    const scores = s.scores.map((v, i) =>
      i === seat
        ? v + (GUESS_POINTS[order] ?? LAST_POINTS)
        : i === drawerOf(s)
          ? v + DRAWER_POINTS
          : v,
    );
    const found = [...s.found, seat];
    const next = { ...moved, scores, found };
    return found.length >= s.players - 1 ? nextTurn(next) : next;
  }
  if (over(s) || seat !== drawerOf(s)) return s;
  if ("choose" in action) {
    const index = s.phase === "choose" ? s.choices[action.choose] : undefined;
    const word = index === undefined ? undefined : WORDS[s.config.pack][index];
    if (word === undefined) return s;
    return {
      ...s,
      moves: s.moves + 1,
      phase: "draw",
      word,
      length: lengthOf(s.config.pack, word),
    };
  }
  if (s.phase !== "draw") return s;
  return nextTurn({ ...s, moves: s.moves + 1 });
}

function currentSeats(s: State): number[] {
  return over(s) ? [] : [drawerOf(s)];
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

/** Whether `viewer` may see the guess's text. */
function sees(s: State, g: Guess, viewer: number | null): boolean {
  if (viewer === g.seat) return true;
  if (g.blocked) return false;
  return g.mark === "wrong" || viewer === drawerOf(s);
}

function view(s: State, seat: number | null): State {
  if (over(s)) return s;
  const drawer = drawerOf(s);
  const knows = seat === drawer || (seat !== null && s.found.includes(seat));
  return {
    ...s,
    order: [],
    choices: seat === drawer ? s.choices : s.choices.map(() => HIDDEN_CHOICE),
    word: knows ? s.word : HIDDEN,
    // A close guess is the guesser's and the drawer's alone.
    guesses: s.guesses
      .filter((g) => g.mark !== "close" || seat === g.seat || seat === drawer)
      .map((g) => (sees(s, g, seat) ? g : { ...g, text: HIDDEN })),
  };
}

/** A guess or a choice is shown in the view, not as a last move: only its own player sees it. */
function viewAction(action: Action, seat: number, viewer: number | null): Action | null {
  return "end" in action || viewer === seat ? action : null;
}

export const engine: TurnEngine<State, Action, Config> = {
  initialState,
  legalActions,
  acceptsSide,
  applyAction,
  currentSeats,
  result,
  view,
  viewAction,
};
