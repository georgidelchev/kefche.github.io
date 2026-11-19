import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.10 #96: Archery for 1–4, with wind and timed draws. An arrow is
// where the archer let go (their aim and its sway as they held the draw),
// and the engine adds the end's wind and a seeded scatter, so a match
// replays exactly (Phase 14 step 4).
export const manifest = defineManifest({
  id: "archery",
  version: 1,
  category: "sports",
  kind: "turn",
  players: { min: 1, max: 4, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  // No clock by default on one device; online rooms start with 30 s an arrow.
  timers: [
    { kind: "none" },
    { kind: "per-move", seconds: 30, onExpiry: "random-move" },
    { kind: "per-move", seconds: 60, onExpiry: "random-move" },
  ],
  onlineTimer: 1,
  options: [
    {
      key: "ends",
      label: "endsOption",
      values: [
        { value: 6, label: "ends6" },
        { value: 3, label: "ends3" },
        { value: 10, label: "ends10" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "drag", "mouse", "keyboard"],
  renderer: "dom",
  estimatedMinutes: [3, 12],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "archer", icon: "target", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every arrow is a move; the wind and the scatter come from the seed.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "classic", "family", "multiplayer"],
});
