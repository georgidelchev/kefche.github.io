# anagrams: credits

Every asset and content source with its license (SPEC §19).

- **Rules:** making words from a set of letters is a traditional word game nobody owns; the name, scoring and design are kefche's own.
- **Seed words** (`content/<lang>.json`): English, the common seven-letter words of the shared lists (SCOWL, `packages/lexicons`) that hold at least 30 shorter words; Bulgarian, chosen for kefche and checked against the dictionary. German, Spanish, French, Portuguese, Russian and Arabic: 400 each, the most frequent seven-letter words of each language's frequency list (FrequencyWords, CC BY-SA 4.0, credited in `packages/lexicons/CREDITS.md`) that are in its dictionary and make at least 20 common words (30 in Arabic), read through by hand for kefche (names, curses and grim words left out). The selection is released with the project; as a list derived from FrequencyWords it is also shared under CC BY-SA 4.0.
- **Dictionary:** the shared word lists in `packages/lexicons` (ENABLE, public domain; SCOWL; BgOffice, MPL 1.1; the Hunspell dictionaries for German, Spanish, French, Portuguese, Russian and Arabic), with their credits in `packages/lexicons/CREDITS.md`.
- **Art:** drawn in code for kefche (`assets/art.mjs`, with `scripts/game-art/kit.mjs`).
- **Sounds:** synthesized in code by the shared game SDK (`packages/game-sdk/src/browser/synth.ts`); no recordings or third-party audio.

No third-party assets beyond the word lists above.
