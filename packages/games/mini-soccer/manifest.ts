import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.5 #48: soccer on a small walled pitch seen from above, one
// against one or two against two (seats 0 and 2 against 1 and 3), against
// bots, two on one device, or online. A real-time match (ADR-0056) with
// sides (`teamOf`) on the physics kit (ADR-0054): replayed tick by tick
// against bots, run by the arena server online (Phase 14 step 20).
export const manifest = defineManifest({
  id: "mini-soccer",
  version: 1,
  category: "sports",
  kind: "match",
  players: { min: 2, max: 4, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "minutes",
      label: "lengthOption",
      values: [
        { value: 3, label: "minutes3" },
        { value: 2, label: "minutes2" },
        { value: 5, label: "minutes5" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["drag", "tap", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [2, 6],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // The people's inputs at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "reflexes", "teams", "multiplayer"],
});
