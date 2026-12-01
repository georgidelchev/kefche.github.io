// Builds the word lists the word games check words against (Phase 13,
// ADR-0050; more languages in Phase 15): `pnpm words:build`.
//
// For each language it reads the sources in packages/lexicons/sources
// (CREDITS.md there names each one and its licence), folds the words and
// keeps those of the language's alphabet (foldWord and ALPHABETS from
// @kefche/game-sdk's words.ts, imported as they are, so a word is folded here
// exactly as the games fold it), and packs each list as a minimal acyclic
// automaton (a DAFSA: words that share an ending share nodes, so 861,087
// Bulgarian forms fit in a few hundred KB):
//
//   all      every valid word (what a guess or a play is checked against):
//            English from ENABLE; the others every form of a Hunspell
//            dictionary (scripts/hunspell.mjs)
//   common   words people know, for hints and easier bots: English from
//            SCOWL levels 10 to 35; German, Spanish, French, Portuguese,
//            Russian and Arabic the most frequent words of film subtitles
//            that the dictionary has; blocked words left out
//   blocked  words that stay valid but are never an answer, a prompt or a
//            bot's play (packages/lexicons/blocked)
//
// Each list is written gzipped to apps/web/public/lexicons/<lang>-<name>-<hash>.kwl
// (not named .gz, which servers may send with Content-Encoding: gzip),
// named by the SHA-256 of its uncompressed bytes, and only if it isn't there
// yet: old files stay, so a match played with an older list still replays
// with it. packages/lexicons/index.gen.ts lists the current files.
//
// File format (little-endian):
//   0   "KWL1"
//   4   u8 format version (1)
//   5   u8 alphabet size
//   6   u8[6] language code, ASCII, zero-padded
//   12  u32 number of words
//   16  u32 edges[], from index 1 (index 0 is unused, so a target of 0
//       means "no children"). A node is a run of edges, in alphabet order;
//       the root's run starts at edge 1. Each edge:
//         bits 0-4   letter (index in the alphabet)
//         bit 5      last edge of its node
//         bit 6      the letters so far, with this one, make a word
//         bits 7-31  first edge of the target node (0: none)
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { dictionaryEntries, expandEntry, readAffixes } from "./hunspell.mjs";
import * as WORDS from "../packages/game-sdk/src/words.ts";

const ROOT = new URL("../", import.meta.url);
const path = (p) => new URL(p, ROOT);
const read = (p) => readFileSync(path(p), "utf8");
const OUT_DIR = "apps/web/public/lexicons/";
const INDEX = "packages/lexicons/index.gen.ts";

// ------------------------------------------------------------- alphabets

const ALPHABETS = WORDS.ALPHABETS;
const fold = (lang, raw) => WORDS.foldWord(lang, raw);

/** Whether a folded word is made only of the language's letters. */
function inAlphabet(lang, word) {
  if (word.length === 0) return false;
  for (const ch of word) if (!WORDS.isLetter(lang, ch)) return false;
  return true;
}

function clean(lang, words) {
  const out = new Set();
  for (const raw of words) {
    const w = fold(lang, raw);
    if (inAlphabet(lang, w)) out.add(w);
  }
  return [...out].sort(compare);
}
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const lines = (p) =>
  read(p)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"));

// ---------------------------------------------------------- dictionaries

const lowerCase = (lang) => (entry) => entry.word === entry.word.toLocaleLowerCase(lang);

/**
 * The Hunspell dictionaries (packages/lexicons/sources/<lang>/), as their
 * projects publish them:
 *   headword  which entries to expand (scripts/hunspell.mjs's entries):
 *             lower-case ones only where a capital marks a proper name.
 *             German capitalises every noun, so there only abbreviations (a
 *             capital after the first letter) go. Arabic has no capitals:
 *             entries its morphology marks as a place or a person (#مكان,
 *             #شخص) go, and so does its names section, all but the
 *             adjectives of nationality (flag alias 58: تركي, أمريكي)
 *   nameLike  entries that make no common words (German: capitalised, with
 *             no flags but the genitive's, as names are; a few nouns too)
 *   prefixes  false: Arabic's prefixes are clitics (and, so, with, like,
 *             for, the, and the question's a-), which word games leave off
 *   frequency the subtitle word counts, most frequent first
 */
