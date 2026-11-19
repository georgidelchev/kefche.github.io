import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #38: an endless vertical jumper, 1–8 players, steered by
// tilting (iOS asks permission) or touch, or the keyboard. Time is a stream
// of ticks and every platform comes from the seed, so a climb replays
// exactly (Phase 14 step 6).
export const manifest = defineManifest({
  id: "sky-jumper",
  version: 1,
  category: "arcade",
  kind: "race",
  players: { min: 1, max: 8, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  // A race's time limit (the first is the default); a climb alone has none.
  timers: [
    { kind: "countdown", seconds: 120 },
    { kind: "countdown", seconds: 60 },
    { kind: "countdown", seconds: 180 },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["tap", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [1, 5],
  leaderboards: [{ id: "best-score", metric: "score", order: "desc" }],
  achievements: [
    { id: "sky-high", icon: "trophy", metric: "bestScore", tiers: [500, 2000, 5000] },
    { id: "regular-climber", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Ticks are the clock; changes of steering are the choices (a tilt changes
  // level a few times a second).
  scoreValidation: { kind: "replay", maxActionsPerSecond: 20 },
  tags: ["reflexes", "single-player", "quick", "original"],
});
