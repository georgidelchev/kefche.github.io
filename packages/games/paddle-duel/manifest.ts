import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #35: the classic paddle-and-ball duel for two, against a bot,
// two on one device, or online. A real-time match (Phase 14): the page runs
// it against a bot and records every tick for the server's replay; online
// the arena server runs it (steps 14 to 16).
export const manifest = defineManifest({
  id: "paddle-duel",
  version: 1,
  category: "arcade",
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
        { value: 11, label: "points11" },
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
    { id: "duellist", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // The person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["reflexes", "classic", "two-player", "multiplayer"],
});