const DICTIONARIES = {
  bg: { aff: "bg/bg_BG.aff", dic: "bg/bg_BG.dic", headword: lowerCase("bg") },
  de: {
    aff: "de/de_DE_frami.aff",
    dic: "de/de_DE_frami.dic",
    headword: (e) => !/\p{Lu}/u.test(e.word.slice(1)),
    nameLike: (e) => /^\p{Lu}/u.test(e.word) && e.flags.every((f) => "SmM".includes(f)),
    frequency: "de/de_50k.txt",
  },
  es: {
    aff: "es/es_GQ.aff",
    dic: "es/es_GQ.dic",
    headword: lowerCase("es"),
    frequency: "es/es_50k.txt",
  },
  fr: { aff: "fr/fr.aff", dic: "fr/fr.dic", headword: lowerCase("fr"), frequency: "fr/fr_50k.txt" },
  pt: {
    aff: "pt/pt_BR.aff",
    dic: "pt/pt_BR.dic",
    headword: lowerCase("pt"),
    frequency: "pt/pt_br_50k.txt",
  },
  ru: {
    aff: "ru/ru_RU.aff",
    dic: "ru/ru_RU.dic",
    headword: lowerCase("ru"),
    frequency: "ru/ru_50k.txt",
  },
  ar: {
    aff: "ar/ar.aff",
    dic: "ar/ar.dic",
    headword: (e) =>
      !/^#(مكان|شخص)/u.test(e.morph) &&
      (!e.comments.has("# names.dic #") ||
        e.comments.has("####الأسماء####") ||
        e.flagText === "58"),
    prefixes: false,
    frequency: "ar/ar_50k.txt",
  },
};

/** How many of the most frequent known words make a language's common list. */
const COMMON_SIZE = 30000;

/**
 * A dictionary's lists. Every form of every kept entry is valid; the forms
 * of a blocked headword (packages/lexicons/blocked/<lang>.txt, folded) are
 * blocked, as is a listed word that isn't a headword.
 */
function dictionaryLists(lang) {
  const d = DICTIONARIES[lang];
  const at = (p) => fileURLToPath(path(`packages/lexicons/sources/${p}`));
  const aff = readAffixes(at(d.aff));
  if (d.prefixes === false) aff.pfx.clear();
  const useAffix = (rule) => rule.add === "" || inAlphabet(lang, fold(lang, rule.add));
  const blockedLines = lines(`packages/lexicons/blocked/${lang}.txt`);
  const blockedHeads = new Set(blockedLines.map((w) => fold(lang, w)));
  const valid = new Set();
  const blockedForms = new Set();
  const nameForms = new Set();
  const otherForms = new Set();
  for (const entry of dictionaryEntries(aff, at(d.dic))) {
    if (!d.headword(entry)) continue;
    const blocked = blockedHeads.has(fold(lang, entry.word));
    const named = d.nameLike?.(entry) ?? false;
    expandEntry(
      aff,
      entry.word,
      entry.flags,
      (form) => {
        const w = fold(lang, form);
        if (!inAlphabet(lang, w)) return;
        valid.add(w);
        if (blocked) blockedForms.add(w);
        if (d.nameLike) (named ? nameForms : otherForms).add(w);
      },
      useAffix,
    );
  }
  for (const w of blockedLines) blockedForms.add(fold(lang, w));
  const all = [...valid].sort(compare);
  const blocked = [...blockedForms].filter((w) => valid.has(w)).sort(compare);
  const out = { all, blocked };
  if (d.frequency) {
    const common = new Set();
    for (const line of lines(`packages/lexicons/sources/${d.frequency}`)) {
      if (common.size >= COMMON_SIZE) break;
      const w = fold(lang, line.split(" ")[0] ?? "");
      if (Array.from(w).length < 2 || !valid.has(w) || blockedForms.has(w)) continue;
      if (nameForms.has(w) && !otherForms.has(w)) continue;
      common.add(w);
    }
    out.common = [...common].sort(compare);
  }
  return out;
}

