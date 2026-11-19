// Bird Hop sticker art (`pnpm art:generate`): a round bird mid-hop through
// the gap between two columns, drawn in a 160 × 120 box with the shared kit.

const SKY = "#bfe3f2";
const COLUMN = "#3fa66b";
const RIM = "#2a7a4c";
const BIRD = "#f2b133";
const BEAK = "#e0603f";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const panel = `<rect x="22" y="12" width="116" height="96" rx="16" fill="${SKY}" stroke="${INK}" stroke-width="4"/>`;
  const column = (x, top, bottom) =>
    `<rect x="${x}" y="14" width="20" height="${top - 14}" fill="${COLUMN}"/>` +
    `<rect x="${x - 3}" y="${top - 7}" width="26" height="7" rx="2" fill="${RIM}" stroke="${INK}" stroke-width="3"/>` +
    `<rect x="${x}" y="${bottom}" width="20" height="${106 - bottom}" fill="${COLUMN}"/>` +
    `<rect x="${x - 3}" y="${bottom}" width="26" height="7" rx="2" fill="${RIM}" stroke="${INK}" stroke-width="3"/>`;
  const columns = column(92, 44, 86);
  const bird =
    `<ellipse cx="66" cy="64" rx="17" ry="15" fill="${BIRD}" stroke="${INK}" stroke-width="4"/>` +
    `<ellipse cx="58" cy="68" rx="8" ry="5" fill="${WHITE}" stroke="${INK}" stroke-width="3" transform="rotate(-20 58 68)"/>` +
    `<circle cx="72" cy="58" r="5" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/><circle cx="73.5" cy="58" r="2.2" fill="${INK}"/>` +
    `<path d="M81 62 L92 66 L81 70 Z" fill="${BEAK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const hop = `<path d="M36 92 q10 -22 22 -16" fill="none" stroke="${WHITE}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 7"/>`;
  return shadowed(panel) + columns + hop + bird + sparkle(146, 22) + sparkle(14, 96, 6, WHITE);
}
