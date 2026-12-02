import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.7 #67: Categories for 2 to 10 players, a letter and six
// categories answered at the same time, with the room voting on doubtful
// answers. Sheets and votes are secret until all are in, so online matches
// play on a table on the arena server (hiddenInformation, ADR-0047). The
// known answers come from content packs, one per language (Phase 15: all
// 11), and the blocklist from the word lists (lexicons, ADR-0050), or in
// Hindi, Japanese and Chinese from the typed words' blocklist (ADR-0058).
export const manifest = defineManifest({
  id: "categories",
  version: 1,
  category: "word",
  kind: "turn",
  players: { min: 2, max: 10, default: 4 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  // No clock by default on one device, where players answer in turn; online
  // rooms start with 90 s to answer and to vote. A clock running out sends
  // what's been typed.
  timers: [
    { kind: "none" },
    { kind: "per-move", seconds: 90, onExpiry: "random-move" },
    { kind: "per-move", seconds: 60, onExpiry: "random-move" },
    { kind: "per-move", seconds: 120, onExpiry: "random-move" },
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
        { value: "hi", label: "packHi", defaultIn: ["hi"] },
        { value: "ja", label: "packJa", defaultIn: ["ja"] },
        { value: "zh", label: "packZh", defaultIn: ["zh"] },
      ],
    },
    {
      key: "rounds",
      label: "roundsOption",
      values: [
        { value: 3, label: "rounds3" },
        { value: 5, label: "rounds5" },
      ],
    },
  ],
  contentPacks: ["en", "bg", "de", "es", "fr", "pt", "ru", "ar", "hi", "ja", "zh"],
  lexicons: ["all", "blocked"],
  rated: false,
  hiddenInformation: true,
  orientation: "any",
  controls: ["keyboard", "tap"],
  renderer: "dom",
  estimatedMinutes: [4, 12],
  leaderboards: [],
  achievements: [
    { id: "winner", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "veteran", icon: "medal", metric: "played", tiers: [10, 50, 200] },
  ],
  // The categories and letters come from the seed; every sheet and ballot is a move.
  scoreValidation: { kind: "replay" },
  tags: ["words", "party", "family", "multiplayer"],
});
