// Tank Battle rules (SPEC §20.5 #44): 2 to 8 tanks in a walled arena with
// blocks to hide behind. A tank drives where its person points and fires
// shells that bounce off walls twice (ricochets), so a shot can go round a
// corner. Three hits and a tank is out. Each for themselves, or in two teams
// (seats 0, 2, 4, 6 against 1, 3, 5, 7: `teamOf` with the config); the last
// tank (or team) standing wins, and after three minutes those still in share
// first. A real-time match (Phase 14). 30 ticks a second, only + − × ÷ and
// square roots, so a match replays exactly on the server, and online the
// arena server runs it.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const SIZE = 100;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
export const TANK_R = 2.6;
const SPEED = 18;
export const SHELL_R = 0.6;
const SHELL_SPEED = 55;
const BOUNCES = 2;
const RELOAD = 20;
const IN_FLIGHT = 3;
export const HEALTH = 3;
/** Ticks a hit tank is safe for (and blinks). */
export const SAFE_TICKS = 20;
const MATCH_TICKS = 180 * TICKS_PER_SECOND;
const MAX_TICKS = MATCH_TICKS + 10;

export type Mode = "free" | "teams";

export interface Config {
  mode: Mode;
}

export const configFrom = (raw: unknown): Config => ({
  mode: (raw as { mode?: unknown } | undefined)?.mode === "teams" ? "teams" : "free",
});

/** The walls: the border and blocks, symmetric, as rectangles [x, y, w, h]. */
export const WALLS: readonly (readonly [number, number, number, number])[] = [
  [0, 0, SIZE, 2],
  [0, SIZE - 2, SIZE, 2],
  [0, 0, 2, SIZE],
  [SIZE - 2, 0, 2, SIZE],
  [22, 22, 14, 4],
  [64, 22, 14, 4],
  [22, 74, 14, 4],
  [64, 74, 14, 4],
  [22, 26, 4, 10],
  [74, 26, 4, 10],
  [22, 64, 4, 10],
  [74, 64, 4, 10],
  [44, 46, 12, 8],
  [48, 10, 4, 12],
  [48, 78, 4, 12],
  [10, 48, 12, 4],
  [78, 48, 12, 4],
];

/** Where to drive (−1 to 1 each way), where to aim (a direction, or 0 for the way it faces), and the shot count (each press fires). */
export interface Input {
  mx: number;
  my: number;
  ax: number;
  ay: number;
  fire: number;
}

export interface Tank {
  x: number;
  y: number;
  /** The way it faces (a unit vector). */
  fx: number;
  fy: number;
  hp: number;
  reload: number;
  safe: number;
  pressed: number;
  out: boolean;
  outAt: number;
  hits: number;
}

export interface World {
  mode: Mode;
  tick: number;
  rng: RngState;
  /** For bots, drawn at the start: how much each seat (row) dislikes each other seat, 0 to 1, so near-equal rivals are told apart by chance, not by seat number. */
  grudge: number[][];
  tanks: Tank[];
  shells: { x: number; y: number; vx: number; vy: number; bounces: number; owner: number }[];
  hit: "fire" | "bounce" | "hit" | "out" | null;
}

export interface Snapshot {
  /** Tanks [x, y, facing x, facing y, health, safe, out]; shells [x, y]; seconds left; mode (1 teams); this tick's sound (1 fire, 2 bounce, 3 hit, 4 out). */
  k: [number, number, number, number, number, number, number][];
  s: [number, number][];
  t: number;
  m: 0 | 1;
  h: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const sideOf = (seat: number, mode: Mode) => (mode === "teams" ? seat % 2 : seat);

/** Where each tank starts: the corners first, then the middles of the sides. */
export function startOf(seat: number): { x: number; y: number; fx: number; fy: number } {
  const spots = [
    [10, 10, 0.7071, 0.7071],
    [90, 90, -0.7071, -0.7071],
    [90, 10, -0.7071, 0.7071],
    [10, 90, 0.7071, -0.7071],
    [50, 6, 0, 1],
    [50, 94, 0, -1],
    [6, 50, 1, 0],
    [94, 50, -1, 0],
  ] as const;
  const [x, y, fx, fy] = spots[seat % 8] ?? [50, 50, 1, 0];
  return { x, y, fx, fy };
}

/** A circle pushed out of the walls. */
function pushOut(p: { x: number; y: number }, r: number) {
  for (const [wx, wy, ww, wh] of WALLS) {
    const cx = clamp(p.x, wx, wx + ww);
    const cy = clamp(p.y, wy, wy + wh);
    const dx = p.x - cx;
    const dy = p.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) continue;
    if (d2 > 0) {
      const d = Math.sqrt(d2);
      p.x = cx + (dx / d) * r;
      p.y = cy + (dy / d) * r;
    } else {
      // Inside: out the nearest side.
      const left = p.x - wx;
      const right = wx + ww - p.x;
      const top = p.y - wy;
      const bottom = wy + wh - p.y;
      const least = Math.min(left, right, top, bottom);
      if (least === left) p.x = wx - r;
      else if (least === right) p.x = wx + ww + r;
      else if (least === top) p.y = wy - r;
      else p.y = wy + wh + r;
    }
  }
}

