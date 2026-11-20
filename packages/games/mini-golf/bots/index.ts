// Mini Golf bots (SPEC §9.5): each tries putts in every direction at a range
// of speeds with the engine's own roll, scores where each one stops by its
// distance to the cup the way a ball can go (round walls and water, from a
// map of the hole built once), refines the best few, and then misses the
// best by a spread that narrows with difficulty.
import type { Bot, GameBots, Rng } from "@kefche/game-sdk";

import {
  HOLES,
  MAX_POWER,
  MIN_POWER,
  TURNS,
  roll,
  type Action,
  type Area,
  type Point,
  type Putt,
  type State,
} from "../engine";

const CELL = 0.1;

interface Field {
  cols: number;
  rows: number;
  /** Distance to the cup from each cell (Infinity: no way there). */
  dist: Float64Array;
}

const inArea = (a: Area, x: number, y: number) => x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1;

function insidePolygon(points: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i] ?? [0, 0];
    const [xj, yj] = points[j] ?? [0, 0];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function nearSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

// A map of how far each spot is from the cup, going round what's in the way.
const fields = new Map<number, Field>();
function fieldOf(index: number): Field | null {
  const known = fields.get(index);
  if (known) return known;
  const hole = HOLES[index];
  if (!hole) return null;
  const xs = hole.border.map(([x]) => x);
  const ys = hole.border.map(([, y]) => y);
  const cols = Math.ceil(Math.max(...xs) / CELL) + 1;
  const rows = Math.ceil(Math.max(...ys) / CELL) + 1;
  const open = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * CELL;
      const y = (r + 0.5) * CELL;
      const blocked =
        !insidePolygon(hole.border, x, y) ||
        (hole.water ?? []).some((pond) => inArea(pond, x, y)) ||
        (hole.walls ?? []).some(([ax, ay, bx, by]) => nearSegment(x, y, ax, ay, bx, by) < 0.07) ||
        [...(hole.posts ?? []), ...(hole.bumpers ?? [])].some(
          ([px, py, pr]) => Math.hypot(x - px, y - py) < pr + 0.04,
        );
      open[r * cols + c] = blocked ? 0 : 1;
    }
  }
  const dist = new Float64Array(cols * rows).fill(Number.POSITIVE_INFINITY);
  const start =
    Math.min(rows - 1, Math.floor(hole.cup[1] / CELL)) * cols +
    Math.min(cols - 1, Math.floor(hole.cup[0] / CELL));
  dist[start] = 0;
  // Dijkstra over the grid's eight neighbours (small grids: a plain scan for the nearest).
  const done = new Uint8Array(cols * rows);
  for (;;) {
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < dist.length; i++) {
      const d = dist[i] ?? Number.POSITIVE_INFINITY;
      if (!done[i] && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) break;
    done[best] = 1;
    const r = Math.floor(best / cols);
    const c = best % cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) continue;
        const n = nr * cols + nc;
        if (!open[n] || done[n]) continue;
        const d = bestD + (dr && dc ? Math.SQRT2 : 1) * CELL;
        if (d < (dist[n] ?? Number.POSITIVE_INFINITY)) dist[n] = d;
      }
    }
  }
  const field = { cols, rows, dist };
  fields.set(index, field);
  return field;
}

/** How far a ball at (x, y) is from the cup, round obstacles. */
export function distanceToCup(index: number, x: number, y: number): number {
  const field = fieldOf(index);
  if (!field) return Number.POSITIVE_INFINITY;
  const c = Math.max(0, Math.min(field.cols - 1, Math.floor(x / CELL)));
  const r = Math.max(0, Math.min(field.rows - 1, Math.floor(y / CELL)));
  const d = field.dist[r * field.cols + c] ?? Number.POSITIVE_INFINITY;
  return Number.isFinite(d) ? d : 50;
}

/** How good a putt from `from` is: lower is better (holed is best, water is bad). */
function cost(index: number, from: Point, putt: Putt): number {
  const { to, outcome } = roll(index, from, putt);
  if (outcome === "holed") return -1;
  if (outcome === "water") return 20 + distanceToCup(index, from[0], from[1]);
  return distanceToCup(index, to[0], to[1]);
}

