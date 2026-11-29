// Floor Is Lava rules (SPEC §20.5 #47): 2 to 8 players on a floor of tiles
// over lava. A tile someone has stood on long enough (two-thirds of a
// second in all) cracks and falls away a moment later,
// and more tiles crack by themselves as time goes on, so the floor shrinks.
// Players run where they point and bump each other; a jump carries them over
// a gap (and can't be used again straight away). Whoever is over the lava
// with nothing under them falls; the last one standing wins (after two and a
// half minutes, those still standing share first). A real-time match (Phase
// 14), each for themselves. 30 ticks a second, only + − × ÷ and square
// roots, so a match replays exactly on the server, and online the arena
// server runs it.
import {
  Rng,
  type MatchBot,
  type MatchBots,
  type MatchEngine,
  type MatchSeat,
  type RngState,
} from "@kefche/game-sdk";

export const COLS = 11;
export const ROWS = 11;
export const TILE = 5;
export const SIZE = COLS * TILE;
export const TICKS_PER_SECOND = 30;
const DT = 1 / TICKS_PER_SECOND;
export const PLAYER_R = 1.6;
export const RUN = 16;
/** Ticks of standing that wear a tile through, and that it then cracks before it falls; a jump's length and the wait after it. */
export const WEAR = 20;
export const CRACK = 40;
export const JUMP_TICKS = 15;
const JUMP_WAIT = 60;
const MATCH_TICKS = 150 * TICKS_PER_SECOND;
const MAX_TICKS = MATCH_TICKS + 10;

/** Where a player wants to go (a point) or keys (−1, 0, 1 each way), and the jump count (each press adds one). */
export interface Input {
  target: { x: number; y: number } | null;
  dx: number;
  dy: number;
  jump: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ticks left in the air, and before the next jump. */
  air: number;
  wait: number;
  pressed: number;
  out: boolean;
  outAt: number;
}

export interface World {
  tick: number;
  rng: RngState;
  /** Each tile: −1 fallen, 0 solid, else ticks left cracking. */
  tiles: number[];
  /** Ticks each tile has been stood on. */
  wear: number[];
  players: Player[];
  hit: "jump" | "crack" | "fall" | null;
}

export interface Snapshot {
  /** Tiles (−1 as "x", solid "0", cracking 1–9 by how far gone); players [x, y, air, out]; seconds left; this tick's sound (1 jump, 2 crack, 3 fall). */
  g: string;
  p: [number, number, number, number][];
  t: number;
  h: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const tileAt = (x: number, y: number) =>
  x < 0 || y < 0 || x >= SIZE || y >= SIZE
    ? -1
    : Math.floor(y / TILE) * COLS + Math.floor(x / TILE);

/** Where each seat starts: round a ring. */
export function startOf(seat: number, seats: number): { x: number; y: number } {
  // Eight spots round the middle, spread for fewer players.
  const spots = [
    [2, 2],
    [8, 8],
    [8, 2],
    [2, 8],
    [5, 2],
    [5, 8],
    [2, 5],
    [8, 5],
  ] as const;
  const order = seats <= 4 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6, 7];
  const [c, r] = spots[order[seat] ?? seat] ?? [5, 5];
  return { x: (c + 0.5) * TILE, y: (r + 0.5) * TILE };
}

