// Kart Race's tracks, kefche's own: each a loop of control points in the
// 100 × 100 field, smoothed into a closed Catmull-Rom curve and cut into
// points an even step apart along it (only + − × ÷ and square roots, so
// every browser and the server build the same points). The start line is
// at point 0, in the middle of a straight, and the race runs towards
// point 1.

export const TRACK_IDS = ["ring", "hook", "snake"] as const;
export type TrackId = (typeof TRACK_IDS)[number];

/** Half the road's width. */
export const HALF_WIDTH = 6;
/** Units between the track's points along its middle. */
const STEP = 1.5;

const CONTROL: Record<TrackId, readonly (readonly [number, number])[]> = {
  // An oval with one flatter side: long bends, room to pass.
  ring: [
    [50, 14],
    [72, 15],
    [87, 28],
    [88, 52],
    [80, 76],
    [58, 86],
    [34, 85],
    [16, 74],
    [12, 50],
    [16, 26],
    [30, 15],
  ],
  // A bean: a long straight at the top, a tight hook inwards at the right.
  hook: [
    [50, 13],
    [72, 13],
    [87, 22],
    [88, 40],
    [76, 52],
    [58, 50],
    [48, 58],
    [52, 74],
    [44, 87],
    [22, 86],
    [12, 66],
    [12, 36],
    [22, 17],
  ],
  // Switchbacks: across the top, back along the middle, across the bottom,
  // and up the left side home.
  snake: [
    [50, 11],
    [74, 11],
    [87, 19],
    [84, 32],
    [68, 37],
    [46, 38],
    [36, 46],
    [42, 57],
    [62, 60],
    [83, 64],
    [88, 79],
    [76, 89],
    [50, 89],
    [24, 88],
    [12, 76],
    [11, 50],
    [12, 24],
    [24, 12],
  ],
};

export interface Track {
  id: TrackId;
  /** Points along the middle of the road, STEP apart, [x, y]. */
  points: readonly (readonly [number, number])[];
  /** The direction of travel at each point (a unit vector). */
  tangents: readonly (readonly [number, number])[];
  /** Where the item boxes stand. */
  boxes: readonly (readonly [number, number])[];
}

function build(id: TrackId): Track {
  const control = CONTROL[id];
  const n = control.length;
  const at = (i: number) => control[((i % n) + n) % n] ?? [50, 50];
  // The curve, finely: 24 points between each pair of control points.
  const fine: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i - 1);
    const [x1, y1] = at(i);
    const [x2, y2] = at(i + 1);
    const [x3, y3] = at(i + 2);
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      fine.push([c(x0, x1, x2, x3), c(y0, y1, y2, y3)]);
    }
  }
  // Even steps along it.
  const lengths = [0];
  for (let i = 1; i <= fine.length; i++) {
    const [ax, ay] = fine[i - 1] ?? [0, 0];
    const [bx, by] = fine[i % fine.length] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)));
  }
  const total = lengths[fine.length] ?? 0;
  const count = Math.round(total / STEP);
  const points: [number, number][] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = (i * total) / count;
    while ((lengths[j + 1] ?? total) < s) j++;
    const a = fine[j] ?? [0, 0];
    const b = fine[(j + 1) % fine.length] ?? [0, 0];
    const span = (lengths[j + 1] ?? total) - (lengths[j] ?? 0) || 1;
    const u = (s - (lengths[j] ?? 0)) / span;
    points.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  const tangents = points.map((_, i) => {
    const [ax, ay] = points[(i - 1 + count) % count] ?? [0, 0];
    const [bx, by] = points[(i + 1) % count] ?? [0, 0];
    const l = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) || 1;
    return [(bx - ax) / l, (by - ay) / l] as const;
  });
  // Two rows of three boxes across the road, a third and two thirds of the way round.
  const boxes = [Math.round(count / 3), Math.round((2 * count) / 3)].flatMap((i) => {
    const [x, y] = points[i] ?? [50, 50];
    const [tx, ty] = tangents[i] ?? [1, 0];
    return [-3.5, 0, 3.5].map((side) => [x - ty * side, y + tx * side] as const);
  });
  return { id, points, tangents, boxes };
}

export const TRACKS: Readonly<Record<TrackId, Track>> = {
  ring: build("ring"),
  hook: build("hook"),
  snake: build("snake"),
};
