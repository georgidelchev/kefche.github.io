// Darts sticker art (`pnpm art:generate`): a board in the game's own colours
// with a dart stuck in the treble 20, drawn in a 160 × 120 box with the
// shared kit.

const SAND = "#f2e5c9";
const NAVY = "#2b3147";
const CORAL = "#e0603f";
const TEAL = "#2f9c8f";
const SURROUND = "#1d2233";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const cx = 74;
  const cy = 62;
  const sector = Math.PI / 10;
  const p = (r, a) => `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`;
  const wedge = (r0, r1, i, fill) => {
    const a0 = (i - 0.5) * sector;
    const a1 = (i + 0.5) * sector;
    return `<path d="M${p(r1, a0)}A${r1} ${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z" fill="${fill}"/>`;
  };
  let rings = "";
  for (let i = 0; i < 20; i++) {
    const odd = i % 2 === 1;
    rings += wedge(5, 25, i, odd ? NAVY : SAND);
    rings += wedge(25, 29, i, odd ? TEAL : CORAL);
    rings += wedge(29, 40, i, odd ? NAVY : SAND);
    rings += wedge(40, 44, i, odd ? TEAL : CORAL);
  }
  const board =
    `<circle cx="${cx}" cy="${cy}" r="52" fill="${SURROUND}" stroke="${INK}" stroke-width="4"/>` +
    rings +
    `<circle cx="${cx}" cy="${cy}" r="5" fill="${TEAL}"/><circle cx="${cx}" cy="${cy}" r="2.2" fill="${CORAL}"/>`;
  // A dart in the treble 20, its flights up and to the right.
  const tipX = cx;
  const tipY = cy - 27;
  const dart =
    `<path d="M${tipX} ${tipY} L${tipX + 24} ${tipY - 16}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M${tipX} ${tipY} L${tipX + 24} ${tipY - 16}" stroke="${WHITE}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M${tipX + 22} ${tipY - 15} l14 -16 l4 12 Z M${tipX + 22} ${tipY - 15} l18 -6 l-6 12 Z" fill="${CORAL}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  return shadowed(board) + dart + sparkle(140, 92) + sparkle(18, 20, 6, WHITE);
}
