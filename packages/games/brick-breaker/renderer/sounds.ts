// Brick Breaker sound effects, from the SDK's synthesized palette (ADR-0015).
import { createSoundService, type GameContext } from "@kefche/game-sdk/browser";

export type Sounds = ReturnType<typeof createSounds>;

export const createSounds = (context: GameContext) =>
  createSoundService(
    {
      paddle: "wood-block",
      brick: "marimba",
      steel: "disc-clack",
      wall: "felt-tap",
      power: "kalimba-rise",
      lost: "marimba-down",
      level: "kalimba-win",
      win: "marimba-win",
      lose: "marimba-lose",
      draw: "marimba-even",
    },
    () => context.settings.volume,
  );
