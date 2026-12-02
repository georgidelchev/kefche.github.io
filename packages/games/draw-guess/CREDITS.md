# draw-guess: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** the drawing-and-guessing party game in its general form, which nobody owns; the scoring, the close-guess hint and the design are kefche's own.
- **Words:** `content/<language>.json`, one for each of the 11 languages: everyday things to draw, chosen and written for kefche (original lists, no third-party source). Each language has a few of its own (a pretzel, a piñata, a samovar, a palm tree, a samosa, onigiri, a panda), and lists the other spellings that also guess a word (a Japanese word's kana, a Spanish word's Latin American name). The Bulgarian list needs the owner's review, and the others native review.
- **Blocklist:** the shared lists in `packages/lexicons` (an offensive guess is shown only to its guesser): the word lists' blocked words, and `text-blocked.ts` for Hindi, Japanese and Chinese, with their credits in `packages/lexicons/CREDITS.md`.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets beyond the lists above.
