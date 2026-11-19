// A small deterministic 2D physics kit (ADR-0054): balls (dynamic circles)
// that roll, bounce and spin, against walls (fixed segments with a thickness,
// and fixed circles). Billiards, golf, bowling, air hockey, the ball games and
// bumper cars are all balls and walls.
//
// Deterministic like det-math.ts: only + − × ÷, Math.sqrt (correctly rounded
// in IEEE 754, and the same in every engine we check), abs, min, max and
// rounding, in a fixed order. No Math.sin, Math.cos, Math.atan2, Math.hypot
// or fractional powers. The same world and the same steps give the same
// numbers to the last bit in Chromium, Firefox, WebKit and Deno, so a shot
// played in any browser replays exactly on the server.
//
// A world is plain data (it can sit in a turn engine's state) and is changed
// in place by stepPhysics; cloneWorld copies what a step changes. Units are
// the game's own; time is in seconds.

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Turning speed in radians a second (positive turns from +x towards +y). */
  w: number;
  r: number;
  /** 1 / mass; 0 for a ball nothing moves. */
  invMass: number;
  /** Bounciness against other balls (0–1); walls have their own. */
  restitution: number;
  /** Grip against other balls; walls have their own. */
  friction: number;
  /** Balls collide when their layers share a bit (0: with nothing). */
  layers: number;
  /** False when out of play (potted, holed): ignored entirely. */
  active: boolean;
  /** At rest; skipped until something hits it. */
  sleeping: boolean;
  /** Steps in a row spent slow enough to sleep. */
  still: number;
}

interface WallBase {
  restitution: number;
  friction: number;
  /** Which balls it stops (their layers must share a bit). */
  layers: number;
  /** The game's own label (a cushion, the rim, a bumper), reported in contacts. */
  tag: number;
}

/** A fixed segment from a to b, thickened by r (a capsule). */
export interface SegmentWall extends WallBase {
  kind: "segment";
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
}

/** A fixed circle (a post, a pin that doesn't fall, a bumper). */
export interface CircleWall extends WallBase {
  kind: "circle";
  x: number;
  y: number;
  r: number;
}

export type Wall = SegmentWall | CircleWall;

export interface PhysicsSettings {
  gravityX: number;
  gravityY: number;
  /** Rolling resistance: speed lost each second, in units a second (tables, greens, ice). */
  rolling: number;
  /** Air drag: the fraction of speed lost each second. */
  drag: number;
  /** The fraction of turning speed lost each second. */
  spinDrag: number;
  /** A ball slower than this (and turning slower at its edge) for `sleepTicks` steps comes to rest. */
  sleepSpeed: number;
  sleepTicks: number;
  /** The most a ball moves in one substep, as a fraction of its radius (no tunnelling). */
  maxMove: number;
  /** Fewer substeps than this never run (more for stacks under gravity). */
  minSubsteps: number;
  maxSubsteps: number;
  /** Solver passes over the contacts in each substep (about 10, with `minSubsteps` 4, for stacks under gravity). */
  iterations: number;
  /** Moment of inertia as a fraction of m·r² (0.4 a solid sphere, 0.5 a disc). */
  inertia: number;
  /** Approach speeds below this don't bounce (resting contact). */
  bounceThreshold: number;
}

export const DEFAULT_PHYSICS: PhysicsSettings = {
  gravityX: 0,
  gravityY: 0,
  rolling: 0,
  drag: 0,
  spinDrag: 0,
  sleepSpeed: 0.01,
  sleepTicks: 15,
  maxMove: 0.5,
  minSubsteps: 1,
  maxSubsteps: 32,
  iterations: 4,
  inertia: 0.4,
  bounceThreshold: 0.05,
};

export interface PhysicsWorld {
  balls: Ball[];
  walls: Wall[];
  settings: PhysicsSettings;
}

/** Something hit something in a step: ball `a` against ball `b`, or against wall `wall`. */
export interface Contact {
  a: number;
  /** The other ball's index, or −1. */
  b: number;
  /** The wall's index, or −1. */
  wall: number;
  /** The wall's tag, or −1. */
  tag: number;
  /** The largest normal impulse between them in the step (how hard, for sounds). */
  impulse: number;
}

