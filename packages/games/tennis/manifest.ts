import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.10 #97: tennis for two, seen from above, against a bot, two on one
// device (a tablet flat between them, a half each), or online. A real-time
// match (ADR-0056): players run to the ball by themselves and a swipe chooses
// the shot. Replayed tick by tick against a bot, run by the arena server
// online (Phase 14 step 18).
export const manifest = defineManifest({
  id: "tennis",
  version: 1,
  category: "sports",
  kind: "match",
  players: { min: 2, max: 2, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "games",
      label: "gamesOption",
      values: [
        { value: 2, label: "games2" },
        { value: 3, label: "games3" },
        { value: 4, label: "games4" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["swipe", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [2, 6],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // The person's swipes at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "reflexes", "two-player", "multiplayer"],
});