/** Whether a point is inside a wall. */
export const inWall = (x: number, y: number) =>
  WALLS.some(([wx, wy, ww, wh]) => x > wx && x < wx + ww && y > wy && y < wy + wh);

/** A shell moved a small step: back out of a wall it entered, and bounced off the side it crossed. */
function moveShell(s: { x: number; y: number; vx: number; vy: number }, h: number): boolean {
  const px = s.x;
  const py = s.y;
  s.x += s.vx * h;
  s.y += s.vy * h;
  if (!inWall(s.x, s.y)) return false;
  // Which way it came in: try undoing x, then y.
  if (!inWall(px, s.y)) {
    s.x = px;
    s.vx = -s.vx;
  } else if (!inWall(s.x, py)) {
    s.y = py;
    s.vy = -s.vy;
  } else {
    s.x = px;
    s.y = py;
    s.vx = -s.vx;
    s.vy = -s.vy;
  }
  return true;
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  teamOf: (seat, _seats, config) => sideOf(seat, configFrom(config).mode),

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:tank-battle`);
    const grudge = seats.map(() => seats.map(() => rng.next()));
    return {
      mode: configFrom(config).mode,
      tick: 0,
      rng: rng.state,
      grudge,
      tanks: seats.map((_, seat) => ({
        ...startOf(seat),
        hp: HEALTH,
        reload: RELOAD,
        safe: SAFE_TICKS * 3,
        pressed: 0,
        out: false,
        outAt: -1,
        hits: 0,
      })),
      shells: [],
      hit: null,
    };
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    world.tanks.forEach((tank, seat) => {
      if (tank.out) return;
      const input = inputs[seat];
      if (tank.reload > 0) tank.reload--;
      if (tank.safe > 0) tank.safe--;
      let mx = input?.mx ?? 0;
      let my = input?.my ?? 0;
      const ml = Math.sqrt(mx * mx + my * my);
      if (ml > 1) {
        mx /= ml;
        my /= ml;
      }
      if (ml > 0.15) {
        tank.x += mx * SPEED * DT;
        tank.y += my * SPEED * DT;
        const l = Math.sqrt(mx * mx + my * my) || 1;
        tank.fx = mx / l;
        tank.fy = my / l;
      }
      pushOut(tank, TANK_R);
      // A shot: towards the aim given, else the way the tank faces.
      if (input && input.fire !== tank.pressed) {
        tank.pressed = input.fire;
        const mine = world.shells.filter((s) => s.owner === seat).length;
        if (tank.reload === 0 && mine < IN_FLIGHT) {
          let ax = input.ax;
          let ay = input.ay;
          const al = Math.sqrt(ax * ax + ay * ay);
          if (al < 0.1) {
            ax = tank.fx;
            ay = tank.fy;
          } else {
            ax /= al;
            ay /= al;
            tank.fx = ax;
            tank.fy = ay;
          }
          world.shells.push({
            x: tank.x + ax * (TANK_R + SHELL_R + 0.2),
            y: tank.y + ay * (TANK_R + SHELL_R + 0.2),
            vx: ax * SHELL_SPEED,
            vy: ay * SHELL_SPEED,
            bounces: 0,
            owner: seat,
          });
          tank.reload = RELOAD;
          world.hit ??= "fire";
        }
      }
    });
    // Tanks don't overlap.
    for (let a = 0; a < world.tanks.length; a++) {
      for (let b = a + 1; b < world.tanks.length; b++) {
        const ta = world.tanks[a];
        const tb = world.tanks[b];
        if (!ta || !tb || ta.out || tb.out) continue;
        const dx = tb.x - ta.x;
        const dy = tb.y - ta.y;
        const d2 = dx * dx + dy * dy;
        const min = TANK_R * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / 2;
        ta.x -= (dx / d) * push;
        ta.y -= (dy / d) * push;
        tb.x += (dx / d) * push;
        tb.y += (dy / d) * push;
        pushOut(ta, TANK_R);
        pushOut(tb, TANK_R);
      }
    }
    // Shells: three small steps a tick, bouncing, hitting a tank (not a teammate).
    world.shells = world.shells.filter((shell) => {
      for (let s = 0; s < 3; s++) {
        if (moveShell(shell, DT / 3)) {
          shell.bounces++;
          if (shell.bounces > BOUNCES) return false;
          world.hit ??= "bounce";
        }
        for (const [seat, tank] of world.tanks.entries()) {
          if (tank.out) continue;
          const dx = shell.x - tank.x;
          const dy = shell.y - tank.y;
          const r = TANK_R + SHELL_R;
          if (dx * dx + dy * dy >= r * r) continue;
          // A fresh shell leaving its own tank, or a teammate's: passes.
          if (seat === shell.owner && shell.bounces === 0) continue;
          if (seat !== shell.owner && sideOf(seat, world.mode) === sideOf(shell.owner, world.mode))
            continue;
          if (tank.safe === 0) {
            tank.hp--;
            tank.safe = SAFE_TICKS;
            world.hit = "hit";
            const shooter = world.tanks[shell.owner];
            if (shooter && shell.owner !== seat) shooter.hits++;
            if (tank.hp <= 0) {
              tank.out = true;
              tank.outAt = world.tick;
              world.hit = "out";
            }
          }
          return false;
        }
      }
      return true;
    });
  },

  over(world) {
    const sides = new Set(
      world.tanks.flatMap((t, seat) => (t.out ? [] : [sideOf(seat, world.mode)])),
    );
    return sides.size <= 1 || world.tick >= MATCH_TICKS;
  },

  // Those still in share first (a team as one); the rest by how long they lasted.
  placings(world) {
    const lasted = (seat: number) => {
      if (world.mode === "teams") {
        const side = sideOf(seat, world.mode);
        const mates = world.tanks.filter((_, s) => sideOf(s, world.mode) === side);
        return mates.some((t) => !t.out) ? Infinity : Math.max(...mates.map((t) => t.outAt));
      }
      const t = world.tanks[seat];
      return t && !t.out ? Infinity : (t?.outAt ?? 0);
    };
    return world.tanks.map(
      (_, seat) => 1 + world.tanks.filter((_, o) => lasted(o) > lasted(seat)).length,
    );
  },

  snapshot(world) {
    return {
      k: world.tanks.map((t) => [
        round2(t.x),
        round2(t.y),
        round2(t.fx),
        round2(t.fy),
        t.hp,
        t.safe,
        t.out ? 1 : 0,
      ]),
      s: world.shells.map((s) => [round2(s.x), round2(s.y)]),
      t: Math.max(0, Math.ceil((MATCH_TICKS - world.tick) / TICKS_PER_SECOND)),
      m: world.mode === "teams" ? 1 : 0,
      h:
        world.hit === "fire"
          ? 1
          : world.hit === "bounce"
            ? 2
            : world.hit === "hit"
              ? 3
              : world.hit === "out"
                ? 4
                : 0,
    };
  },

  // Five bytes: the drive's and the aim's two parts (−100…100, offset by 128) and the shot count.
  inputCodec: {
    encode: (input) => {
      const b = (v: number) => Math.round(clamp(v, -1, 1) * 100) + 128;
      return new Uint8Array([b(input.mx), b(input.my), b(input.ax), b(input.ay), input.fire & 255]);
    },
    decode(bytes) {
      if (bytes.length !== 5) return null;
      const [mx = 0, my = 0, ax = 0, ay = 0, n = 0] = bytes;
      if ([mx, my, ax, ay].some((v) => v < 28 || v > 228)) return null;
      return {
        mx: (mx - 128) / 100,
        my: (my - 128) / 100,
        ax: (ax - 128) / 100,
        ay: (ay - 128) / 100,
        fire: n,
      };
    },
  },
};

/** Whether the straight line between two points is clear of walls. */
export function clearLine(ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.sqrt(dx * dx + dy * dy);
  for (let t = 1; t < len; t += 1) {
    if (inWall(ax + (dx / len) * t, ay + (dy / len) * t)) return false;
  }
  return true;
}

/** A coarse grid for finding ways round the walls: cells a tank's middle can be in. */
const CELL = 4;
const GRID = SIZE / CELL;
const OPEN: boolean[] = Array.from({ length: GRID * GRID }, (_, k) => {
  const x = (k % GRID) * CELL + CELL / 2;
  const y = Math.floor(k / GRID) * CELL + CELL / 2;
  return !WALLS.some(
    ([wx, wy, ww, wh]) =>
      x > wx - TANK_R - 0.5 &&
      x < wx + ww + TANK_R + 0.5 &&
      y > wy - TANK_R - 0.5 &&
      y < wy + wh + TANK_R + 0.5,
  );
});

/** The next point on the shortest way round the walls from a to b (breadth first on the grid). */
export function wayTowards(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { x: number; y: number } {
  const cell = (x: number, y: number) =>
    clamp(Math.floor(y / CELL), 0, GRID - 1) * GRID + clamp(Math.floor(x / CELL), 0, GRID - 1);
  const start = cell(ax, ay);
  const goal = cell(bx, by);
  const from = new Map<number, number>([[start, start]]);
  const queue = [start];
  while (queue.length) {
    const k = queue.shift() ?? start;
    if (k === goal) break;
    const c = k % GRID;
    const r = Math.floor(k / GRID);
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nc = c + dc;
      const nr = r + dr;
      const n = nr * GRID + nc;
      if (nc < 0 || nr < 0 || nc >= GRID || nr >= GRID || from.has(n)) continue;
      if (!OPEN[n] && n !== goal) continue;
      from.set(n, k);
      queue.push(n);
    }
  }
  if (!from.has(goal)) return { x: bx, y: by };
  // Back from the goal to the first step after the start; aim a little further for a smooth line.
  let k = goal;
  let prev = goal;
  while (k !== start) {
    prev = k;
    k = from.get(k) ?? start;
  }
  return { x: (prev % GRID) * CELL + CELL / 2, y: Math.floor(prev / GRID) * CELL + CELL / 2 };
}

/**
 * A bot (SPEC §9.5). It steps aside from a shell heading for it; otherwise it
 * picks the nearest rival, keeps a fighting distance from it, and fires when
 * it has a clear line (aiming where the rival will be, a little off by its
 * skill). With no line it moves to find one. Weaker bots react later, aim
 * worse and see shells later.
 */
const player = (thinkEvery: number, error: number, sight: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const me = world.tanks[seat];
    const idle = { mx: 0, my: 0, ax: 0, ay: 0, fire: me?.pressed ?? 0 };
    if (!me || me.out) return idle;
    // A shell coming at it: sideways.
    for (const s of world.shells) {
      if (s.owner === seat && s.bounces === 0) continue;
      const rx = me.x - s.x;
      const ry = me.y - s.y;
      const vv = s.vx * s.vx + s.vy * s.vy || 1;
      const t = (rx * s.vx + ry * s.vy) / vv;
      if (t < 0 || t > sight) continue;
      const cx = rx - s.vx * t;
      const cy = ry - s.vy * t;
      if (cx * cx + cy * cy < (TANK_R + 2) * (TANK_R + 2)) {
        const l = Math.sqrt(cx * cx + cy * cy) || 1;
        const px = cx / l || -s.vy / Math.sqrt(vv);
        const py = cy / l || s.vx / Math.sqrt(vv);
        return { ...idle, mx: px, my: py };
      }
    }
    // The nearest rival, give or take its grudge (up to 12 units nearer).
    let target: Tank | null = null;
    let best = Infinity;
    world.tanks.forEach((t, i) => {
      if (i === seat || t.out || sideOf(i, world.mode) === sideOf(seat, world.mode)) return;
      const d =
        Math.sqrt((t.x - me.x) * (t.x - me.x) + (t.y - me.y) * (t.y - me.y)) -
        12 * (world.grudge[seat]?.[i] ?? 0);
      if (d < best) {
        best = d;
        target = t;
      }
    });
    const rival = target as Tank | null;
    if (!rival) return idle;
    const dx = rival.x - me.x;
    const dy = rival.y - me.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const clear = clearLine(me.x, me.y, rival.x, rival.y);
    // Keep about 30 units off; circle a little to dodge.
    const want = d - 30;
    const side = (rng.next() < 0.5 ? 1 : -1) * 0.4;
    let mx = (dx / d) * clamp(want / 10, -1, 1) + (-dy / d) * side;
    let my = (dy / d) * clamp(want / 10, -1, 1) + (dx / d) * side;
    if (!clear) {
      // No line: round the walls by the shortest way towards the rival.
      const next = wayTowards(me.x, me.y, rival.x, rival.y);
      const nx = next.x - me.x;
      const ny = next.y - me.y;
      const nl = Math.sqrt(nx * nx + ny * ny) || 1;
      mx = nx / nl;
      my = ny / nl;
    }
    let fire = me.pressed;
    let ax = 0;
    let ay = 0;
    if (clear && me.reload === 0) {
      const lead = d / SHELL_SPEED;
      // The rival's drift is unknown (only where it is); aim at it, a little off.
      const off = (rng.next() + rng.next() - 1) * error * (1 + lead);
      ax = dx / d + (-dy / d) * off;
      ay = dy / d + (dx / d) * off;
      fire = (me.pressed + 1) & 255;
    }
    return { mx, my, ax, ay, fire };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 0.35, 0.3),
  medium: player(6, 0.18, 0.6),
  hard: player(3, 0.08, 0.9),
};
