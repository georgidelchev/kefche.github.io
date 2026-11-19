import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #40: a 60-second round of shots, 1–4 players, swiped. Each
// ball flies on the SDK's physics kit (ADR-0054), so a round replays exactly
// on the server whichever browser played it (Phase 14 step 9).
export const manifest = defineManifest({
  id: "basketball-shots",
  version: 1,
  category: "sports",
  kind: "race",
  players: { min: 1, max: 4, default: 1 },
  modes: ["solo", "race", "online-private", "online-public", "quick-match"],
  bots: { supported: false, difficulties: [], canFillSeats: false },
  // The round is a minute; a race's limit leaves room for the last balls to land.
  timers: [{ kind: "countdown", seconds: 90 }],
  rated: false,
  hiddenInformation: false,
  orientation: "landscape",
  controls: ["swipe", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [1, 2],
  leaderboards: [{ id: "best-score", metric: "score", order: "desc" }],
  achievements: [
    { id: "sharpshooter", icon: "trophy", metric: "bestScore", tiers: [30, 60, 90] },
    { id: "regular-shooter", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Ticks are the clock; shots are the choices (a ball is ready every 0.4 s).
  scoreValidation: { kind: "replay", maxActionsPerSecond: 4 },
  tags: ["reflexes", "single-player", "quick", "original"],
});
