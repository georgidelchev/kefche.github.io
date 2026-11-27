// Turf Painter sticker art (`pnpm art:generate`): two players' painted
// ground on the arena's night floor, one painting a loop of trail out from
// its ground with its head at the front, drawn in a 160 × 120 box with the
// shared kit.

const FLOOR = "#141b33";
const ONE = "#2ec4b6";
const ONE_LAND = "#1f6f6e";
const TWO = "#ff6b4a";
const TWO_LAND = "#8a4436";
const ACCENT = "#0b6e66";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const field = `<rect x="16" y="12" width="128" height="96" rx="10" fill="${FLOOR}" stroke="${INK}" stroke-width="4"/>`;
  const lands =
    `<rect x="28" y="54" width="40" height="40" rx="3" fill="${ONE_LAND}"/>` +
    `<rect x="96" y="24" width="36" height="30" rx="3" fill="${TWO_LAND}"/>` +
    `<rect x="104" y="30" width="10" height="10" rx="2" fill="${TWO}" stroke="${INK}" stroke-width="2.5"/>`;
  const trail = [
    [70, 70],
    [80, 70],
    [90, 70],
    [90, 60],
    [90, 50],
    [80, 50],
    [70, 50],
  ]
    .map(
      ([x, y]) =>
        `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" rx="1.5" fill="${ONE}"/>`,
    )
    .join("");
  const head =
    `<rect x="52" y="42" width="16" height="16" rx="3" fill="${ACCENT}" stroke="${INK}" stroke-width="3"/>` +
    `<rect x="55" y="45" width="10" height="10" rx="2" fill="${ONE}"/>` +
    `<circle cx="57" cy="48" r="2" fill="#fff"/><circle cx="57" cy="53" r="2" fill="#fff"/>`;
  return shadowed(field) + lands + trail + head + sparkle(30, 26, 6) + sparkle(146, 100);
}
