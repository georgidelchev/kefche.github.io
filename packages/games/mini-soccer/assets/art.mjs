// Mini Soccer sticker art (`pnpm art:generate`): a small pitch standing up,
// a player of each side and the ball flying at the far goal, drawn in a
// 160 × 120 box with the shared kit.

const GRASS = "#3fa45f";
const STRIPE = "#4fb46f";
const LINE = "#ffffff";
const ONE = "#e0503f";
const TWO = "#3f73e0";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const pitch = `<rect x="42" y="6" width="76" height="108" rx="10" fill="${GRASS}" stroke="${INK}" stroke-width="4"/>`;
  const stripes = `<path d="M46 32 H114 M46 60 H114 M46 88 H114" stroke="${STRIPE}" stroke-width="12" opacity="0.6"/>`;
  const lines =
    `<path d="M46 60 H114" stroke="${LINE}" stroke-width="2.5"/>` +
    `<circle cx="80" cy="60" r="11" fill="none" stroke="${LINE}" stroke-width="2.5"/>` +
    `<path d="M64 8 H96 M64 112 H96" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
  const player = (x, y, fill) =>
    `<circle cx="${x}" cy="${y}" r="8.5" fill="${fill}" stroke="${INK}" stroke-width="3.5"/>`;
  const ball =
    `<circle cx="88" cy="40" r="6.5" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/>` +
    `<circle cx="88" cy="40" r="2.2" fill="${INK}"/>`;
  const trail = `<path d="M70 82 L84 48" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
  return (
    shadowed(pitch) +
    stripes +
    lines +
    player(66, 90, ONE) +
    player(98, 24, TWO) +
    trail +
    ball +
    sparkle(138, 22) +
    sparkle(22, 96, 6, WHITE)
  );
}
