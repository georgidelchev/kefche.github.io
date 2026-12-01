// Dev-only gallery island (pages/[locale]/dev/ui.astro): the word kit's
// tiles in every state, the on-screen keyboard in each language and layout,
// typing from a physical keyboard, and the typed-answer input. Kit strings
// come from the real translations (wordKitUi).
import { useEffect, useState } from "react";

import { charsOf, wordOf, WORD_LANGS, type Lexicon, type WordLang } from "@kefche/game-sdk";
import { fetchLexicon } from "@kefche/game-sdk/browser";
import {
  KIT_CSS,
  LayoutSwitch,
  LetterKeyboard,
  LetterTile,
  useTypedKeys,
  WORD_CSS,
  WordInput,
  wordText,
  type TileState,
} from "@kefche/game-sdk/react";
import { LEXICONS } from "@kefche/lexicons";

const SAMPLE: Record<WordLang, { word: string; states: TileState[] }> = {
  en: { word: "crane", states: ["good", "miss", "near", "miss", "good"] },
  bg: { word: "чайка", states: ["good", "near", "miss", "good", "miss"] },
  de: { word: "würze", states: ["good", "near", "miss", "good", "miss"] },
  es: { word: "señor", states: ["good", "near", "miss", "good", "miss"] },
  fr: { word: "coeur", states: ["good", "near", "miss", "good", "miss"] },
  pt: { word: "praia", states: ["good", "near", "miss", "good", "miss"] },
  ru: { word: "белка", states: ["good", "near", "miss", "good", "miss"] },
  ar: { word: "مدرسة", states: ["good", "near", "miss", "good", "miss"] },
};

export function DevWords({ ui }: { ui: Record<string, string> }) {
  const t = (key: string) => ui[key] ?? key;
  const text = wordText(t);
  const [lang, setLang] = useState<WordLang>("en");
  const [typed, setTyped] = useState("");
  const [answer, setAnswer] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [lexicons, setLexicons] = useState<Partial<Record<WordLang, Lexicon>>>({});
  const lexicon = lexicons[lang] ?? null;
  useEffect(() => {
    void fetchLexicon(LEXICONS[lang].all).then((l) => {
      setLexicons((known) => ({ ...known, [lang]: l }));
    });
  }, [lang]);
  const sample = SAMPLE[lang];
  const keyStates: Record<string, TileState> = {};
  charsOf(sample.word).forEach((ch, i) => {
    const state = sample.states[i];
    if (state) keyStates[ch] = state;
  });

  const handlers = {
    onLetter: (ch: string) => {
      setTyped((w) => (w.length < 5 ? w + ch : w));
    },
    onBackspace: () => {
      setTyped((w) => w.slice(0, -1));
    },
    onEnter: () => {
      setTyped("");
    },
  };
  useTypedKeys(lang, handlers);

  return (
    <div className="grid gap-4">
      <style>{KIT_CSS + WORD_CSS}</style>
      <div className="flex flex-wrap items-center gap-2">
        {WORD_LANGS.map((l) => (
          <button
            key={l}
            type="button"
            className="gk-btn"
            aria-pressed={l === lang}
            onClick={() => {
              setLang(l);
              setTyped("");
            }}
          >
            {l}
          </button>
        ))}
        <LayoutSwitch lang={lang} text={text} />
      </div>
      <div className="flex gap-1" dir="ltr">
        {charsOf(sample.word).map((ch, i) => (
          <LetterTile key={`${ch}${String(i)}`} lang={lang} letter={ch} state={sample.states[i]} />
        ))}
      </div>
      <div className="flex gap-1" dir="ltr">
        {[0, 1, 2, 3, 4].map((i) => (
          <LetterTile key={i} lang={lang} letter={typed[i]} />
        ))}
      </div>
      <LetterKeyboard lang={lang} text={text} states={keyStates} {...handlers} />
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <WordInput
          lang={lang}
          value={answer}
          onChange={setAnswer}
          keepSpaces
          maxLength={24}
          label="Answer"
          onSubmit={() => {
            if (answer.trim()) setSent((s) => [...s, answer.trim()]);
            setAnswer("");
          }}
        />
        <span className="text-sm text-muted" data-verdict>
          {lexicon === null
            ? "Loading the word list…"
            : answer === ""
              ? `${String(lexicon.size)} words`
              : answer
                  .split(" ")
                  .map(
                    (w) => `${w}: ${lexicon.has(wordOf(lang, w) ?? "") ? "a word" : "not a word"}`,
                  )
                  .join(", ")}
        </span>
        <span className="text-sm text-muted">{sent.join(", ")}</span>
      </form>
    </div>
  );
}
