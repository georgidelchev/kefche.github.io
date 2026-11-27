// What to draw this frame, from the snapshots (no PixiJS here, so it's
// testable). Heads are drawn between the two snapshots around 100 ms ago,
// followed by their ids, so they glide from square to square; the ground
// and trails are whichever of the two the heads are nearer, so a trail
// never runs ahead of its head. Units here are squares.

import { lerp, type Bracket } from "@kefche/game-sdk/browser";

import { VIEW_HALF, VIEW_SIZE, type Direction, type Snapshot } from "../engine";

export interface FrameHead {
  id: number;
  name: string;
  look: number;
  self: boolean;
  /** The head's centre, in squares. */
  x: number;
  y: number;
  dir: Direction;
}

export interface FrameTrail {
  look: number;
  /** Squares, as x, y pairs. */
  cells: number[];
}

export interface FrameRun {
  look: number;
  self: boolean;
  x: number;
  y: number;
  length: number;
}

export interface Frame {
  /** The camera's centre, in squares. */
  x: number;
  y: number;
  ground: FrameRun[];
  trails: FrameTrail[];
  heads: FrameHead[];
}

export function buildFrame(bracket: Bracket<Snapshot>, latest: Snapshot, self: number): Frame {
  const { from, to, alpha } = bracket;
  const names = new Map<number, { name: string; look: number }>();
  for (const n of [...from.names, ...to.names, ...latest.names]) names.set(n.id, n);
  const lookOf = (id: number) => names.get(id)?.look ?? 0;
  const near = alpha < 0.5 ? from : to;
  const ground: FrameRun[] = [];
  near.rows.forEach((runs, row) => {
    let x = near.x0;
    for (let i = 0; i < runs.length; i += 2) {
      const owner = runs[i] ?? 0;
      const length = runs[i + 1] ?? 0;
      if (owner !== 0) {
        ground.push({ look: lookOf(owner), self: owner === self, x, y: near.y0 + row, length });
      }
      x += length;
    }
  });
  const trails = near.trails.map((t) => ({
    look: lookOf(t.id),
    cells: t.cells.flatMap((c) => [near.x0 + (c % VIEW_SIZE), near.y0 + Math.floor(c / VIEW_SIZE)]),
  }));
  const before = new Map(from.heads.map((h) => [h.id, h]));
  const heads: FrameHead[] = to.heads.map((h) => {
    const f = before.get(h.id);
    // One square apart at most between snapshots; further is a new life.
    const glide = f && Math.abs(f.x - h.x) + Math.abs(f.y - h.y) <= 2;
    return {
      id: h.id,
      name: names.get(h.id)?.name ?? "",
      look: lookOf(h.id),
      self: h.id === self,
      x: (glide ? lerp(f.x, h.x, alpha) : h.x) + 0.5,
      y: (glide ? lerp(f.y, h.y, alpha) : h.y) + 0.5,
      dir: h.dir,
    };
  });
  const mine = heads.find((h) => h.self);
  return {
    x: mine ? mine.x : latest.self.x + 0.5,
    y: mine ? mine.y : latest.self.y + 0.5,
    ground,
    trails,
    heads,
  };
}

/**
 * Squares to CSS px: about 18 squares each way on the screen's shorter
 * side, but never showing past what the arena sends (VIEW_HALF each way).
 */
export const cameraZoom = (width: number, height: number): number =>
  Math.max(8, Math.min(width, height) / 2 / 18, Math.max(width, height) / 2 / VIEW_HALF);
