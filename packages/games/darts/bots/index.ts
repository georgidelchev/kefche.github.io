// Darts bots (SPEC §9.5): each picks a target the way a player would (treble
// 20 to score, a set-up and then a double to finish, the next number round
// the clock) and misses it by a spread that narrows with difficulty, on top
// of the scatter every dart gets.
import type { Bot, GameBots, Rng } from "@kefche/game-sdk";

import {
  CLOCK_BULL,
  REACH,
  aimAt,
  clockTarget,
  type Action,
  type Ring,
  type State,
} from "../engine";

interface Target {
  number: number;
  ring: Ring;
}

/** Doubles to leave for the finish, best first (they halve to doubles again after a miss into the single). */
const GOOD_DOUBLES = [32, 40, 16, 24, 36, 20, 8, 12, 28, 4, 38, 34, 30, 26, 22, 18, 14, 10, 6, 2];
const preference = (left: number) => {
  const i = GOOD_DOUBLES.indexOf(left);
  return i < 0 ? -1 : GOOD_DOUBLES.length - i;
};
const isFinish = (left: number) => left === 50 || (left >= 2 && left <= 40 && left % 2 === 0);

/** What to aim at with `left` points to go and `darts` darts left in the visit. */
export function plan(left: number, darts: number): Target {
  if (isFinish(left))
    return left === 50 ? { number: 25, ring: "bull" } : { number: left / 2, ring: "double" };
  // A single that leaves a good double (the singles are the biggest areas).
  let best: Target | null = null;
  let bestScore = -1;
  for (let n = 1; n <= 20; n++) {
    const p = preference(left - n);
    if (p > bestScore) {
      bestScore = p;
      best = { number: n, ring: "single" };
    }
  }
  if (best && (left <= 60 || darts === 1)) return best;
  // A treble that leaves a good double, with darts to spare.
  if (darts >= 2) {
    for (let n = 20; n >= 1; n--) {
      if (preference(left - 3 * n) >= 0 && left - 3 * n >= 2) return { number: n, ring: "triple" };
    }
  }
  if (left - 25 >= 2 && preference(left - 25) >= 0 && darts >= 2)
    return { number: 25, ring: "outer" };
  // Scoring: treble 20, or treble 19 when 20 would leave too little to finish.
  return { number: left - 60 >= 2 ? 20 : 19, ring: "triple" };
}

function target(state: State, seat: number): Target {
  const left = state.left[seat] ?? 0;
  if (state.variant === "clock") {
    return left >= CLOCK_BULL
      ? { number: 25, ring: "outer" }
      : { number: clockTarget(left), ring: "single" };
  }
  return plan(left, 3 - state.visit.length);
}

/** About `sigma` millimetres either way (three uniform draws). */
const miss = (rng: Rng, sigma: number) =>
  Math.round((rng.next() + rng.next() + rng.next() - 1.5) * 2 * sigma * 10);

const thrower = (sigma: number): Bot<State, Action> => ({
  choose(state, seat, { rng }) {
    const { number, ring } = target(state, seat);
    const aim = aimAt(number, ring);
    const clamp = (v: number) => Math.max(-REACH, Math.min(REACH, v));
    return { x: clamp(aim.x + miss(rng, sigma)), y: clamp(aim.y + miss(rng, sigma)) };
  },
});

export const bots: GameBots<State, Action> = {
  easy: thrower(45),
  medium: thrower(24),
  hard: thrower(12),
};
