// Billiards bots (SPEC §9.5): for each ball the bot may play and each pocket,
// the "ghost ball" line (where the cue ball must be to send it there), kept
// when the cue ball has a clear path and the cut isn't too thin. Each line
// is played at a few speeds with the engine's own table, scored (its own
// balls down, no foul, never the 8 too early), and the best is shot with a
// miss that narrows with difficulty. With the cue ball in hand, the bot
// places it straight behind a ball it can pot.
import {
  castCircle,
  createWorld,
  makeBall,
  type Bot,
  type GameBots,
  type Rng,
} from "@kefche/game-sdk";

import {
  BALL_R,
  FOOT,
  HEAD,
  HEAD_X,
  MAX_POWER,
  MIN_POWER,
  POCKETS,
  TABLE_L,
  TABLE_W,
  TURNS,
  canPlace,
  cleared,
  groupOf,
  play,
  seatGroup,
  type Action,
  type Shot,
  type State,
  type TableBall,
} from "../engine";

interface Line {
  /** Where the cue ball is struck from, and the shot's direction (tenths of a degree). */
  from: [number, number];
  angle: number;
  /** How hard it needs to be at least (m/s), and how thin the cut. */
  speed: number;
  cut: number;
}

const toAngle = (dx: number, dy: number) =>
  (Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 10) + TURNS) % TURNS;

/** The balls the seat may aim at now. */
function targets(state: State, seat: number): TableBall[] {
  const live = state.balls.filter((b) => b.n !== 0 && !b.down);
  if (cleared(state, seat)) return live.filter((b) => b.n === 8);
  const mine = seatGroup(state, seat);
  if (state.seats === 1 || mine === null) return live.filter((b) => b.n !== 8);
  return live.filter((b) => groupOf(b.n) === mine);
}

