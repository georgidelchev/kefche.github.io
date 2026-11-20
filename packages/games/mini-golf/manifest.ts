import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.10 #98: Mini Golf for 1–8 round kefche's own 18 holes, taking
// turns or all putting the same hole at once. A putt is a direction and a
// speed, rolled on the SDK's physics kit (ADR-0054), so a round replays
// exactly on the server (Phase 14 step 11).
export const manifest = defineManifest({
  id: "mini-golf",
  version: 1,
  category: "sports",
  kind: "turn",
  players: { min: 1, max: 8, default: 2 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  // No clock by default on one device; online rooms start with 45 s a putt.
  timers: [
    { kind: "none" },
    { kind: "per-move", seconds: 45, onExpiry: "random-move" },
    { kind: "per-move", seconds: 90, onExpiry: "random-move" },
  ],
  onlineTimer: 1,
  options: [
    {
      key: "holes",
      label: "holesOption",
      values: [
        { value: 18, label: "holes18" },
        { value: 9, label: "holes9" },
      ],
    },
    {
      key: "play",
      label: "playOption",
      values: [
        { value: "turns", label: "playTurns" },
        { value: "together", label: "playTogether" },
      ],
    },
  ],
  rated: false,
  hiddenInformation: false,
  orientation: "portrait",
  controls: ["drag", "mouse", "keyboard"],
  renderer: "canvas",
  estimatedMinutes: [5, 25],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "golfer", icon: "target", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every putt is a move, rolled by the engine.
  scoreValidation: { kind: "replay" },
  tags: ["sports", "family", "casual", "multiplayer"],
});
