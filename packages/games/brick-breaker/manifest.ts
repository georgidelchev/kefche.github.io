import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #34: break the bricks with a ball and a paddle, level after
// level, with power-ups; alone, or two together (each with a paddle in their
// half), with a bot partner, on one device or online. A real-time match
// (ADR-0056) on one side: won when the last level is cleared, lost when the
// lives run out. Replayed tick by tick, run by the arena server online
// (Phase 14 step 21).
export const manifest = defineManifest({
  id: "brick-breaker",
  version: 1,
  category: "arcade",
  kind: "match",
  players: { min: 1, max: 2, default: 1 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "levels",
      label: "levelsOption",
      values: [
        { value: 3, label: "levels3" },
        { value: 5, label: "levels5" },
        { value: 8, label: "levels8" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["drag", "tap", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [4, 12],
  leaderboards: [],
  achievements: [
    { id: "breaker", icon: "trophy", metric: "wins", tiers: [1, 10, 50] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["arcade", "reflexes", "co-op", "multiplayer"],
});
