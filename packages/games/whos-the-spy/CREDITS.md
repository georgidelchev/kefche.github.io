# whos-the-spy: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the traditional party game of a spy among people who share a secret place, which nobody owns. kefche's version is its own: locations only, one round, a vote, and the spy's guess.
- **Location packs** (`content/<language>.json`, one for each of the 11 languages): written for kefche, 30 everyday places in each language, kefche's own selection, released with the project. Each language has a few of its own (a hot spring in Japanese, a hot-pot restaurant in Chinese, a café and a wedding hall in Arabic, a dhaba and a railway station in Hindi).
- **Layout:** drawn in code for kefche (`renderer/Game.tsx`).
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets.
