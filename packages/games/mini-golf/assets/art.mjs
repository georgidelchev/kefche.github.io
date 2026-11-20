// Mini Golf sticker art (`pnpm art:generate`): a ball rolling round a bend
// towards the flag, past a post, drawn in a 160 × 120 box with the shared
// kit.

const GREEN = "#5cae6b";
const RAIL = "#6b4a2b";
const FLAG = "#e0503f";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const green = `<path d="M24 104 L24 30 Q24 14 40 14 L128 14 Q140 14 140 26 L140 54 Q140 64 128 64 L66 64 L66 104 Z" fill="${GREEN}" stroke="${RAIL}" stroke-width="7" stroke-linejoin="round"/>`;
  const outline = `<path d="M24 104 L24 30 Q24 14 40 14 L128 14 Q140 14 140 26 L140 54 Q140 64 128 64 L66 64 L66 104 Z" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const cup = `<ellipse cx="118" cy="40" rx="8" ry="5" fill="${INK}"/>`;
  const flag =
    `<path d="M118 40 L118 8" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` +
    `<path d="M118 8 L138 14 L118 21 Z" fill="${FLAG}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const post = `<circle cx="78" cy="40" r="7" fill="${RAIL}" stroke="${INK}" stroke-width="3"/>`;
  const path = `<path d="M45 92 Q40 50 62 34 Q80 24 100 36" fill="none" stroke="${WHITE}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="1 7"/>`;
  const ball = `<circle cx="45" cy="88" r="8" fill="${WHITE}" stroke="${INK}" stroke-width="3.5"/>`;
  return (
    shadowed(green) +
    outline +
    path +
    post +
    cup +
    flag +
    ball +
    sparkle(148, 92) +
    sparkle(14, 20, 6, WHITE)
  );
}
