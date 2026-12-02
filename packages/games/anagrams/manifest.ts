import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.7 #63: Anagrams. Seven letters, two minutes; words from them,
// checked against the language's dictionary (lexicons, ADR-0050). Offered
// only in its packs' languages (Phase 13 Q1, Phase 15 step 21).
export const manifest = defineManifest({
  id: "anagrams",
  version: 1,
  category: "word",
  kind: "race",
  players: { min: 1, max: 8, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  timers: [{ kind: "countdown", seconds: 180 }],
  options: [
    {
      key: "pack",
      label: "packOption",
      values: [
        { value: "en", label: "packEn", defaultIn: ["en"] },
        { value: "bg", label: "packBg", defaultIn: ["bg"] },
        { value: "de", label: "packDe", defaultIn: ["de"] },
        { value: "es", label: "packEs", defaultIn: ["es"] },
        { value: "fr", label: "packFr", defaultIn: ["fr"] },
        { value: "pt", label: "packPt", defaultIn: ["pt"] },
        { value: "ru", label: "packRu", defaultIn: ["ru"] },
        { value: "ar", label: "packAr", defaultIn: ["ar"] },
      ],
    },
  ],
  contentPacks: ["en", "bg", "de", "es", "fr", "pt", "ru", "ar"],
  lexicons: ["all", "common"],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "keyboard"],
  renderer: "dom",
  estimatedMinutes: [2, 3],
  leaderboards: [
    { id: "best-en", metric: "score", order: "desc", when: { pack: "en" } },
    { id: "best-bg", metric: "score", order: "desc", when: { pack: "bg" } },
    { id: "best-de", metric: "score", order: "desc", when: { pack: "de" } },
    { id: "best-es", metric: "score", order: "desc", when: { pack: "es" } },
    { id: "best-fr", metric: "score", order: "desc", when: { pack: "fr" } },
    { id: "best-pt", metric: "score", order: "desc", when: { pack: "pt" } },
    { id: "best-ru", metric: "score", order: "desc", when: { pack: "ru" } },
    { id: "best-ar", metric: "score", order: "desc", when: { pack: "ar" } },
  ],
  achievements: [
    { id: "played", icon: "repeat", metric: "played", tiers: [1, 25, 100] },
    { id: "wordsmith", icon: "star", metric: "bestScore", tiers: [40, 80, 140] },
  ],
  // The letters come from the seed; every word is checked in the replay.
  scoreValidation: { kind: "replay", maxActionsPerSecond: 5 },
  tags: ["words", "puzzle", "quick", "single-player"],
});
