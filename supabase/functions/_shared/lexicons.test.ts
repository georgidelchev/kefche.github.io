// The word lists the server replays word games with (ADR-0050): the
// generated copy decodes, matches its hashes, and answers like the browser's.
// Run: deno test _shared/lexicons.test.ts
import { GAMES, lexiconOf, readyLexicons, type ServerGame } from "./engines.ts";
import { equal } from "./test-utils.ts";

Deno.test("readyLexicons provides every list a game names, in every language", async () => {
  const any = [...GAMES.values()][0];
  if (!any) throw new Error("no games");
  const game: ServerGame = { ...any, lexicons: ["all", "common", "blocked"] };
  await readyLexicons(game);
  equal(lexiconOf("en", "all").has("crane"), true, "en: crane");
  equal(lexiconOf("en", "all").has("crnae"), false, "en: crnae");
  equal(lexiconOf("en", "common").has("zyzzyva"), false, "en common: no obscure words");
  equal(lexiconOf("en", "blocked").has("fuck"), true, "en blocked");
  equal(lexiconOf("bg", "all").has("котките"), true, "bg: котките");
  equal(lexiconOf("bg", "all").has("котк"), false, "bg: котк");
  equal(lexiconOf("en", "all").size, 173528, "en size");
  equal(lexiconOf("bg", "all").size, 861087, "bg size");
});

Deno.test("the Hunspell languages: forms, folded letters, and no clitics in Arabic", async () => {
  const any = [...GAMES.values()][0];
  if (!any) throw new Error("no games");
  const game: ServerGame = { ...any, lexicons: ["all", "common", "blocked"] };
  await readyLexicons(game);
  // Lists hold words folded as the games fold them (words.ts foldWord).
  equal(lexiconOf("de", "all").has("häuser"), true, "de: häuser (an umlaut is a letter)");
  equal(lexiconOf("de", "all").has("hauser"), false, "de: hauser");
  equal(lexiconOf("de", "all").has("strasse"), true, "de: Straße as strasse");
  equal(lexiconOf("de", "common").has("haus"), true, "de common: haus");
  equal(lexiconOf("es", "all").has("niños"), true, "es: niños (ñ is a letter)");
  equal(lexiconOf("es", "all").has("nino"), false, "es: nino");
  equal(lexiconOf("fr", "all").has("coeur"), true, "fr: cœur as coeur");
  equal(lexiconOf("fr", "all").has("garcons"), true, "fr: garçons as garcons");
  equal(lexiconOf("pt", "all").has("coracao"), true, "pt: coração as coracao");
  equal(lexiconOf("ru", "all").has("ежики"), true, "ru: ёжики as ежики");
  equal(lexiconOf("ar", "all").has("مدرسة"), true, "ar: مدرسة");
  equal(lexiconOf("ar", "all").has("والمدرسة"), false, "ar: no clitic و and ال");
  equal(lexiconOf("ar", "common").has("سيارة"), true, "ar common: سيارة");
  equal(lexiconOf("ru", "blocked").has("сука"), true, "ru blocked");
  equal(lexiconOf("pt", "all").size, 2613365, "pt size");
});
