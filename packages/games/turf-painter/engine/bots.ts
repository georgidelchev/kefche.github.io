// Turf Painter bots (SPEC §9.5: reaction delays and imperfect judgement per
// difficulty). A bot paints loops: out from its ground in a straight line,
// then back home the shortest way that doesn't cross its own trail, longer
// loops the better it is. Better bots also head home early when a rival's
// head comes near their trail, and cut across rivals' trails within reach.
import type { ArenaBot, ArenaBots, Rng } from "@kefche/game-sdk";

import { DX, DY, GRID, at, opposite, type Direction, type Player, type World } from "./world";

import type { Input } from "./rules";

interface Style {
  thinkEvery: number;
  /** How long a trail it paints before heading home. */
  reach: number;
  /** Whether it heads home when a rival's head is near its trail. */
  wary: boolean;
  /** How near a rival's trail must be for it to go for it (0: never). */
  hunt: number;
  /** The chance of a careless turn each time it thinks. */
  slip: number;
  /** Whether it sprints to cut a trail, and to get home when in danger. */
  sprints: "never" | "hunting" | "always";
}

const STYLES = {
  easy: { thinkEvery: 6, reach: 10, wary: false, hunt: 0, slip: 0.08, sprints: "never" },
  medium: { thinkEvery: 3, reach: 16, wary: true, hunt: 3, slip: 0.02, sprints: "hunting" },
  hard: { thinkEvery: 3, reach: 24, wary: true, hunt: 6, slip: 0, sprints: "always" },
} satisfies Record<string, Style>;

const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3];

/** Whether moving `dir` from the head is safe: on the grid and not onto its own trail. */
function safe(world: World, me: Player, dir: Direction): boolean {
  const x = me.x + DX[dir];
  const y = me.y + DY[dir];
  if (x < 0 || y < 0 || x >= GRID || y >= GRID) return false;
  if (me.trail.length > 0 && dir === opposite(me.dir)) return false;
  return world.trails[at(x, y)] !== me.id;
}

/** The safe direction that brings the head nearest (tx, ty), turning as little as it can on ties. */
function toward(world: World, me: Player, tx: number, ty: number): Direction {
  let best = me.dir;
  let score = Infinity;
  for (const dir of [me.dir, ...DIRECTIONS.filter((d) => d !== me.dir)]) {
    if (!safe(world, me, dir)) continue;
    const d = Math.abs(me.x + DX[dir] - tx) + Math.abs(me.y + DY[dir] - ty);
    if (d < score) {
      score = d;
      best = dir;
    }
  }
  return best;
}

function bot(style: Style): ArenaBot<World, Input> {
  return {
    thinkEvery: style.thinkEvery,
    steer(world, id, { rng }: { rng: Rng }) {
      const me = world.players.get(id);
      if (!me?.alive) return { dir: 0, sprint: false };
      // The nearest square of its own ground.
      let hx = me.x;
      let hy = me.y;
      let home = Infinity;
      for (let c = 0; c < GRID * GRID; c++) {
        if (world.ground[c] !== id) continue;
        const d = Math.abs((c % GRID) - me.x) + Math.abs(Math.floor(c / GRID) - me.y);
        if (d < home) {
          home = d;
          hx = c % GRID;
          hy = Math.floor(c / GRID);
        }
      }
      // A rival's trail to cut, near and closer to it than its painter's ground is.
      if (style.hunt > 0) {
        for (const other of world.players.values()) {
          if (!other.alive || other.id === id || other.trail.length < 3) continue;
          for (const c of other.trail) {
            const x = c % GRID;
            const y = Math.floor(c / GRID);
            if (Math.abs(x - me.x) + Math.abs(y - me.y) <= style.hunt) {
              return { dir: toward(world, me, x, y), sprint: style.sprints !== "never" };
            }
          }
        }
      }
      let danger = false;
      if (style.wary && me.trail.length > 0) {
        for (const other of world.players.values()) {
          if (!other.alive || other.id === id) continue;
          if (Math.abs(other.x - me.x) + Math.abs(other.y - me.y) <= home + 4) danger = true;
        }
      }
      if (me.trail.length > 0 && (danger || me.trail.length >= (style.reach * 2) / 3)) {
        return { dir: toward(world, me, hx, hy), sprint: danger && style.sprints === "always" };
      }
      // A loop like a box: out a third of its reach, then a quarter turn
      // (the same way every loop), then home.
      if (me.trail.length >= style.reach / 3) {
        const a = me.trail[0] ?? 0;
        const b = me.trail[1] ?? a;
        const out = DIRECTIONS.find((d) => b - a === DX[d] + DY[d] * GRID) ?? me.dir;
        const side = ((out + 1) % 4) as Direction;
        if (safe(world, me, side)) return { dir: side, sprint: false };
      }
      // Out, or about to go out: straight on while it's safe, now and then turning.
      let dir = me.dir;
      if (
        !safe(world, me, dir) ||
        rng.next() < style.slip ||
        (me.trail.length === 0 && rng.next() < 0.15)
      ) {
        const turns = DIRECTIONS.filter((d) => d !== opposite(me.dir) && safe(world, me, d));
        dir = turns[Math.floor(rng.next() * turns.length)] ?? me.dir;
      }
      // Not so near the edge that the way home is blocked.
      const ahead = 4;
      const x = me.x + DX[dir] * ahead;
      const y = me.y + DY[dir] * ahead;
      if (x < 1 || y < 1 || x > GRID - 2 || y > GRID - 2)
        dir = toward(world, me, GRID / 2, GRID / 2);
      return { dir, sprint: false };
    },
  };
}

export const bots: ArenaBots<World, Input> = {
  easy: bot(STYLES.easy),
  medium: bot(STYLES.medium),
  hard: bot(STYLES.hard),
};
