// Word Builder's move generator, for the bots (and the server's fixture): every
// placement a rack can make on a board, with what it scores. The classic
// method for a dictionary read forwards (Appel and Jacobson, 1988):
//
// - Anchors: the empty squares next to a tile (the centre on an empty board).
//   Every play covers at least one.
// - Cross-checks: for each empty square, the letters that make a word with
//   the tiles above and below it, and those tiles' points.
// - For each anchor, every left part the rack can make on the free squares
//   before it (or the tiles already there), carried on through the anchor
//   and beyond, letter by letter along the dictionary.
//
// Plays down are found as plays across on the board turned over its
// diagonal. Scores are counted as the engine's `judge` counts them (the
// checks compare the two). The search stops at the deadline and returns
// what it has found so far.
import type { Lexicon, LexiconNode } from "@kefche/game-sdk";

import {
  BLANK,
  BONUSES,
  CENTRE,
  FULL_RACK_BONUS,
  RACK,
  SIZE,
  valueOf,
  type Pack,
  type Placed,
} from "./index";

export interface Move {
  tiles: Placed[];
  score: number;
  /** Every word the play makes, its main word first. */
  words: string[];
}

export interface FindOptions {
  lexicon: Lexicon;
  /** Stop once `now()` passes `deadline` (checked every 256 steps). */
  now?: () => number;
  deadline?: number;
}

/** Thrown to unwind the search at the deadline. */
class OutOfTime extends Error {}

interface Cross {
  /** The letters this square may take, or null for any. */
  allowed: Set<string> | null;
  /** Points of the tiles it joins across the line. */
  points: number;
  prefix: string;
  suffix: string;
}

interface Tile {
  pos: number;
  letter: string;
  blank: boolean;
  placed: boolean;
}

/**
 * Every placement `rack` can make (BLANK for a blank tile) on a board of
 * letters ("" for empty) with blank tiles at `blanks`.
 */
