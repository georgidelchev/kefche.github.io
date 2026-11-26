// Asteroid Blaster rules (SPEC §20.4 #36): ships in a field of drifting
// rocks that wraps at the edges; a rock shot splits in two smaller ones, and
// the smallest break up. Each ship flies where its person points and fires
// by itself at the nearest rock, so all a person does is steer clear and
// pick their ground. 1 to 4 players, together or against each other: a
// real-time match (Phase 14) whose sides (`teamOf`) depend on the mode.
//
// Together: shared lives (two, plus one a ship); clear the chosen waves (3,
// or 5 or 8) to win, everyone, or lose together. Versus: three lives each,
// rocks score for whoever breaks them, and when the waves are cleared (or
// every ship is out) the most points wins. A cleared wave brings a life back. 30 ticks a second, only + − × ÷
// and square roots, so a match replays exactly on the server, and online
// the arena server runs it.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const WIDTH = 60;
export const HEIGHT = 90;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
export const SHIP_R = 1.8;
export const SHIP_SPEED = 30;
/** Rocks: radius by size (0 large, 1 medium, 2 small), points, and speed. */
export const ROCK_R = [5.5, 3.4, 2] as const;
const ROCK_POINTS = [20, 50, 100] as const;
const ROCK_SPEED = 11;
/** How near a rock must be for a ship to fire at it. */
export const RANGE = 30;
/** Shots: speed, how long they fly, and the ships' reload. */
const SHOT_SPEED = 70;
const SHOT_TICKS = 30;
const RELOAD = 14;
/** Ticks a hit ship is safe (and blinks), and between waves. */
export const SAFE_TICKS = 75;
const WAVE_PAUSE = 45;
const MAX_TICKS = 15 * 60 * TICKS_PER_SECOND;

export type Mode = "together" | "versus";

export interface Config {
  mode: Mode;
  waves: number;
}

export const configFrom = (raw: unknown): Config => {
  const r = raw as { mode?: unknown; waves?: unknown } | undefined;
  return {
    mode: r?.mode === "versus" ? "versus" : "together",
    waves: r?.waves === 5 || r?.waves === 8 ? r.waves : 3,
  };
};

/** Where a player wants their ship (a point) or keys (−1, 0, 1 each way). */
export interface Input {
  target: { x: number; y: number } | null;
  dx: number;
  dy: number;
}

export interface Ship {
  x: number;
  y: number;
  reload: number;
  safe: number;
  /** Lives (versus; together they're shared), points, and whether still flying. */
  lives: number;
  score: number;
  out: boolean;
}

export interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: 0 | 1 | 2;
}

export interface World {
  mode: Mode;
  waves: number;
  wave: number;
  tick: number;
  rng: RngState;
  ships: Ship[];
  rocks: Rock[];
  shots: { x: number; y: number; vx: number; vy: number; left: number; seat: number }[];
  /** Shared lives, together. */
  lives: number;
  pause: number;
  hit: "shot" | "rock" | "ship" | "wave" | null;
  done: boolean;
  /** Together: the waves were cleared. */
  won: boolean;
}

