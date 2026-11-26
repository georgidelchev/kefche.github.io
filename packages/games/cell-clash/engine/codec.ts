// Cell Clash on the wire. Cells move every snapshot, so each goes whole, but
// small: its id as a gap from the one before, its owner, where it is and its
// mass. Specks don't move: only those coming into or leaving view. Names go
// once, while the reader doesn't have them.
import {
  ByteReader,
  ByteWriter,
  angleToByte,
  byteToAngle,
  type InputCodec,
  type SnapshotCodec,
} from "@kefche/game-sdk";

import { POSITION_SCALE } from "./world";

import type { Input, Snapshot, SnapshotCell, SnapshotName, SnapshotSpeck } from "./rules";

const Q = POSITION_SCALE;

function mentioned(s: Pick<Snapshot, "cells" | "board" | "feed">): Set<number> {
  return new Set([
    ...s.cells.map((c) => c.owner),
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

export const snapshotCodec: SnapshotCodec<Snapshot> = {
  encode(s, previous) {
    const w = new ByteWriter(512);
    const { self } = s;
    w.u8(self.alive ? 1 : 0)
      .varint(self.mass)
      .varint(self.best)
      .varint(self.kills);
    w.varint(self.rank)
      .varint(self.of)
      .varint(self.by)
      .i16(self.x * Q)
      .i16(self.y * Q);

    w.varint(s.cells.length);
    let lastId = 0;
    for (const cell of s.cells) {
      w.varint(cell.id - lastId);
      lastId = cell.id;
      w.varint(cell.owner)
        .i16(cell.x * Q)
        .i16(cell.y * Q)
        .varint(cell.mass);
    }

    const had = new Set(previous?.specks.map((o) => o.id) ?? []);
    const has = new Set(s.specks.map((o) => o.id));
    writeIds(
      w,
      [...had].filter((id) => !has.has(id)).sort((a, b) => a - b),
    );
    const added = s.specks.filter((o) => !had.has(o.id));
    writeIds(
      w,
      added.map((o) => o.id),
    );
    for (const speck of added)
      w.i16(speck.x * Q)
        .i16(speck.y * Q)
        .u8(speck.value)
        .u8(speck.hue);

    w.u8(s.board.length);
    for (const b of s.board) w.varint(b.id).varint(b.mass);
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
      mass: r.varint(),
      best: r.varint(),
      kills: r.varint(),
      rank: r.varint(),
      of: r.varint(),
      by: r.varint(),
      x: r.i16() / Q,
      y: r.i16() / Q,
    };

    const cells: SnapshotCell[] = [];
    let lastId = 0;
    for (let n = r.varint(); n > 0; n--) {
      const id = (lastId += r.varint());
      cells.push({ id, owner: r.varint(), x: r.i16() / Q, y: r.i16() / Q, mass: r.varint() });
    }

    const gone = new Set(readIds(r));
    const specks: SnapshotSpeck[] = (previous?.specks ?? []).filter((o) => !gone.has(o.id));
    for (const id of readIds(r))
      specks.push({ id, x: r.i16() / Q, y: r.i16() / Q, value: r.u8(), hue: r.u8() });
    specks.sort((a, b) => a.id - b.id);

    const board = Array.from({ length: r.u8() }, () => ({ id: r.varint(), mass: r.varint() }));
    const feed = Array.from({ length: r.varint() }, () => ({ victim: r.varint(), by: r.varint() }));

    const dropped = new Set(readIds(r));
    const known = new Map(previous?.names.map((n) => [n.id, n]) ?? []);
    for (const id of readIds(r)) {
      const bot = r.u8() === 1;
      const look = r.u8();
      known.set(id, { id, name: r.string(), look, bot });
    }
    const names: SnapshotName[] = [...mentioned({ cells, board, feed })]
      .filter((id) => !dropped.has(id))
      .map((id) => known.get(id))
      .filter((n): n is SnapshotName => n !== undefined)
      .sort((a, b) => a.id - b.id);
    if (!r.done) throw new RangeError("bytes left over after a snapshot");
    return { self, cells, specks, board, feed, names };
  },
};

/** Two bytes: the heading, and the split count. */
export const inputCodec: InputCodec<Input> = {
  encode: (input) => new Uint8Array([angleToByte(input.heading), input.split & 255]),
  decode(bytes) {
    if (bytes.length !== 2) return null;
    return { heading: byteToAngle(bytes[0] ?? 0), split: bytes[1] ?? 0 };
  },
};
