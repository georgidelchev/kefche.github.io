# darts: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** traditional darts (501 and 301 with a double to finish, and Around the Clock), which nobody owns. The numbers round the board are in their traditional order.
- **Art:** the board and the card art are drawn in code for kefche, in the game's own colours (`renderer/Game.tsx`, `assets/art.mjs` with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.
- **Bots:** written for kefche: finishing plans and a spread of aim by difficulty.

No third-party assets.