export interface Snapshot {
  /** Wave, shared lives (together), mode (0 together, 1 versus); ships [x, y, safe, lives, score, out]; rocks [x, y, size]; shots [x, y]; this tick's sound (1 shot, 2 rock, 3 ship, 4 wave); over (1 won, 2 lost or ended). */
  l: number;
  v: number;
  m: 0 | 1;
  p: [number, number, number, number, number, number][];
  r: [number, number, number][];
  t: [number, number][];
  h: number;
  e: 0 | 1 | 2;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const wrap = (v: number, size: number) => ((v % size) + size) % size;
/** The shortest way from a to b across a wrapping edge. */
export const across = (a: number, b: number, size: number) => {
  let d = b - a;
  if (d > size / 2) d -= size;
  else if (d < -size / 2) d += size;
  return d;
};

/** Where each ship starts: spread across the lower middle. */
export function homeOf(seat: number, seats: number): { x: number; y: number } {
  return { x: (WIDTH * (seat + 1)) / (seats + 1), y: HEIGHT * 0.72 };
}

function startWave(world: World, rng: Rng) {
  world.rocks = [];
  const count = 3 + world.wave;
  for (let i = 0; i < count; i++) {
    // Large rocks from the top band, drifting any way.
    let dx = rng.next() - 0.5;
    let dy = rng.next() - 0.5;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= len;
    dy /= len;
    const speed = ROCK_SPEED + rng.next() * 7 + world.wave * 0.9;
    world.rocks.push({
      x: rng.next() * WIDTH,
      y: rng.next() * HEIGHT * 0.3,
      vx: dx * speed,
      vy: dy * speed,
      size: 0,
    });
  }
  world.shots = [];
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  // Together, one side; versus, each for themselves.
  teamOf: (seat, _seats, config) => (configFrom(config).mode === "together" ? 0 : seat),

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:asteroid-blaster`);
    const { mode, waves } = configFrom(config);
    const n = Math.max(1, seats.length);
    const world: World = {
      mode,
      waves,
      wave: 1,
      tick: 0,
      rng: rng.state,
      ships: Array.from({ length: n }, (_, seat) => ({
        ...homeOf(seat, n),
        reload: RELOAD,
        safe: SAFE_TICKS,
        lives: 3,
        score: 0,
        out: false,
      })),
      rocks: [],
      shots: [],
      lives: 2 + n,
      pause: WAVE_PAUSE,
      hit: null,
      done: false,
      won: false,
    };
    startWave(world, rng);
    world.rng = rng.state;
    return world;
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    if (world.done) return;
    const rng = new Rng(world.rng);
    // Ships fly towards their target (or with the keys), wrapping round.
    world.ships.forEach((ship, seat) => {
      if (ship.out) return;
      const input = inputs[seat];
      let vx = 0;
      let vy = 0;
      if (input?.target) {
        vx = across(ship.x, input.target.x, WIDTH) / DT;
        vy = across(ship.y, input.target.y, HEIGHT) / DT;
      } else if (input) {
        vx = input.dx * SHIP_SPEED;
        vy = input.dy * SHIP_SPEED;
      }
      const speed = Math.sqrt(vx * vx + vy * vy);
      if (speed > SHIP_SPEED) {
        vx = (vx / speed) * SHIP_SPEED;
        vy = (vy / speed) * SHIP_SPEED;
      }
      ship.x = wrap(ship.x + vx * DT, WIDTH);
      ship.y = wrap(ship.y + vy * DT, HEIGHT);
      if (ship.safe > 0) ship.safe--;
      if (ship.reload > 0) ship.reload--;
      // Firing by itself at the nearest rock in range, where it will be.
      if (ship.reload === 0 && world.pause === 0) {
        let best: { dx: number; dy: number; d: number } | null = null;
        for (const rock of world.rocks) {
          const dx = across(ship.x, rock.x, WIDTH);
          const dy = across(ship.y, rock.y, HEIGHT);
          const d = dx * dx + dy * dy;
          if (d >= RANGE * RANGE) continue;
          const lead = Math.sqrt(d) / SHOT_SPEED;
          const lx = dx + rock.vx * lead;
          const ly = dy + rock.vy * lead;
          if (!best || d < best.d) best = { dx: lx, dy: ly, d };
        }
        if (best) {
          const len = Math.sqrt(best.dx * best.dx + best.dy * best.dy) || 1;
          world.shots.push({
            x: ship.x,
            y: ship.y,
            vx: (best.dx / len) * SHOT_SPEED,
            vy: (best.dy / len) * SHOT_SPEED,
            left: SHOT_TICKS,
            seat,
          });
          ship.reload = RELOAD;
          world.hit ??= "shot";
        }
      }
    });
    if (world.pause > 0) {
      world.pause--;
      world.rng = rng.state;
      return;
    }
    for (const rock of world.rocks) {
      rock.x = wrap(rock.x + rock.vx * DT, WIDTH);
      rock.y = wrap(rock.y + rock.vy * DT, HEIGHT);
    }
    // Shots: a rock splits in two (the smallest breaks up), and scores for the shooter.
    world.shots = world.shots.filter((shot) => {
      shot.x = wrap(shot.x + shot.vx * DT, WIDTH);
      shot.y = wrap(shot.y + shot.vy * DT, HEIGHT);
      shot.left--;
      const i = world.rocks.findIndex((rock) => {
        const dx = across(shot.x, rock.x, WIDTH);
        const dy = across(shot.y, rock.y, HEIGHT);
        const r = ROCK_R[rock.size];
        return dx * dx + dy * dy < r * r;
      });
      if (i < 0) return shot.left > 0;
      const rock = world.rocks[i];
      if (!rock) return false;
      world.rocks.splice(i, 1);
      const shooter = world.ships[shot.seat];
      if (shooter) shooter.score += ROCK_POINTS[rock.size];
      world.hit = "rock";
      if (rock.size < 2) {
        // Two halves, off to either side, a little faster.
        const len = Math.sqrt(rock.vx * rock.vx + rock.vy * rock.vy) || 1;
        const px = -rock.vy / len;
        const py = rock.vx / len;
        const kick = 5 + rng.next() * 4;
        for (const side of [-1, 1]) {
          world.rocks.push({
            x: rock.x,
            y: rock.y,
            vx: rock.vx * 1.25 + px * side * kick,
            vy: rock.vy * 1.25 + py * side * kick,
            size: rock.size === 0 ? 1 : 2,
          });
        }
      }
      return false;
    });
    // A rock meeting a ship: a life (shared together, the ship's own versus).
    for (const ship of world.ships) {
      if (ship.out || ship.safe > 0) continue;
      const hitBy = world.rocks.find((rock) => {
        const dx = across(ship.x, rock.x, WIDTH);
        const dy = across(ship.y, rock.y, HEIGHT);
        const r = ROCK_R[rock.size] + SHIP_R * 0.8;
        return dx * dx + dy * dy < r * r;
      });
      if (!hitBy) continue;
      ship.safe = SAFE_TICKS;
      world.hit = "ship";
      if (world.mode === "together") world.lives--;
      else {
        ship.lives--;
        if (ship.lives <= 0) ship.out = true;
      }
    }
    const allOut = world.mode === "together" ? world.lives <= 0 : world.ships.every((s) => s.out);
    if (allOut) {
      world.done = true;
      world.rng = rng.state;
      return;
    }
    if (world.rocks.length === 0) {
      world.hit = "wave";
      if (world.wave >= world.waves) {
        world.done = true;
        world.won = true;
      } else {
        world.wave++;
        world.pause = WAVE_PAUSE;
        // A cleared wave brings a life back (up to five).
        if (world.mode === "together")
          world.lives = Math.min(world.lives + 1, 5 + world.ships.length);
        else
          for (const ship of world.ships) if (!ship.out) ship.lives = Math.min(ship.lives + 1, 5);
        for (const ship of world.ships) ship.safe = Math.max(ship.safe, WAVE_PAUSE);
        startWave(world, rng);
      }
    }
    world.rng = rng.state;
  },

  over: (world) => world.done,

  placings(world) {
    if (world.mode === "together") return world.ships.map(() => (world.won ? 1 : 2));
    // Versus: by points (level points share a place).
    return world.ships.map((ship) => 1 + world.ships.filter((o) => o.score > ship.score).length);
  },

  snapshot(world) {
    const hits = ["shot", "rock", "ship", "wave"] as const;
    return {
      l: world.wave,
      v: world.lives,
      m: world.mode === "versus" ? 1 : 0,
      p: world.ships.map((s) => [
        round2(s.x),
        round2(s.y),
        s.safe,
        s.lives,
        s.score,
        s.out ? 1 : 0,
      ]),
      r: world.rocks.map((r) => [round2(r.x), round2(r.y), r.size]),
      t: world.shots.map((s) => [round2(s.x), round2(s.y)]),
      h: world.hit ? hits.indexOf(world.hit) + 1 : 0,
      e: !world.done ? 0 : world.won ? 1 : 2,
    };
  },

  // Three bytes: the keys (0–2 each way, ×3) plus 9 with a target; then the target in half units.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dx + 1 + (input.dy + 1) * 3 + (input.target ? 9 : 0),
        input.target ? Math.round(clamp(input.target.x, 0, WIDTH) * 2) : 0,
        input.target ? Math.round(clamp(input.target.y, 0, HEIGHT) * 2) : 0,
      ]),
    decode(bytes) {
      if (bytes.length !== 3) return null;
      const [a = 99, x = 255, y = 255] = bytes;
      if (a > 17 || x > WIDTH * 2 || y > HEIGHT * 2) return null;
      const keys = a % 9;
      return {
        dx: (keys % 3) - 1,
        dy: Math.floor(keys / 3) - 1,
        target: a >= 9 ? { x: x / 2, y: y / 2 } : null,
      };
    },
  },
};

/**
 * A bot (SPEC §9.5): it looks a second ahead for a rock that would come too
 * close and slips out of its way, at right angles; otherwise it keeps a
 * firing distance from the nearest rock (its ship fires by itself). Weaker
 * bots react later, look less far ahead and leave less room.
 */
const player = (thinkEvery: number, ahead: number, room: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const ship = world.ships[seat];
    if (!ship || ship.out) return { target: null, dx: 0, dy: 0 };
    // The rock coming closest within the next `ahead` seconds.
    let threat: { dx: number; dy: number; vx: number; vy: number; miss: number } | null = null;
    let nearest: { dx: number; dy: number; d: number } | null = null;
    for (const rock of world.rocks) {
      const dx = across(ship.x, rock.x, WIDTH);
      const dy = across(ship.y, rock.y, HEIGHT);
      const d = dx * dx + dy * dy;
      if (!nearest || d < nearest.d) nearest = { dx, dy, d };
      const vv = rock.vx * rock.vx + rock.vy * rock.vy || 1;
      const t = clamp(-(dx * rock.vx + dy * rock.vy) / vv, 0, ahead);
      const cx = dx + rock.vx * t;
      const cy = dy + rock.vy * t;
      const miss = Math.sqrt(cx * cx + cy * cy) - ROCK_R[rock.size] - SHIP_R;
      if (miss < room && (!threat || miss < threat.miss)) {
        threat = { dx, dy, vx: rock.vx, vy: rock.vy, miss };
      }
    }
    if (threat) {
      // Away at right angles to its path, on the side the ship is already on.
      const len = Math.sqrt(threat.vx * threat.vx + threat.vy * threat.vy) || 1;
      let px = -threat.vy / len;
      let py = threat.vx / len;
      if (px * -threat.dx + py * -threat.dy < 0) {
        px = -px;
        py = -py;
      }
      return {
        target: { x: wrap(ship.x + px * 12, WIDTH), y: clamp(ship.y + py * 12, 4, HEIGHT - 4) },
        dx: 0,
        dy: 0,
      };
    }
    if (!nearest) return { target: null, dx: 0, dy: 0 };
    // Keep a firing distance from the nearest rock, a little off its line.
    const d = Math.sqrt(nearest.d) || 1;
    const want = RANGE * 0.6 + (rng.next() - 0.5) * 4;
    const k = (d - want) / d;
    return {
      target: {
        x: wrap(ship.x + nearest.dx * k, WIDTH),
        y: clamp(ship.y + nearest.dy * k, 4, HEIGHT - 4),
      },
      dx: 0,
      dy: 0,
    };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 0.6, 2),
  medium: player(6, 1, 4),
  hard: player(3, 1.4, 6),
};
