# lexicons: credits

The word lists the word games check words against (ADR-0050), with each source and its licence (SPEC §5, §19). `pnpm words:build` (`scripts/words-build.mjs`) turns these sources into the files served from `/lexicons/`.

## English

- **Every valid word** (`sources/en/enable2k.txt`, 173,528 words): ENABLE, the Enhanced North American Benchmark LExicon, second ("Y2K") edition, compiled by Alan Beale and maintained by M. Cooper. **Public domain:** "The ENABLE master word list, WORD.LST, is herewith formally released into the Public Domain. Anyone is free to use it or distribute it in any manner they see fit." Its authors ask to be credited as the list's originators, and that nobody restrict redistributing it. Taken from the CPAN distribution Games-Word-Wordlist-Enable 2010090401 (SHA-256 of the archive `ce5a6354…ab25df`), one word per line, unchanged.
- **Words people know** (`sources/en/scowl-35.txt`, 39,097 words, 38,902 of them in ENABLE): SCOWL (Spell Checker Oriented Word Lists) by Kevin Atkinson, release 2020.12.07 (`scowl-2020.12.07.tar.gz`, SHA-256 `5587667c…fb859cc`): `english-words` and `american-words` at levels 10, 20 and 35, lower-case words of the letters a to z only. Permissive licence, and the public-domain sources it draws on at those levels (Moby Words II, Brian Kelk's UK English Wordlist, 12Dicts) and WordNet 1.6's notice: `licenses/SCOWL-Copyright.txt`. No list from SCOWL's levels 80 and above is used (so not UKACD).

## Bulgarian

- **Every valid word** (`sources/bg/bg_BG.aff`, `sources/bg/bg_BG.dic`): the Bulgarian spelling dictionary of the bgOffice project, OOo-spell-bg 4.3 (2010), Copyright (C) 2001–2010 Radostin Radnev, from `https://downloads.sourceforge.net/bgoffice/OOo-spell-bg-4.3.zip` (SHA-256 `33c71a42…ee83168`). It's offered under GPL 2 or later, LGPL 2.1 or later, or MPL 1.1, at our choice (`licenses/bgoffice-Copyright.txt`, and `licenses/bgoffice-ChangeLog.txt` for when 4.2 moved from the GPL to the three); **kefche uses it under the Mozilla Public License 1.1** (`licenses/MPL-1.1.txt`). The original README is `licenses/bgoffice-README.txt`.
- **Changes made to the MPL-covered files** (MPL 1.1 §3.3):
  - 2026-11-12: `bg_BG.aff` and `bg_BG.dic` re-encoded from Windows-1251 to UTF-8, line endings made LF, and the `.aff` file's first line changed from `SET microsoft-cp1251` to `SET UTF-8`. No word or rule changed.
  - The built Bulgarian list (`bg-all-….kwl`) is these files' every lower-case headword (proper names left out) with every form its suffix rules make, folded and packed by `scripts/words-build.mjs` (with `scripts/hunspell.mjs` since Phase 15, which makes the same forms). The source of every such file is the two files above and those scripts, all in this repository.

## German, Spanish, French, Portuguese, Russian and Arabic (Phase 15)

The spelling dictionaries are the Hunspell files LibreOffice ships, taken from its `dictionaries` repository at commit `79195b017e6d70151337856c59e7d13d311d6630` (2026-11-24, `https://github.com/LibreOffice/dictionaries`). Each file is kept **exactly as published**, byte for byte (SHA-256 below); the build reads each in its own encoding. The words people know come from the frequency lists of FrequencyWords (below).

How the build uses them (`scripts/words-build.mjs`, `scripts/hunspell.mjs`):

- **Every valid word** (`<lang>-all-….kwl`): every form the affix rules make from each kept headword, without compounding, folded as the games fold words (`foldWord` in `packages/game-sdk/src/words.ts`) and kept if made only of the language's letters.
  - **Left out:** proper names where a capital marks them (lower-case headwords only), and in Arabic the entries the dictionary tags as a place or a person and its names section (its adjectives of nationality stay). German capitalises nouns, so there only abbreviations are left out, and some names stay valid.
  - **Arabic:** prefixes are not applied, since they are clitics (و ف ب ك ل ال and the question's أ), which word games leave off.
- **Words people know** (`<lang>-common-….kwl`): the 30,000 most frequent words of the language's frequency list (fewer in German and Arabic) that the dictionary has, at least two letters long, blocked words left out; in German, words made only by entries that look like names (capitalised, with no flag but the genitive's) are left out too.
- **Blocked** (`<lang>-blocked-….kwl`): every form of each headword in `blocked/<lang>.txt`, and the listed words themselves, that the dictionary has.

The source of every built file is the files below and those two scripts, all in this repository.

### German

- **Dictionary** (`sources/de/de_DE_frami.aff`, `sources/de/de_DE_frami.dic`, ISO-8859-1): de_DE_frami, version 20161207+frami20170109, Björn Jacke's igerman98 (`https://www.j3e.de/ispell/igerman98/`) with Franz Michael Baumann's additions. Copyright (C) 1998–2017 Björn Jacke and Franz Michael Baumann. **Licence: GNU GPL version 2 or 3** (`licenses/frami-README.txt`, `licenses/GPL-2.0.txt`, `licenses/GPL-3.0.txt`); the OASIS licence it is also offered under doesn't allow changes, so it isn't the one used.
- **The built German lists are distributed under the GNU GPL version 3** (`licenses/GPL-3.0.txt`): a data file the games' code reads, while the code keeps its own licence (owner decision, Phase 15 Q2). Version 3 because the common list also draws on a CC BY-SA 4.0 list, which may be adapted under GPLv3. The dictionary files themselves are unchanged, so no patch to igerman98 is needed to regenerate them.
- SHA-256: `.aff` `646bf3333ac69c23e9d794533ee5241d6f755c359e8fe10a648f87613743d594`; `.dic` `4ca3c958b0e5545910999bc246f668840bf8ede3df8e5e6790d05edd5a586c38`.

### Spanish

- **Dictionary** (`sources/es/es_GQ.aff`, `sources/es/es_GQ.dic`): RLA-ES, the Spanish dictionaries of the Real Academia de Lexicografía Aplicada project, developed by Santiago Bosio. The `es_GQ` files are used because they hold every country's words (the union of all 23 of LibreOffice's Spanish dictionaries) and the voseo forms, so no player's Spanish is turned away. **Licence:** GNU GPL 3 or later, GNU LGPL 3 or later, or MPL 1.1 or later, at our choice (`licenses/rla-es-LICENSE.txt`, `licenses/rla-es-README.txt`); **kefche uses it under the Mozilla Public License 2.0** (`licenses/MPL-2.0.txt`).
- SHA-256: `.aff` `674c5a4b4d39fd3b4452f045a4e6e0649db4a2ce23f5903df8c311e21f1a757c`; `.dic` `967175eb16b2cccd8f1ed327098c279848840fff6fe0f729fcf614ec77c54380`.