const POWERS = [60, 90, 130, 170, 220, 280, 350, 430, 520, 600];

/** About `sigma` either way (three uniform draws). */
const miss = (rng: Rng, sigma: number) => (rng.next() + rng.next() + rng.next() - 1.5) * 2 * sigma;

interface Spread {
  /** Tenths of a degree, and a fraction of the speed. */
  angle: number;
  power: number;
}

const nudge = (putt: Putt, da: number, scale: number): Putt => ({
  angle: (Math.round(putt.angle + da) + TURNS) % TURNS,
  power: Math.max(MIN_POWER, Math.min(MAX_POWER, Math.round(putt.power * scale))),
});

/**
 * The best putt found from `from` on hole `index` for a golfer who misses by
 * `spread`: the few best putts are judged by how they do when missed a
 * little either way, so a soft putt that still drops beats a hard one that
 * only drops when perfect.
 */
export function plan(index: number, from: Point, spread: Spread = { angle: 0, power: 0 }): Putt {
  const tried: { putt: Putt; cost: number }[] = [];
  for (let angle = 0; angle < TURNS; angle += 50) {
    for (const power of POWERS) {
      const putt = { angle, power };
      tried.push({ putt, cost: cost(index, from, putt) });
    }
  }
  tried.sort((x, y) => x.cost - y.cost);
  // The best of each of the four best lines, refined.
  const shortlist: { putt: Putt; cost: number }[] = [];
  for (const { putt } of tried.slice(0, 4)) {
    let line = { putt, cost: Number.POSITIVE_INFINITY };
    for (let da = -40; da <= 40; da += 8) {
      for (const scale of [0.8, 0.87, 0.94, 1, 1.07, 1.14, 1.21]) {
        const candidate = nudge(putt, da, scale);
        const c = cost(index, from, candidate);
        if (c < line.cost) line = { putt: candidate, cost: c };
      }
    }
    shortlist.push(line);
  }
  // And straight at the cup, arriving gently: forgiving when it's open.
  const hole = HOLES[index];
  if (hole) {
    const dx = hole.cup[0] - from[0];
    const dy = hole.cup[1] - from[1];
    const d = Math.hypot(dx, dy);
    const angle = (Math.round(((Math.atan2(dx, -dy) * 180) / Math.PI) * 10) + TURNS) % TURNS;
    for (const arrive of [0.5, 0.8, 1.1]) {
      const power = Math.round(Math.sqrt(arrive * arrive + 2 * 0.45 * d) * 100);
      const putt = nudge({ angle, power }, 0, 1);
      shortlist.push({ putt, cost: cost(index, from, putt) });
    }
  }
  shortlist.sort((x, y) => x.cost - y.cost);
  if (spread.angle === 0) return shortlist[0]?.putt ?? { angle: 0, power: 200 };
  let best: Putt = shortlist[0]?.putt ?? { angle: 0, power: 200 };
  let bestExpected = Number.POSITIVE_INFINITY;
  for (const { putt } of shortlist) {
    let sum = 0;
    for (const da of [-1, 0, 1]) {
      for (const dp of [-1, 0, 1]) {
        sum += Math.max(
          0,
          cost(index, from, nudge(putt, da * spread.angle, 1 + dp * spread.power)),
        );
      }
    }
    if (sum < bestExpected) {
      bestExpected = sum;
      best = putt;
    }
  }
  return best;
}

const golfer = (angle: number, power: number): Bot<State, Action> => ({
  choose(state, seat, { rng }) {
    const ball = state.balls[seat];
    if (!ball) return { angle: 0, power: 100 };
    const best = plan(state.hole, [ball.x, ball.y], { angle, power });
    return {
      angle: (Math.round(best.angle + miss(rng, angle)) + TURNS) % TURNS,
      power: Math.max(
        MIN_POWER,
        Math.min(MAX_POWER, Math.round(best.power * (1 + miss(rng, power)))),
      ),
    };
  },
});

export const bots: GameBots<State, Action> = {
  easy: golfer(30, 0.18),
  medium: golfer(10, 0.07),
  hard: golfer(4, 0.035),
};
