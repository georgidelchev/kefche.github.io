import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #40: a grid bomb-placing battle with power-ups, 2 to 4 players,
// each for themselves, against bots, two on one device, or online; the last
// one standing wins. A real-time match (ADR-0056): replayed tick by tick,
// run by the arena server online (Phase 14 step 25).
export const manifest = defineManifest({
  id: "blast-arena",
  version: 1,
  category: "arcade",
  kind: "match",
  players: { min: 2, max: 4, default: 4 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["drag", "tap", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [1, 3],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["arcade", "strategy", "battle", "multiplayer"],
});
