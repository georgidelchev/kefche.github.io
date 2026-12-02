// Typed words in the languages the word kit has no alphabet for (Phase 15):
// Hindi, Japanese and Chinese. Their scripts don't fit letter tiles or
// guessing letter by letter, so the dictionary games stay hidden there, but
// a game of typed words (Draw & Guess) reads them. Isomorphic, so the table,
// the server's replay and the browser judge a word alike.
//
// Folding: Unicode NFKC (full-width and half-width forms as one) and no
// spaces, then the spellings people type either way:
// - Hindi: the nukta doesn't count (ज़ is ज), and candrabindu is anusvara
//   (ँ is ं).
// - Japanese: katakana is hiragana (ネコ is ねこ). Kanji stay themselves, so
//   a game lists a word's readings as other spellings.
// - Chinese: as typed (simplified characters).

/** The languages typed-word games have content in beside the word kit's. */
export const TEXT_LANGS = ["hi", "ja", "zh"] as const;
export type TextLang = (typeof TEXT_LANGS)[number];

export const isTextLang = (value: unknown): value is TextLang =>
  typeof value === "string" && (TEXT_LANGS as readonly string[]).includes(value);

/** A folded word is written only in its language's script. */
const SCRIPT: Readonly<Record<TextLang, RegExp>> = {
  hi: /^\p{Script=Devanagari}+$/u,
  // Kana, kanji, the long-vowel mark and the repeat mark (々 is Han).
  ja: /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]+$/u,
  zh: /^\p{Script=Han}+$/u,
};

/** A typed word as games compare it. */
export function foldText(lang: TextLang, raw: string): string {
  const word = raw.normalize("NFKC").replace(/\s+/gu, "");
  if (lang === "hi")
    return word.normalize("NFD").replace(/़/gu, "").replace(/ँ/gu, "ं").normalize("NFC");
  if (lang === "ja")
    return word.replace(/[ァ-ヶ]/gu, (k) => String.fromCharCode(k.charCodeAt(0) - 0x60));
  return word;
}

/** A character of the language's script (Hindi's digits aside). */
const SCRIPT_CHAR: Readonly<Record<TextLang, RegExp>> = {
  hi: /^(?!\p{Nd})\p{Script=Devanagari}$/u,
  ja: /^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]$/u,
  zh: /^\p{Script=Han}$/u,
};

/**
 * Only the language's script of a typed string, as written (NFKC, but not
 * folded), for an answer others see: アメリカ stays katakana.
 */
export function scriptOf(lang: TextLang, raw: string): string {
  let out = "";
  for (const ch of raw.normalize("NFKC")) if (SCRIPT_CHAR[lang].test(ch)) out += ch;
  return out;
}

/** The folded word, if it's written only in the language's script; otherwise null. */
export function textOf(lang: TextLang, raw: string): string | null {
  const word = foldText(lang, raw);
  return word.length > 0 && SCRIPT[lang].test(word) ? word : null;
}

/**
 * How many letters a word shows as blanks: its characters, without Hindi's
 * vowel signs, virama and other marks (each joins the letter before it).
 */
export const textLength = (word: string): number =>
  Array.from(word.replace(/\s+/gu, "")).filter((ch) => !/\p{M}/u.test(ch)).length;
