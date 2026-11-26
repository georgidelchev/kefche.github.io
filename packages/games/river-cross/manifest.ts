import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #38: hop across a road and a river to the bays on the far
// bank, 1 to 4 together (sharing the lives), with bot partners, on one
// device or online. A real-time match (ADR-0056) on one side: won when the
// last level's bays are full, lost when the lives run out. Replayed tick by
// tick, run by the arena server online (Phase 14 step 24).
export const manifest = defineManifest({
  id: "river-cross",
  version: 1,
  category: "arcade",
  kind: "match",
  players: { min: 1, max: 4, default: 1 },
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
  controls: ["tap", "swipe", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [3, 10],
  leaderboards: [],
  achievements: [
    { id: "crosser", icon: "trophy", metric: "wins", tiers: [1, 10, 50] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's hops at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["arcade", "reflexes", "co-op", "multiplayer"],
});
