import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #33: a fixed shooter against a marching formation of
// kefche's own invaders, wave after wave; alone, or two together (each with
// a ship in their half), with a bot partner, on one device or online. A
// real-time match (ADR-0056) on one side: won when the last wave is cleared,
// lost when the lives run out or the formation lands. Replayed tick by tick,
// run by the arena server online (Phase 14 step 22).
export const manifest = defineManifest({
  id: "space-defenders",
  version: 1,
  category: "arcade",
  kind: "match",
  players: { min: 1, max: 2, default: 1 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "waves",
      label: "wavesOption",
      values: [
        { value: 3, label: "waves3" },
        { value: 5, label: "waves5" },
        { value: 8, label: "waves8" },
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
    { id: "defender", icon: "trophy", metric: "wins", tiers: [1, 10, 50] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["arcade", "shooter", "co-op", "multiplayer"],
});
