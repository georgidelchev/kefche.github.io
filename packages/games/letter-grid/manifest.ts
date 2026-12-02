import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.7 #66: find words in a 4 × 4 or 5 × 5 letter grid (an original
// name). Words are checked against the language's dictionary (lexicons,
// ADR-0050), so the game is offered only in its packs' languages (Phase 13
// Q1, Phase 15 step 22). Grids hold more words in some languages than in
// others, so each language has its own boards.
export const manifest = defineManifest({
  id: "letter-grid",
  version: 1,
  category: "word",
  kind: "race",
  players: { min: 1, max: 8, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  timers: [{ kind: "countdown", seconds: 240 }],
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
    {
      key: "size",
      label: "size",
      values: [
        { value: 4, label: "size4" },
        { value: 5, label: "size5" },
      ],
    },
  ],
  contentPacks: ["en", "bg", "de", "es", "fr", "pt", "ru", "ar"],
  lexicons: ["all", "common"],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "keyboard", "mouse"],
  renderer: "dom",
  estimatedMinutes: [3, 4],
  leaderboards: [
    // English's keep their first ids.
    { id: "best-4", metric: "score", order: "desc", when: { pack: "en", size: 4 } },
    { id: "best-5", metric: "score", order: "desc", when: { pack: "en", size: 5 } },
    { id: "best-4-bg", metric: "score", order: "desc", when: { pack: "bg", size: 4 } },
    { id: "best-5-bg", metric: "score", order: "desc", when: { pack: "bg", size: 5 } },
    { id: "best-4-de", metric: "score", order: "desc", when: { pack: "de", size: 4 } },
    { id: "best-5-de", metric: "score", order: "desc", when: { pack: "de", size: 5 } },
    { id: "best-4-es", metric: "score", order: "desc", when: { pack: "es", size: 4 } },
    { id: "best-5-es", metric: "score", order: "desc", when: { pack: "es", size: 5 } },
    { id: "best-4-fr", metric: "score", order: "desc", when: { pack: "fr", size: 4 } },
    { id: "best-5-fr", metric: "score", order: "desc", when: { pack: "fr", size: 5 } },
    { id: "best-4-pt", metric: "score", order: "desc", when: { pack: "pt", size: 4 } },
    { id: "best-5-pt", metric: "score", order: "desc", when: { pack: "pt", size: 5 } },
    { id: "best-4-ru", metric: "score", order: "desc", when: { pack: "ru", size: 4 } },
    { id: "best-5-ru", metric: "score", order: "desc", when: { pack: "ru", size: 5 } },
    { id: "best-4-ar", metric: "score", order: "desc", when: { pack: "ar", size: 4 } },
    { id: "best-5-ar", metric: "score", order: "desc", when: { pack: "ar", size: 5 } },
  ],
  achievements: [
    { id: "played", icon: "repeat", metric: "played", tiers: [1, 25, 100] },
    { id: "explorer", icon: "compass", metric: "bestScore", tiers: [25, 50, 90] },
  ],
  // The grid comes from the seed; every word is traced in the replay.
  scoreValidation: { kind: "replay", maxActionsPerSecond: 5 },
  tags: ["words", "puzzle", "single-player"],
});
