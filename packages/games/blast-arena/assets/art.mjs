// Blast Arena sticker art (`pnpm art:generate`): a corner of the grid, a
// crate, a bomb about to go off and its fire, and a player stepping clear,
// drawn in a 160 × 120 box with the shared kit.

const FLOOR = "#e9e4d8";
const WALL = "#6b7080";
const CRATE = "#c8894a";
const BOMB = "#2a2d3a";
const FIRE = "#f29a33";
const FIRE_CORE = "#ffd84d";
const PLAYER = "#3f73e0";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const cell = (x, y, fill) =>
    `<rect x="${x}" y="${y}" width="24" height="24" rx="3" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>`;
  let grid = "";
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      const x = 22 + c * 24;
      const y = 12 + r * 24;
      grid += cell(x, y, r % 2 === 1 && c % 2 === 1 ? WALL : FLOOR);
    }
  }
  const crate =
    cell(94, 12, CRATE) +
    `<path d="M97 15 L115 33 M115 15 L97 33" stroke="${INK}" stroke-width="2"/>`;
  const fire =
    `<path d="M46 72 H118 V84 H46 Z" fill="${FIRE}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<path d="M70 36 H82 V108 H70 Z" fill="${FIRE}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
    `<circle cx="76" cy="78" r="12" fill="${FIRE_CORE}" stroke="${INK}" stroke-width="2.5"/>`;
  const bomb = `<circle cx="34" cy="44" r="9" fill="${BOMB}" stroke="${INK}" stroke-width="2.5"/><path d="M40 37 Q44 31 48 33" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
  const player =
    `<circle cx="130" cy="96" r="11" fill="${PLAYER}" stroke="${INK}" stroke-width="3"/>` +
    `<circle cx="126" cy="94" r="2.6" fill="${WHITE}"/><circle cx="134" cy="94" r="2.6" fill="${WHITE}"/>`;
  return (
    shadowed(grid) + crate + fire + bomb + shadowed(player) + sparkle(50, 30, 6) + sparkle(146, 20)
  );
}
