import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #37: tap to hop through the gaps, 1–8 players, with the other
// racers shown as ghost birds in a race (raceRelay, ADR-0055). Time is a
// stream of ticks and every gap comes from the seed, so a flight replays
// exactly (Phase 14 step 5).
export const manifest = defineManifest({
  id: "bird-hop",
  version: 1,
  category: "arcade",
  kind: "race",
  players: { min: 1, max: 8, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  // A race's time limit (the first is the default); a flight alone has none.
  timers: [
    { kind: "countdown", seconds: 120 },
    { kind: "countdown", seconds: 60 },
    { kind: "countdown", seconds: 180 },
  ],
  raceRelay: true,
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [1, 5],
  leaderboards: [{ id: "best-score", metric: "score", order: "desc" }],
  achievements: [
    { id: "high-flyer", icon: "trophy", metric: "bestScore", tiers: [10, 30, 75] },
    { id: "frequent-flyer", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Ticks are the clock; hops are the only choices (a person manages a few a second).
  scoreValidation: { kind: "replay", maxActionsPerSecond: 10 },
  tags: ["reflexes", "single-player", "quick", "original"],
});
