# categories: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the traditional pencil-and-paper game of naming things that start with a letter (played as Categories, Stop and, in Bulgaria, "Държави и градове"), which nobody owns; the eight categories, the voting, the scoring and the design are kefche's own.
- **Known answers** (`content/<language>.json`, 11 languages): written for kefche, eight categories in each language (every country, plus cities, animals, plants, food, first names, jobs and things at home), and the letters each language plays with; released with the project. Japanese answers in kanji list their readings in kana. The country names in the nine languages added in Phase 15 start from the Unicode CLDR's (Unicode License v3), with the names people use added.
- **Pinyin initials** (`content/zh-initials.json`, for Chinese): GB2312's 6,763 characters under the first letter of their pinyin, read from the pinyin order of the CLDR's collation data (Unicode License v3), with common second readings added by hand; written by `scripts/categories-pinyin.mjs`.
- **Word lists** (the blocklist, and the bots' votes): the shared lists in `packages/lexicons` and, in Hindi, Japanese and Chinese, the typed words' blocklist (`text-blocked.ts`), with their credits in `packages/lexicons/CREDITS.md`.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets beyond the word lists above.
