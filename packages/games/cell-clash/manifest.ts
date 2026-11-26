import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #85 (Phase 14 step 32): a drop-in arena of cells, like Worm
// Rush: endless, joined through the arena server's directory, bots to 10.
// Each life is a game: online lives are reported by the arena server, solo
// lives replayed.
export const manifest = defineManifest({
  id: "cell-clash",
  // Stored with every result; the arena server reports it with online lives.
  version: 1,
  category: "arenas",
  kind: "realtime",
  // People in one online arena; bots fill it to 10 (apps/arena, engine/arena.ts).
  players: { min: 1, max: 30, default: 1 },
  // The solo arena against bots, and the online arenas (joined through the
  // arena server's directory, not rooms).
  modes: ["solo-bots", "online-public"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [],
  rated: false,
  hiddenInformation: false,
  orientation: "any",
  controls: ["joystick", "mouse", "keyboard"],
  renderer: "pixi",
  estimatedMinutes: [2, 15],
  // Online lives only: the arena server decides them.
  leaderboards: [{ id: "biggest", metric: "score", order: "desc" }],
  achievements: [
    { id: "big-cell", icon: "trophy", metric: "bestScore", tiers: [250, 1000, 3000] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Solo lives replay from the seed and the inputs by tick.
  scoreValidation: { kind: "replay" },
  tags: ["arena", "multiplayer", "reflexes", "bots", "strategy"],
});
