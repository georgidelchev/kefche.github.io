# trivia: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the quiz with four answers and points for speed, a format nobody owns; the scoring, the levels and the design are kefche's own.
- **Questions** (`content/<language>.json`): written for kefche (Phase 13 Q3), 240 in each of the 11 languages, in eight categories and three levels; released with the project.
  - **English and Bulgarian** have the same questions. Each English question names, under `checked`, the encyclopedia topic its answer was checked against (Encyclopaedia Britannica and Wikipedia).
  - **The other nine** (Phase 15) are written in each language rather than translated word for word. About 30 questions in each, the ones about Bulgaria in English and Bulgarian, are replaced by questions at the same category and level about the language's own countries, and a few more where the English question gives its answer away in that language (a quartet is 四重奏 in Japanese and Chinese). Each of those names, under `reference`, the encyclopedia article to check it against; they were written from well-known facts and are checked in the native review before launch.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
