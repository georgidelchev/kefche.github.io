import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.5 #49: air hockey for two, against a bot, two on one device (a
// tablet flat between them, a half each), or online. A real-time match on the
// SDK's physics kit (ADR-0054, ADR-0056), replayed tick by tick against a
// bot, run by the arena server online (Phase 14 step 17).
export const manifest = defineManifest({
  id: "air-hockey",
  version: 1,
  category: "sports",
  kind: "match",
  players: { min: 2, max: 2, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "points",
      label: "pointsOption",
      values: [
        { value: 5, label: "points5" },
        { value: 7, label: "points7" },
        { value: 10, label: "points10" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["drag", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [2, 6],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // The person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "reflexes", "two-player", "multiplayer"],
});
