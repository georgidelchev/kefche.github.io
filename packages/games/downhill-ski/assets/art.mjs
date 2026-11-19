// Downhill Ski sticker art (`pnpm art:generate`): a skier carving between
// two slalom flags on a snowy slope, drawn in a 160 × 120 box with the shared
// kit.

const SNOW = "#eef4fb";
const SHADE = "#cfdcec";
const RED = "#e0503f";
const BLUE = "#3f73e0";
const SKIER = "#f2a33a";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const slope = `<path d="M18 104 L60 14 Q80 6 100 14 L142 104 Z" fill="${SNOW}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  const shade = `<path d="M84 18 Q96 50 128 98 L142 104 L100 14 Z" fill="${SHADE}"/>`;
  const flag = (x, y, fill, dir) =>
    `<path d="M${x} ${y} L${x} ${y - 30}" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` +
    `<path d="M${x} ${y - 30} L${x + dir * 18} ${y - 23} L${x} ${y - 16} Z" fill="${fill}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const tracks = `<path d="M70 30 Q58 52 78 64 Q98 76 84 98" fill="none" stroke="${SHADE}" stroke-width="4" stroke-linecap="round"/>`;
  const skier =
    `<path d="M66 82 L98 70" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>` +
    `<path d="M68 90 L100 78" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>` +
    `<ellipse cx="83" cy="70" rx="11" ry="9" fill="${SKIER}" stroke="${INK}" stroke-width="4"/>` +
    `<circle cx="84" cy="58" r="7" fill="${WHITE}" stroke="${INK}" stroke-width="3.5"/>` +
    `<path d="M78 56 Q84 49 90 56" fill="${BLUE}" stroke="${INK}" stroke-width="3"/>`;
  return (
    shadowed(slope) +
    shade +
    tracks +
    flag(46, 96, RED, 1) +
    flag(118, 74, BLUE, -1) +
    skier +
    sparkle(144, 22) +
    sparkle(20, 30, 6, WHITE)
  );
}
