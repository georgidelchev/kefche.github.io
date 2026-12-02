// Mini Crossword's puzzle generator (Phase 13, SPEC §20.7 #68): fills 5 × 5
// grids from a language's clue bank, and adds them to its puzzle bank.
//
//   pnpm crossword:generate --lang bg --daily 100 --practice 30
//
// - The clue bank (content/clues.<lang>.tsv) is written by hand: one word
//   and its clue a line, separated by a tab. Every answer in a grid has a
//   clue someone wrote and checked.
// - A language may also have a word pool (content/pool.<lang>.txt, one word
//   a line): the words its grids are searched from, besides the clue bank's.
//   A wide pool fills grids that a few hundred words can't. Words with a
//   clue are tried first. When the grids use pool words without a clue,
//   nothing is written: the missing words are listed. Clue them and run it
//   again; each run needs fewer, and the one that needs none writes the
//   puzzles.
// - The puzzle bank (content/<lang>.json) holds the daily puzzles (d001, …)
//   and the practice ones (p001, …), each with its grid and its own copy of
//   the clues. A puzzle already there is never changed: the daily schedule
//   (public.daily_crosswords) and old games' replays refer to it by its id.
//   This only adds puzzles until there are as many as asked for.
// - A word appears at most MAX_USES times in a bank, and never in either of
//   the PREVIOUS puzzles before it, and no grid twice.
// - The same banks give the same puzzles: each one's search is seeded with
//   its id.
// CONTENT.md says how to write the clues, review the puzzles and schedule them.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { ALPHABETS, foldWord } from "../../../game-sdk/src/words.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTENT = join(HERE, "..", "content");
const BLOCKED = join(HERE, "..", "..", "..", "lexicons", "blocked");
/** A word of 3 to 5 of the language's letters, as the word kit folds them. */
const LETTERS = Object.fromEntries(
  Object.entries(ALPHABETS).map(([lang, letters]) => [
    lang,
    new RegExp(`^[${letters}]{3,5}$`, "u"),
  ]),
);
const MAX_USES = 6;
const PREVIOUS = 10;
const BUDGET = 5000;
/** How far back a pool word without a clue is ranked (a word's uses count 1 each). */
const UNCLUED = 20;

// Black squares ("#"), symmetric under a half turn; every white square is in
// an across and a down word, and every word has 3 to 5 letters.
export const PATTERNS = [
  "##.../...../...../...../...##",
  "#...#/...../...../...../#...#",
  "...##/...../...../...../##...",
  "#..../#..../...../....#/....#",
  "##.../#..../...../....#/...##",
  "....#/....#/...../#..../#....",
  "...##/....#/...../#..../##...",
];

/** The across and down words of a grid (rows of "." or letters, "#" for black), numbered. */
export function slotsOf(rows) {
  const white = (r, c) => r >= 0 && r < 5 && c >= 0 && c < 5 && rows[r][c] !== "#";
  const slots = [];
  let number = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (!white(r, c)) continue;
      const across = !white(r, c - 1) && white(r, c + 1);
      const down = !white(r - 1, c) && white(r + 1, c);
      if (!across && !down) continue;
      number++;
      for (const [dir, dr, dc] of [
        ["across", 0, 1],
        ["down", 1, 0],
      ]) {
        if (dir === "across" ? !across : !down) continue;
        const cells = [];
        for (let rr = r, cc = c; white(rr, cc); rr += dr, cc += dc) cells.push(rr * 5 + cc);
        slots.push({ number, dir, cells });
      }
    }
  }
  return slots;
}

