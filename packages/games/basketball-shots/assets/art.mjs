// Basketball Shots sticker art (`pnpm art:generate`): a ball arcing into a
// hoop on its backboard, drawn in a 160 × 120 box with the shared kit.

const BOARD = "#f4f6fb";
const RIM = "#e0503f";
const BALL = "#f28c38";
const NET = "#c9d2e3";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const board =
    `<rect x="78" y="10" width="64" height="44" rx="6" fill="${BOARD}" stroke="${INK}" stroke-width="4"/>` +
    `<rect x="98" y="26" width="24" height="18" rx="2" fill="none" stroke="${RIM}" stroke-width="3.5"/>`;
  const net = `<path d="M90 56 L96 84 L124 84 L130 56" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M100 56 L104 84 M110 56 L110 84 M120 56 L116 84 M93 70 L127 70" stroke="${NET}" stroke-width="2.5"/>`;
  const rim = `<rect x="84" y="51" width="52" height="7" rx="3.5" fill="${RIM}" stroke="${INK}" stroke-width="3.5"/>`;
  const ball =
    `<circle cx="46" cy="58" r="20" fill="${BALL}" stroke="${INK}" stroke-width="4"/>` +
    `<path d="M26 58 L66 58 M46 38 L46 78 M32 44 Q46 58 32 72 M60 44 Q46 58 60 72" fill="none" stroke="${INK}" stroke-width="2.5"/>`;
  const arc = `<path d="M30 104 Q34 70 44 80" fill="none" stroke="${WHITE}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 8"/>`;
  return shadowed(board) + net + rim + arc + ball + sparkle(22, 24) + sparkle(148, 96, 6, WHITE);
}
