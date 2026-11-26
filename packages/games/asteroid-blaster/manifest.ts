import { defineManifest } from "@kefche/game-sdk";

// SPEC §20.4 #36: ships in a wrapping field of rocks that split when shot;
// ships fire by themselves, people steer. 1 to 4 players, together (won or
// lost as one) or against each other (most points), with bots, two on one
// device, or online. A real-time match (ADR-0056) whose sides depend on the
// mode option (`teamOf` with the config). Replayed tick by tick, run by the
// arena server online (Phase 14 step 23).
export const manifest = defineManifest({
  id: "asteroid-blaster",
  version: 1,
  category: "arcade",
  kind: "match",
  players: { min: 1, max: 4, default: 1 },
  modes: ["solo-bots", "hotseat", "online-private", "online-public", "quick-match"],
  bots: { supported: true, difficulties: ["easy", "medium", "hard"], canFillSeats: true },
  timers: [{ kind: "none" }],
  options: [
    {
      key: "mode",
      label: "modeOption",
      values: [
        { value: "together", label: "modeTogether" },
        { value: "versus", label: "modeVersus" },
      ],
    },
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
  estimatedMinutes: [1, 5],
  leaderboards: [],
  achievements: [
    { id: "champion", icon: "crown", metric: "wins", tiers: [1, 25, 100] },
    { id: "regular", icon: "repeat", metric: "played", tiers: [10, 50, 200] },
  ],
  // Every person's input at every tick, replayed with the same bots.
  scoreValidation: { kind: "replay" },
  tags: ["arcade", "shooter", "co-op", "multiplayer"],
});
