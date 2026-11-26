// Brick Breaker sticker art (`pnpm art:generate`): rows of bricks with a gap
// broken into them, the ball on its way up and the paddle below, drawn in a
// 160 × 120 box with the shared kit.

const ROWS = ["#e0503f", "#f2b233", "#3fa45f", "#3f73e0"];
const PADDLE = "#7b5be0";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  let bricks = "";
  ROWS.forEach((fill, row) => {
    for (let col = 0; col < 5; col++) {
      // A gap broken into the middle of the lower rows.
      if (row >= 2 && (col === 2 || (row === 3 && col === 1))) continue;
      const x = 34 + col * 19;
      const y = 14 + row * 11;
      bricks += `<rect x="${x}" y="${y}" width="17" height="9" rx="2" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>`;
    }
  });
  const paddle = `<rect x="62" y="98" width="36" height="9" rx="4.5" fill="${PADDLE}" stroke="${INK}" stroke-width="3.5"/>`;
  const ball = `<circle cx="86" cy="68" r="6" fill="${WHITE}" stroke="${INK}" stroke-width="3"/>`;
  const trail = `<path d="M78 96 L84 76" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/>`;
  return shadowed(bricks) + shadowed(paddle) + trail + ball + sparkle(140, 80) + sparkle(20, 84, 6);
}
