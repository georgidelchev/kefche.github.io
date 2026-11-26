// Cell Clash bots (SPEC §9.5: steering with reaction delays and imperfect aim
// per difficulty). Each runs from the nearest cell that could swallow it,
// chases a cell it could swallow, or heads for the richest specks nearby.
// Better bots see further, react sooner, aim truer and are braver; the hard
// ones split to catch prey just out of reach.
import { detAtan2, wrapAngle, type ArenaBot, type ArenaBots, type Rng } from "@kefche/game-sdk";

import {
  ARENA_RADIUS,
  EAT_RATIO,
  SPLIT_MIN_MASS,
  TICKS_PER_SECOND,
  cellRadius,
  type Cell,
  type Player,
  type World,
} from "./world";

import type { Input } from "./rules";

interface Style {
  thinkEvery: number;
  /** How far it looks for specks and prey, and how near a threat must be to run. */
  sight: number;
  fear: number;
  /** Radians of error in its aim. */
  wobble: number;
  /** Whether it hunts other players' cells at all, and how near prey must be to split onto it (0: never). */
  hunts: boolean;
  lunge: number;
}

const STYLES = {
  easy: { thinkEvery: 15, sight: 350, fear: 80, wobble: 0.8, hunts: false, lunge: 0 },
  medium: { thinkEvery: 6, sight: 600, fear: 260, wobble: 0.25, hunts: true, lunge: 110 },
  hard: { thinkEvery: 3, sight: 850, fear: 420, wobble: 0.08, hunts: true, lunge: 180 },
} satisfies Record<string, Style>;

/** Ticks a player just in (or back) is left alone by hunting bots. */
const FRESH_TICKS = 6 * TICKS_PER_SECOND;

/** The player's biggest cell, which it steers by. */
const lead = (me: Player): Cell | undefined =>
  me.cells.reduce<Cell | undefined>((a, c) => (!a || c.mass > a.mass ? c : a), undefined);

function bot(style: Style): ArenaBot<World, Input> {
  return {
    thinkEvery: style.thinkEvery,
    steer(world, id, { rng }: { rng: Rng }) {
      const me = world.players.get(id);
      const idle = { heading: me?.heading ?? 0, split: me?.splits ?? 0 };
      const cell = me?.alive ? lead(me) : undefined;
      if (!me || !cell) return idle;
      const small = me.cells.reduce((m, c) => Math.min(m, c.mass), Infinity);
      const r = cellRadius(cell.mass);
      // Others' cells near: the nearest threat, and the best prey.
      let threat: { x: number; y: number; d: number } | null = null;
      let prey: { x: number; y: number; d: number; mass: number } | null = null;
      // Whether anything near could swallow half of its biggest cell (then it doesn't split).
      let risky = false;
      for (const other of world.players.values()) {
        if (!other.alive || other.id === id) continue;
        // A player just in (back) gets a few seconds before bots hunt them.
        const fresh = world.tick - other.bornTick < FRESH_TICKS;
        for (const c of other.cells) {
          const dx = c.x - cell.x;
          const dy = c.y - cell.y;
          const d = Math.sqrt(dx * dx + dy * dy) - cellRadius(c.mass) - r;
          if (d < 500 && c.mass >= (cell.mass / 2) * EAT_RATIO) risky = true;
          if (c.mass >= small * EAT_RATIO && d < style.fear && (!threat || d < threat.d)) {
            threat = { x: c.x, y: c.y, d };
          }
          if (
            style.hunts &&
            !fresh &&
            cell.mass >= c.mass * EAT_RATIO &&
            d < style.sight * 0.6 &&
            (!prey || c.mass / (d + 50) > prey.mass / (prey.d + 50))
          ) {
            prey = { x: c.x, y: c.y, d, mass: c.mass };
          }
        }
      }
      let heading: number;
      let split = me.splits;
      if (threat) {
        // Away from it, bending towards the middle near the edge.
        heading = detAtan2(cell.y - threat.y, cell.x - threat.x);
        const out = Math.sqrt(cell.x * cell.x + cell.y * cell.y);
        if (out > ARENA_RADIUS * 0.8) {
          heading = wrapAngle(
            heading + (wrapAngle(detAtan2(-cell.y, -cell.x) - heading) > 0 ? 0.6 : -0.6),
          );
        }
      } else if (prey) {
        heading = detAtan2(prey.y - cell.y, prey.x - cell.x);
        // Split onto prey that half of this cell could still swallow, a little out of reach.
        if (
          style.lunge > 0 &&
          !risky &&
          me.cells.length <= 2 &&
          cell.mass >= SPLIT_MIN_MASS &&
          cell.mass / 2 >= prey.mass * EAT_RATIO &&
          prey.d < style.lunge + r
        ) {
          split = (me.splits + 1) & 255;
        }
      } else {
        // The speck worth most for the way there.
        let best = -1;
        heading = me.heading;
        world.speckGrid.forEach(cell.x, cell.y, style.sight, (sid, x, y, d2) => {
          const speck = world.specks.get(sid);
          if (!speck) return;
          const worth = speck.value / (Math.sqrt(d2) + 40);
          if (worth > best) {
            best = worth;
            heading = detAtan2(y - cell.y, x - cell.x);
          }
        });
        if (best < 0) heading = wrapAngle(detAtan2(-cell.y, -cell.x) + 0.6);
      }
      heading = wrapAngle(heading + (rng.next() - 0.5) * style.wobble);
      return { heading, split };
    },
  };
}

export const bots: ArenaBots<World, Input> = {
  easy: bot(STYLES.easy),
  medium: bot(STYLES.medium),
  hard: bot(STYLES.hard),
};
