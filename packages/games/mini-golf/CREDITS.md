# mini-golf: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** putting round a course in the fewest strokes, a game nobody owns. The 18 holes (`engine/holes.ts`) are designed for kefche.
- **Physics:** the SDK's own deterministic kit (`packages/game-sdk/src/physics.ts`, ADR-0054).
- **Art:** the holes and the card art are drawn in code for kefche (`renderer/Game.tsx`, `assets/art.mjs` with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