// ------------------------------------------------------------- the DAFSA

/** A minimal acyclic automaton of sorted words (Daciuk et al., 2000). */
function automaton(lang, words) {
  const index = new Map(Array.from(ALPHABETS[lang]).map((c, i) => [c, i]));
  const node = () => ({ final: false, edges: [] }); // edges: [letter, node] in order
  const root = node();
  const register = new Map();
  const ids = new Map();
  const signature = (n) =>
    `${n.final ? 1 : 0}|${n.edges.map(([c, t]) => `${c}:${ids.get(t)}`).join(",")}`;
  const unchecked = []; // [parent, letter, child]
  const minimize = (down) => {
    while (unchecked.length > down) {
      const [parent, , child] = unchecked.pop();
      const key = signature(child);
      const same = register.get(key);
      if (same) parent.edges[parent.edges.length - 1][1] = same;
      else {
        ids.set(child, ids.size + 1);
        register.set(key, child);
      }
    }
  };
  let previous = [];
  for (const word of words) {
    const letters = Array.from(word, (c) => index.get(c));
    let common = 0;
    while (
      common < letters.length &&
      common < previous.length &&
      letters[common] === previous[common]
    )
      common++;
    minimize(common);
    let at = unchecked.length > 0 ? unchecked[unchecked.length - 1][2] : root;
    for (const c of letters.slice(common)) {
      const next = node();
      at.edges.push([c, next]);
      unchecked.push([at, c, next]);
      at = next;
    }
    at.final = true;
    previous = letters;
  }
  minimize(0);
  return root;
}

/** The automaton as the file's edges (breadth first, so the root comes first). */
function encode(lang, words) {
  const root = automaton(lang, words);
  const start = new Map();
  const order = [];
  let next = 1;
  const queue = [root];
  start.set(root, next);
  next += root.edges.length;
  // The queue grows as it's walked; an array's iterator sees what's pushed.
  for (const n of queue) {
    order.push(n);
    for (const [, t] of n.edges) {
      if (start.has(t) || t.edges.length === 0) continue;
      start.set(t, next);
      next += t.edges.length;
      queue.push(t);
    }
  }
  if (next >= 2 ** 25) throw new Error(`${lang}: too many edges for the format`);
  const header = 16;
  const bytes = new Uint8Array(header + next * 4);
  const view = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode("KWL1"), 0);
  view.setUint8(4, 1);
  view.setUint8(5, Array.from(ALPHABETS[lang]).length);
  bytes.set(new TextEncoder().encode(lang).slice(0, 6), 6);
  view.setUint32(12, words.length, true);
  for (const n of order) {
    let at = start.get(n);
    n.edges.forEach(([c, t], i) => {
      const last = i === n.edges.length - 1 ? 1 : 0;
      const target = t.edges.length === 0 ? 0 : start.get(t);
      view.setUint32(
        header + at * 4,
        (c | (last << 5) | ((t.final ? 1 : 0) << 6) | (target << 7)) >>> 0,
        true,
      );
      at++;
    });
  }
  return bytes;
}

/** Reads a word back, to check the encoding. */
function has(bytes, lang, word) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const index = new Map(Array.from(ALPHABETS[lang]).map((c, i) => [c, i]));
  let at = 1;
  let final = false;
  for (const ch of word) {
    const c = index.get(ch);
    if (at === 0 || c === undefined) return false;
    for (;;) {
      const e = view.getUint32(16 + at * 4, true);
      if ((e & 31) === c) {
        final = ((e >>> 6) & 1) === 1;
        at = e >>> 7;
        break;
      }
      if ((e >>> 5) & 1) return false;
      at++;
    }
  }
  return final;
}

