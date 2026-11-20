# bowling: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** ten-pin bowling's frames and scoring, a sport nobody owns; the lane, the look and the controls are kefche's own.
- **Physics:** the SDK's own deterministic kit (`packages/game-sdk/src/physics.ts`, ADR-0054).
- **Art:** the lane and the card art are drawn in code for kefche (`renderer/Game.tsx`, `assets/art.mjs` with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
