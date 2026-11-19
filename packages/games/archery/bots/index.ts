// Archery bots (SPEC §9.5): each aims at the middle, allows for the wind
// (the better the bot, the more fully), and misses by a spread that
// narrows with difficulty, on top of the scatter every arrow gets.
import type { Bot, GameBots, Rng } from "@kefche/game-sdk";

import { DRIFT, REACH, type Action, type State } from "../engine";

/** About `sigma` millimetres either way (three uniform draws). */
const miss = (rng: Rng, sigma: number) =>
  Math.round((rng.next() + rng.next() + rng.next() - 1.5) * 2 * sigma);

const archer = (sigma: number, allowance: number): Bot<State, Action> => ({
  choose(state, _seat, { rng }) {
    const clamp = (v: number) => Math.max(-REACH, Math.min(REACH, v));
    return {
      x: clamp(Math.round(-state.wind * DRIFT * allowance) + miss(rng, sigma)),
      y: clamp(miss(rng, sigma)),
    };
  },
});

export const bots: GameBots<State, Action> = {
  easy: archer(230, 0.3),
  medium: archer(140, 0.7),
  hard: archer(85, 1),
};
