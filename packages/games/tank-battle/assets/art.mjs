// Tank Battle sticker art (`pnpm art:generate`): two tanks either side of a
// wall, a shell banking off it towards the far one, drawn in a 160 × 120
// box with the shared kit.

const FLOOR = "#d8d2c0";
const WALL = "#6b7080";
const ONE = "#3fa45f";
const TWO = "#e0503f";
const SHELL = "#f2b233";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const floor = `<rect x="16" y="12" width="128" height="96" rx="10" fill="${FLOOR}" stroke="${INK}" stroke-width="4"/>`;
  const wall = `<rect x="72" y="34" width="16" height="52" rx="3" fill="${WALL}" stroke="${INK}" stroke-width="3"/>`;
  const tank = (x, y, fill, bx, by) =>
    `<path d="M${x} ${y} L${bx} ${by}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M${x} ${y} L${bx} ${by}" stroke="${fill}" stroke-width="3.5" stroke-linecap="round"/>` +
    `<rect x="${x - 11}" y="${y - 9}" width="22" height="18" rx="4" fill="${fill}" stroke="${INK}" stroke-width="3"/>` +
    `<circle cx="${x}" cy="${y}" r="5" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>`;
  const path = `<path d="M50 84 L80 98 L112 60" fill="none" stroke="${INK}" stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round"/>`;
  const shell = `<circle cx="106" cy="67" r="4" fill="${SHELL}" stroke="${INK}" stroke-width="2"/>`;
  return (
    shadowed(floor) +
    wall +
    path +
    tank(40, 78, ONE, 52, 86) +
    tank(122, 44, TWO, 112, 54) +
    shell +
    sparkle(30, 26, 6) +
    sparkle(146, 98)
  );
}
