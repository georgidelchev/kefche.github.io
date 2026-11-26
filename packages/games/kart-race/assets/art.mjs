// Kart Race sticker art (`pnpm art:generate`): a bend of road across grass,
// the checked start line, two karts racing round it and an item box, drawn
// in a 160 × 120 box with the shared kit.

const GRASS = "#8fcf7a";
const ROAD = "#d9d4cc";
const ONE = "#3f7fe0";
const TWO = "#e0503f";
const BOX = "#f2b233";

/** A kart, nose along +x, at (x, y) turned by the unit vector (c, s). */
const kart = (INK, x, y, c, s, fill) =>
  `<g transform="matrix(${c} ${s} ${-s} ${c} ${x} ${y})" stroke="${INK}" stroke-width="3" stroke-linejoin="round">` +
  [
    [8, -12],
    [8, 12],
    [-9, -12],
    [-9, 12],
  ]
    .map(
      ([wx, wy]) =>
        `<rect x="${wx - 4}" y="${wy - 2.5}" width="8" height="5" rx="1.5" fill="${INK}"/>`,
    )
    .join("") +
  `<path d="M16 -4 L16 4 L3 9 L-13 9 L-13 -9 L3 -9 Z" fill="${fill}"/>` +
  `<circle cx="-2" cy="0" r="4" fill="${INK}"/>` +
  `</g>`;

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const field = `<rect x="16" y="12" width="128" height="96" rx="10" fill="${GRASS}" stroke="${INK}" stroke-width="4"/>`;
  const bend = "M16 88 L70 88 Q120 88 120 50 L120 12";
  const road =
    `<path d="${bend}" fill="none" stroke="${INK}" stroke-width="34"/>` +
    `<path d="${bend}" fill="none" stroke="${ROAD}" stroke-width="28"/>` +
    `<path d="${bend}" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="6 6" opacity="0.5"/>`;
  const checks = [0, 1, 2, 3, 4, 5, 6]
    .map(
      (i) =>
        `<rect x="${i % 2 === 0 ? 40 : 44}" y="${74 + i * 4}" width="4" height="4" fill="${INK}"/>`,
    )
    .join("");
  const box = `<rect x="98" y="30" width="14" height="14" rx="3" fill="${BOX}" stroke="${INK}" stroke-width="3"/><path d="M105 34 L105 39 M105 41.5 L105 42" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
  return (
    shadowed(`<g>${field}</g>`) +
    `<clipPath id="kr-field"><rect x="18" y="14" width="124" height="92" rx="8"/></clipPath>` +
    `<g clip-path="url(#kr-field)">${road}${checks}</g>` +
    box +
    kart(INK, 64, 86, 1, 0, ONE) +
    kart(INK, 110, 70, 0.6, -0.8, TWO) +
    sparkle(30, 26, 6) +
    sparkle(146, 98)
  );
}
