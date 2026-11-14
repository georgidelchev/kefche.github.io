# crossword: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the crossword, a format nobody owns; the grids, the help (check, reveal) and the design are kefche's own.
- **Clues** (`content/clues.en.tsv`, `content/clues.bg.tsv`): written for kefche (Phase 13 Q3), about 1,000 in English and 790 in Bulgarian; released with the project. The answers are everyday words, each one in its language's word list (`packages/lexicons`, ENABLE and SCOWL for English, BgOffice for Bulgarian) and none on its blocklist.
- **Puzzles** (`content/en.json`, `content/bg.json`): made from the clues by `scripts/generate.mjs` (see `CONTENT.md`), 100 daily and 25 practice puzzles in each language.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