export function findMoves(
  pack: Pack,
  board: readonly string[],
  blanks: readonly number[],
  rack: readonly string[],
  { lexicon, now, deadline = Infinity }: FindOptions,
): Move[] {
  const blank = new Set(blanks);
  const empty = board.every((l) => l === "");
  const found = new Map<string, Move>();
  let steps = 0;
  const tick = () => {
    if (now && ++steps % 256 === 0 && now() > deadline) throw new OutOfTime();
  };

  // The rack's letters, with blanks apart.
  const counts = new Map<string, number>();
  let blanksHeld = 0;
  for (const t of rack) {
    if (t === BLANK) blanksHeld++;
    else counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  /** Takes a letter from the rack (or a blank as it), runs `go`, and puts it back. */
  const withTile = (letter: string, go: (asBlank: boolean) => void) => {
    const n = counts.get(letter) ?? 0;
    if (n > 0) {
      counts.set(letter, n - 1);
      go(false);
      counts.set(letter, n);
    } else if (blanksHeld > 0) {
      blanksHeld--;
      go(true);
      blanksHeld++;
    }
  };

  const search = (transpose: boolean) => {
    // Square (line, pos) as read in this direction.
    const cellOf = (line: number, pos: number) =>
      transpose ? pos * SIZE + line : line * SIZE + pos;
    const letterAt = (line: number, pos: number) =>
      line < 0 || line >= SIZE || pos < 0 || pos >= SIZE ? "" : (board[cellOf(line, pos)] ?? "");
    const worthAt = (line: number, pos: number) => {
      const cell = cellOf(line, pos);
      return blank.has(cell) ? 0 : valueOf(pack, board[cell] ?? "");
    };

    // Cross-checks for the empty squares.
    const cross: (Cross | null)[] = [];
    for (let line = 0; line < SIZE; line++) {
      for (let pos = 0; pos < SIZE; pos++) {
        if (letterAt(line, pos) !== "") {
          cross.push(null);
          continue;
        }
        let prefix = "";
        let points = 0;
        for (let l = line - 1; letterAt(l, pos) !== ""; l--) {
          prefix = letterAt(l, pos) + prefix;
          points += worthAt(l, pos);
        }
        let suffix = "";
        for (let l = line + 1; letterAt(l, pos) !== ""; l++) {
          suffix += letterAt(l, pos);
          points += worthAt(l, pos);
        }
        if (prefix === "" && suffix === "") {
          cross.push({ allowed: null, points: 0, prefix, suffix });
          continue;
        }
        const allowed = new Set<string>();
        const start = prefix === "" ? { node: lexicon.root } : lexicon.walk(prefix);
        if (start) {
          for (const edge of lexicon.next(start.node)) {
            const end = suffix === "" ? edge : lexicon.walk(suffix, edge.node);
            if (end?.word) allowed.add(edge.letter);
          }
        }
        cross.push({ allowed, points, prefix, suffix });
      }
    }
    const crossAt = (line: number, pos: number) => cross[line * SIZE + pos] ?? null;
    const isAnchor = (line: number, pos: number) =>
      letterAt(line, pos) === "" &&
      (empty
        ? !transpose && cellOf(line, pos) === CENTRE
        : letterAt(line - 1, pos) !== "" ||
          letterAt(line + 1, pos) !== "" ||
          letterAt(line, pos - 1) !== "" ||
          letterAt(line, pos + 1) !== "");

    for (let line = 0; line < SIZE; line++) {
      // The word being built, left to right.
      const word: Tile[] = [];

      const record = () => {
        const tiles = word.filter((w) => w.placed);
        if (word.length < 2 || tiles.length === 0) return;
        let sum = 0;
        let times = 1;
        let crossings = 0;
        const words = [word.map((w) => w.letter).join("")];
        for (const w of word) {
          if (!w.placed) {
            sum += worthAt(line, w.pos);
            continue;
          }
          const bonus = BONUSES[cellOf(line, w.pos)];
          const lm = bonus === "dl" ? 2 : bonus === "tl" ? 3 : 1;
          const wm = bonus === "dw" ? 2 : bonus === "tw" ? 3 : 1;
          const worth = w.blank ? 0 : valueOf(pack, w.letter) * lm;
          sum += worth;
          times *= wm;
          const c = crossAt(line, w.pos);
          if (c && (c.prefix !== "" || c.suffix !== "")) {
            crossings += (c.points + worth) * wm;
            words.push(c.prefix + w.letter + c.suffix);
          }
        }
        const score = sum * times + crossings + (tiles.length === RACK ? FULL_RACK_BONUS : 0);
        const placed: Placed[] = tiles.map((w) =>
          w.blank
            ? { cell: cellOf(line, w.pos), letter: w.letter, blank: true }
            : { cell: cellOf(line, w.pos), letter: w.letter },
        );
        const key = placed
          .map((p) => `${String(p.cell)}${p.blank ? BLANK : ""}${p.letter}`)
          .sort()
          .join(",");
        if (!found.has(key)) found.set(key, { tiles: placed, score, words });
      };

      /** Carries the word on from `pos`, past the anchor at `anchorPos`. */
      const extend = (node: LexiconNode, isWord: boolean, pos: number, anchorPos: number) => {
        tick();
        if (pos >= SIZE || letterAt(line, pos) === "") {
          if (isWord && pos > anchorPos) record();
          if (pos >= SIZE) return;
          const c = crossAt(line, pos);
          for (const edge of lexicon.next(node)) {
            if (c?.allowed && !c.allowed.has(edge.letter)) continue;
            withTile(edge.letter, (asBlank) => {
              word.push({ pos, letter: edge.letter, blank: asBlank, placed: true });
              extend(edge.node, edge.word, pos + 1, anchorPos);
              word.pop();
            });
          }
          return;
        }
        const letter = letterAt(line, pos);
        const edge = lexicon.step(node, letter);
        if (!edge) return;
        word.push({ pos, letter, blank: false, placed: false });
        extend(edge.node, edge.word, pos + 1, anchorPos);
        word.pop();
      };

      /** Left parts of up to `room` more tiles on the free squares before the anchor. */
      const part: { letter: string; blank: boolean }[] = [];
      const leftPart = (node: LexiconNode, room: number, anchorPos: number) => {
        tick();
        const start = anchorPos - part.length;
        part.forEach((p, i) => {
          word.push({ pos: start + i, letter: p.letter, blank: p.blank, placed: true });
        });
        extend(node, false, anchorPos, anchorPos);
        word.length = 0;
        if (room === 0) return;
        for (const edge of lexicon.next(node)) {
          withTile(edge.letter, (asBlank) => {
            part.push({ letter: edge.letter, blank: asBlank });
            leftPart(edge.node, room - 1, anchorPos);
            part.pop();
          });
        }
      };

      for (let pos = 0; pos < SIZE; pos++) {
        if (!isAnchor(line, pos)) continue;
        if (letterAt(line, pos - 1) !== "") {
          // The tiles already before the anchor are its left part.
          let from = pos - 1;
          while (letterAt(line, from - 1) !== "") from--;
          let at: { node: LexiconNode; word: boolean } | null = {
            node: lexicon.root,
            word: false,
          };
          for (let p = from; p < pos && at; p++) {
            at = lexicon.step(at.node, letterAt(line, p));
            word.push({ pos: p, letter: letterAt(line, p), blank: false, placed: false });
          }
          if (at) extend(at.node, false, pos, pos);
          word.length = 0;
          continue;
        }
        // The free squares before the anchor that aren't anchors themselves.
        let room = 0;
        while (
          room < RACK - 1 &&
          pos - room - 1 >= 0 &&
          letterAt(line, pos - room - 1) === "" &&
          !isAnchor(line, pos - room - 1)
        )
          room++;
        leftPart(lexicon.root, room, pos);
      }
    }
  };

  try {
    search(false);
    search(true);
  } catch (e) {
    if (!(e instanceof OutOfTime)) throw e;
  }
  return [...found.values()];
}
