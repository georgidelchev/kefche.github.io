import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.7 #68: a daily 5 × 5 crossword in each language (Phase 13 Q5),
// solved alone or raced, with a practice bank. The puzzles and their clues
// come from content packs written for the site (scripts/generate.mjs), so
// the game is offered only in their languages (Q1, Phase 15 step 25). The day's puzzle
// is the same for everyone (daily_crosswords, with an admin override); it
// reaches the browser at the start, so there are no leaderboards: the daily
// "race" is the streak (Q5).
export const manifest = defineManifest({
  id: "crossword",
  version: 1,
  category: "word",
  kind: "race",
  players: { min: 1, max: 8, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  timers: [{ kind: "countdown", seconds: 600 }],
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
  // Today's game carries the day's puzzle; submit-match checks it.
  dailyPuzzle: "crossword",
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "keyboard", "mouse"],
  renderer: "dom",
  estimatedMinutes: [2, 8],
  leaderboards: [],
  achievements: [
    { id: "played", icon: "repeat", metric: "played", tiers: [1, 30, 100] },
    { id: "solver", icon: "target", metric: "wins", tiers: [1, 25, 100] },
    { id: "quick", icon: "timer", metric: "bestTime", tiers: [180_000, 90_000, 45_000] },
  ],
  // The puzzle comes from the seed or the config; every letter is replayed.
  // Carrying on with today's game replays its saved letters at once, so the
  // limit leaves room for that.
  scoreValidation: { kind: "replay", maxActionsPerSecond: 20 },
  tags: ["words", "puzzle", "single-player", "daily"],
});
