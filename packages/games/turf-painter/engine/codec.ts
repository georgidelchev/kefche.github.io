// Turf Painter on the wire. The view is a square of rows round the player,
// its corner snapped to blocks so it moves seldom; each row goes as runs of
// owners, and a row the reader already has (same corner, same runs) as one
// byte. Trails and heads in view go whole (they're short); names once.
import { ByteReader, ByteWriter, type InputCodec, type SnapshotCodec } from "@kefche/game-sdk";

import { VIEW_SIZE, type Direction } from "./world";

import type { Input, Snapshot, SnapshotHead, SnapshotName, SnapshotTrail } from "./rules";

function mentioned(s: Pick<Snapshot, "rows" | "trails" | "heads" | "board" | "feed">): Set<number> {
  return new Set([
    ...s.rows.flatMap((runs) => runs.filter((_, i) => i % 2 === 0 && runs[i] !== 0)),
    ...s.trails.map((t) => t.id),
    ...s.heads.map((h) => h.id),
    ...s.board.map((b) => b.id),
    ...s.feed.flatMap((f) => (f.by ? [f.victim, f.by] : [f.victim])),
  ]);
}

/** Sorted ids as gaps from the one before. */
function writeIds(w: ByteWriter, ids: readonly number[]): void {
  w.varint(ids.length);
  let last = 0;
  for (const id of ids) {
    w.varint(id - last);
    last = id;
  }
}

function readIds(r: ByteReader): number[] {
  const ids: number[] = [];
  let last = 0;
  for (let n = r.varint(); n > 0; n--) {
    last += r.varint();
    ids.push(last);
  }
  return ids;
}

const sameRuns = (a: readonly number[] | undefined, b: readonly number[]) =>
  a?.length === b.length && a.every((v, i) => v === b[i]);

export const snapshotCodec: SnapshotCodec<Snapshot> = {
  encode(s, previous) {
    const w = new ByteWriter(512);
    const { self } = s;
    w.u8(self.alive ? 1 : 0)
      .varint(self.land)
      .varint(self.best)
      .varint(self.kills);
    w.varint(self.rank).varint(self.of).varint(self.by).u8(self.charge).u8(self.x).u8(self.y);

    w.u8(s.x0).u8(s.y0);
    const kept = previous?.x0 === s.x0 && previous.y0 === s.y0 ? previous.rows : null;
    s.rows.forEach((runs, y) => {
      if (kept && sameRuns(kept[y], runs)) {
        w.u8(0);
        return;
      }
      w.u8(1).varint(runs.length / 2);
      for (let i = 0; i < runs.length; i += 2) w.varint(runs[i] ?? 0).varint(runs[i + 1] ?? 0);
    });

    w.varint(s.trails.length);
    for (const t of s.trails) {
      w.varint(t.id).varint(t.cells.length);
      for (const c of t.cells) w.varint(c);
    }
    w.varint(s.heads.length);
    for (const h of s.heads)
      w.varint(h.id)
        .u8(h.x)
        .u8(h.y)
        .u8(h.dir | (h.sprinting ? 4 : 0));

    w.u8(s.board.length);
    for (const b of s.board) w.varint(b.id).varint(b.land);
    w.varint(s.feed.length);
    for (const f of s.feed) w.varint(f.victim).varint(f.by);

    // Names: new ones, and those the reader still has for players that are gone.
    const known = new Map(previous?.names.map((n) => [n.id, n]) ?? []);
    const named = new Set(s.names.map((n) => n.id));
    writeIds(
      w,
      [...mentioned(s)].filter((id) => known.has(id) && !named.has(id)).sort((a, b) => a - b),
    );
    const fresh = s.names.filter((n) => !known.has(n.id));
    writeIds(
      w,
      fresh.map((n) => n.id),
    );
    for (const n of fresh)
      w.u8(n.bot ? 1 : 0)
        .u8(n.look)
        .string(n.name);
    return w.finish();
  },

  decode(bytes, previous) {
    const r = new ByteReader(bytes);
    const self = {
      alive: r.u8() === 1,
      land: r.varint(),
      best: r.varint(),
      kills: r.varint(),
      rank: r.varint(),
      of: r.varint(),
      by: r.varint(),
      charge: r.u8(),
      x: r.u8(),
      y: r.u8(),
    };
    const x0 = r.u8();
    const y0 = r.u8();
    const kept = previous?.x0 === x0 && previous.y0 === y0 ? previous.rows : null;
    const rows: number[][] = [];
    for (let y = 0; y < VIEW_SIZE; y++) {
      if (r.u8() === 0) {
        const row = kept?.[y];
        if (!row) throw new RangeError(`row ${String(y)} kept but not had`);
        rows.push(row);
        continue;
      }
      const runs: number[] = [];
      for (let n = r.varint(); n > 0; n--) runs.push(r.varint(), r.varint());
      rows.push(runs);
    }
    const trails: SnapshotTrail[] = Array.from({ length: r.varint() }, () => {
      const id = r.varint();
      return { id, cells: Array.from({ length: r.varint() }, () => r.varint()) };
    });
    const heads: SnapshotHead[] = Array.from({ length: r.varint() }, () => {
      const id = r.varint();
      const x = r.u8();
      const y = r.u8();
      const d = r.u8();
      return { id, x, y, dir: (d & 3) as Direction, sprinting: (d & 4) !== 0 };
    });
    const board = Array.from({ length: r.u8() }, () => ({ id: r.varint(), land: r.varint() }));
    const feed = Array.from({ length: r.varint() }, () => ({ victim: r.varint(), by: r.varint() }));

    const dropped = new Set(readIds(r));
    const known = new Map(previous?.names.map((n) => [n.id, n]) ?? []);
    for (const id of readIds(r)) {
      const bot = r.u8() === 1;
      const look = r.u8();
      known.set(id, { id, name: r.string(), look, bot });
    }
    const names: SnapshotName[] = [...mentioned({ rows, trails, heads, board, feed })]
      .filter((id) => !dropped.has(id))
      .map((id) => known.get(id))
      .filter((n): n is SnapshotName => n !== undefined)
      .sort((a, b) => a.id - b.id);
    if (!r.done) throw new RangeError("bytes left over after a snapshot");
    return { self, x0, y0, rows, trails, heads, board, feed, names };
  },
};

/** One byte: the direction asked for, and 4 for sprinting. */
export const inputCodec: InputCodec<Input> = {
  encode: (input) => new Uint8Array([input.dir | (input.sprint ? 4 : 0)]),
  decode(bytes) {
    const b = bytes[0] ?? 8;
    if (bytes.length !== 1 || b > 7) return null;
    return { dir: (b & 3) as Direction, sprint: (b & 4) !== 0 };
  },
};
