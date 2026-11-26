// Space Defenders rules (SPEC §20.4 #33): a fixed shooter. A formation of
// kefche's own invaders (darts, orbs and crowns) marches side to side, steps
// down at each edge and fires back; the players' ships along the bottom
// shoot up at it, from behind four bunkers that wear away. Clear the chosen
// number of waves (3, or 5 or 8) before the shared lives run out or the
// formation lands. Alone, or two together, each ship in its half (a bot can
// be the partner). A real-time match (Phase 14) on one side (`teamOf`), won
// or lost together. 30 ticks a second, deterministic, so it replays exactly
// on the server, and online the arena server runs it.
//
// Ships fire by themselves, a shot at a time each, so on a phone a person
// only moves.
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
export const COLS = 8;
export const ROWS = 4;
/** An invader's size, and the gaps between them in the formation. */
export const ALIEN_W = 4.2;
export const ALIEN_H = 3;
const STEP_X = 5.6;
const STEP_Y = 4.6;
/** How far the formation drops at each edge, and where it lands (the game is lost). */
const DROP = 2;
const LAND_Y = 76;
export const SHIP_Y = 84;
export const SHIP_W = 4.6;
export const SHIP_H = 2.4;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
export const SHIP_SPEED = 40;
/** Shots (units a second), the ships' reload, and the bunkers. */
const SHOT_SPEED = 100;
const BOMB_SPEED = 30;
const RELOAD = 9;
export const BUNKER_Y = 70;
export const BLOCK = 1.6;
/** Lives at the start: three, and one more for a second ship. */
const LIVES = 3;
/** Ticks a hit ship is safe (and blinks), and between waves. */
export const SAFE_TICKS = 60;
const WAVE_PAUSE = 45;
const MAX_TICKS = 25 * 60 * TICKS_PER_SECOND;

export interface Config {
  waves: number;
}

export const configFrom = (raw: unknown): Config => {
  const w = (raw as { waves?: unknown } | undefined)?.waves;
  return { waves: w === 5 || w === 8 ? w : 3 };
};

/** Where a player wants their ship (x) or keys (−1, 0, 1). */
export interface Input {
  target: number | null;
  dx: number;
}

export interface World {
  waves: number;
  wave: number;
  tick: number;
  rng: RngState;
  /** Each invader alive (row-major), and the formation's corner and heading. */
  alive: boolean[];
  fx: number;
  fy: number;
  dir: number;
  ships: { x: number; reload: number; safe: number }[];
  shots: { x: number; y: number; seat: number }[];
  bombs: { x: number; y: number }[];
  /** Bunker blocks: their place and strength (0 gone). */
  blocks: { x: number; y: number; hp: number }[];
  lives: number;
  score: number;
  pause: number;
  hit: "shot" | "alien" | "block" | "ship" | "wave" | null;
  done: "won" | "lost" | null;
}

export interface Snapshot {
  /** Wave, lives, score; invaders alive (a string of 0/1) and the formation's corner; ships [x, safe ticks]; shots; bombs; bunker blocks' strengths; this tick's sound (1 shot, 2 alien, 3 block, 4 ship, 5 wave). */
  l: number;
  v: number;
  s: number;
  a: string;
  f: [number, number];
  p: [number, number][];
  t: [number, number][];
  b: [number, number][];
  k: string;
  h: number;
  e: 0 | 1 | 2;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** An invader's top-left corner, from the formation's. */
export const alienX = (fx: number, col: number) => fx + col * STEP_X;
export const alienY = (fy: number, row: number) => fy + row * STEP_Y;
const FORMATION_W = (COLS - 1) * STEP_X + ALIEN_W;

/** Where a ship may go: the whole width alone, its half with two. */
export function lane(seat: number, seats: number): { x0: number; x1: number } {
  const half = SHIP_W / 2;
  if (seats < 2) return { x0: half, x1: WIDTH - half };
  return seat === 0
    ? { x0: half, x1: WIDTH / 2 - half }
    : { x0: WIDTH / 2 + half, x1: WIDTH - half };
}

/** The four bunkers, each 5 × 3 blocks with a notch underneath. */
export function bunkers(): { x: number; y: number; hp: number }[] {
  const blocks: { x: number; y: number; hp: number }[] = [];
  for (let b = 0; b < 4; b++) {
    const left = 6 + b * 14;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        if (r === 2 && c === 2) continue;
        blocks.push({ x: left + c * BLOCK, y: BUNKER_Y + r * BLOCK, hp: 3 });
      }
    }
  }
  return blocks;
}

function startWave(world: World) {
  world.alive = Array.from({ length: COLS * ROWS }, () => true);
  world.fx = (WIDTH - FORMATION_W) / 2;
  // Each wave starts a little lower.
  world.fy = 10 + Math.min(10, (world.wave - 1) * 2);
  world.dir = 1;
  world.shots = [];
  world.bombs = [];
}

