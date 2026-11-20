// Bowling sticker art (`pnpm art:generate`): a ball rolling into a rack of
// pins, two of them tumbling, drawn in a 160 × 120 box with the shared kit.

const BALL = "#3f73e0";
const PIN = "#fbfbf7";
const STRIPE = "#e0503f";
const LANE = "#e9c58d";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const lane = `<path d="M30 110 L62 26 L104 26 L136 110 Z" fill="${LANE}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  const pin = (x, y, s, tilt = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})">` +
    `<path d="M0 -26 C6 -26 7 -20 5 -15 C3 -11 4 -9 7 -3 C11 5 9 16 4 22 L-4 22 C-9 16 -11 5 -7 -3 C-4 -9 -3 -11 -5 -15 C-7 -20 -6 -26 0 -26 Z" fill="${PIN}" stroke="${INK}" stroke-width="3.5"/>` +
    `<path d="M-5 -13 L5 -13 M-5 -9 L5 -9" stroke="${STRIPE}" stroke-width="3"/>` +
    `</g>`;
  const pins =
    pin(72, 44, 0.75) +
    pin(96, 44, 0.75) +
    pin(84, 52, 0.85) +
    pin(64, 58, 0.85, -35) +
    pin(108, 56, 0.85, 40);
  const ball =
    `<circle cx="70" cy="88" r="17" fill="${BALL}" stroke="${INK}" stroke-width="4"/>` +
    `<circle cx="64" cy="82" r="2.6" fill="${INK}"/><circle cx="71" cy="80" r="2.6" fill="${INK}"/><circle cx="67" cy="88" r="2.6" fill="${INK}"/>`;
  const motion = `<path d="M48 104 L58 96 M40 96 L52 90" stroke="${WHITE}" stroke-width="3.5" stroke-linecap="round"/>`;
  return shadowed(lane) + pins + motion + ball + sparkle(140, 26) + sparkle(20, 34, 6, WHITE);
}
