// Bowling bots (SPEC §9.5): each picks its line by rolling candidate throws
// through the standing pins (the engine's own simulation, without the
// scatter) and keeping the one that knocks down the most, then misses it by a
// spread that narrows with difficulty. A full rack aims for the pocket
// beside the head pin; a spare aims at the pins left.
import type { Bot, GameBots, Rng } from "@kefche/game-sdk";

import {
  ALL_PINS,
  HEAD_PIN,
  MAX_ANGLE,
  MAX_HOOK,
  MAX_SPEED,
  MAX_X,
  MIN_SPEED,
  PIN_SPOTS,
  pinCount,
  roll,
  type Action,
  type State,
  type Throw,
} from "../engine";

/** About `sigma` either way (three uniform draws). */
const miss = (rng: Rng, sigma: number) => (rng.next() + rng.next() + rng.next() - 1.5) * 2 * sigma;

/** The throw from `x` (mm) that reaches (tx, ty) in metres, with `hook`. */
function aimAt(x: number, tx: number, ty: number, hook: number, speed: number): Throw {
  const degrees = (Math.atan2(tx - x / 1000, ty) * 180) / Math.PI;
  return {
    x,
    angle: Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.round(degrees * 10))),
    speed,
    hook,
  };
}

// The best line found for each set of standing pins (a full rack comes up every frame).
const best = new Map<number, Throw>();

function plan(standing: number): Throw {
  const known = best.get(standing);
  if (known) return known;
  const targets: [number, number][] = [];
  if (standing === ALL_PINS) {
    // The pocket, either side of the head pin.
    for (const side of [-1, 1])
      for (const off of [0.06, 0.08]) targets.push([side * off, HEAD_PIN]);
  } else {
    PIN_SPOTS.forEach(([px, py], i) => {
      if (standing & (1 << i)) for (const off of [-0.05, 0, 0.05]) targets.push([px + off, py]);
    });
  }
  let chosen: Throw = { x: 0, angle: 0, speed: 800, hook: 0 };
  let most = -1;
  for (const [tx, ty] of targets) {
    for (const x of [-250, 0, 250]) {
      const thrown = aimAt(x, tx, ty, 0, 800);
      const knocked = pinCount(roll(standing, thrown).knocked);
      if (knocked > most) {
        most = knocked;
        chosen = thrown;
      }
    }
  }
  best.set(standing, chosen);
  return chosen;
}

const bowler = (spread: { x: number; angle: number; speed: number }): Bot<State, Action> => ({
  choose(state, _seat, { rng }) {
    const line = plan(state.standing);
    const clamp = (v: number, low: number, high: number) =>
      Math.max(low, Math.min(high, Math.round(v)));
    return {
      x: clamp(line.x + miss(rng, spread.x), -MAX_X, MAX_X),
      angle: clamp(line.angle + miss(rng, spread.angle), -MAX_ANGLE, MAX_ANGLE),
      speed: clamp(line.speed + miss(rng, spread.speed), MIN_SPEED, MAX_SPEED),
      hook: clamp(line.hook, -MAX_HOOK, MAX_HOOK),
    };
  },
});

export const bots: GameBots<State, Action> = {
  easy: bowler({ x: 60, angle: 9, speed: 60 }),
  medium: bowler({ x: 30, angle: 4, speed: 30 }),
  hard: bowler({ x: 12, angle: 1.6, speed: 15 }),
};
