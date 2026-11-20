// Mini Golf's 18 holes: kefche's own course. Metres, x to the right and y
// down the page; each hole is a closed border with its tee and cup, and
// what's in the way: posts, bumpers (which kick the ball back harder),
// inner walls, slopes (a steady push while the ball rolls over them), sand
// (which slows it hard) and water (back to where the putt started, and a
// stroke more). Pars were set from how the medium bot plays each hole.

export type Point = readonly [number, number];
export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Hole {
  /** The border, a closed loop of points. */
  border: readonly Point[];
  tee: Point;
  cup: Point;
  par: number;
  /** Posts and bumpers: circles (x, y, r). */
  posts?: readonly (readonly [number, number, number])[];
  bumpers?: readonly (readonly [number, number, number])[];
  /** Inner walls: segments. */
  walls?: readonly (readonly [number, number, number, number])[];
  /** Slopes: an area and its push (m/s², +x right, +y down the page). */
  slopes?: readonly (Area & { ax: number; ay: number })[];
  sand?: readonly Area[];
  water?: readonly Area[];
}

const rect = (w: number, h: number): Point[] => [
  [0, 0],
  [w, 0],
  [w, h],
  [0, h],
];
const area = (x0: number, y0: number, x1: number, y1: number): Area => ({ x0, y0, x1, y1 });

export const HOLES: readonly Hole[] = [
  // 1. First putt: a straight green.
  { border: rect(2, 7), tee: [1, 6.2], cup: [1, 1], par: 2 },
  // 2. Three posts in the way.
  {
    border: rect(2.4, 8),
    tee: [1.2, 7.2],
    cup: [1.2, 1],
    par: 2,
    posts: [
      [0.65, 4, 0.15],
      [1.75, 4, 0.15],
      [1.2, 2.6, 0.15],
    ],
  },
  // 3. Round the corner.
  {
    border: [
      [0, 0],
      [5, 0],
      [5, 2],
      [2, 2],
      [2, 7],
      [0, 7],
    ],
    tee: [1, 6.2],
    cup: [4.2, 1],
    par: 3,
  },
  // 4. Up the ramp: a slope pushes back towards the tee.
  {
    border: rect(2, 8),
    tee: [1, 7.2],
    cup: [1, 1],
    par: 2,
    slopes: [{ ...area(0, 3, 2, 5), ax: 0, ay: 1.2 }],
  },
  // 5. Zigzag between two half walls.
  {
    border: rect(3, 9),
    tee: [2, 8.2],
    cup: [0.8, 1],
    par: 3,
    walls: [
      [0, 3, 2, 3],
      [1, 6, 3, 6],
    ],
  },
  // 6. Bumpers round the cup, open at the front.
  {
    border: rect(4, 5),
    tee: [2, 4.3],
    cup: [2, 1.9],
    par: 2,
    bumpers: [
      [1.3, 1.5, 0.22],
      [2.7, 1.5, 0.22],
      [2, 0.95, 0.22],
    ],
  },
  // 7. The bridge over the water.
  {
    border: rect(3, 9),
    tee: [1.5, 8.2],
    cup: [1.5, 1.2],
    par: 2,
    water: [area(0, 3.5, 1.2, 5.5), area(1.8, 3.5, 3, 5.5)],
  },
  // 8. A sand trap in front of the cup.
  {
    border: rect(4, 8),
    tee: [2, 7.2],
    cup: [2, 1],
    par: 2,
    sand: [area(1, 2.3, 3, 3.8)],
    posts: [[2, 5, 0.18]],
  },
  // 9. The hairpin: up one leg and down the other.
  {
    border: [
      [0, 0],
      [5, 0],
      [5, 8],
      [3.2, 8],
      [3.2, 2],
      [1.8, 2],
      [1.8, 8],
      [0, 8],
    ],
    tee: [0.9, 7.2],
    cup: [4.1, 7.2],
    par: 3,
  },
  // 10. The funnel: slopes lead in to the cup.
  {
    border: rect(4, 7),
    tee: [1, 6.4],
    cup: [2, 1.2],
    par: 2,
    slopes: [
      { ...area(0, 0, 1.8, 4), ax: 0.6, ay: 0 },
      { ...area(2.2, 0, 4, 4), ax: -0.6, ay: 0 },
    ],
  },
  // 11. The island, reached by a narrow causeway.
  {
    border: rect(4, 8),
    tee: [2, 7.2],
    cup: [2, 1.4],
    par: 3,
    water: [
      area(0, 2.6, 1.75, 4),
      area(2.25, 2.6, 4, 4),
      area(0, 0, 0.9, 2.6),
      area(3.1, 0, 4, 2.6),
    ],
  },
  // 12. Pinball: rows of posts.
  {
    border: rect(3, 9),
    tee: [1.5, 8.3],
    cup: [1.5, 0.9],
    par: 2,
    posts: [
      [0.75, 2, 0.12],
      [2.25, 2, 0.12],
      [1.5, 3.5, 0.12],
      [0.5, 5, 0.12],
      [1.5, 5, 0.12],
      [2.5, 5, 0.12],
      [1, 6.5, 0.12],
      [2, 6.5, 0.12],
    ],
  },
  // 13. A long green that leans to the right.
  {
    border: rect(2.5, 10),
    tee: [1.25, 9.2],
    cup: [1.25, 1],
    par: 2,
    slopes: [{ ...area(0, 2, 2.5, 8), ax: 0.5, ay: 0 }],
  },
  // 14. The snake: three corridors joined end to end.
  {
    border: [
      [0, 0],
      [4, 0],
      [4, 1.6],
      [1.6, 1.6],
      [1.6, 3.4],
      [4, 3.4],
      [4, 8.4],
      [0, 8.4],
      [0, 6.8],
      [2.4, 6.8],
      [2.4, 5],
      [0, 5],
    ],
    tee: [0.8, 7.6],
    cup: [3.3, 0.8],
    par: 4,
  },
  // 15. Through the gate.
  {
    border: rect(3, 8),
    tee: [1.5, 7.2],
    cup: [1.5, 1.2],
    par: 2,
    walls: [
      [0, 4, 1.32, 4],
      [1.68, 4, 3, 4],
    ],
  },
  // 16. The bank shot: round the end of the wall.
  {
    border: rect(4, 6),
    tee: [3, 5.2],
    cup: [1, 4.6],
    par: 3,
    walls: [[2, 1.6, 2, 6]],
  },
  // 17. The valley: both sides lean towards the middle.
  {
    border: rect(4, 9),
    tee: [0.6, 8.2],
    cup: [2, 1],
    par: 2,
    slopes: [
      { ...area(0, 0, 1.6, 9), ax: 0.7, ay: 0 },
      { ...area(2.4, 0, 4, 9), ax: -0.7, ay: 0 },
    ],
  },
  // 18. The grand finale: a ramp, water with two bridges, posts and sand.
  {
    border: rect(4, 12),
    tee: [2, 11.2],
    cup: [2, 1],
    par: 3,
    slopes: [{ ...area(0, 9, 4, 10.5), ax: 0, ay: 0.9 }],
    water: [area(0, 7, 0.5, 8), area(1.1, 7, 2.9, 8), area(3.5, 7, 4, 8)],
    posts: [
      [1, 4.5, 0.15],
      [2, 4.5, 0.15],
      [3, 4.5, 0.15],
    ],
    sand: [area(1.3, 2, 2.7, 3)],
  },
];
