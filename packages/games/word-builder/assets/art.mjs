// Word Builder sticker art (`pnpm art:generate`): a corner of the board,
// tilted, with its bonus squares, and three tiles crossing on it (two across,
// one down), each with a stroke letter and its points. Letters are simple
// strokes (no text), so the art renders the same everywhere.

const BOARD = "#e9e2cf";
const TILE = "#f6dfa4";
const BONUS = { dl: "#b9dcf2", tw: "#e57373", dw: "#f4c2c2" };

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle, digits }) {
  const x0 = 34;
  const y0 = 14;
  const cell = 23;
  let squares = "";
  // A 4 × 4 corner of the board with a few bonus squares.
  const bonus = { "0,0": BONUS.tw, "1,2": BONUS.dl, "3,1": BONUS.dw, "2,3": BONUS.dl };
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const fill = bonus[`${String(r)},${String(c)}`] ?? BOARD;
      squares += `<rect x="${String(x0 + c * cell)}" y="${String(y0 + r * cell)}" width="${String(cell - 2)}" height="${String(cell - 2)}" rx="3" fill="${fill}"/>`;
    }
  }
  const frame = `<rect x="${String(x0 - 5)}" y="${String(y0 - 5)}" width="${String(4 * cell + 8)}" height="${String(4 * cell + 8)}" rx="9" fill="#3d3a33" stroke="${INK}" stroke-width="3.5"/>`;
  // Tiles: W O across on row 1, and O down to D on column 1 (the shared O).
  const spots = [
    [1, 0, "W", 5],
    [1, 1, "O", 2],
    [2, 1, "D", 2],
  ];
  let tiles = "";
  let marks = "";
  for (const [r, c, letter, points] of spots) {
    const x = x0 + c * cell - 3;
    const y = y0 + r * cell - 3;
    const size = cell + 4;
    tiles += `<rect x="${String(x)}" y="${String(y)}" width="${String(size)}" height="${String(size)}" rx="4" fill="${TILE}" stroke="${INK}" stroke-width="3"/>`;
    const cx = x + size / 2 - 2;
    const cy = y + size / 2 - 1;
    const path =
      letter === "W"
        ? `M${String(cx - 7)} ${String(cy - 6)}L${String(cx - 3.5)} ${String(cy + 6)}L${String(cx)} ${String(cy - 2)}L${String(cx + 3.5)} ${String(cy + 6)}L${String(cx + 7)} ${String(cy - 6)}`
        : letter === "O"
          ? `M${String(cx)} ${String(cy - 6.5)}C${String(cx + 8)} ${String(cy - 6.5)} ${String(cx + 8)} ${String(cy + 6.5)} ${String(cx)} ${String(cy + 6.5)}C${String(cx - 8)} ${String(cy + 6.5)} ${String(cx - 8)} ${String(cy - 6.5)} ${String(cx)} ${String(cy - 6.5)}Z`
          : `M${String(cx - 5)} ${String(cy - 6.5)}V${String(cy + 6.5)}H${String(cx - 1)}C${String(cx + 8)} ${String(cy + 6.5)} ${String(cx + 8)} ${String(cy - 6.5)} ${String(cx - 1)} ${String(cy - 6.5)}Z`;
    marks += `<path d="${path}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    marks += digits(points, x + size - 5, y + size - 6, 6, INK, 1.6);
  }
  const art = `<g transform="rotate(-8 80 60)">${shadowed(frame) + squares + shadowed(tiles, 3, 3) + marks}</g>`;
  return art + sparkle(140, 26) + sparkle(24, 96, 6, WHITE);
}
