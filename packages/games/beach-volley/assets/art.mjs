// Beach Volleyball sticker art (`pnpm art:generate`): the sand, the net, a
// player on each side and the ball high over the net, drawn in a 160 × 120
// box with the shared kit.

const SAND = "#f0cf87";
const ONE = "#e0503f";
const TWO = "#3f73e0";
const BALL = "#ffffff";
const STRIPE = "#f2b233";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const sand = `<path d="M14 92 H146 V108 Q80 116 14 108 Z" fill="${SAND}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  const net =
    `<path d="M80 92 V50" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M80 54 H80 M76 56 L84 62 M76 66 L84 72 M76 76 L84 82 M84 56 L76 62 M84 66 L76 72 M84 76 L76 82" stroke="${INK}" stroke-width="1.5" opacity="0.6"/>`;
  const blob = (x, fill, look) =>
    `<path d="M${x - 16} 92 A16 16 0 0 1 ${x + 16} 92 Z" fill="${fill}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<circle cx="${x + look * 6}" cy="82" r="4.5" fill="${WHITE}" stroke="${INK}" stroke-width="2"/>` +
    `<circle cx="${x + look * 7.5}" cy="81" r="2" fill="${INK}"/>`;
  const ball =
    `<circle cx="96" cy="30" r="10" fill="${BALL}" stroke="${INK}" stroke-width="3"/>` +
    `<path d="M87 26 Q96 34 105 26" fill="none" stroke="${STRIPE}" stroke-width="3"/>`;
  const trail = `<path d="M50 70 Q62 30 84 28" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
  return (
    shadowed(sand) +
    net +
    blob(46, ONE, 1) +
    blob(118, TWO, -1) +
    trail +
    ball +
    sparkle(138, 22) +
    sparkle(22, 30, 6)
  );
}
