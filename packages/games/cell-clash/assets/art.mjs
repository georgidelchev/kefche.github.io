// Cell Clash sticker art (`pnpm art:generate`): a big striped cell about to
// swallow a small one, a split pair beside it and glowing specks, on the
// arena's night colour, drawn in a 160 × 120 box with the shared kit.

const NIGHT = "#0b1020";
const BIG = "#2ec4b6";
const BIG_ACCENT = "#0b6e66";
const SMALL = "#ff6b4a";
const PAIR = "#ffbe3d";
const SPECKS = ["#ffd166", "#06d6a0", "#4cc9f0", "#ef476f", "#c77dff"];

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const field = `<rect x="16" y="12" width="128" height="96" rx="10" fill="${NIGHT}" stroke="${INK}" stroke-width="4"/>`;
  const specks = [
    [34, 30],
    [52, 92],
    [118, 26],
    [128, 92],
    [96, 98],
    [30, 66],
  ]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${SPECKS[i % SPECKS.length]}"/>`)
    .join("");
  const big =
    `<clipPath id="cc-big"><circle cx="70" cy="58" r="30"/></clipPath>` +
    `<circle cx="70" cy="58" r="30" fill="${BIG}"/>` +
    `<g clip-path="url(#cc-big)" fill="${BIG_ACCENT}"><rect x="40" y="40" width="60" height="6"/><rect x="40" y="55" width="60" height="6"/><rect x="40" y="70" width="60" height="6"/></g>` +
    `<circle cx="70" cy="58" r="30" fill="none" stroke="${INK}" stroke-width="3.5"/>`;
  const small = `<circle cx="104" cy="52" r="10" fill="${SMALL}" stroke="${INK}" stroke-width="3"/>`;
  const pair =
    `<circle cx="112" cy="80" r="9" fill="${PAIR}" stroke="${INK}" stroke-width="3"/>` +
    `<circle cx="126" cy="72" r="6.5" fill="${PAIR}" stroke="${INK}" stroke-width="3"/>`;
  return shadowed(field) + specks + big + small + pair + sparkle(30, 26, 6) + sparkle(146, 100);
}
