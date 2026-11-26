// What to draw this frame, from the snapshots (no PixiJS here, so it's
// testable). Every cell is drawn between the two snapshots around 100 ms
// ago, followed by its id; a cell new to the later one (just split off)
// grows out of its player's nearest cell. Positions here are world units
// (the wire carries them to a quarter unit).

import { lerp, type Bracket } from "@kefche/game-sdk/browser";

import {
  START_MASS,
  cellRadius,
  viewRadius,
  type Snapshot,
  type SnapshotCell,
  type SnapshotSpeck,
} from "../engine";

export interface FrameCell {
  id: number;
  owner: number;
  name: string;
  look: number;
  self: boolean;
  x: number;
  y: number;
  radius: number;
}

export interface Frame {
  /** The camera's centre. */
  x: number;
  y: number;
  /** The player's mass (for the zoom), or the start mass while out of play. */
  mass: number;
  /** Smallest first, so bigger cells are drawn over them. */
  cells: FrameCell[];
  /** As sent. */
  specks: SnapshotSpeck[];
}

/**
 * The frame: everyone from `bracket` (100 ms back); the camera on the
 * player's own cells there, or where the latest snapshot centres the view.
 */
export function buildFrame(bracket: Bracket<Snapshot>, latest: Snapshot, self: number): Frame {
  const { from, to, alpha } = bracket;
  const names = new Map<number, { name: string; look: number }>();
  for (const n of [...from.names, ...to.names, ...latest.names]) names.set(n.id, n);
  const before = new Map(from.cells.map((c) => [c.id, c]));
  const cells: FrameCell[] = [];
  let mine = 0;
  let mx = 0;
  let my = 0;
  for (const c of to.cells) {
    let f: SnapshotCell | undefined = before.get(c.id);
    if (!f) {
      // Just split off: out of the player's nearest cell in the older snapshot.
      let best = Infinity;
      for (const o of from.cells) {
        if (o.owner !== c.owner) continue;
        const d = (o.x - c.x) ** 2 + (o.y - c.y) ** 2;
        if (d < best) {
          best = d;
          f = { ...o, mass: c.mass };
        }
      }
    }
    const x = f ? lerp(f.x, c.x, alpha) : c.x;
    const y = f ? lerp(f.y, c.y, alpha) : c.y;
    const mass = f ? lerp(f.mass, c.mass, alpha) : c.mass;
    const known = names.get(c.owner);
    cells.push({
      id: c.id,
      owner: c.owner,
      name: known?.name ?? "",
      look: known?.look ?? 0,
      self: c.owner === self,
      x,
      y,
      radius: cellRadius(mass),
    });
    if (c.owner === self) {
      mine += mass;
      mx += x * mass;
      my += y * mass;
    }
  }
  cells.sort((a, b) => a.radius - b.radius || a.id - b.id);
  const alive = latest.self.alive && mine > 0;
  return {
    x: alive ? mx / mine : latest.self.x,
    y: alive ? my / mine : latest.self.y,
    mass: alive ? latest.self.mass : START_MASS,
    cells,
    specks: to.specks,
  };
}

/**
 * World units to CSS px: a player's surroundings fill the screen's shorter
 * side, widening as they grow, but never showing past what the arena sends.
 */
export function cameraZoom(width: number, height: number, mass: number): number {
  const shown = 260 + 2.4 * cellRadius(mass);
  const zoom = Math.min(width, height) / 2 / shown;
  return Math.max(zoom, Math.hypot(width, height) / 2 / viewRadius(mass));
}
