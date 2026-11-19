// Archery sticker art (`pnpm art:generate`): a ten-ring target on its boss
// with an arrow in the gold, drawn in a 160 × 120 box with the shared kit.

const RINGS = ["#f7f5ef", "#22252c", "#2f86c9", "#dc4a3c", "#f6c945"];
const BOSS = "#b9a47a";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const cx = 76;
  const cy = 62;
  let target = `<rect x="${cx - 50}" y="${cy - 50}" width="100" height="100" rx="12" fill="${BOSS}" stroke="${INK}" stroke-width="4"/>`;
  RINGS.forEach((fill, i) => {
    const r = 44 - i * 8.6;
    target += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${fill}" stroke="${i === 1 ? WHITE : INK}" stroke-width="2"/>`;
  });
  target += `<circle cx="${cx}" cy="${cy}" r="44" fill="none" stroke="${INK}" stroke-width="4"/>`;
  // An arrow in the gold, its fletching up and to the right.
  const tipX = cx + 3;
  const tipY = cy - 2;
  const arrow =
    `<path d="M${tipX} ${tipY} L${tipX + 52} ${tipY - 40}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M${tipX} ${tipY} L${tipX + 52} ${tipY - 40}" stroke="${WHITE}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M${tipX + 42} ${tipY - 32} l2 -16 l10 8 Z M${tipX + 42} ${tipY - 32} l16 -2 l-8 10 Z" fill="#dc4a3c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  return shadowed(target) + arrow + sparkle(18, 22) + sparkle(144, 98, 6, WHITE);
}