### French

- **Dictionary** (`sources/fr/fr.aff`, `sources/fr/fr.dic`): Grammalecte's French spelling dictionary, "Classique" variant, version 7.7, by Olivier R. and contributors (`https://grammalecte.net/`). **Licence: Mozilla Public License 2.0** (`licenses/grammalecte-README.txt`, `licenses/MPL-2.0.txt`).
- SHA-256: `.aff` `c176610cd5dc4846806a65ddd029f422d87978bf58f224aa44222662a16a2de5`; `.dic` `b78a868e31dd6e373b6c3217969afb898a9acde828a5e7ef97308da42218c88c`.

### Portuguese (Brazil)

- **Dictionary** (`sources/pt/pt_BR.aff`, `sources/pt/pt_BR.dic`): VERO, the Brazilian Portuguese spelling dictionary of LibreOffice's Brazilian community, Copyright (C) 2006–2013 Raimundo Santos Moura and contributors. **Licence:** GNU LGPL 3 and the Mozilla Public License (`licenses/vero-README_en.txt`, `licenses/vero-README_pt_BR.txt`), which names no version; **kefche uses it under the MPL 2.0** (`licenses/MPL-2.0.txt`).
- SHA-256: `.aff` `21d8ad2a769a60e17e2b5ea4ef11d4d593a58b9e2a82d642ef82d6a4c5523865`; `.dic` `a38bfb26b68ece2834e79fe83e48d5792652970ace12db89d1b9674bf9933183`.

### Russian

