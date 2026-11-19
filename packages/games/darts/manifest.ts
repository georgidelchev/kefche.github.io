import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.10 #95: Darts for 1–4 players, 501 (or 301) with a double to
// finish, and Around the Clock. A throw is where the player let go (their
// aim and its sway), and the engine adds a seeded scatter, so a match
// replays exactly (Phase 14 step 3).
export const manifest = defineManifest({
  id: "darts",
  version: 1,
  category: "sports",
  kind: "turn",
  players: { min: 1, max: 4, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  // No clock by default on one device; online rooms start with 30 s a dart.
  timers: [
    { kind: "none" },
    { kind: "per-move", seconds: 30, onExpiry: "random-move" },
    { kind: "per-move", seconds: 60, onExpiry: "random-move" },
  ],
  onlineTimer: 1,
  options: [
    {
      key: "variant",
      label: "variant",
      values: [
        { value: "501", label: "v501" },
        { value: "301", label: "v301" },
        { value: "clock", label: "vClock" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "drag", "mouse", "keyboard"],
  renderer: "dom",
  estimatedMinutes: [3, 15],
  leaderboards: [],
  achievements: [
    { id: "winner", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "medal", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every dart is a move; the scatter comes from the seed.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "classic", "family", "multiplayer"],
});
