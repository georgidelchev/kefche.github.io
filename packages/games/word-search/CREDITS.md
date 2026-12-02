# word-search: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the traditional word search puzzle, which nobody owns; the grids are made by the game from the seed.
- **Word themes** (`content/<language>.json`, 11 languages): written for kefche (the same eight themes as Hangman), released with the project. In English, Bulgarian, German, Spanish, French, Portuguese, Russian and Arabic every word is checked against the game dictionaries; Hindi, Japanese (in katakana, as Japanese word searches write them) and Chinese have no dictionary here.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
