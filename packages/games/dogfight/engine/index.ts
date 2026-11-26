// Dogfight rules (SPEC §20.5 #46): 2 to 8 planes, seen from above, in a sky
// that wraps at its edges. A plane never stops: it flies at one speed and
// turns, at most so fast, towards where its person points, and its guns fire
// ahead in bursts of three. Four hits and a plane goes down; two seconds
// later it's back, safe for a moment, at the spot farthest from its rivals.
// Each for themselves, or in two teams (seats 0, 2, 4, 6 against 1, 3, 5, 7:
// `teamOf` with the config). After two minutes the most planes shot down
// wins (a team's together). A real-time match (Phase 14). 30 ticks a second,
// only + − × ÷ and square roots (turning is a rotation by a fixed cosine and
// sine), so a match replays exactly on the server, and online the arena
// server runs it.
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
export const PLANE_R = 2.4;
export const SPEED = 24;
/** The most a plane turns in a tick, 6 degrees (180 a second), as its cosine and sine. */
const TURN_COS = 0.9945218953682733;
const TURN_SIN = 0.10452846326765347;
export const BULLET_R = 0.5;
export const BULLET_SPEED = 62;
/** Ticks a bullet flies (about 45 units). */
const BULLET_LIFE = 22;
const BURST = 3;
/** Ticks between a burst's shots, and after a burst before the next. */
const BURST_GAP = 5;
const RELOAD = 18;
export const HEALTH = 4;
/** Ticks a plane is down before it's back. */
export const DOWN_TICKS = 60;
/** Ticks a plane that's back can't be hit (unless it fires first). */
export const SAFE_TICKS = 45;
export const MATCH_TICKS = 120 * TICKS_PER_SECOND;
const MAX_TICKS = MATCH_TICKS + 10;

export type Mode = "free" | "teams";

export interface Config {
  mode: Mode;
}

export const configFrom = (raw: unknown): Config => ({
  mode: (raw as { mode?: unknown } | undefined)?.mode === "teams" ? "teams" : "free",
});

/** Which way to head (a direction, or 0 to fly straight on) and the burst count (each press fires a burst). */
export interface Input {
  hx: number;
  hy: number;
  fire: number;
}

export interface Plane {
  x: number;
  y: number;
  /** The way it flies (a unit vector). */
  fx: number;
  fy: number;
  hp: number;
  /** Ticks left down (0 flying). */
  down: number;
  safe: number;
  pressed: number;
  /** Shots left in the burst under way, the ticks to the next, and the ticks before a new burst. */
  burst: number;
  gap: number;
  reload: number;
  kills: number;
  downs: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  owner: number;
}

export interface World {
  mode: Mode;
  tick: number;
  rng: RngState;
  /** For bots, drawn at the start: how much each seat (row) dislikes each other seat, 0 to 1, so near-equal rivals are told apart by chance, not by seat number. */
  grudge: number[][];
  planes: Plane[];
  bullets: Bullet[];
  hit: "fire" | "hit" | "down" | null;
}

