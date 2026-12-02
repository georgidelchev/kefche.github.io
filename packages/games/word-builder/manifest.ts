import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.7 #61: a crossword tile game for 2 to 4 players, with its own
// board, and tiles for each language counted and valued from its
// dictionary's letters (nothing trademarked). Words are checked against the
// dictionary (lexicons, ADR-0050), so the game is offered only in its packs'
// languages (Phase 13 Q1, Phase 15 step 24). The racks and the bag are secret, so online
// matches play on a table on the arena server (hiddenInformation, ADR-0047).
export const manifest = defineManifest({
  id: "word-builder",
  version: 1,
  category: "word",
  kind: "turn",
  players: { min: 2, max: 4, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  // No clock by default on one device; online rooms start with 2 minutes a
  // move. A clock running out passes.
  timers: [
    { kind: "none" },
    { kind: "per-move", seconds: 120, onExpiry: "random-move" },
    { kind: "per-move", seconds: 60, onExpiry: "random-move" },
    { kind: "per-move", seconds: 300, onExpiry: "random-move" },
  ],
  onlineTimer: 1,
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
  lexicons: ["all", "common", "blocked"],
  rated: false,
  hiddenInformation: true,
  orientation: "any",
  controls: ["tap", "mouse", "keyboard"],
  renderer: "dom",
  estimatedMinutes: [15, 40],
  leaderboards: [],
  achievements: [
    { id: "winner", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "veteran", icon: "medal", metric: "played", tiers: [5, 30, 100] },
  ],
  // The bag is shuffled from the seed; every play, exchange and pass is a move.
  scoreValidation: { kind: "replay" },
  tags: ["words", "classic", "strategy", "multiplayer"],
});