/** Called for each moving ball before it moves in a substep: the game's own forces (a curve, the wind). */
export type ForceHook = (ball: Ball, index: number, dt: number) => void;

export function makeBall(
  x: number,
  y: number,
  r: number,
  options: Partial<Omit<Ball, "x" | "y" | "r">> = {},
): Ball {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    w: 0,
    r,
    invMass: 1,
    restitution: 0.9,
    friction: 0.05,
    layers: 1,
    active: true,
    sleeping: false,
    still: 0,
    ...options,
  };
}

const WALL_DEFAULTS: WallBase = { restitution: 0.7, friction: 0.1, layers: 0xffff, tag: 0 };

export function segmentWall(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  options: Partial<WallBase & { r: number }> = {},
): SegmentWall {
  return { kind: "segment", ax, ay, bx, by, r: 0, ...WALL_DEFAULTS, ...options };
}

export function circleWall(
  x: number,
  y: number,
  r: number,
  options: Partial<WallBase> = {},
): CircleWall {
  return { kind: "circle", x, y, r, ...WALL_DEFAULTS, ...options };
}

/** Segments joining the points in order (and back to the first when `closed`). */
export function polylineWalls(
  points: readonly (readonly [number, number])[],
  closed: boolean,
  options: Partial<WallBase & { r: number }> = {},
): SegmentWall[] {
  const walls: SegmentWall[] = [];
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (a && b) walls.push(segmentWall(a[0], a[1], b[0], b[1], options));
  }
  return walls;
}

export function createWorld(
  balls: Ball[],
  walls: Wall[],
  settings: Partial<PhysicsSettings> = {},
): PhysicsWorld {
  return { balls, walls, settings: { ...DEFAULT_PHYSICS, ...settings } };
}

/** A copy whose balls can change without touching the original (walls and settings are shared: steps never change them). */
export function cloneWorld(world: PhysicsWorld): PhysicsWorld {
  return {
    balls: world.balls.map((ball) => ({ ...ball })),
    walls: world.walls,
    settings: world.settings,
  };
}

/** Whether every ball in play is at rest. */
export function settled(world: PhysicsWorld): boolean {
  return world.balls.every((ball) => !ball.active || ball.sleeping);
}

/** Wakes a ball (after the game moves it or sets it going). */
export function wake(ball: Ball): void {
  ball.sleeping = false;
  ball.still = 0;
}

// A contact being solved in a substep. Normal (nx, ny) points from ball i to
// the other body.
interface Pending {
  i: number;
  j: number;
  wall: number;
  a: Ball;
  b: Ball | null;
  /** For a wall: its thickness. */
  wallR: number;
  nx: number;
  ny: number;
  /** For a wall: its point nearest the ball (walls don't move). */
  cx: number;
  cy: number;
  restitution: number;
  friction: number;
  bias: number;
  normal: number;
  tangent: number;
}

/**
 * Advances the world by `dt` seconds, in substeps short enough that no ball
 * passes through another or a wall. Returns what hit what, each pair once
 * with its hardest impulse, in a fixed order.
 */
export function stepPhysics(world: PhysicsWorld, dt: number, force?: ForceHook): Contact[] {
  const { balls, settings } = world;
  let fastest = 0;
  let smallest = Infinity;
  for (const ball of balls) {
    if (!ball.active || ball.sleeping) continue;
    const move = speedOf(ball.vx, ball.vy) + abs(ball.w) * ball.r;
    if (move > fastest) fastest = move;
    if (ball.r < smallest) smallest = ball.r;
  }
  const reach = smallest === Infinity ? 1 : smallest * settings.maxMove;
  const substeps = Math.min(
    settings.maxSubsteps,
    Math.max(settings.minSubsteps, Math.ceil((fastest * dt) / reach)),
  );
  const h = dt / substeps;
  // Gravity adds this much speed in a substep: a contact approaching no
  // faster than that is resting, not bouncing.
  const resting = Math.max(
    settings.bounceThreshold,
    2 * h * speedOf(settings.gravityX, settings.gravityY),
  );
  const contacts = new Map<number, Contact>();
  for (let s = 0; s < substeps; s++) {
    integrate(world, h, force);
    const pending = detect(world);
    solve(world, pending, contacts, resting);
  }
  for (const ball of balls) {
    if (!ball.active || ball.sleeping) continue;
    const limit = settings.sleepSpeed;
    if (ball.vx * ball.vx + ball.vy * ball.vy < limit * limit && abs(ball.w) * ball.r < limit) {
      ball.still++;
      if (ball.still >= settings.sleepTicks) {
        ball.sleeping = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.w = 0;
      }
    } else ball.still = 0;
  }
  return [...contacts.values()];
}

