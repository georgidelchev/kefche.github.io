import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.6 #51: 3 to 10 players take turns drawing a secret word while the
// others guess it, with a hint for a close guess. The word is secret, so it
// plays only in online rooms, on a table on the arena server
// (hiddenInformation, ADR-0047), which also passes the drawing on as it's
// made without storing it (Phase 13 Q7). No bots: they can't draw or guess
// well. Words come from content packs, so the game is offered only in their
// languages (all 11 since Phase 15). Hindi, Japanese and Chinese have no word
// lists, so their blocked words are in `@kefche/lexicons/text-blocked`.
export const manifest = defineManifest({
  id: "draw-guess",
  version: 1,
  category: "party",
  kind: "turn",
  players: { min: 3, max: 10, default: 6 },
  modes: ["online-private", "online-public"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  // The drawer's clock: drawing time (a clock running out ends the turn; while
  // choosing, it picks a word).
  timers: [
    { kind: "per-move", seconds: 80, onExpiry: "random-move" },
    { kind: "per-move", seconds: 60, onExpiry: "random-move" },
    { kind: "per-move", seconds: 120, onExpiry: "random-move" },
  ],
  onlineTimer: 0,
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
        { value: 2, label: "rounds2" },
        { value: 1, label: "rounds1" },
        { value: 3, label: "rounds3" },
      ],
    },
  ],
  contentPacks: ["en", "bg", "de", "es", "fr", "pt", "ru", "ar", "hi", "ja", "zh"],
  lexicons: ["blocked"],
  rated: false,
  hiddenInformation: true,
  orientation: "any",
  controls: ["drag", "tap", "mouse", "keyboard"],
  renderer: "dom",
  estimatedMinutes: [8, 25],
  leaderboards: [],
  achievements: [
    { id: "winner", icon: "crown", metric: "wins", tiers: [1, 10, 50] },
    { id: "veteran", icon: "medal", metric: "played", tiers: [5, 30, 100] },
  ],
  // The words come from the table's seed; every choice, guess and turn's end is a move.
  scoreValidation: { kind: "replay" },
  tags: ["party", "multiplayer", "words"],
});
