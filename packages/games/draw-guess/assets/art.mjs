// Draw & Guess sticker art (`pnpm art:generate`): a sheet of paper with a
// sun drawn on it in quick strokes, a pencil leaning on it, and a speech
// bubble with a question mark (drawn as strokes, no text).

const PAPER = "#ffffff";
const SUN = "#fdd835";
const PENCIL = "#fb8c00";
const BUBBLE = "#bbdefb";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const paper = `<g transform="rotate(-6 70 64)"><rect x="22" y="22" width="92" height="76" rx="8" fill="${PAPER}" stroke="${INK}" stroke-width="3.5"/></g>`;
  let rays = "";
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const x1 = 66 + Math.cos(a) * 18;
    const y1 = 62 + Math.sin(a) * 18;
    const x2 = 66 + Math.cos(a) * 26;
    const y2 = 62 + Math.sin(a) * 26;
    rays += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
  }
  const sun = `<circle cx="66" cy="62" r="12" fill="${SUN}" stroke="${INK}" stroke-width="3"/><g stroke="${INK}" stroke-width="3" stroke-linecap="round">${rays}</g>`;
  const pencil = `<g transform="rotate(38 112 76)"><rect x="104" y="40" width="14" height="52" rx="2" fill="${PENCIL}" stroke="${INK}" stroke-width="3"/><path d="M104 92L111 106L118 92Z" fill="#f6dfa4" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`;
  const bubble = `<path d="M118 12h28a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8h-16l-8 8v-8h-4a8 8 0 0 1-8-8v-16a8 8 0 0 1 8-8Z" fill="${BUBBLE}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const mark = `<path d="M126 22c2-4 12-4 12 2 0 4-5 4-5 9" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="133" cy="38.5" r="2" fill="${INK}"/>`;
  return (
    shadowed(paper) +
    sun +
    shadowed(pencil, 3, 3) +
    shadowed(bubble, 3, 3) +
    mark +
    sparkle(26, 104, 6)
  );
}