function integrate(world: PhysicsWorld, h: number, force: ForceHook | undefined): void {
  const s = world.settings;
  const dragKeep = Math.max(0, 1 - s.drag * h);
  const spinKeep = Math.max(0, 1 - s.spinDrag * h);
  world.balls.forEach((ball, index) => {
    if (!ball.active || ball.sleeping) return;
    force?.(ball, index, h);
    if (ball.invMass > 0) {
      ball.vx += s.gravityX * h;
      ball.vy += s.gravityY * h;
    }
    ball.vx *= dragKeep;
    ball.vy *= dragKeep;
    if (s.rolling > 0) {
      const speed = speedOf(ball.vx, ball.vy);
      if (speed > 0) {
        const keep = Math.max(0, speed - s.rolling * h) / speed;
        ball.vx *= keep;
        ball.vy *= keep;
      }
    }
    ball.w *= spinKeep;
    const speed = speedOf(ball.vx, ball.vy);
    const move = speed * h;
    if (move > ball.r * s.maxMove * 2) {
      // Faster than the substeps can follow (they're capped): stop just
      // inside whatever it would pass through, so the contact is found.
      const hit = castCircle(
        world,
        ball.x,
        ball.y,
        ball.vx / speed,
        ball.vy / speed,
        ball.r,
        move,
        index,
        ball.layers,
      );
      if (hit) {
        const travel = Math.min(move, hit.distance + ball.r * SWEEP_OVERLAP);
        ball.x += (ball.vx / speed) * travel;
        ball.y += (ball.vy / speed) * travel;
        return;
      }
    }
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;
  });
}

/** How far into what it hits a swept ball is stopped, as a fraction of its radius. */
const SWEEP_OVERLAP = 0.02;

function detect(world: PhysicsWorld): Pending[] {
  const { balls, walls } = world;
  const pending: Pending[] = [];
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (!a?.active || a.layers === 0) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (!b?.active || (a.layers & b.layers) === 0 || (a.sleeping && b.sleeping)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const reach = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach) continue;
      const d = Math.sqrt(d2);
      const nx = d > 0 ? dx / d : 1;
      const ny = d > 0 ? dy / d : 0;
      pending.push({
        ...UNSOLVED,
        i,
        j,
        wall: -1,
        a,
        b,
        wallR: 0,
        nx,
        ny,
        cx: 0,
        cy: 0,
        restitution: (a.restitution + b.restitution) / 2,
        friction: (a.friction + b.friction) / 2,
      });
    }
    if (a.sleeping) continue;
    for (let k = 0; k < walls.length; k++) {
      const wall = walls[k];
      if (!wall || (a.layers & wall.layers) === 0) continue;
      let cx: number;
      let cy: number;
      if (wall.kind === "circle") {
        cx = wall.x;
        cy = wall.y;
      } else {
        // The closest point of the segment to the ball's centre.
        const ex = wall.bx - wall.ax;
        const ey = wall.by - wall.ay;
        const len2 = ex * ex + ey * ey;
        let t = len2 > 0 ? ((a.x - wall.ax) * ex + (a.y - wall.ay) * ey) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        cx = wall.ax + ex * t;
        cy = wall.ay + ey * t;
      }
      const dx = cx - a.x;
      const dy = cy - a.y;
      const reach = a.r + wall.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach) continue;
      const d = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (d > 0) {
        nx = dx / d;
        ny = dy / d;
      } else if (wall.kind === "segment") {
        // The centre is on the segment: push out along its normal.
        const len = speedOf(wall.bx - wall.ax, wall.by - wall.ay);
        nx = len > 0 ? -(wall.by - wall.ay) / len : 1;
        ny = len > 0 ? (wall.bx - wall.ax) / len : 0;
      } else {
        nx = 1;
        ny = 0;
      }
      pending.push({
        ...UNSOLVED,
        i,
        j: -1,
        wall: k,
        a,
        b: null,
        wallR: wall.r,
        nx,
        ny,
        cx,
        cy,
        restitution: wall.restitution,
        friction: wall.friction,
      });
    }
  }
  return pending;
}

