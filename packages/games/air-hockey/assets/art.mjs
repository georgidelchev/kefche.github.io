// Air Hockey sticker art (`pnpm art:generate`): a rink standing up, a mallet
// striking the puck towards the far goal, drawn in a 160 × 120 box with the
// shared kit.

const RINK = "#e8f1fb";
const LINE = "#9db5d6";
const ONE = "#e0503f";
const TWO = "#3f73e0";
const PUCK = "#1d2233";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const rink = `<rect x="42" y="6" width="76" height="108" rx="18" fill="${RINK}" stroke="${INK}" stroke-width="4"/>`;
  const lines =
    `<path d="M46 60 H114" stroke="${LINE}" stroke-width="2.5"/>` +
    `<circle cx="80" cy="60" r="11" fill="none" stroke="${LINE}" stroke-width="2.5"/>` +
    `<path d="M64 8 H96 M64 112 H96" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
  const mallet = (x, y, fill) =>
    `<circle cx="${x}" cy="${y}" r="11" fill="${fill}" stroke="${INK}" stroke-width="3.5"/><circle cx="${x}" cy="${y}" r="5" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/>`;
  const puck = `<ellipse cx="88" cy="58" rx="6.5" ry="6.5" fill="${PUCK}" stroke="${INK}" stroke-width="2"/>`;
  const trail = `<path d="M72 86 L84 66" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
  return (
    shadowed(rink) +
    lines +
    mallet(68, 94, ONE) +
    mallet(92, 24, TWO) +
    trail +
    puck +
    sparkle(138, 22) +
    sparkle(22, 96, 6, WHITE)
  );
}
