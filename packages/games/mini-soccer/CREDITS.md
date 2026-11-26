# mini-soccer: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** soccer on a small walled pitch, a game nobody owns; the pitch, the kick that clears a player, the stuck-ball rule and the bots are kefche's own.
- **Physics:** the SDK's own deterministic kit (`packages/game-sdk/src/physics.ts`, ADR-0054).
- **Art:** the pitch and the card art are drawn in code for kefche (`renderer/Game.tsx`, `assets/art.mjs` with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
