import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.5 #46: planes seen from above in a wrapping sky, 2 to 8 players,
// each for themselves or in two teams, against bots, two on one device, or
// online; planes shot down come back, and after two minutes the most shot
// down wins. A real-time match (ADR-0056) whose sides follow the mode
// option. Replayed tick by tick, run by the arena server online (Phase 14
// step 29).
export const manifest = defineManifest({
  id: "dogfight",
  version: 1,
  category: "arcade",
  kind: "match",
  players: { min: 2, max: 8, default: 4 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "mode",
      label: "modeOption",
      values: [
        { value: "free", label: "modeFree" },
        { value: "teams", label: "modeTeams" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["drag", "tap", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [2, 3],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["arcade", "shooter", "planes", "multiplayer", "teams"],
});
