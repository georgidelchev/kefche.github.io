# associations: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the traditional party game of writing what everyone else will write, which nobody owns.
- **Prompt packs** (`content/<language>.json`, one for each of the 11 languages): written for kefche, 30 everyday words in each language with the associations people there most often give, kefche's own selection, released with the project. Every language but English has its own holiday in place of Halloween (Easter, Christmas, Carnival, New Year, Ramadan, Diwali, the Japanese and Chinese New Year), and a few other local swaps (cricket in Hindi, tea in Hindi and Chinese).
- **Layout:** drawn in code for kefche (`renderer/Game.tsx`).
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
