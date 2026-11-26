// River Cross sticker art (`pnpm art:generate`): a road with a car, a river
// with a log, and a round hopper mid-hop between them, drawn in a 160 × 120
// box with the shared kit.

const GRASS = "#7cc47f";
const WATER = "#4f8fd6";
const ROAD = "#5b5f6b";
const LOG = "#9a6b3f";
const CAR = "#e0503f";
const HOPPER = "#f2b233";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const ground =
    `<rect x="20" y="14" width="120" height="30" rx="6" fill="${WATER}" stroke="${INK}" stroke-width="3.5"/>` +
    `<rect x="20" y="50" width="120" height="14" rx="4" fill="${GRASS}" stroke="${INK}" stroke-width="3"/>` +
    `<rect x="20" y="70" width="120" height="34" rx="6" fill="${ROAD}" stroke="${INK}" stroke-width="3.5"/>` +
    `<path d="M30 87 H44 M58 87 H72 M86 87 H100 M114 87 H128" stroke="${WHITE}" stroke-width="2.5" stroke-linecap="round"/>`;
  const log = `<rect x="74" y="22" width="52" height="14" rx="7" fill="${LOG}" stroke="${INK}" stroke-width="3"/>`;
  const car = `<rect x="34" y="76" width="30" height="14" rx="5" fill="${CAR}" stroke="${INK}" stroke-width="3"/><path d="M42 79 H52" stroke="${WHITE}" stroke-width="2.5" stroke-linecap="round"/>`;
  const hopper =
    `<circle cx="96" cy="58" r="11" fill="${HOPPER}" stroke="${INK}" stroke-width="3.5"/>` +
    `<circle cx="92" cy="55" r="3" fill="${WHITE}" stroke="${INK}" stroke-width="1.5"/><circle cx="100" cy="55" r="3" fill="${WHITE}" stroke="${INK}" stroke-width="1.5"/>` +
    `<circle cx="92" cy="54" r="1.3" fill="${INK}"/><circle cx="100" cy="54" r="1.3" fill="${INK}"/>`;
  const arc = `<path d="M110 76 Q116 64 108 52" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
  return (
    shadowed(ground) + log + car + arc + shadowed(hopper) + sparkle(146, 16) + sparkle(14, 100, 6)
  );
}
