// Sky Jumper sticker art (`pnpm art:generate`): a round jumper springing up
// from a platform towards the next ones, drawn in a 160 × 120 box with the
// shared kit.

const SKY = "#c9e4f7";
const PLATFORM = "#4fb37a";
const MOVING = "#5b8fe0";
const JUMPER = "#f28c38";
const SPRING = "#9b6ad6";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const panel = `<rect x="34" y="8" width="92" height="104" rx="16" fill="${SKY}" stroke="${INK}" stroke-width="4"/>`;
  const platform = (x, y, w, fill) =>
    `<rect x="${x}" y="${y}" width="${w}" height="8" rx="4" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;
  const platforms =
    platform(46, 92, 34, PLATFORM) + platform(84, 58, 30, MOVING) + platform(50, 26, 28, PLATFORM);
  const spring = `<path d="M58 92 l8 -4 l-8 -4 l8 -4" fill="none" stroke="${SPRING}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const arrows =
    `<path d="M90 62 l-3 0" stroke="${WHITE}" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M108 62 l3 0" stroke="${WHITE}" stroke-width="2.5" stroke-linecap="round"/>`;
  const jumper =
    `<ellipse cx="66" cy="62" rx="13" ry="14" fill="${JUMPER}" stroke="${INK}" stroke-width="4"/>` +
    `<circle cx="61" cy="57" r="3.6" fill="${WHITE}" stroke="${INK}" stroke-width="2"/><circle cx="62" cy="57" r="1.6" fill="${INK}"/>` +
    `<circle cx="71" cy="57" r="3.6" fill="${WHITE}" stroke="${INK}" stroke-width="2"/><circle cx="72" cy="57" r="1.6" fill="${INK}"/>` +
    `<path d="M61 66 q5 4 10 0" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
  const trail = `<path d="M62 82 q-2 -3 0 -4" fill="none" stroke="${WHITE}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 5"/>`;
  return (
    shadowed(panel) +
    platforms +
    spring +
    arrows +
    trail +
    jumper +
    sparkle(140, 20) +
    sparkle(22, 94, 6, WHITE)
  );
}
