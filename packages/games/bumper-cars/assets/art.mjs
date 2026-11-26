// Bumper Cars sticker art (`pnpm art:generate`): a round platform, two cars
// meeting with a bump, and a third sliding off the edge, drawn in a
// 160 × 120 box with the shared kit.

const FLOOR = "#c9d6e8";
const RIM = "#f2b233";
const ONE = "#e0503f";
const TWO = "#3f73e0";
const THREE = "#3fa45f";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const platform =
    `<ellipse cx="80" cy="64" rx="56" ry="44" fill="${FLOOR}" stroke="${INK}" stroke-width="4"/>` +
    `<ellipse cx="80" cy="64" rx="50" ry="38" fill="none" stroke="${RIM}" stroke-width="4" stroke-dasharray="6 6"/>`;
  const car = (x, y, fill) =>
    `<circle cx="${x}" cy="${y}" r="13" fill="${fill}" stroke="${INK}" stroke-width="3.5"/>` +
    `<circle cx="${x}" cy="${y}" r="6" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/>`;
  const bump = `<path d="M78 56 L84 50 M82 62 L90 60 M76 66 L80 72" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  return (
    shadowed(platform) +
    car(64, 60, ONE) +
    car(98, 60, TWO) +
    bump +
    car(130, 100, THREE) +
    sparkle(24, 24) +
    sparkle(146, 22, 6)
  );
}
