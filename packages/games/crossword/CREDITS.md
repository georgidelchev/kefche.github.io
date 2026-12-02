# crossword: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the crossword, a format nobody owns; the grids, the help (check, reveal) and the design are kefche's own.
- **Clues** (`content/clues.<lang>.tsv`): written for kefche (Phase 13 Q3, Phase 15 step 25), about 1,000 in English, 790 in Bulgarian, and 840 to 1,300 in German, Spanish, French, Portuguese, Russian and Arabic; released with the project. The answers are everyday words, each one in its language's word list (`packages/lexicons`: ENABLE and SCOWL for English, BgOffice for Bulgarian, the Hunspell dictionaries for the others) and none on its blocklist. The new languages' answers were first drawn from each language's frequent words (FrequencyWords, CC BY-SA 4.0, credited in `packages/lexicons/CREDITS.md`).
- **Puzzles** (`content/<lang>.json`): made from the clues by `scripts/generate.mjs` (see `CONTENT.md`): 100 daily and 25 practice puzzles in English and Bulgarian, 80 and 10 in each of the six others.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
