import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.10 #99: eight-ball for two, or practice alone. A shot is the
// cue's direction, power and spin (and where the cue ball in hand goes);
// the engine plays the whole table on the SDK's physics kit (ADR-0054), so
// every browser and the server's replay see the same table (Phase 14 step 12).
export const manifest = defineManifest({
  id: "billiards",
  version: 1,
  category: "sports",
  kind: "turn",
  players: { min: 1, max: 2, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  // No clock by default on one device; online rooms start with 45 s a shot.
  timers: [
    { kind: "none" },
    { kind: "per-move", seconds: 45, onExpiry: "random-move" },
    { kind: "per-move", seconds: 90, onExpiry: "random-move" },
  ],
  onlineTimer: 1,
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "drag", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [5, 20],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "cueist", icon: "target", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every shot is a move, played by the engine; the rack comes from the seed.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "classic", "two-player", "multiplayer"],
});