- **Dictionary** (`sources/ru/ru_RU.aff`, `sources/ru/ru_RU.dic`): Copyright (c) 1997–2008, Alexander I. Lebedev, with LibreOffice's 2012 change to the `.aff` file's TRY line. **Licence:** a BSD-style licence (`licenses/lebedev-README_ru_RU.txt`, which carries the copyright notice, conditions and disclaimer that redistribution must reproduce).
- **Modified version:** the built Russian lists (`ru-all-….kwl`, `ru-common-….kwl`, `ru-blocked-….kwl`) are modified versions of this dictionary, made by kefche: its words expanded into their forms, ё written as е, and packed as described above. Alexander I. Lebedev's name is not used to endorse them.
- SHA-256: `.aff` `38ce7d4af78e211e9bafe4bf7e3d6a2c420591136cb738ec6648f8fdf6524cd7`; `.dic` `f6047416a0204adbecf3a451b874ec8a97ee37e2cbc714466ef04d8dbcc0d6fc`.

### Arabic

- **Dictionary** (`sources/ar/ar.aff`, `sources/ar/ar.dic`): Hunspell-ar of the Ayaspell project (`http://ayaspell.sourceforge.net/`), by Mohamed Kebdani (2006–2008), packaged for OpenOffice.org by Ahmad Farghal (`licenses/ayaspell-AUTHORS.txt`, `licenses/ayaspell-README.txt`). **Licence:** GPL 2.0 or later, LGPL 2.1 or later, or MPL 1.1 or later, at our choice (`licenses/ayaspell-COPYING.txt`); **kefche uses it under the Mozilla Public License 2.0** (`licenses/MPL-2.0.txt`).
- SHA-256: `.aff` `cec30b8621001e49618feb05aec1984c5fcfbf7d2ec309901d5cbf66585217a3`; `.dic` `2a3e5367f61c1583734db9d66734f5603e6be5c2d227cf5c5cd7e4ca586e34fe`.

### Frequency lists

- **Source:** FrequencyWords by Hermit Dave (`https://github.com/hermitdave/FrequencyWords`, commit `525f9b560de45753a5ea01069454e72e9aa541c6`), the 2018 lists of the 50,000 most frequent words of each language's film and TV subtitles, counted from the OpenSubtitles 2018 corpus (`http://opus.nlpl.eu/OpenSubtitles2018.php`). **Licence: CC BY-SA 4.0** for the content (`licenses/FrequencyWords-README.txt`, `licenses/CC-BY-SA-4.0.txt`); MIT for its code, which isn't used.
- **Files** (unchanged): `sources/de/de_50k.txt` (`d9e50546fd7e8b6fe6542a2b33c51d1331092b2a3916ec09f80d97856068705b`), `sources/es/es_50k.txt` (`dcff3ad4316192f4dc4ff7d26e637c6ff314ef1ca0f3f720c5649018a71056c0`), `sources/fr/fr_50k.txt` (`f81f7c570b6433764da99aa30f4dfb08d81c5926301377b709af23a13b1f9596`), `sources/pt/pt_br_50k.txt` (`a61d6f2ede97c5daad5fb3907b72a228f0aff12668be6d24da590d20804fa611`), `sources/ru/ru_50k.txt` (`6095f507cc167488ec66ada5a85ac50433503a08ad24a07c6eabdf54352c4e7f`), `sources/ar/ar_50k.txt` (`bbe98b4b92902b392bdefa2e555a108fdb42a5dd79d261674be5ab666229e19f`).
- **Changes, and the licence of what's built from them:** the common lists are these words in a different order (alphabetical), folded, cut to the dictionary's words and without the blocked ones. **The Spanish, French, Portuguese, Russian and Arabic common lists are shared under CC BY-SA 4.0**, and the German one under the GNU GPL 3 (above). Credit: "Word frequencies: FrequencyWords by Hermit Dave, from OpenSubtitles 2018, CC BY-SA 4.0." The site's Credits page (Phase 17) carries it too.

## Blocked words

- `blocked/<lang>.txt` for all eight languages: written for kefche. They stay valid words, but are never an answer, a prompt, a hint or a bot's play.
- `text-blocked.ts` for Hindi, Japanese and Chinese, which have no word lists: written for kefche, slurs and crude and sexual words. A typed word that is or contains one is shown only to its writer.

No other third-party content.