/** How fast the formation marches: faster as it thins out and wave by wave. */
function marchSpeed(world: World): number {
  const left = world.alive.filter(Boolean).length;
  return 3.5 + world.wave * 0.5 + (COLS * ROWS - left) * 0.4;
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  // Everyone plays together, on one side.
  teamOf: () => 0,

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const n = Math.max(1, seats.length);
    const world: World = {
      waves: configFrom(config).waves,
      wave: 1,
      tick: 0,
      rng: Rng.fromSeed(`${seed}:space-defenders`).state,
      alive: [],
      fx: 0,
      fy: 0,
      dir: 1,
      ships: Array.from({ length: n }, (_, seat) => {
        const { x0, x1 } = lane(seat, n);
        return { x: (x0 + x1) / 2, reload: RELOAD, safe: 0 };
      }),
      shots: [],
      bombs: [],
      blocks: bunkers(),
      lives: LIVES + n - 1,
      score: 0,
      pause: WAVE_PAUSE,
      hit: null,
      done: null,
    };
    startWave(world);
    return world;
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    if (world.done) return;
    const rng = new Rng(world.rng);
    const n = world.ships.length;
    // Ships: towards their target (at their top speed) or with the keys.
    world.ships.forEach((ship, seat) => {
      const input = inputs[seat];
      const { x0, x1 } = lane(seat, n);
      const want =
        input?.target !== null && input?.target !== undefined
          ? clamp(input.target, x0, x1) - ship.x
          : (input?.dx ?? 0) * SHIP_SPEED * DT;
      const step = Math.max(-SHIP_SPEED * DT, Math.min(SHIP_SPEED * DT, want));
      ship.x = clamp(ship.x + step, x0, x1);
      if (ship.safe > 0) ship.safe--;
      if (ship.reload > 0) ship.reload--;
      // Firing by itself: a shot at a time, between waves too (it does no harm).
      if (ship.reload === 0 && world.pause === 0 && !world.shots.some((s) => s.seat === seat)) {
        world.shots.push({ x: ship.x, y: SHIP_Y - SHIP_H, seat });
        ship.reload = RELOAD;
        world.hit ??= "shot";
      }
    });
    if (world.pause > 0) {
      world.pause--;
      world.rng = rng.state;
      return;
    }
    // The formation marches; at an edge it drops and turns round.
    const cols = Array.from({ length: COLS }, (_, c) =>
      Array.from({ length: ROWS }, (_, r) => world.alive[r * COLS + c]).some(Boolean),
    );
    const first = cols.indexOf(true);
    const last = cols.lastIndexOf(true);
    if (first >= 0) {
      world.fx += world.dir * marchSpeed(world) * DT;
      const leftEdge = alienX(world.fx, first);
      const rightEdge = alienX(world.fx, last) + ALIEN_W;
      if (rightEdge > WIDTH - 1 || leftEdge < 1) {
        world.fx -= world.dir * marchSpeed(world) * DT;
        world.dir = -world.dir;
        world.fy += DROP;
      }
    }
    // The lowest invader in a column now and then drops a bomb.
    const chance = 0.004 + world.wave * 0.0006;
    for (let c = 0; c < COLS; c++) {
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!world.alive[r * COLS + c]) continue;
        if (rng.next() < chance) {
          world.bombs.push({
            x: alienX(world.fx, c) + ALIEN_W / 2,
            y: alienY(world.fy, r) + ALIEN_H,
          });
        }
        break;
      }
    }
    // Shots up: an invader or a bunker block.
    world.shots = world.shots.filter((shot) => {
      shot.y -= SHOT_SPEED * DT;
      if (shot.y < 0) return false;
      const block = world.blocks.find(
        (b) =>
          b.hp > 0 &&
          shot.x >= b.x &&
          shot.x <= b.x + BLOCK &&
          shot.y <= b.y + BLOCK &&
          shot.y + 1.5 >= b.y,
      );
      if (block) {
        block.hp--;
        world.hit = "block";
        return false;
      }
      for (let i = 0; i < world.alive.length; i++) {
        if (!world.alive[i]) continue;
        const ax = alienX(world.fx, i % COLS);
        const ay = alienY(world.fy, Math.floor(i / COLS));
        if (
          shot.x >= ax &&
          shot.x <= ax + ALIEN_W &&
          shot.y <= ay + ALIEN_H &&
          shot.y + 1.5 >= ay
        ) {
          world.alive[i] = false;
          // The top rows are worth more.
          world.score += (ROWS - Math.floor(i / COLS)) * 10;
          world.hit = "alien";
          return false;
        }
      }
      return true;
    });
    // Bombs down: a bunker block or a ship.
    world.bombs = world.bombs.filter((bomb) => {
      bomb.y += BOMB_SPEED * DT;
      if (bomb.y > HEIGHT) return false;
      const block = world.blocks.find(
        (b) =>
          b.hp > 0 &&
          bomb.x >= b.x &&
          bomb.x <= b.x + BLOCK &&
          bomb.y >= b.y &&
          bomb.y <= b.y + BLOCK + 1,
      );
      if (block) {
        block.hp--;
        world.hit = "block";
        return false;
      }
      const ship = world.ships.find(
        (s) =>
          s.safe === 0 &&
          Math.abs(bomb.x - s.x) < SHIP_W / 2 &&
          bomb.y >= SHIP_Y - SHIP_H &&
          bomb.y <= SHIP_Y + 1,
      );
      if (ship) {
        ship.safe = SAFE_TICKS;
        world.lives--;
        world.hit = "ship";
        return false;
      }
      return true;
    });
    // Invaders reaching the bunkers wreck them; reaching the ships, the game is lost.
    let lowest = -1;
    for (let i = 0; i < world.alive.length; i++) {
      if (world.alive[i]) lowest = Math.max(lowest, Math.floor(i / COLS));
    }
    const bottom = lowest >= 0 ? alienY(world.fy, lowest) + ALIEN_H : 0;
    if (bottom >= BUNKER_Y) {
      for (const b of world.blocks) if (b.y < bottom) b.hp = 0;
    }
    if (world.lives <= 0 || bottom >= LAND_Y) {
      world.done = "lost";
      world.rng = rng.state;
      return;
    }
    if (lowest < 0) {
      world.score += 100 * world.wave;
      world.hit = "wave";
      if (world.wave >= world.waves) world.done = "won";
      else {
        world.wave++;
        world.pause = WAVE_PAUSE;
        startWave(world);
      }
    }
    world.rng = rng.state;
  },

  over: (world) => world.done !== null,

  // Together: everyone first when the last wave is cleared, everyone second otherwise.
  placings: (world) => world.ships.map(() => (world.done === "won" ? 1 : 2)),

  snapshot(world) {
    const hits = ["shot", "alien", "block", "ship", "wave"] as const;
    return {
      l: world.wave,
      v: world.lives,
      s: world.score,
      a: world.alive.map((a) => (a ? "1" : "0")).join(""),
      f: [round2(world.fx), round2(world.fy)],
      p: world.ships.map((s) => [round2(s.x), s.safe]),
      t: world.shots.map((s) => [round2(s.x), round2(s.y)]),
      b: world.bombs.map((b) => [round2(b.x), round2(b.y)]),
      k: world.blocks.map((b) => String(b.hp)).join(""),
      h: world.hit ? hits.indexOf(world.hit) + 1 : 0,
      e: world.done === "won" ? 1 : world.done === "lost" ? 2 : 0,
    };
  },

  // Two bytes: the keys (0–2) plus 3 with a target; then the target in half units.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dx + 1 + (input.target !== null ? 3 : 0),
        input.target !== null ? Math.round(clamp(input.target, 0, WIDTH) * 2) : 0,
      ]),
    decode(bytes) {
      if (bytes.length !== 2) return null;
      const [a = 99, x = 255] = bytes;
      if (a > 5 || x > WIDTH * 2) return null;
      return { dx: (a % 3) - 1, target: a >= 3 ? x / 2 : null };
    },
  },
};

