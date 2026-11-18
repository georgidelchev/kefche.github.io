// The drawing, as data: strokes in a 1000 × 750 space, and the operations
// the drawer's browser streams to the others (the table's relay, batched
// every 100 ms). Nothing here is recorded: a drawing exists only in the
// browsers watching it (and the table's memory, for anyone who joins).
// zod/mini: this module ships to the browser.
import * as z from "zod/mini";

export const WIDTH = 1000;
export const HEIGHT = 750;
/** Paper, the same in both themes. */
export const PAPER = "#ffffff";
/** Ink colours, by index; each has a name for the tools (renderer strings). */
export const COLOURS = [
  "#1a1a1a",
  "#8a8a8a",
  "#e53935",
  "#fb8c00",
  "#fdd835",
  "#43a047",
  "#1e88e5",
  "#8e24aa",
  "#6d4c41",
  PAPER,
] as const;
/** Brush widths, by index. */
export const SIZES = [5, 12, 28] as const;

export interface Stroke {
  colour: number;
  size: number;
  /** x, y, x, y, … */
  points: number[];
}

/**
 * [0, colour, size, x, y]: a new stroke; [1, x, y, …]: more of it;
 * [2]: take the last stroke back; [3]: clear.
 */
export type Op = number[];

const coord = z.number().check(z.int(), z.minimum(0), z.maximum(WIDTH));
const opSchema = z.array(coord).check(z.minLength(1), z.maxLength(1001));
/** A relay's data as the drawer's browser sends it. */
export const relaySchema = z.object({ o: z.array(opSchema).check(z.maxLength(400)) });

/** The strokes after one operation (a bad one changes nothing). */
export function applyOp(strokes: Stroke[], op: Op): Stroke[] {
  const [kind, ...rest] = op;
  if (kind === 0) {
    const [colour = 0, size = 0, x, y] = rest;
    if (x === undefined || y === undefined || colour >= COLOURS.length || size >= SIZES.length)
      return strokes;
    return [...strokes, { colour, size, points: [Math.min(x, WIDTH), Math.min(y, HEIGHT)] }];
  }
  if (kind === 1) {
    const last = strokes.at(-1);
    if (!last || rest.length % 2 !== 0) return strokes;
    const points = [...last.points];
    for (let i = 0; i < rest.length; i += 2)
      points.push(Math.min(rest[i] ?? 0, WIDTH), Math.min(rest[i + 1] ?? 0, HEIGHT));
    return [...strokes.slice(0, -1), { ...last, points }];
  }
  if (kind === 2) return strokes.slice(0, -1);
  if (kind === 3) return [];
  return strokes;
}

/** Draws the strokes on a canvas `scale` device pixels to a unit. */
export function paint(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], scale: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of strokes) {
    const colour = COLOURS[s.colour] ?? COLOURS[0];
    const width = SIZES[s.size] ?? SIZES[0];
    const [x0 = 0, y0 = 0] = s.points;
    if (s.points.length <= 2) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(x0, y0, width / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let i = 2; i < s.points.length; i += 2) ctx.lineTo(s.points[i] ?? 0, s.points[i + 1] ?? 0);
    ctx.stroke();
  }
}