/** A small seeded generator (mulberry32 over a string hash). */
export function rngOf(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The language's blocklist. */
const blockedOf = (lang) =>
  new Set(
    readFileSync(join(BLOCKED, `${lang}.txt`), "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  );

/** The word pool (content/pool.<lang>.txt), or none. Throws on a malformed or blocked word. */
export function readPool(lang) {
  const file = join(CONTENT, `pool.${lang}.txt`);
  if (!existsSync(file)) return [];
  const blocked = blockedOf(lang);
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .map((word, i) => {
      const where = `pool.${lang}.txt:${String(i + 1)}`;
      if (!LETTERS[lang].test(word)) throw new Error(`${where}: "${word}" isn't 3 to 5 letters`);
      if (blocked.has(word)) throw new Error(`${where}: "${word}" is blocked`);
      return word;
    });
}

/** The clue bank: word → clue. Throws on a malformed line. */
export function readClues(lang) {
  const blocked = blockedOf(lang);
  const clues = new Map();
  readFileSync(join(CONTENT, `clues.${lang}.tsv`), "utf8")
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (line.trim() === "") return;
      const [word, clue, ...rest] = line.split("\t");
      const where = `clues.${lang}.tsv:${String(i + 1)}`;
      if (!LETTERS[lang].test(word ?? "") || !clue?.trim() || rest.length > 0)
        throw new Error(`${where}: expected "word<TAB>clue"`);
      if (blocked.has(word)) throw new Error(`${where}: "${word}" is blocked`);
      if (clues.has(word)) throw new Error(`${where}: "${word}" twice`);
      // Compared as the word kit folds them, so "Árbol" gives "arbol" away.
      if (
        clue
          .split(/[^\p{L}\p{M}]+/u)
          .map((w) => foldWord(lang, w))
          .includes(word)
      )
        throw new Error(`${where}: the clue gives "${word}" away`);
      clues.set(word, clue.trim());
    });
  return clues;
}

/**
 * Fills one pattern from `words`, trying the lowest-ranked first; null when
 * the search runs out of its budget.
 */
export function fill(pattern, words, rank, budget = BUDGET) {
  const rows = pattern.split("/");
  const slots = slotsOf(rows);
  const grid = rows
    .join("")
    .split("")
    .map((ch) => (ch === "#" ? "#" : ""));
  // Words by length, and by length, place and letter.
  const byLength = new Map();
  const index = new Map();
  for (const w of new Set(words)) {
    const list = byLength.get(w.length) ?? [];
    list.push(w);
    byLength.set(w.length, list);
    for (let i = 0; i < w.length; i++) {
      const key = `${String(w.length)}:${String(i)}:${w[i]}`;
      const at = index.get(key) ?? [];
      at.push(w);
      index.set(key, at);
    }
  }
  const allowed = new Set(words);
  const used = new Set();
  let steps = 0;
  const fits = (slot, w) => slot.cells.every((cell, i) => grid[cell] === "" || grid[cell] === w[i]);
  /** The words that fit a slot as it stands, from its shortest list. */
  function candidates(slot) {
    let pool = byLength.get(slot.cells.length) ?? [];
    slot.cells.forEach((cell, i) => {
      if (grid[cell] === "") return;
      const at = index.get(`${String(slot.cells.length)}:${String(i)}:${grid[cell]}`) ?? [];
      if (at.length < pool.length) pool = at;
    });
    return pool.filter((w) => !used.has(w) && fits(slot, w));
  }
  function search() {
    if (++steps > budget) return false;
    let best = null;
    let options = null;
    // A word filled in by its crossings must be one of the bank's, and new.
    const full = new Set();
    for (const slot of slots) {
      if (slot.cells.every((cell) => grid[cell] !== "")) {
        const word = slot.cells.map((cell) => grid[cell]).join("");
        if (!allowed.has(word) || full.has(word)) return false;
        full.add(word);
        continue;
      }
      const found = candidates(slot);
      if (found.length === 0) return false;
      if (options === null || found.length < options.length) [best, options] = [slot, found];
    }
    if (best === null) return true;
    const ranked = options
      .map((w) => [rank(w), w])
      .sort((a, b) => a[0] - b[0])
      .slice(0, 20);
    for (const [, w] of ranked) {
      const before = best.cells.map((cell) => grid[cell]);
      best.cells.forEach((cell, i) => (grid[cell] = w[i]));
      used.add(w);
      if (search()) return true;
      used.delete(w);
      best.cells.forEach((cell, i) => (grid[cell] = before[i]));
    }
    return false;
  }
  if (!search()) return null;
  return [0, 1, 2, 3, 4].map((r) => grid.slice(r * 5, r * 5 + 5).join(""));
}

/** The words of a filled grid. */
export const wordsOf = (rows) =>
  slotsOf(rows).map((s) => s.cells.map((cell) => rows[Math.floor(cell / 5)][cell % 5]).join(""));

/** A puzzle as stored: its grid and its clues, by number. */
function puzzleOf(id, rows, clues) {
  const across = {};
  const down = {};
  for (const slot of slotsOf(rows)) {
    const word = slot.cells.map((cell) => rows[Math.floor(cell / 5)][cell % 5]).join("");
    (slot.dir === "across" ? across : down)[String(slot.number)] = clues.get(word);
  }
  return { id, rows, across, down };
}

async function main() {
  const { values } = parseArgs({
    options: {
      lang: { type: "string" },
      daily: { type: "string", default: "0" },
      practice: { type: "string", default: "0" },
    },
  });
  const lang = values.lang;
  if (!(lang in LETTERS)) throw new Error(`--lang one of ${Object.keys(LETTERS).join(", ")}`);
  const clues = readClues(lang);
  // The clue bank's words and the pool's: the search doesn't depend on which have clues.
  const words = [...new Set([...clues.keys(), ...readPool(lang)])].sort();
  const file = join(CONTENT, `${lang}.json`);
  let bank = { daily: [], practice: [] };
  try {
    bank = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    // A new bank.
  }
  const uses = new Map();
  const grids = new Set();
  for (const p of [...bank.daily, ...bank.practice]) {
    grids.add(p.rows.join("/"));
    for (const w of wordsOf(p.rows)) uses.set(w, (uses.get(w) ?? 0) + 1);
  }
  for (const [part, prefix, wanted] of [
    ["daily", "d", Number(values.daily)],
    ["practice", "p", Number(values.practice)],
  ]) {
    const list = bank[part];
    while (list.length < wanted) {
      const id = `${prefix}${String(list.length + 1).padStart(3, "0")}`;
      const banned = new Set(list.slice(-PREVIOUS).flatMap((p) => wordsOf(p.rows)));
      const open = words.filter((w) => !banned.has(w) && (uses.get(w) ?? 0) < MAX_USES);
      let rows = null;
      // The patterns take turns, starting with the puzzle's number.
      for (let attempt = 0; rows === null; attempt++) {
        if (attempt > 200)
          throw new Error(`${lang} ${id}: no grid fits; add words to the clue bank`);
        const random = rngOf(`${lang}:${id}:${String(attempt)}`);
        // Words with a clue first (a pool's), less used words first, then at random.
        const rank = (w) => (clues.has(w) ? 0 : UNCLUED) + (uses.get(w) ?? 0) + random() * 1.5;
        rows = fill(PATTERNS[(list.length + attempt) % PATTERNS.length], open, rank);
        // Never a grid the bank already has.
        if (rows && grids.has(rows.join("/"))) rows = null;
      }
      grids.add(rows.join("/"));
      for (const w of wordsOf(rows)) uses.set(w, (uses.get(w) ?? 0) + 1);
      list.push(puzzleOf(id, rows, clues));
      process.stdout.write(`${lang} ${id} ${rows.join("/")}\n`);
    }
  }
  // Every answer needs its clue: otherwise list the pool words still to clue, and write nothing.
  const missing = [...uses.keys()].filter((w) => !clues.has(w)).sort();
  if (missing.length > 0) {
    console.log(
      `${lang}: ${String(missing.length)} words need a clue in clues.${lang}.tsv (nothing written):`,
    );
    console.log(missing.join("\n"));
    process.exitCode = 1;
    return;
  }
  // Written as Prettier would, so the format check passes.
  const prettier = await import("prettier");
  const options = (await prettier.resolveConfig(file)) ?? {};
  writeFileSync(
    file,
    await prettier.format(JSON.stringify(bank, null, 2), { ...options, filepath: file }),
  );
  const unused = words.filter((w) => !uses.has(w)).length;
  console.log(
    `${lang}: ${String(bank.daily.length)} daily, ${String(bank.practice.length)} practice; ${String(unused)} of ${String(words.length)} clued words unused`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