export interface Snapshot {
  /** Planes [x, y, heading x, heading y, health, ticks down, safe, shot down]; bullets [x, y]; seconds left; mode (1 teams); this tick's sound (1 fire, 2 hit, 3 down). */
  p: [number, number, number, number, number, number, number, number][];
  b: [number, number][];
  t: number;
  m: 0 | 1;
  h: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const sideOf = (seat: number, mode: Mode) => (mode === "teams" ? seat % 2 : seat);
export const wrap = (v: number) => ((v % SIZE) + SIZE) % SIZE;
/** The shortest way from a to b across a wrapping edge. */
export function across(a: number, b: number): number {
  let d = b - a;
  if (d > SIZE / 2) d -= SIZE;
  if (d < -SIZE / 2) d += SIZE;
  return d;
}

/** The spots planes start from and come back at: the corners, then the middles of the sides, heading round the sky. */
const SPOTS = [
  [15, 15, 1, 0],
  [85, 85, -1, 0],
  [85, 15, 0, 1],
  [15, 85, 0, -1],
  [50, 10, -1, 0],
  [50, 90, 1, 0],
  [10, 50, 0, 1],
  [90, 50, 0, -1],
] as const;

export function startOf(seat: number): { x: number; y: number; fx: number; fy: number } {
  const [x, y, fx, fy] = SPOTS[seat % 8] ?? [50, 50, 1, 0];
  return { x, y, fx, fy };
}

/** A plane turned by at most a tick's turn towards a heading (a unit vector). */
function turnTowards(plane: Plane, wx: number, wy: number) {
  const dot = plane.fx * wx + plane.fy * wy;
  const cross = plane.fx * wy - plane.fy * wx;
  if (dot >= TURN_COS) {
    plane.fx = wx;
    plane.fy = wy;
    return;
  }
  const s = cross < 0 ? -TURN_SIN : TURN_SIN;
  const fx = plane.fx * TURN_COS - plane.fy * s;
  const fy = plane.fx * s + plane.fy * TURN_COS;
  const l = Math.sqrt(fx * fx + fy * fy) || 1;
  plane.fx = fx / l;
  plane.fy = fy / l;
}

function shootDown(world: World, seat: number, by: number) {
  const plane = world.planes[seat];
  if (!plane) return;
  plane.hp = 0;
  plane.down = DOWN_TICKS;
  plane.downs++;
  plane.burst = 0;
  const shooter = world.planes[by];
  if (shooter && by !== seat) shooter.kills++;
  world.hit = "down";
}

/** Back in the sky: at the spot farthest from its rivals still flying (the first such). */
function comeBack(world: World, seat: number) {
  const plane = world.planes[seat];
  if (!plane) return;
  let best = -1;
  let at = 0;
  SPOTS.forEach(([x, y], i) => {
    let near = Infinity;
    world.planes.forEach((o, j) => {
      if (j === seat || o.down > 0 || sideOf(j, world.mode) === sideOf(seat, world.mode)) return;
      const dx = across(x, o.x);
      const dy = across(y, o.y);
      near = Math.min(near, dx * dx + dy * dy);
    });
    if (near > best) {
      best = near;
      at = i;
    }
  });
  const [x, y, fx, fy] = SPOTS[at] ?? [50, 50, 1, 0];
  Object.assign(plane, { x, y, fx, fy, hp: HEALTH, safe: SAFE_TICKS, burst: 0, gap: 0, reload: 0 });
}

export const engine: MatchEngine<World, Input, Config, Snapshot> = {
  ticksPerSecond: TICKS_PER_SECOND,
  ticksPerSnapshot: 1,
  maxTicks: MAX_TICKS,
  teamOf: (seat, _seats, config) => sideOf(seat, configFrom(config).mode),

  createWorld(config, seats: readonly MatchSeat[], seed) {
    const rng = Rng.fromSeed(`${seed}:dogfight`);
    const grudge = seats.map(() => seats.map(() => rng.next()));
    return {
      mode: configFrom(config).mode,
      tick: 0,
      rng: rng.state,
      grudge,
      planes: seats.map((_, seat) => ({
        ...startOf(seat),
        hp: HEALTH,
        down: 0,
        safe: SAFE_TICKS,
        pressed: 0,
        burst: 0,
        gap: 0,
        reload: 0,
        kills: 0,
        downs: 0,
      })),
      bullets: [],
      hit: null,
    };
  },

  step(world, inputs) {
    world.tick++;
    world.hit = null;
    world.planes.forEach((plane, seat) => {
      const input = inputs[seat];
      if (plane.down > 0) {
        // A press while down doesn't wait to fire on the way back.
        plane.pressed = input?.fire ?? plane.pressed;
        plane.down--;
        if (plane.down === 0) comeBack(world, seat);
        return;
      }
      if (plane.safe > 0) plane.safe--;
      if (plane.reload > 0) plane.reload--;
      const hx = input?.hx ?? 0;
      const hy = input?.hy ?? 0;
      const hl = Math.sqrt(hx * hx + hy * hy);
      if (hl > 0.15) turnTowards(plane, hx / hl, hy / hl);
      plane.x = wrap(plane.x + plane.fx * SPEED * DT);
      plane.y = wrap(plane.y + plane.fy * SPEED * DT);
      if (input && input.fire !== plane.pressed) {
        plane.pressed = input.fire;
        if (plane.burst === 0 && plane.reload === 0) {
          plane.burst = BURST;
          plane.gap = 0;
        }
      }
      if (plane.burst > 0) {
        if (plane.gap > 0) plane.gap--;
        else {
          world.bullets.push({
            x: wrap(plane.x + plane.fx * (PLANE_R + 1)),
            y: wrap(plane.y + plane.fy * (PLANE_R + 1)),
            vx: plane.fx * BULLET_SPEED,
            vy: plane.fy * BULLET_SPEED,
            life: BULLET_LIFE,
            owner: seat,
          });
          plane.burst--;
          plane.gap = BURST_GAP;
          if (plane.burst === 0) plane.reload = RELOAD;
          // Firing gives up the safety of coming back.
          plane.safe = 0;
          world.hit ??= "fire";
        }
      }
    });
    // Bullets: two small steps a tick, hitting a rival (not a teammate).
    world.bullets = world.bullets.filter((bullet) => {
      bullet.life--;
      for (let s = 0; s < 2; s++) {
        bullet.x = wrap(bullet.x + bullet.vx * (DT / 2));
        bullet.y = wrap(bullet.y + bullet.vy * (DT / 2));
        for (const [seat, plane] of world.planes.entries()) {
          if (plane.down > 0 || seat === bullet.owner) continue;
          if (sideOf(seat, world.mode) === sideOf(bullet.owner, world.mode)) continue;
          const dx = across(bullet.x, plane.x);
          const dy = across(bullet.y, plane.y);
          const r = PLANE_R + BULLET_R;
          if (dx * dx + dy * dy >= r * r) continue;
          if (plane.safe === 0) {
            plane.hp--;
            world.hit = "hit";
            if (plane.hp <= 0) shootDown(world, seat, bullet.owner);
          }
          return false;
        }
      }
      return bullet.life > 0;
    });
  },

  over(world) {
    return world.tick >= MATCH_TICKS;
  },

  // The most shot down first (a team's together); equal scores share.
  placings(world) {
    const score = (seat: number) =>
      world.planes.reduce(
        (sum, p, s) => (sideOf(s, world.mode) === sideOf(seat, world.mode) ? sum + p.kills : sum),
        0,
      );
    return world.planes.map(
      (_, seat) => 1 + world.planes.filter((_, o) => score(o) > score(seat)).length,
    );
  },

  snapshot(world) {
    return {
      p: world.planes.map((p) => [
        round2(p.x),
        round2(p.y),
        round2(p.fx),
        round2(p.fy),
        p.hp,
        p.down,
        p.safe,
        p.kills,
      ]),
      b: world.bullets.map((b) => [round2(b.x), round2(b.y)]),
      t: Math.max(0, Math.ceil((MATCH_TICKS - world.tick) / TICKS_PER_SECOND)),
      m: world.mode === "teams" ? 1 : 0,
      h: world.hit === "fire" ? 1 : world.hit === "hit" ? 2 : world.hit === "down" ? 3 : 0,
    };
  },

  // Three bytes: the heading's two parts (−100…100, offset by 128) and the burst count.
  inputCodec: {
    encode: (input) => {
      const b = (v: number) => Math.round(clamp(v, -1, 1) * 100) + 128;
      return new Uint8Array([b(input.hx), b(input.hy), input.fire & 255]);
    },
    decode(bytes) {
      if (bytes.length !== 3) return null;
      const [hx = 0, hy = 0, n = 0] = bytes;
      if ([hx, hy].some((v) => v < 28 || v > 228)) return null;
      return { hx: (hx - 128) / 100, hy: (hy - 128) / 100, fire: n };
    },
  },
};

/**
 * A bot (SPEC §9.5). With a rival close on its tail it breaks away, turning
 * hard from the side the rival is on; otherwise it picks the nearest rival
 * (give or take its grudge), heads for where its bullets would meet it, a
 * little off by its skill, and fires a burst when that's nearly straight
 * ahead and in range. Weaker bots think less often, aim worse, need the
 * rival nearer their nose, and notice a rival on their tail less.
 */
const pilot = (
  thinkEvery: number,
  error: number,
  cone: number,
  wary: number,
): MatchBot<World, Input> => ({
  thinkEvery,
  steer(world, seat, { rng }) {
    const me = world.planes[seat];
    const idle = { hx: 0, hy: 0, fire: me?.pressed ?? 0 };
    if (!me || me.down > 0) return idle;
    const rivals = world.planes.flatMap((p, i) =>
      i === seat || p.down > 0 || sideOf(i, world.mode) === sideOf(seat, world.mode)
        ? []
        : [{ p, i }],
    );
    // A rival aiming at it, close, that it can't shoot back at (off its nose).
    for (const { p } of rivals) {
      const dx = across(me.x, p.x);
      const dy = across(me.y, p.y);
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const offNose = (me.fx * dx + me.fy * dy) / d < 0.7;
      const aimed = -(p.fx * dx + p.fy * dy) / d > 0.9;
      if (d < 30 && offNose && aimed && rng.next() < wary) {
        // Turn away from the side it's on, sharply.
        const s = me.fx * dy - me.fy * dx > 0 ? -1 : 1;
        return { ...idle, hx: -me.fy * s, hy: me.fx * s };
      }
    }
    let target: { p: Plane; i: number } | null = null;
    let best = Infinity;
    for (const r of rivals) {
      const dx = across(me.x, r.p.x);
      const dy = across(me.y, r.p.y);
      const d = Math.sqrt(dx * dx + dy * dy) - 12 * (world.grudge[seat]?.[r.i] ?? 0);
      if (d < best) {
        best = d;
        target = r;
      }
    }
    if (!target) return idle;
    const rival = target.p;
    const dx = across(me.x, rival.x);
    const dy = across(me.y, rival.y);
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    // Where the bullets would meet it, flying on as it is.
    const lead = d / BULLET_SPEED;
    const px = dx + rival.fx * SPEED * lead;
    const py = dy + rival.fy * SPEED * lead;
    const pl = Math.sqrt(px * px + py * py) || 1;
    // Circling with a rival that's out of its nose: now and then it flies
    // straight on for a moment, to come back at it from further off (when,
    // by its own grudge against itself, drawn at the start).
    const offNose = (me.fx * px + me.fy * py) / pl < 0;
    if (
      offNose &&
      d < 35 &&
      (world.tick + Math.floor((world.grudge[seat]?.[seat] ?? 0) * 150)) % 150 < 40
    ) {
      return { ...idle, hx: me.fx, hy: me.fy };
    }
    const off = (rng.next() + rng.next() - 1) * error;
    const hx = px / pl + (-py / pl) * off;
    const hy = py / pl + (px / pl) * off;
    const hl = Math.sqrt(hx * hx + hy * hy) || 1;
    let fire = me.pressed;
    if (d < 42 && (me.fx * px + me.fy * py) / pl > cone && me.burst === 0 && me.reload === 0) {
      fire = (me.pressed + 1) & 255;
    }
    return { hx: hx / hl, hy: hy / hl, fire };
  },
});

export const bots: MatchBots<World, Input> = {
  easy: pilot(10, 0.6, 0.8, 0.1),
  medium: pilot(6, 0.35, 0.9, 0.5),
  hard: pilot(3, 0.03, 0.97, 0.9),
};