const UNSOLVED = { bias: 0, normal: 0, tangent: 0 };

// Sequential impulses with friction and spin (circles: the contact point is
// on the line of centres, so the normal impulse never turns a ball).
function solve(
  world: PhysicsWorld,
  pending: Pending[],
  contacts: Map<number, Contact>,
  resting: number,
): void {
  const { settings } = world;
  const k = 1 / settings.inertia;
  for (const p of pending) {
    const { a, b } = p;
    const vn = relative(a, b, p, p.nx, p.ny);
    p.bias = vn < -resting ? -p.restitution * vn : 0;
    // Only a real hit wakes a resting ball; something resting on it doesn't.
    if (vn < -resting) {
      if (b?.sleeping) wake(b);
      if (a.sleeping) wake(a);
    }
  }
  for (let pass = 0; pass < settings.iterations; pass++) {
    for (const p of pending) {
      const { a, b } = p;
      const ia = moving(a);
      const ib = moving(b);
      const kn = ia + ib;
      if (kn === 0) continue;
      const vn = relative(a, b, p, p.nx, p.ny);
      const total = Math.max(0, p.normal + (p.bias - vn) / kn);
      const dn = total - p.normal;
      p.normal = total;
      push(a, b, ia, ib, p.nx * dn, p.ny * dn);
      // Friction, along the tangent (−ny, nx), turning both balls.
      const tx = -p.ny;
      const ty = p.nx;
      const kt = ia * (1 + k) + ib * (1 + k);
      const vt = relative(a, b, p, tx, ty);
      const limit = p.friction * p.normal;
      let tangent = p.tangent - vt / kt;
      tangent = tangent < -limit ? -limit : tangent > limit ? limit : tangent;
      const dt = tangent - p.tangent;
      p.tangent = tangent;
      push(a, b, ia, ib, tx * dt, ty * dt);
      a.w -= (dt * ia * k) / a.r;
      if (b) b.w -= (dt * ib * k) / b.r;
    }
  }
  // Separate what still overlaps, by inverse mass, measuring the overlap
  // again on each pass (pushing one ball out can push it into another).
  for (let pass = 0; pass < settings.iterations; pass++) {
    for (const p of pending) {
      const { a, b } = p;
      const ia = moving(a);
      const ib = moving(b);
      const kn = ia + ib;
      if (kn === 0) continue;
      const apart = b
        ? (b.x - a.x) * p.nx + (b.y - a.y) * p.ny - b.r
        : (p.cx - a.x) * p.nx + (p.cy - a.y) * p.ny - p.wallR;
      const excess = a.r - apart - SLOP * a.r;
      if (excess <= 0) continue;
      const move = (excess * SEPARATE) / kn;
      a.x -= p.nx * move * ia;
      a.y -= p.ny * move * ia;
      if (b) {
        b.x += p.nx * move * ib;
        b.y += p.ny * move * ib;
      }
    }
  }
  for (const p of pending) {
    if (p.normal > 0) {
      const key = p.j >= 0 ? p.i * 65536 + p.j : p.i * 65536 + 32768 + p.wall;
      const known = contacts.get(key);
      if (known) known.impulse = Math.max(known.impulse, p.normal);
      else {
        const wall = p.wall >= 0 ? world.walls[p.wall] : undefined;
        contacts.set(key, {
          a: p.i,
          b: p.j,
          wall: p.wall,
          tag: wall ? wall.tag : -1,
          impulse: p.normal,
        });
      }
    }
  }
}

/** Overlap left alone (as a fraction of the radius), so resting contacts don't jitter. */
const SLOP = 0.005;
/** The share of the remaining overlap removed each substep. */
const SEPARATE = 0.8;