export const engine: MatchEngine<World, Input, undefined, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,

  createWorld(_config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:floor-is-lava`);
    return {
      tick: 0,
      rng: rng.state,
      tiles: Array.from({ length: COLS * ROWS }, () => 0),
      wear: Array.from({ length: COLS * ROWS }, () => 0),
      players: seats.map((_, seat) => ({
        ...startOf(seat, seats.length),
        vx: 0,
        vy: 0,
        air: 0,
        wait: 0,
        pressed: 0,
        out: false,
        outAt: -1,
      })),
      hit: null,
    };
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    const rng = new Rng(world.rng);
    // Cracking tiles fall when their time is up.
    for (let i = 0; i < world.tiles.length; i++) {
      const t = world.tiles[i] ?? 0;
      if (t > 1) world.tiles[i] = t - 1;
      else if (t === 1) world.tiles[i] = -1;
    }
    // More tiles crack by themselves as time goes on (after the first fifteen seconds).
    const chance = world.tick < 450 ? 0 : 0.006 + (world.tick / MATCH_TICKS) * 0.06;
    if (rng.next() < chance) {
      const solid = world.tiles.flatMap((t, i) => (t === 0 ? [i] : []));
      const pick = solid[Math.floor(rng.next() * solid.length)];
      if (pick !== undefined) {
        world.tiles[pick] = CRACK;
        world.hit ??= "crack";
      }
    }
    world.players.forEach((p, seat) => {
      if (p.out) return;
      const input = inputs[seat];
      let vx = 0;
      let vy = 0;
      if (input?.target) {
        vx = (input.target.x - p.x) / DT;
        vy = (input.target.y - p.y) / DT;
      } else if (input) {
        vx = input.dx * RUN;
        vy = input.dy * RUN;
      }
      const speed = Math.sqrt(vx * vx + vy * vy);
      // Faster in the air, so a jump carries over a gap.
      const top = p.air > 0 ? RUN * 1.4 : RUN;
      if (speed > top) {
        vx = (vx / speed) * top;
        vy = (vy / speed) * top;
      }
      p.vx = vx;
      p.vy = vy;
      if (p.air > 0) p.air--;
      if (p.wait > 0) p.wait--;
      if (input && input.jump !== p.pressed) {
        p.pressed = input.jump;
        if (p.air === 0 && p.wait === 0) {
          p.air = JUMP_TICKS;
          p.wait = JUMP_WAIT;
          world.hit ??= "jump";
        }
      }
    });
    for (const p of world.players) {
      if (p.out) continue;
      p.x = clamp(p.x + p.vx * DT, PLAYER_R, SIZE - PLAYER_R);
      p.y = clamp(p.y + p.vy * DT, PLAYER_R, SIZE - PLAYER_R);
    }
    // Players bump: pushed apart (an airborne one passes over).
    for (let a = 0; a < world.players.length; a++) {
      for (let b = a + 1; b < world.players.length; b++) {
        const pa = world.players[a];
        const pb = world.players[b];
        if (!pa || !pb || pa.out || pb.out || pa.air > 0 || pb.air > 0) continue;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d2 = dx * dx + dy * dy;
        const min = PLAYER_R * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        pa.x = clamp(pa.x - nx * push, PLAYER_R, SIZE - PLAYER_R);
        pa.y = clamp(pa.y - ny * push, PLAYER_R, SIZE - PLAYER_R);
        pb.x = clamp(pb.x + nx * push, PLAYER_R, SIZE - PLAYER_R);
        pb.y = clamp(pb.y + ny * push, PLAYER_R, SIZE - PLAYER_R);
      }
    }
    // Underfoot: a solid tile wears, and cracks once worn through; nothing at all, a fall.
    for (const p of world.players) {
      if (p.out || p.air > 0) continue;
      const i = tileAt(p.x, p.y);
      const t = world.tiles[i] ?? -1;
      if (t === 0) {
        const worn = (world.wear[i] ?? 0) + 1;
        world.wear[i] = worn;
        if (worn >= WEAR) {
          world.tiles[i] = CRACK;
          world.hit ??= "crack";
        }
      } else if (t < 0) {
        p.out = true;
        p.outAt = world.tick;
        world.hit = "fall";
      }
    }
    world.rng = rng.state;
  },

  over(world) {
    const standing = world.players.filter((p) => !p.out).length;
    return standing <= 1 || world.tick >= MATCH_TICKS;
  },

  // Those still standing share first; the rest by how long they lasted.
  placings: (world) =>
    world.players.map((p) => {
      const lasted = (q: Player) => (q.out ? q.outAt : Infinity);
      return 1 + world.players.filter((q) => lasted(q) > lasted(p)).length;
    }),

  snapshot(world) {
    return {
      g: world.tiles
        .map((t) =>
          t < 0
            ? "x"
            : t === 0
              ? "0"
              : String(Math.min(9, Math.ceil(((CRACK - t + 1) / CRACK) * 9))),
        )
        .join(""),
      p: world.players.map((p) => [round2(p.x), round2(p.y), p.air, p.out ? 1 : 0]),
      t: Math.max(0, Math.ceil((MATCH_TICKS - world.tick) / TICKS_PER_SECOND)),
      h: world.hit === "jump" ? 1 : world.hit === "crack" ? 2 : world.hit === "fall" ? 3 : 0,
    };
  },

  // Four bytes: the keys (0–2 each way, ×3) plus 9 with a target; the target (half units); the jump count.
  inputCodec: {
    encode: (input) =>
      new Uint8Array([
        input.dx + 1 + (input.dy + 1) * 3 + (input.target ? 9 : 0),
        input.target ? Math.round(clamp(input.target.x, 0, SIZE) * 2) : 0,
        input.target ? Math.round(clamp(input.target.y, 0, SIZE) * 2) : 0,
        input.jump & 255,
      ]),
    decode(bytes) {
      if (bytes.length !== 4) return null;
      const [a = 99, x = 255, y = 255, n = 0] = bytes;
      if (a > 17 || x > SIZE * 2 || y > SIZE * 2) return null;
      const keys = a % 9;
      return {
        dx: (keys % 3) - 1,
        dy: Math.floor(keys / 3) - 1,
        target: a >= 9 ? { x: x / 2, y: y / 2 } : null,
        jump: n,
      };
    },
  },
};

/**
 * A bot (SPEC §9.5): it keeps moving (a tile it stands on cracks), always
 * towards the best solid tile near it: one with solid tiles around it, far
 * from the edge of the holes, not too near a rival. Over a gap, or about to
 * be, it jumps. Weaker bots look less far, think less often, and slip: now
 * and then they take a tile that isn't the best, or jump a moment late.
 */
const player = (
  thinkEvery: number,
  reach: number,
  care: number,
  slip: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const me = world.players[seat];
    const idle = { target: null, dx: 0, dy: 0, jump: me?.pressed ?? 0 };
    if (!me || me.out) return idle;
    const here = tileAt(me.x, me.y);
    const hc = here % COLS;
    const hr = Math.floor(here / COLS);
    // How much of the straight way to (x, y) is over holes (units); a short gap needs a jump.
    const canJump = me.air === 0 && me.wait === 0;
    const holes = (x: number, y: number) => {
      const dx = x - me.x;
      const dy = y - me.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      let over = 0;
      // Every half unit from the very first step (a corner clipped is a fall).
      for (let at = 0.25; at < len + 0.5; at += 0.5) {
        const k = tileAt(me.x + (dx / len) * at, me.y + (dy / len) * at);
        const state = world.tiles[k] ?? -1;
        // Gone already, or going before the walker gets past it.
        const passing = (at / RUN) * TICKS_PER_SECOND + 8;
        if (state < 0 || (state > 0 && state < passing)) over += 0.5;
      }
      return over;
    };
    // The size of the stretch of solid floor each tile belongs to (cut off is bad).
    const region = world.tiles.map(() => 0);
    world.tiles.forEach((t, start) => {
      if (t !== 0 || (region[start] ?? 0) > 0) return;
      const members: number[] = [];
      const stack = [start];
      region[start] = -1;
      while (stack.length) {
        const k = stack.pop() ?? 0;
        members.push(k);
        const kc = k % COLS;
        const kr = Math.floor(k / COLS);
        for (const [dc, dr] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const c = kc + dc;
          const r = kr + dr;
          const n = r * COLS + c;
          if (c < 0 || r < 0 || c >= COLS || r >= ROWS || world.tiles[n] !== 0 || region[n] !== 0)
            continue;
          region[n] = -1;
          stack.push(n);
        }
      }
      for (const k of members) region[k] = members.length;
    });
    let best = -1;
    let bestScore = -Infinity;
    const reachable: number[] = [];
    for (let r = Math.max(0, hr - reach); r <= Math.min(ROWS - 1, hr + reach); r++) {
      for (let c = Math.max(0, hc - reach); c <= Math.min(COLS - 1, hc + reach); c++) {
        const k = r * COLS + c;
        const state = world.tiles[k] ?? -1;
        if (k === here || state !== 0) continue;
        const gap = holes((c + 0.5) * TILE, (r + 0.5) * TILE);
        if (gap > 0 && (!canJump || gap > TILE)) continue;
        reachable.push(k);
        let around = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr >= 0 && cc >= 0 && rr < ROWS && cc < COLS && world.tiles[rr * COLS + cc] === 0)
              around++;
          }
        }
        const dist = Math.abs(r - hr) + Math.abs(c - hc);
        const crowd = world.players.filter(
          (q, i) => i !== seat && !q.out && tileAt(q.x, q.y) === k,
        ).length;
        // Keep going the way it's going (no dithering on a cracking tile).
        const tx = (c + 0.5) * TILE - me.x;
        const ty = (r + 0.5) * TILE - me.y;
        const tl = Math.sqrt(tx * tx + ty * ty) || 1;
        const sp = Math.sqrt(me.vx * me.vx + me.vy * me.vy) || 1;
        const along = (tx * me.vx + ty * me.vy) / (tl * sp);
        const worn = ((world.wear[k] ?? 0) / WEAR) * 2;
        const room = Math.min(30, region[k] ?? 0) * 0.25 * care;
        const score =
          around * care + room - dist * 0.6 - crowd * 3 + along * 1.5 - worn + rng.next() * 0.2;
        if (score > bestScore) {
          bestScore = score;
          best = k;
        }
      }
    }
    if (slip > 0 && reachable.length > 0 && rng.next() < slip) {
      best = reachable[Math.floor(rng.next() * reachable.length)] ?? best;
    }
    if (best < 0) {
      // Nothing good in reach: anywhere still standing, near and with the least gap on the way.
      let near = Infinity;
      world.tiles.forEach((t, k) => {
        if (t < 0 || k === here) return;
        const d = Math.abs((k % COLS) - hc) + Math.abs(Math.floor(k / COLS) - hr);
        const gap = holes(((k % COLS) + 0.5) * TILE, (Math.floor(k / COLS) + 0.5) * TILE);
        const cost = d + gap * (canJump ? 0.5 : 4);
        if (cost < near) {
          near = cost;
          best = k;
        }
      });
      if (best < 0) return idle;
    }
    const target = { x: ((best % COLS) + 0.5) * TILE, y: (Math.floor(best / COLS) + 0.5) * TILE };
    // A gap on the way that comes before the next think (or underfoot about
    // to go): jump now, while the jump still carries over it.
    const dx = target.x - me.x;
    const dy = target.y - me.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const soon = (thinkEvery / TICKS_PER_SECOND) * RUN + TILE * 0.5;
    let gapSoon = false;
    for (let at = 0.25; at < Math.min(d, soon); at += 0.5) {
      const state = world.tiles[tileAt(me.x + (dx / d) * at, me.y + (dy / d) * at)] ?? -1;
      if (state < 0 || (state > 0 && state < (at / RUN) * TICKS_PER_SECOND + 8)) gapSoon = true;
    }
    const underfoot = world.tiles[here] ?? -1;
    const gap = (gapSoon || (underfoot > 0 && underfoot < 6)) && !(slip > 0 && rng.next() < slip);
    const jump = gap && me.air === 0 && me.wait === 0 ? (me.pressed + 1) & 255 : me.pressed;
    return { target, dx: 0, dy: 0, jump };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: player(9, 1, 0.6, 0.35),
  medium: player(6, 2, 1, 0.2),
  hard: player(3, 4, 1.4, 0),
};