// ------------------------------------------------------------------ lists

function lists() {
  const out = {};
  // English.
  {
    const all = clean("en", lines("packages/lexicons/sources/en/enable2k.txt"));
    const valid = new Set(all);
    const blocked = clean("en", lines("packages/lexicons/blocked/en.txt")).filter((w) =>
      valid.has(w),
    );
    const block = new Set(blocked);
    const common = clean("en", lines("packages/lexicons/sources/en/scowl-35.txt")).filter(
      (w) => valid.has(w) && !block.has(w),
    );
    out.en = { all, common, blocked };
  }
  // The Hunspell dictionaries, in WORD_LANGS order.
  for (const lang of WORDS.WORD_LANGS) {
    if (DICTIONARIES[lang]) out[lang] = dictionaryLists(lang);
  }
  return out;
}

// ------------------------------------------------------------------- main

mkdirSync(path(OUT_DIR), { recursive: true });
const index = {};
for (const [lang, named] of Object.entries(lists())) {
  index[lang] = {};
  for (const [name, words] of Object.entries(named)) {
    const bytes = encode(lang, words);
    for (const w of words) if (!has(bytes, lang, w)) throw new Error(`${lang}-${name}: lost ${w}`);
    for (const w of ["", "zzzzq", "ъъъъ"])
      if (has(bytes, lang, w)) throw new Error(`${lang}: ${w}?`);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const file = `${lang}-${name}-${sha256.slice(0, 16)}.kwl`;
    const target = path(OUT_DIR + file);
    if (!existsSync(target)) writeFileSync(target, gzipSync(bytes, { level: 9 }));
    const gz = readFileSync(target).length;
    index[lang][name] = { lang, name, file, sha256, words: words.length, bytes: bytes.length };
    console.log(
      `${file}: ${String(words.length)} words, ${String(Math.round(bytes.length / 1024))} KB (${String(Math.round(gz / 1024))} KB gzipped)`,
    );
  }
}

const body = `// Generated by \`pnpm words:build\` (scripts/words-build.mjs). Do not edit.
// The current word lists of each language (ADR-0050), served from
// /lexicons/<file> and checked against their SHA-256 when loaded.
import type { LexiconRef } from "@kefche/game-sdk";

export const LEXICONS = ${JSON.stringify(index, null, 2)} as const satisfies Record<string, Record<string, LexiconRef>>;
`;
writeFileSync(path(INDEX), body);

// The Edge Functions' copy (ADR-0050): the current files themselves, gzipped
// and in base64, so a replay needs no fetch and nothing to configure. Only
// replays of word games import it.
const server = {};
for (const named of Object.values(index)) {
  for (const ref of Object.values(named)) {
    server[`${ref.lang}:${ref.name}`] = {
      ...ref,
      gz: readFileSync(path(OUT_DIR + ref.file)).toString("base64"),
    };
  }
}
const serverBody = [
  "// Generated by `pnpm words:build` (scripts/words-build.mjs). Do not edit.",
  "// The word games' current lists for the server's replays (ADR-0050): each",
  "// file gzipped, in base64, checked against its SHA-256 when read.",
  "export interface LexiconFile {",
  "  lang: string;",
  "  name: string;",
  "  file: string;",
  "  sha256: string;",
  "  words: number;",
  "  bytes: number;",
  "  gz: string;",
  "}",
  "",
  `export const LEXICON_FILES: Readonly<Record<string, LexiconFile>> = ${JSON.stringify(server, null, 2)};`,
  "",
].join("\n");
writeFileSync(path("supabase/functions/_shared/lexicons.gen.ts"), serverBody);
