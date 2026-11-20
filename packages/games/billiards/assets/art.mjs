// Billiards sticker art (`pnpm art:generate`): a corner of a table with the
// cue ball about to send a striped ball into the pocket, drawn in a
// 160 × 120 box with the shared kit.

const WOOD = "#6b4226";
const CLOTH = "#2e7d4f";
const STRIPE = "#2a62c9";
const SOLID = "#d8402f";
const CUE = "#d9b77a";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const table =
    `<rect x="16" y="14" width="128" height="92" rx="14" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>` +
    `<rect x="28" y="26" width="104" height="68" rx="4" fill="${CLOTH}" stroke="${INK}" stroke-width="3"/>`;
  const pockets = [
    [30, 28],
    [130, 28],
    [30, 92],
    [130, 92],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${INK}"/>`)
    .join("");
  const ball = (x, y, fill, n, striped) =>
    `<circle cx="${x}" cy="${y}" r="10" fill="${striped ? WHITE : fill}" stroke="${INK}" stroke-width="3"/>` +
    (striped
      ? `<path d="M${x - 9} ${y - 5} H${x + 9} V${y + 5} H${x - 9} Z" fill="${fill}"/>`
      : "") +
    `<circle cx="${x}" cy="${y}" r="10" fill="none" stroke="${INK}" stroke-width="3"/>` +
    `<circle cx="${x}" cy="${y}" r="4.5" fill="${WHITE}"/>` +
    `<text x="${x}" y="${y + 3}" font-family="system-ui, sans-serif" font-size="7" font-weight="700" text-anchor="middle" fill="${INK}">${n}</text>`;
  const cue = `<path d="M44 92 L6 116" stroke="${CUE}" stroke-width="6" stroke-linecap="round"/><path d="M44 92 L38 96" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`;
  const path = `<path d="M60 76 L104 44" stroke="${WHITE}" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>`;
  return (
    shadowed(table) +
    pockets +
    path +
    ball(112, 40, STRIPE, 10, true) +
    ball(84, 72, SOLID, 3, false) +
    `<circle cx="54" cy="82" r="10" fill="${WHITE}" stroke="${INK}" stroke-width="3"/>` +
    cue +
    sparkle(146, 22) +
    sparkle(150, 100, 6, WHITE)
  );
}
