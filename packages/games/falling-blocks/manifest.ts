import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #36: an original falling-block puzzler, 1–8 players, with a
// ghost piece, hold and the next five. Time is a stream of ticks and the
// pieces come from the seed, so a game replays exactly (Phase 14 step 8).
// A race in a room can send garbage lines between the racers (raceRelay,
// ADR-0055); which ones a player got can't be checked, so the option is for
// rooms only, and room races never reach the boards anyway.
export const manifest = defineManifest({
  id: "falling-blocks",
  version: 1,
  category: "arcade",
  kind: "race",
  players: { min: 1, max: 8, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  options: [
    {
      key: "garbage",
      label: "garbageOption",
      values: [
        { value: false, label: "garbageOff" },
        { value: true, label: "garbageOn" },
      ],
      solo: false,
    },
  ],
  // A race's time limit (the first is the default); a game alone has none.
  timers: [
    { kind: "countdown", seconds: 180 },
    { kind: "countdown", seconds: 120 },
    { kind: "countdown", seconds: 300 },
  ],
  raceRelay: true,
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["tap", "keyboard", "mouse"],
  renderer: "canvas",
  estimatedMinutes: [2, 10],
  leaderboards: [{ id: "best-score", metric: "score", order: "desc" }],
  achievements: [
    { id: "stacker", icon: "trophy", metric: "bestScore", tiers: [10_000, 50_000, 200_000] },
    { id: "regular-stacker", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Ticks are the clock; moves, turns, drops and holds are the choices
  // (holding a direction or soft drop is one choice the engine repeats).
  scoreValidation: { kind: "replay", maxActionsPerSecond: 12 },
  tags: ["puzzle", "single-player", "classic", "original"],
});
