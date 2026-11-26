// Floor Is Lava sticker art (`pnpm art:generate`): stone tiles with gaps of
// glowing lava between them, one cracking, and a player leaping a gap, drawn
// in a 160 × 120 box with the shared kit.

const LAVA = "#f25c2a";
const LAVA_GLOW = "#ffb23f";
const STONE = "#d9d2c3";
const CRACK = "#8a7f6c";
const PLAYER = "#3f73e0";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const lava =
    `<rect x="18" y="14" width="124" height="92" rx="12" fill="${LAVA}" stroke="${INK}" stroke-width="4"/>` +
    `<circle cx="60" cy="60" r="8" fill="${LAVA_GLOW}"/><circle cx="112" cy="36" r="6" fill="${LAVA_GLOW}"/>`;
  const holes = new Set(["1,1", "3,0", "2,2", "0,2"]);
  let tiles = "";
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      if (holes.has(`${c},${r}`)) continue;
      tiles += `<rect x="${26 + c * 28}" y="${22 + r * 28}" width="24" height="24" rx="3" fill="${STONE}" stroke="${INK}" stroke-width="2.5"/>`;
    }
  }
  const crack = `<path d="M110 80 L116 88 L112 94 L118 100" fill="none" stroke="${CRACK}" stroke-width="2.5" stroke-linecap="round"/>`;
  const player =
    `<ellipse cx="66" cy="96" rx="9" ry="3" fill="${INK}" opacity="0.25"/>` +
    `<circle cx="70" cy="74" r="11" fill="${PLAYER}" stroke="${INK}" stroke-width="3.5"/>` +
    `<circle cx="66" cy="72" r="2.6" fill="${WHITE}"/><circle cx="74" cy="72" r="2.6" fill="${WHITE}"/>`;
  return shadowed(lava) + tiles + crack + player + sparkle(146, 18) + sparkle(14, 96, 6);
}
