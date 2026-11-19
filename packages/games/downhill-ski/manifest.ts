import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #39: a slalom against the clock, 1–8 players, with the other
// racers shown as ghost skiers in a race (raceRelay, ADR-0055). Time is a
// stream of ticks and every gate comes from the seed, so a run replays
// exactly (Phase 14 step 7). A missed gate holds the skier for 2 seconds of
// real time, so the time a run claims is always time it took.
export const manifest = defineManifest({
  id: "downhill-ski",
  version: 1,
  category: "sports",
  kind: "race",
  players: { min: 1, max: 8, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  // A race's time limit (the first is the default); a run alone has none.
  timers: [
    { kind: "countdown", seconds: 180 },
    { kind: "countdown", seconds: 120 },
    { kind: "countdown", seconds: 300 },
  ],
  raceRelay: true,
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["tap", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [1, 3],
  leaderboards: [{ id: "best-time", metric: "time", order: "asc" }],
  achievements: [
    { id: "fast-run", icon: "timer", metric: "bestTime", tiers: [90_000, 70_000, 58_000] },
    { id: "regular-skier", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Ticks are the clock; changes of steering are the choices (a tilt changes
  // level a few times a second).
  scoreValidation: { kind: "replay", maxActionsPerSecond: 20 },
  tags: ["reflexes", "single-player", "quick", "original"],
});
