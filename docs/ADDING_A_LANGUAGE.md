# Adding a language

How to add a UI locale beyond the initial 11 (SPEC §5). The i18n design is described in [ARCHITECTURE.md](ARCHITECTURE.md#internationalization) and ADR-0009.

## 1. Register the locale

In `apps/web/src/i18n/locales.ts`:

- Add the short code to `LOCALES`. It becomes the URL segment (`/xx/`) and the folder name.
- Add a `LOCALE_INFO` entry:
  - `nativeName`: the language's name in its own script, as shown in the language switcher
  - `bcp47`: the tag for `<html lang>` and `hreflang` (for example `zh-Hans`)
  - `dir`: `ltr` or `rtl`
  - `script`: the writing system, which picks the fonts
  - `ogLocale`: `language_TERRITORY` for Open Graph

Everything else picks this up automatically: Astro routing, page generation, hreflang, the language switcher, `/` negotiation (matched by primary subtag, so `xx-YY` maps to `xx`), the 404 page and the i18n check.

## 2. Fonts (only for a new script)

If the language uses a script none of the existing `Script` values cover:

1. Add the value to `Script` in `locales.ts`.
2. Add a Noto face for it in `apps/web/astro.config.ts` (`fonts`, Fontsource provider, only the subsets it needs).
3. Emit and preload it in `apps/web/src/components/Fonts.astro`.
4. Add a `:root:lang(xx)` stack in `packages/ui/src/typography.css`. Point `--font-heading` at the UI stack, because the display face covers only Latin and Cyrillic.

CJK languages use system font stacks; don't ship CJK webfonts.

## 3. Translate

1. Copy `apps/web/locales/en/` to `apps/web/locales/xx/`.
2. Translate every value. Keep ICU placeholders (`{section}`) and plural/select arguments exactly as they are in English. Plural categories follow CLDR for the language (`one`, `few`, `many`, `other`…).
3. Never translate the brand name `kefche`.
4. Write a glossary, `docs/i18n/xx.md`, like the others: the form of address, punctuation, loanwords, and the site's key terms. Translate against it, and keep to it afterwards.
5. Text that is rightly the same as English (a name, "GIF", a word the language took from English) goes in the locale's list in `scripts/i18n-same.json`; `node scripts/i18n-check.mjs --same=xx` lists what's still in English.
6. Games: add `packages/games/<id>/i18n/xx.json` for all of them (name, tagline, description, the long sections and the `ui` strings). Tips that only work in English (common letters, word endings) are rewritten for the language.

## 4. Games that play in a language

Most games have no language of their own. The pack games do (`contentPacks` in the manifest): a game without a pack for a language isn't offered in it, its page is a 404 and the catalog leaves it out. Phase 15 added six to nine languages to each; its steps 13 to 26 in `docs/PROGRESS.md` show how each was done.

- **The pack:** `content/xx.json` written for the language (not translated word for word), with its sources and licence in the game's `CREDITS.md`. Add `xx` to `contentPacks` and to the pack option (`{ value: "xx", label: "packXx", defaultIn: ["xx"] }`), and the `packXx` label in all 11 locales (in Russian, mind the case the option's label needs: "Слова на" takes the prepositional).
- **Loaded per language** (ADR-0060): Trivia, Categories and the Mini Crossword load only the language played; add the new file to the game's `CONTENT` loaders and `engine/all-content.ts`.
- **Boards per language** where a score means something different in each (Anagrams, Letter Grid, Morse Master): a board with `when: { pack: "xx" }` and its label in all 11 locales.
- **Dictionary games** (Word Builder, Word of the Day, Anagrams, Letter Grid, Word Chain, Hangman, the Mini Crossword) need the language's word lists first (ADR-0050, ADR-0057):
  - **Sources:** a spelling dictionary and a frequency list, with their licences in `packages/lexicons/CREDITS.md`, and a blocklist; `pnpm words:build`.
  - **The word kit** (`packages/game-sdk/src/words.ts`): the alphabet, how words fold (accents dropped, the language's own letters kept), the on-screen keyboard rows and layouts, and keys by position for a keyboard without the letters.
  - **Each game's own rules:** seed words, letter weights, tile values, letters no word starts with, answers, clue bank. Each was derived from the lists by a script and read through by hand; the steps say how.
  - **Languages without an alphabet in the kit** (Hindi, Japanese, Chinese) get the typed-word games (ADR-0058) but not the letter games.
- **Right-to-left languages:** words in a game run in the language's direction (`dir` on the word, `<bdi>` around a word inside a sentence), and boards made of words (Word Builder, the Mini Crossword) are mirrored, with the arrow keys following the screen. Other boards never mirror.
- **Daily puzzles** (Word of the Day, the Mini Crossword) need the language's schedule in a migration, applied to the hosted database with the owner's word.
- **After a change to a pack or an engine:** `pnpm functions:engines --fixtures` (the servers replay with every pack), and restart `pnpm dev`, which keeps a game's languages from when it started.

## 5. Verify

```sh
pnpm i18n:check   # fails until every key, placeholder and namespace matches English,
                  # and on text still in English (--warn while translating)
pnpm typecheck && pnpm build
pnpm dev          # open /xx/ and /xx/dev/ui/
```

Then check:

- [ ] `/xx/` renders translated text, and `<html lang dir>` is correct
- [ ] The language switcher lists the language in its own script; choosing it is remembered by `/`
- [ ] `curl -H "Accept-Language: xx" localhost:4321/` redirects to `/xx/`
- [ ] Layout at 360, 768 and 1280 px in both themes; long labels wrap rather than clip (bottom tab bar, buttons)
- [ ] RTL languages: the layout mirrors (side menu on the right, sheets slide from the correct edge); game boards don't, except boards of words in the language itself
- [ ] Translations reviewed by a native speaker before launch (SPEC §15)
