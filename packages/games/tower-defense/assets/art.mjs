// Tower Defense Co-op sticker art (`pnpm art:generate`): a bend of path
// across grass, creeps walking it, and two players' towers beside it, one
// firing, drawn in a 160 × 120 box with the shared kit.

const GRASS = "#9bd37f";
const PATH = "#ead9b0";
const ONE = "#3f7fe0";
const TWO = "#e0503f";
const CREEP = "#d9534f";
const RUNNER = "#f2b233";

/** A tower: a rounded base in the owner's colour and the kind's mark. */
const tower = (INK, x, y, fill, mark) =>
  `<rect x="${x - 13}" y="${y - 13}" width="26" height="26" rx="6" fill="${fill}" stroke="${INK}" stroke-width="3.5"/>` +
  (mark === "arrow"
    ? `<path d="M${x} ${y - 8} L${x + 7} ${y + 6} L${x - 7} ${y + 6} Z" fill="${INK}"/>`
    : `<circle cx="${x}" cy="${y}" r="6.5" fill="${INK}"/>`);

const creep = (INK, x, y, r, fill) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="3"/>`;

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const field = `<rect x="16" y="12" width="128" height="96" rx="10" fill="${GRASS}" stroke="${INK}" stroke-width="4"/>`;
  const route = "M16 40 L100 40 L100 88 L144 88";
  const path =
    `<path d="${route}" fill="none" stroke="${INK}" stroke-width="26" stroke-linejoin="miter"/>` +
    `<path d="${route}" fill="none" stroke="${PATH}" stroke-width="20" stroke-linejoin="miter"/>`;
  return (
    shadowed(`<g>${field}</g>`) +
    `<clipPath id="td-field"><rect x="18" y="14" width="124" height="92" rx="8"/></clipPath>` +
    `<g clip-path="url(#td-field)">${path}</g>` +
    creep(INK, 40, 40, 7, CREEP) +
    creep(INK, 62, 40, 5.5, RUNNER) +
    creep(INK, 100, 62, 7, CREEP) +
    `<path d="M78 70 L98 60" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
    tower(INK, 66, 74, ONE, "arrow") +
    tower(INK, 126, 58, TWO, "cannon") +
    sparkle(30, 92, 6) +
    sparkle(146, 22)
  );
}