/** Whether a ball can roll from (x0, y0) to (x1, y1) without touching another ball (but `skip`). */
function clear(
  balls: readonly TableBall[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  skip: number[],
) {
  const others = balls.filter((b) => !b.down && !skip.includes(b.n));
  const world = createWorld(
    others.map((b) => makeBall(b.x, b.y, BALL_R)),
    [],
  );
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return true;
  return castCircle(world, x0, y0, dx / length, dy / length, BALL_R, length) === null;
}

/** The ghost-ball lines from `from` that could pot one of `aims`. */
function lines(state: State, from: [number, number], aims: readonly TableBall[]): Line[] {
  const found: Line[] = [];
  for (const t of aims) {
    for (const [px, py] of POCKETS) {
      const ux = px - t.x;
      const uy = py - t.y;
      const toPocket = Math.hypot(ux, uy);
      const gx = t.x - (ux / toPocket) * 2 * BALL_R;
      const gy = t.y - (uy / toPocket) * 2 * BALL_R;
      const dx = gx - from[0];
      const dy = gy - from[1];
      const toGhost = Math.hypot(dx, dy);
      if (toGhost < 1e-3) continue;
      const cos = (dx * ux + dy * uy) / (toGhost * toPocket);
      if (cos < 0.3) continue;
      if (!clear(state.balls, from[0], from[1], gx, gy, [0, t.n])) continue;
      if (!clear(state.balls, t.x, t.y, px, py, [0, t.n])) continue;
      // Enough to reach the ghost, and for the object ball (with what a cut passes on) to reach the pocket.
      const speed = Math.sqrt(0.24 * (toGhost + toPocket / (cos * cos))) + 0.3;
      found.push({ from, angle: toAngle(dx, dy), speed, cut: cos });
    }
  }
  return found;
}

/** How good a shot's outcome is for `seat`. */
function value(state: State, seat: number, shot: Shot, from: [number, number]): number {
  const placed = state.balls.map((b) =>
    b.n === 0 ? { ...b, x: from[0], y: from[1], down: false } : b,
  );
  const { potted, firstHit } = play(placed, shot);
  const allowed = targets(state, seat).map((b) => b.n);
  const scratch = potted.includes(0);
  const eight = potted.includes(8);
  const legalFirst = firstHit !== null && (allowed.includes(firstHit) || !state.broken);
  if (eight) return legalFirst && !scratch && cleared(state, seat) ? 1000 : -1000;
  let score = 0;
  if (scratch) score -= 30;
  if (!legalFirst) score -= 25;
  for (const n of potted) {
    if (n === 0) continue;
    score += allowed.includes(n) || seatGroup(state, seat) === null ? 10 : -3;
  }
  return score;
}

/** Where to put the cue ball in hand: straight behind a ball that can be potted. */
function placements(state: State, seat: number): [number, number][] {
  const spots: [number, number][] = [];
  if (state.inHand === "kitchen") {
    for (const y of [0.5, 0.35, 0.65, 0.2, 0.8])
      for (const x of [HEAD_X - 0.05, HEAD_X - 0.25]) spots.push([x, y * TABLE_W]);
    return withFallback(state, spots);
  }
  for (const t of targets(state, seat)) {
    for (const [px, py] of POCKETS) {
      const ux = px - t.x;
      const uy = py - t.y;
      const d = Math.hypot(ux, uy);
      const x = t.x - (ux / d) * 0.3;
      const y = t.y - (uy / d) * 0.3;
      if (canPlace(state, x, y)) spots.push([x, y]);
    }
  }
  if (canPlace(state, HEAD[0], HEAD[1])) spots.push([HEAD[0], HEAD[1]]);
  return withFallback(state, spots.slice(0, 8));
}

/** Spots as the engine will see them (whole millimetres), and always at least one that's allowed. */
function withFallback(state: State, spots: [number, number][]): [number, number][] {
  const mm = (v: number) => Math.round(v * 1000) / 1000;
  const fine = spots
    .map(([x, y]): [number, number] => [mm(x), mm(y)])
    .filter(([x, y]) => canPlace(state, x, y));
  if (fine.length > 0) return fine;
  const reach = state.inHand === "kitchen" ? HEAD_X : TABLE_L;
  for (let x = 0.08; x <= reach; x += 0.06) {
    for (let y = 0.08; y <= TABLE_W - 0.08; y += 0.06) {
      if (canPlace(state, mm(x), mm(y))) return [[mm(x), mm(y)]];
    }
  }
  return [];
}

/** The best shot found, before the bot's own miss. */
export function plan(state: State, seat: number): Shot & { from: [number, number] } {
  const cueBall = state.balls.find((b) => b.n === 0);
  const froms: [number, number][] = state.inHand
    ? placements(state, seat)
    : [[cueBall?.x ?? HEAD[0], cueBall?.y ?? HEAD[1]]];
  // The break: hard at the head of the rack.
  if (!state.broken) {
    const from = froms[0] ?? [HEAD[0], HEAD[1]];
    return {
      from,
      angle: toAngle(FOOT[0] - from[0], FOOT[1] - from[1]),
      power: MAX_POWER,
      spin: 0,
    };
  }
  let best: (Shot & { from: [number, number] }) | null = null;
  let bestValue = Number.NEGATIVE_INFINITY;
  const aims = targets(state, seat);
  for (const from of froms) {
    const found = lines(state, from, aims)
      .sort((a, b) => b.cut - a.cut)
      .slice(0, 8);
    for (const line of found) {
      for (const scale of [1, 1.4, 2]) {
        const power = Math.max(
          MIN_POWER,
          Math.min(MAX_POWER, Math.round(line.speed * scale * 100)),
        );
        const shot = { angle: line.angle, power, spin: 0 };
        const v = value(state, seat, shot, from) + line.cut;
        if (v > bestValue) {
          bestValue = v;
          best = { ...shot, from };
        }
      }
    }
    if (bestValue >= 10) break;
  }
  if (best) return best;
  // Nothing pottable: a firm shot at the nearest ball it may hit.
  const from = froms[0] ?? [cueBall?.x ?? HEAD[0], cueBall?.y ?? HEAD[1]];
  const near = [...aims].sort(
    (a, b) => Math.hypot(a.x - from[0], a.y - from[1]) - Math.hypot(b.x - from[0], b.y - from[1]),
  )[0];
  return {
    from,
    angle: near ? toAngle(near.x - from[0], near.y - from[1]) : 0,
    power: 250,
    spin: 0,
  };
}

/** About `sigma` either way (three uniform draws). */
const miss = (rng: Rng, sigma: number) => (rng.next() + rng.next() + rng.next() - 1.5) * 2 * sigma;

const player = (angle: number, power: number): Bot<State, Action> => ({
  choose(state, seat, { rng }) {
    const best = plan(state, seat);
    const shot: Shot = {
      angle: (Math.round(best.angle + miss(rng, angle)) + TURNS) % TURNS,
      power: Math.max(
        MIN_POWER,
        Math.min(MAX_POWER, Math.round(best.power * (1 + miss(rng, power)))),
      ),
      spin: 0,
    };
    return state.inHand
      ? { ...shot, x: Math.round(best.from[0] * 1000), y: Math.round(best.from[1] * 1000) }
      : shot;
  },
});

export const bots: GameBots<State, Action> = {
  easy: player(14, 0.12),
  medium: player(6, 0.06),
  hard: player(2.5, 0.03),
};

export { TABLE_L };
