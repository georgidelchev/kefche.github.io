// Paddle Duel sticker art (`pnpm art:generate`): a court standing up, two
// paddles and the ball on its way, drawn in a 160 × 120 box with the shared
// kit.

const COURT = "#2b3550";
const ONE = "#f2b133";
const TWO = "#5b8fe0";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const court = `<rect x="44" y="8" width="72" height="104" rx="12" fill="${COURT}" stroke="${INK}" stroke-width="4"/>`;
  const net = `<path d="M50 60 H110" stroke="${WHITE}" stroke-width="3" stroke-dasharray="5 5" opacity="0.6"/>`;
  const paddle = (x, y, fill) =>
    `<rect x="${x}" y="${y}" width="30" height="8" rx="4" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;
  const trail = `<path d="M68 90 L84 54" stroke="${WHITE}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
  const ball = `<circle cx="88" cy="46" r="7" fill="${WHITE}" stroke="${INK}" stroke-width="3"/>`;
  return (
    shadowed(court) +
    net +
    paddle(54, 94, ONE) +
    paddle(74, 18, TWO) +
    trail +
    ball +
    sparkle(136, 24) +
    sparkle(24, 92, 6, WHITE)
  );
}
