// Falling Blocks sticker art (`pnpm art:generate`): a well of stacked blocks
// with a piece coming down into the gap, drawn in a 160 × 120 box with the
// shared kit.

const WELL = "#26304a";
const BLOCKS = ["#f2b133", "#4fb37a", "#5b8fe0", "#e0603f", "#9b6ad6"];

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const S = 14;
  const X = 45;
  const Y = 14;
  const well = `<rect x="${X - 4}" y="${Y - 4}" width="${5 * S + 8}" height="${7 * S + 8}" rx="10" fill="${WELL}" stroke="${INK}" stroke-width="4"/>`;
  const block = (col, row, fill) =>
    `<rect x="${X + col * S + 1}" y="${Y + row * S + 1}" width="${S - 2}" height="${S - 2}" rx="2.5" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>` +
    `<rect x="${X + col * S + 3}" y="${Y + row * S + 3}" width="${S - 6}" height="3" rx="1.5" fill="${WHITE}" opacity="0.45"/>`;
  // The stack, with a gap in column 3 waiting for the bar.
  const stack = [
    [0, 6, 0],
    [1, 6, 0],
    [2, 6, 1],
    [4, 6, 1],
    [0, 5, 2],
    [1, 5, 2],
    [2, 5, 1],
    [4, 5, 3],
    [0, 4, 2],
    [4, 4, 3],
    [1, 4, 4],
  ];
  const falling = [
    [3, 0],
    [3, 1],
    [3, 2],
  ];
  const ghost = [3, 4, 5, 6]
    .map(
      (row) =>
        `<rect x="${X + 3 * S + 2}" y="${Y + row * S + 2}" width="${S - 4}" height="${S - 4}" rx="2" fill="none" stroke="${WHITE}" stroke-width="1.5" stroke-dasharray="3 2" opacity="0.6"/>`,
    )
    .join("");
  return (
    shadowed(well) +
    ghost +
    stack.map(([c, r, k]) => block(c, r, BLOCKS[k])).join("") +
    falling.map(([c, r]) => block(c, r, BLOCKS[0])).join("") +
    `<path d="M${X + 3.5 * S} ${Y - 10} l0 6" stroke="${WHITE}" stroke-width="3" stroke-linecap="round"/>` +
    sparkle(140, 24) +
    sparkle(22, 92, 6, WHITE)
  );
}
