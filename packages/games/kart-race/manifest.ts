import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.5 #99: karts seen from above, three laps of a track picked before
// the start, 1 to 8 players against bots, two on one device, or online; item
// boxes give fair power-ups only (the same chances whatever a kart's place).
// A real-time match (ADR-0056), replayed tick by tick, run by the arena
// server online (Phase 14 step 30).
export const manifest = defineManifest({
  id: "kart-race",
  version: 1,
  category: "arcade",
  kind: "match",
  players: { min: 1, max: 8, default: 4 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "track",
      label: "trackOption",
      values: [
        { value: "ring", label: "trackRing" },
        { value: "hook", label: "trackHook" },
        { value: "snake", label: "trackSnake" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["drag", "tap", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [1, 2],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["arcade", "racing", "driving", "multiplayer", "party"],
});
