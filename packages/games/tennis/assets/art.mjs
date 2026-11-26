// Tennis sticker art (`pnpm art:generate`): a court seen from above, standing
// up, with the net across it, a player at each end and the ball in flight
// over its shadow, drawn in a 160 × 120 box with the shared kit.

const AROUND = "#2f9e5b";
const COURT = "#3f73e0";
const LINE = "#ffffff";
const ONE = "#e0503f";
const TWO = "#f2b233";
const BALL = "#d9ef3a";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const around = `<rect x="44" y="4" width="72" height="112" rx="10" fill="${AROUND}" stroke="${INK}" stroke-width="4"/>`;
  const court =
    `<rect x="56" y="16" width="48" height="88" fill="${COURT}" stroke="${LINE}" stroke-width="2.5"/>` +
    `<path d="M56 38 H104 M56 82 H104 M80 38 V82" stroke="${LINE}" stroke-width="2"/>`;
  const net = `<path d="M50 60 H110" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  const player = (x, y, fill) =>
    `<circle cx="${x}" cy="${y}" r="7" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;
  const racket = `<ellipse cx="78" cy="92" rx="4" ry="5.5" fill="none" stroke="${INK}" stroke-width="2.5"/>`;
  const shadow = `<ellipse cx="91" cy="50" rx="4" ry="2.6" fill="${INK}" opacity="0.3"/>`;
  const ball = `<circle cx="96" cy="40" r="5.5" fill="${BALL}" stroke="${INK}" stroke-width="2.5"/>`;
  const trail = `<path d="M74 84 Q84 52 92 44" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
  return (
    shadowed(around) +
    court +
    net +
    player(68, 96, ONE) +
    racket +
    player(86, 24, TWO) +
    trail +
    shadow +
    ball +
    sparkle(138, 24) +
    sparkle(22, 92, 6)
  );
}
