// Mini Crossword sticker art (`pnpm art:generate`): a tilted 5 × 5 grid
// with black squares, a highlighted word and a pencil. Drawn in a 160 × 120
// box with the shared kit (no text).

const PAPER = "#fffbeb";
const WORD = "#fcd34d";
const PENCIL = "#f97316";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const size = 18;
  const x0 = 35;
  const y0 = 14;
  const black = new Set([0, 1, 5, 19, 23, 24]);
  let cells = "";
  for (let i = 0; i < 25; i++) {
    const x = x0 + (i % 5) * size;
    const y = y0 + Math.floor(i / 5) * size;
    const fill = black.has(i) ? INK : i >= 10 && i < 15 ? WORD : PAPER;
    cells += `<rect x="${String(x)}" y="${String(y)}" width="${String(size)}" height="${String(size)}" fill="${fill}" stroke="${INK}" stroke-width="2"/>`;
  }
  const frame = `<rect x="${String(x0)}" y="${String(y0)}" width="${String(size * 5)}" height="${String(size * 5)}" rx="3" fill="${PAPER}" stroke="${INK}" stroke-width="3.5"/>`;
  const grid = `<g transform="rotate(-6 80 60)">${frame}${cells}</g>`;
  const pencil = `<g transform="rotate(35 128 84)"><rect x="120" y="50" width="14" height="48" rx="2" fill="${PENCIL}" stroke="${INK}" stroke-width="3"/><path d="M120 98 L127 112 L134 98 Z" fill="${PAPER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M125 108 L127 112 L129 108 Z" fill="${INK}"/></g>`;
  return shadowed(grid) + pencil + sparkle(24, 20) + sparkle(146, 24, 6, WHITE);
}
