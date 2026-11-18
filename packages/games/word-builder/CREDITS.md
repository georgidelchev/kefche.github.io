# word-builder: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the crossword tile game in its general form (racks of letter tiles, words built across a board, letter and word bonuses), which nobody owns. The name, the board and its bonus layout, the tiles and the look are kefche's own; nothing here is taken from a trademarked game.
- **Tiles:** counted and valued from each language's own dictionary (`engine/index.ts`, `TILES`, says how).
- **Move generator:** the anchor and cross-check method of Appel and Jacobson, "The World's Fastest Scrabble Program" (Communications of the ACM, 1988), written for kefche (`engine/moves.ts`).
- **Dictionary:** the shared word lists in `packages/lexicons` (ENABLE, public domain; BgOffice, MPL 1.1; the common-word list the easier bots prefer), with their credits in `packages/lexicons/CREDITS.md`.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets beyond the word lists above.
