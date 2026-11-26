import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #84: 1 to 4 players hold one map together, each building their
// own towers with their own coins; waves of creeps grow with the players.
// Clear every wave to win together. A real-time match (ADR-0056) with one
// side, replayed tick by tick, run by the arena server online (Phase 14
// step 31).
export const manifest = defineManifest({
  id: "tower-defense",
  version: 1,
  category: "strategy",
  kind: "match",
  players: { min: 1, max: 4, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "map",
      label: "mapOption",
      values: [
        { value: "meadow", label: "mapMeadow" },
        { value: "canyon", label: "mapCanyon" },
      ],
    },
    {
      key: "waves",
      label: "wavesOption",
      values: [
        { value: 6, label: "waves6" },
        { value: 10, label: "waves10" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["tap", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [4, 10],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["strategy", "co-op", "towers", "multiplayer", "family"],
});