/**
 * A partner bot (SPEC §9.5): it gets under the invader it can reach soonest
 * in its lane (the formation moving included), stepping aside from a bomb
 * about to fall on it. Weaker bots react later, aim worse and see bombs
 * later.
 */
const player = (thinkEvery: number, error: number, sight: number): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const n = world.ships.length;
    const ship = world.ships[seat];
    if (!ship) return { target: null, dx: 0 };
    const { x0, x1 } = lane(seat, n);
    // A bomb about to land here: away from it.
    const danger = world.bombs.find(
      (b) => Math.abs(b.x - ship.x) < SHIP_W && (SHIP_Y - b.y) / BOMB_SPEED < sight && b.y < SHIP_Y,
    );
    if (danger) {
      const away = danger.x < ship.x ? 1 : -1;
      const to = ship.x + away * SHIP_W * 1.6;
      return {
        target: clamp(to < x0 || to > x1 ? ship.x - away * SHIP_W * 1.6 : to, x0, x1),
        dx: 0,
      };
    }
    // The lowest invader of each column in reach, where it will be when the shot arrives.
    let best: { x: number; score: number } | null = null;
    for (let c = 0; c < COLS; c++) {
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!world.alive[r * COLS + c]) continue;
        const y = alienY(world.fy, r) + ALIEN_H;
        const flight = (SHIP_Y - y) / SHOT_SPEED;
        const x = alienX(world.fx, c) + ALIEN_W / 2 + world.dir * marchSpeed(world) * flight;
        if (x >= x0 && x <= x1) {
          const score = Math.abs(x - ship.x) - r * 2;
          if (!best || score < best.score) best = { x, score };
        }
        break;
      }
    }
    const off = (rng.next() + rng.next() - 1) * error;
    return { target: clamp((best ? best.x : (x0 + x1) / 2) + off, x0, x1), dx: 0 };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 3, 0.3),
  medium: player(6, 2, 0.55),
  hard: player(3, 0.6, 1),
};
