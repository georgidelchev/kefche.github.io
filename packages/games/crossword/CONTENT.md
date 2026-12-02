# Mini Crossword: the content pipeline

How the puzzles are made, reviewed and scheduled (SPEC §20.7).

## The pieces

| File                        | What it holds                                                                                                                                | Written by             |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `content/clues.<lang>.tsv`  | The clue bank: one answer and its clue a line, separated by a tab.                                                                           | Hand                   |
| `content/<lang>.json`       | The puzzle bank: daily puzzles `d001`… and practice ones `p001`…, each a grid with its own clues.                                            | `scripts/generate.mjs` |
| `public.daily_crosswords`   | Which daily puzzle each day (UTC) has, in each language.                                                                                     | A migration            |
| `private.crossword_puzzles` | The daily ids the server accepts (`d001`–`d100` in English and Bulgarian, `d001`–`d080` in the others), so an admin can only pick real ones. | A migration            |
| `content/pool.<lang>.txt`   | Optional, and not kept: a wide list of words to search grids from while a clue bank is being built.                                          | A script               |

## Rules for the clue bank

- **Answers:** everyday words of 3 to 5 letters, in the language's alphabet, lower case. Base forms and common plurals; no names, abbreviations, slang or rare words.
- **Each answer is checked:** it must be in the language's word list (`packages/lexicons`) and on no blocklist. The generator refuses a blocked word, and the rules check (Phase 13 step 24) refuses any answer missing from the list.
- **Clues:** short definitions a player can solve without help. A blank (`___`) stands for the answer. A clue must not contain its answer as a word (the generator refuses it).
- **One clue per answer.** A puzzle copies its clues when it's made, so a clue fixed later in the bank changes only puzzles made after.

## Making puzzles

### Building a new language's clue bank

A few hundred words don't fill 5 × 5 grids; Bulgarian's 786 were picked by hand to cross well. For German, Spanish, French, Portuguese, Russian and Arabic (Phase 15 step 25) the bank was grown with a pool:

1. **The pool** (`content/pool.<lang>.txt`): two to three thousand frequent words of 3 to 5 letters from the common list, in the dictionary, not blocked, without names, abbreviations, foreign words, slang or crude words (a stoplist read by hand). Arabic's leaves out words that are a stem with a prefix (و ف ب ل ك ال), a pronoun ending, or a present-tense prefix.
2. **Run the generator.** It searches the pool and the clue bank, trying words that have a clue first. If the grids need words without a clue, it writes nothing and lists them.
3. **Clue the listed words** (or add an unsuitable one to the stoplist, which reshuffles the grids) and run it again. Each run needs fewer.
4. **When the bank is big enough,** delete the pool: the generator then fills every grid from the clue bank alone, so the same bank always gives the same puzzles. Only the clue bank is kept.

```sh
pnpm crossword:generate --lang bg --daily 100 --practice 25
```

- The generator fills 5 × 5 grids (seven patterns of black squares, every white square in an across and a down word) from the clue bank only.
- It **only adds**: puzzles already in the bank are never changed, because the schedule and old games' replays refer to them by id. To fix a published puzzle's clue, edit that puzzle's clue in `content/<lang>.json` by hand (the replay doesn't read clues). Never change its grid.
- A word appears at most six times in a bank, never in the ten puzzles before it, and no grid comes twice. Each search is seeded with the puzzle's id, so the same bank gives the same puzzles.
- When it can't fill a grid, it stops and says so: add more answers to the clue bank, then run it again.

## Scheduling

- A migration lists each day's puzzle (`daily_crosswords`) and the new ids (`crossword_puzzles`). The first one scheduled `d001`–`d090` from 2026-11-15 to 2027-02-12 in English and Bulgarian (`d091`–`d100` spares); `20261202100100_crossword_languages.sql` scheduled `d001`–`d073` from 2026-12-02 to the same end in the six others (`d074`–`d080` spares).
- Before the schedule runs out (TODO #7): add clues, generate more daily puzzles, have the Bulgarian ones reviewed, and add a migration for the next days and ids. Never edit a migration already on `main`.
- **Admin override:** the admin panel's Content section (Mini Crossword) lists the next 30 days with their answers, and can give a coming day any spare puzzle (`staff_set_crossword`, audited).

## Review

- **Bulgarian** clues and puzzles need the owner's review before their days come (Phase 13 risks), and the six Phase 15 languages a native speaker's (tracked for before launch). A wrong daily puzzle is seen by every player that day, so review them a few weeks ahead.
- **Engine check:** every puzzle's words in the dictionary and not blocked, every square checked, a clue for every word, no clue giving its answer away, no grid twice.
