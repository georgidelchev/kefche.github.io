// Expands a Hunspell dictionary (.aff and .dic) into every word form its
// affix rules make, for `pnpm words:build` (scripts/words-build.mjs).
//
// What it reads: SET (UTF-8, ISO8859-1, microsoft-cp1251), FLAG (single
// characters, UTF-8, long or num), AF (flag aliases), IGNORE, PFX and SFX
// (strip, add, condition, continuation flags, cross products), and the flags
// NEEDAFFIX (or PSEUDOROOT), ONLYINCOMPOUND, FORBIDDENWORD and CIRCUMFIX.
//
// What it makes, for each entry of the .dic:
//   - the word itself, unless it needs an affix;
//   - each suffix, and a second suffix its continuation flags allow;
//   - each prefix, on the word and, where both allow it (cross product), on
//     each suffixed form; and a prefix or suffix another affix's
//     continuation flags allow;
//   - circumfixes only as a pair (a prefix and a suffix both marked).
// Compounds (COMPOUNDFLAG, COMPOUNDBEGIN…) are not formed: a compound counts
// only if the dictionary lists it, as most German compounds are. Forms an
// affix marks ONLYINCOMPOUND, and entries marked FORBIDDENWORD, are left out.
import { readFileSync } from "node:fs";

const ENCODINGS = { "UTF-8": "utf-8", "ISO8859-1": "latin1", "MICROSOFT-CP1251": "windows-1251" };