// The other body's contact point moving relative to ball a's, along (ux, uy).
function relative(a: Ball, b: Ball | null, p: Pending, ux: number, uy: number): number {
  // A point at offset r·n on a ball turning at w moves at w × (r·n) = w·r·(−ny, nx).
  const pax = a.vx - a.w * a.r * p.ny;
  const pay = a.vy + a.w * a.r * p.nx;
  const pbx = b ? b.vx + b.w * b.r * p.ny : 0;
  const pby = b ? b.vy - b.w * b.r * p.nx : 0;
  return (pbx - pax) * ux + (pby - pay) * uy;
}

// A resting ball stays put until woken, as if it couldn't move.
function moving(ball: Ball | null): number {
  return ball && !ball.sleeping ? ball.invMass : 0;
}

// An impulse (jx, jy) on b and its opposite on a, with their inverse masses.
function push(a: Ball, b: Ball | null, ia: number, ib: number, jx: number, jy: number): void {
  a.vx -= jx * ia;
  a.vy -= jy * ia;
  if (b) {
    b.vx += jx * ib;
    b.vy += jy * ib;
  }
}

/** Where a moving circle first touches something. */
export interface CastHit {
  /** How far it travels before touching. */
  distance: number;
  /** The ball it touches, or −1. */
  ball: number;
  /** The wall it touches, or −1. */
  wall: number;
  /** The surface's normal at the touch, pointing back at the moving circle. */
  nx: number;
  ny: number;
}

/**
 * Sends a circle of `radius` from (x, y) along the unit direction (dx, dy)
 * through the world as it stands, up to `maxDistance`: what it touches
 * first, or null. For aiming lines and bots' shot planning. `skip` is a ball
 * to pass through (the one being shot).
 */
export function castCircle(
  world: PhysicsWorld,
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
  maxDistance: number,
  skip = -1,
  layers = 0xffff,
): CastHit | null {
  let best: CastHit | null = null;
  const consider = (distance: number, ball: number, wall: number, nx: number, ny: number) => {
    if (distance >= 0 && distance <= maxDistance && (!best || distance < best.distance))
      best = { distance, ball, wall, nx, ny };
  };
  const circle = (cx: number, cy: number, reach: number, ball: number, wall: number) => {
    const t = rayCircle(x, y, dx, dy, cx, cy, reach);
    if (t === null) return;
    const hx = x + dx * t - cx;
    const hy = y + dy * t - cy;
    consider(t, ball, wall, hx / reach, hy / reach);
  };
  world.balls.forEach((ball, index) => {
    if (index !== skip && ball.active && (ball.layers & layers) !== 0)
      circle(ball.x, ball.y, radius + ball.r, index, -1);
  });
  world.walls.forEach((wall, index) => {
    if ((wall.layers & layers) === 0) return;
    const reach = radius + wall.r;
    if (wall.kind === "circle") {
      circle(wall.x, wall.y, reach, -1, index);
      return;
    }
    circle(wall.ax, wall.ay, reach, -1, index);
    circle(wall.bx, wall.by, reach, -1, index);
    const ex = wall.bx - wall.ax;
    const ey = wall.by - wall.ay;
    const len = speedOf(ex, ey);
    if (len === 0) return;
    const ux = ex / len;
    const uy = ey / len;
    // The segment's normal, and which side the circle starts on.
    const mx = -uy;
    const my = ux;
    const s0 = (x - wall.ax) * mx + (y - wall.ay) * my;
    const ds = dx * mx + dy * my;
    const side = s0 >= 0 ? 1 : -1;
    if (ds * side >= 0) return;
    const t = (side * reach - s0) / ds;
    const along = (x + dx * t - wall.ax) * ux + (y + dy * t - wall.ay) * uy;
    if (along >= 0 && along <= len) consider(t, -1, index, mx * side, my * side);
  });
  return best;
}

// The first t ≥ 0 at which (x, y) + t·(dx, dy) is `reach` from (cx, cy), or null.
function rayCircle(
  x: number,
  y: number,
  dx: number,
  dy: number,
  cx: number,
  cy: number,
  reach: number,
): number | null {
  const mx = x - cx;
  const my = y - cy;
  const b = mx * dx + my * dy;
  const c = mx * mx + my * my - reach * reach;
  if (c > 0 && b > 0) return null;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t < 0 ? 0 : t;
}

function speedOf(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

function abs(x: number): number {
  return x < 0 ? -x : x;
}
