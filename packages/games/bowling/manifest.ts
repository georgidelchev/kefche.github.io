import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.10 #97: Bowling for 1–6, ten frames (or five). A throw is the
// ball's start, angle, speed and hook; the engine adds a seeded scatter and
// rolls it through the pins on the SDK's physics kit (ADR-0054), so a game
// replays exactly on the server (Phase 14 step 10).
export const manifest = defineManifest({
  id: "bowling",
  version: 1,
  category: "sports",
  kind: "turn",
  players: { min: 1, max: 6, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  // No clock by default on one device; online rooms start with 45 s a throw.
  timers: [
    { kind: "none" },
    { kind: "per-move", seconds: 45, onExpiry: "random-move" },
    { kind: "per-move", seconds: 90, onExpiry: "random-move" },
  ],
  onlineTimer: 1,
  options: [
    {
      key: "frames",
      label: "framesOption",
      values: [
        { value: 10, label: "frames10" },
        { value: 5, label: "frames5" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["tap", "drag", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [4, 20],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "bowler", icon: "target", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every throw is a move; the scatter comes from the seed.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "classic", "family", "multiplayer"],
});