/** A file's text in the encoding its .aff names (SET). */
function decode(bytes, set) {
  const encoding = ENCODINGS[set.toUpperCase()];
  if (!encoding) throw new Error(`hunspell: unsupported SET ${set}`);
  const text = new TextDecoder(encoding).decode(bytes);
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

const fieldsOf = (line) => line.trim().split(/\s+/);

/** An affix's condition as a regular expression (null: any word). */
function condition(kind, cond) {
  if (cond === "." || cond === "") return null;
  const source = cond.replace(/[$()*+?{}|\\]/g, "\\$&");
  return new RegExp(kind === "PFX" ? `^${source}` : `${source}$`, "u");
}

function splitFlags(mode, text) {
  if (text === "") return [];
  if (mode === "long") return text.match(/[\s\S]{1,2}/gu) ?? [];
  if (mode === "num") return text.split(",");
  return Array.from(text);
}

/** Reads a dictionary's .aff file. */
export function readAffixes(affPath) {
  const bytes = readFileSync(affPath);
  // Read as Latin-1 to find SET; a UTF-8 byte-order mark then reads as ï»¿.
  const head = bytes.toString("latin1").replace(/^ï»¿/, "");
  const set = /^\s*SET\s+(\S+)/m.exec(head)?.[1];
  const lines = decode(bytes, set ?? "UTF-8").split(/\r?\n/);
  const aff = {
    set: set ?? "UTF-8",
    mode: "char",
    aliases: [],
    ignore: null,
    special: {},
    pfx: new Map(),
    sfx: new Map(),
  };
  for (const line of lines) {
    const [key, value = ""] = fieldsOf(line);
    if (key === "FLAG") aff.mode = value;
    else if (key === "IGNORE")
      aff.ignore = new RegExp(`[${value.replace(/[\]\\^-]/g, "\\$&")}]`, "gu");
    else if (
      ["NEEDAFFIX", "PSEUDOROOT", "ONLYINCOMPOUND", "FORBIDDENWORD", "CIRCUMFIX"].includes(key)
    )
      aff.special[key === "PSEUDOROOT" ? "NEEDAFFIX" : key] = value;
  }
  // AF lines: the first is the count, the rest are aliases 1, 2, 3…
  const af = lines.filter((l) => /^AF\s/.test(l)).slice(1);
  aff.aliases = af.map((l) => splitFlags(aff.mode, fieldsOf(l)[1] ?? ""));
  // AM lines: morphology aliases, the same way.
  aff.morphs = lines
    .filter((l) => /^AM\s/.test(l))
    .slice(1)
    .map((l) => l.replace(/^AM\s+/, "").trim());
  aff.flags = (text) =>
    aff.aliases.length > 0 && /^\d+$/.test(text)
      ? (aff.aliases[Number(text) - 1] ?? [])
      : splitFlags(aff.mode, text);
  aff.strip = (text) => (aff.ignore ? text.replace(aff.ignore, "") : text);

  const crosses = new Map();
  for (const line of lines) {
    const f = fieldsOf(line);
    const kind = f[0];
    if (kind !== "PFX" && kind !== "SFX") continue;
    const id = `${kind} ${f[1]}`;
    if (!crosses.has(id)) {
      crosses.set(id, f[2] === "Y");
      continue;
    }
    const [, flag, strip, addField = "", cond = "."] = f;
    const slash = addField.search(/(?<!\\)\//u);
    const add = slash < 0 ? addField : addField.slice(0, slash);
    const rule = {
      cross: crosses.get(id),
      strip: strip === "0" ? "" : aff.strip(strip),
      add: add === "0" ? "" : aff.strip(add),
      cont: new Set(slash < 0 ? [] : aff.flags(addField.slice(slash + 1))),
      cond: condition(kind, aff.strip(cond)),
    };
    const rules = kind === "PFX" ? aff.pfx : aff.sfx;
    rules.set(flag, [...(rules.get(flag) ?? []), rule]);
  }
  return aff;
}

/**
 * The entries of a .dic file: { word, flags, flagText, morph, comments },
 * where `flagText` is the flags as written (an alias's number, with AF),
 * `morph` the entry's morphology (an AM alias read as its text), and
 * `comments` the comment lines read so far (some dictionaries mark their
 * sections with them).
 */
export function* dictionaryEntries(aff, dicPath) {
  const lines = decode(readFileSync(dicPath), aff.set).split(/\r?\n/);
  const comments = new Set();
  // The first line is the count; comment lines start with # or a tab.
  for (const line of lines.slice(1)) {
    if (line.startsWith("#")) comments.add(line.trim());
    if (line === "" || line.startsWith("#") || line.startsWith("\t")) continue;
    const m = /^((?:\\\/|[^/\s])+)(?:\/(\S*))?(?:\s+(.*))?/u.exec(line);
    if (!m) continue;
    const flagText = m[2] ?? "";
    const morphText = (m[3] ?? "").trim();
    const morph =
      aff.morphs.length > 0 && /^\d+$/.test(morphText)
        ? (aff.morphs[Number(morphText) - 1] ?? "")
        : morphText;
    const word = aff.strip(m[1].replaceAll("\\/", "/"));
    yield { word, flags: aff.flags(flagText), flagText, morph, comments };
  }
}

function suffixed(rule, word) {
  if (!word.endsWith(rule.strip) || (rule.cond && !rule.cond.test(word))) return null;
  return word.slice(0, word.length - rule.strip.length) + rule.add;
}

function prefixed(rule, word) {
  if (!word.startsWith(rule.strip) || (rule.cond && !rule.cond.test(word))) return null;
  return rule.add + word.slice(rule.strip.length);
}

/**
 * Calls `emit(form)` for every form of one entry (repeats are possible).
 * `useAffix(rule)` can leave rules out: ones whose text could never be in
 * a word list (an apostrophe, a hyphen), or a language's clitics.
 */
export function expandEntry(aff, word, flags, emit, useAffix = () => true) {
  const { NEEDAFFIX, ONLYINCOMPOUND, FORBIDDENWORD, CIRCUMFIX } = aff.special;
  const own = new Set(flags);
  const marks = (set, flag) => flag !== undefined && set.has(flag);
  if (marks(own, FORBIDDENWORD) || marks(own, ONLYINCOMPOUND)) return;
  if (!marks(own, NEEDAFFIX)) emit(word);
  const usable = (rule) => useAffix(rule) && !marks(rule.cont, ONLYINCOMPOUND);

  // Suffixed forms, one or two suffixes deep.
  const chains = [];
  for (const flag of own) {
    for (const r1 of aff.sfx.get(flag) ?? []) {
      if (!usable(r1)) continue;
      const w1 = suffixed(r1, word);
      if (w1 === null) continue;
      const circ1 = marks(r1.cont, CIRCUMFIX);
      chains.push({
        word: w1,
        cross: r1.cross,
        circ: circ1,
        alone: !marks(r1.cont, NEEDAFFIX),
        conts: [r1.cont],
      });
      for (const flag2 of r1.cont) {
        for (const r2 of aff.sfx.get(flag2) ?? []) {
          if (!usable(r2)) continue;
          const w2 = suffixed(r2, w1);
          if (w2 === null) continue;
          chains.push({
            word: w2,
            cross: r1.cross && r2.cross,
            circ: circ1 || marks(r2.cont, CIRCUMFIX),
            alone: !marks(r2.cont, NEEDAFFIX),
            conts: [r1.cont, r2.cont],
          });
        }
      }
    }
  }
  for (const c of chains) if (c.alone && !c.circ) emit(c.word);

  // Prefixes of the entry: alone, on suffixed forms, and with the suffixes
  // their own continuation flags allow.
  for (const flag of own) {
    for (const p of aff.pfx.get(flag) ?? []) {
      if (!usable(p)) continue;
      const circ = marks(p.cont, CIRCUMFIX);
      const w = prefixed(p, word);
      if (w !== null && !circ && !marks(p.cont, NEEDAFFIX)) emit(w);
      for (const c of chains) {
        if (!c.cross || !p.cross || c.circ !== circ) continue;
        const pw = prefixed(p, c.word);
        if (pw !== null) emit(pw);
      }
      for (const flag2 of p.cont) {
        for (const s of aff.sfx.get(flag2) ?? []) {
          if (!usable(s) || marks(s.cont, CIRCUMFIX) !== circ) continue;
          const sw = suffixed(s, word);
          const pw = sw === null ? null : prefixed(p, sw);
          if (pw !== null) emit(pw);
        }
      }
    }
  }

  // Prefixes only a suffix allows (in its continuation flags).
  for (const c of chains) {
    for (const cont of c.conts) {
      for (const flag of cont) {
        if (own.has(flag)) continue;
        for (const p of aff.pfx.get(flag) ?? []) {
          if (!usable(p) || marks(p.cont, CIRCUMFIX) !== c.circ) continue;
          const pw = prefixed(p, c.word);
          if (pw !== null) emit(pw);
        }
      }
    }
  }
}
