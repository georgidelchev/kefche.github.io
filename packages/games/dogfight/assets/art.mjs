// Dogfight sticker art (`pnpm art:generate`): two planes turning after each
// other across a sky with a cloud, a burst flying between them, drawn in a
// 160 × 120 box with the shared kit.

const SKY = "#bfe0f2";
const CLOUD = "#ffffff";
const ONE = "#3fa45f";
const TWO = "#e0503f";
const BULLET = "#f2b233";

/** A plane, nose along +x, at (x, y) turned by the unit vector (c, s). */
const plane = (INK, x, y, c, s, fill) =>
  `<g transform="matrix(${c} ${s} ${-s} ${c} ${x} ${y})" stroke="${INK}" stroke-width="3" stroke-linejoin="round" fill="${fill}">` +
  `<path d="M4 -17 L4 17 L-4 17 L-4 -17 Z"/>` +
  `<path d="M-12 -8 L-12 8 L-17 8 L-17 -8 Z"/>` +
  `<path d="M17 0 L10 -4 L-16 -3.5 L-16 3.5 L10 4 Z"/>` +
  `</g>`;

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const sky = `<rect x="16" y="12" width="128" height="96" rx="10" fill="${SKY}" stroke="${INK}" stroke-width="4"/>`;
  const cloud =
    `<ellipse cx="62" cy="80" rx="20" ry="10" fill="${CLOUD}"/>` +
    `<ellipse cx="76" cy="74" rx="13" ry="9" fill="${CLOUD}"/>`;
  const trail = `<path d="M36 92 Q60 40 104 40" fill="none" stroke="${INK}" stroke-width="2.5" stroke-dasharray="1 6" stroke-linecap="round"/>`;
  const bullets = [84, 94]
    .map(
      (x) =>
        `<circle cx="${x}" cy="${44 - (x - 84) / 3}" r="3.5" fill="${BULLET}" stroke="${INK}" stroke-width="2"/>`,
    )
    .join("");
  return (
    shadowed(sky) +
    cloud +
    trail +
    plane(INK, 58, 54, 0.8, -0.6, ONE) +
    bullets +
    plane(INK, 116, 36, 0.94, 0.34, TWO) +
    sparkle(30, 26, 6) +
    sparkle(146, 98)
  );
}
