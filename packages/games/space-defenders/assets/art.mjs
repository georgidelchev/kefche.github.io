// Space Defenders sticker art (`pnpm art:generate`): kefche's own invaders (a
// crown, orbs and a dart) above a bunker and a ship firing up, drawn in a
// 160 × 120 box with the shared kit.

const CROWN = "#e0503f";
const ORB = "#f2b233";
const DART = "#3fa45f";
const SHIP = "#3f73e0";
const BUNKER = "#5fbf7f";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, WHITE, shadowed, sparkle }) {
  const eyes = (x, y) =>
    `<circle cx="${x - 4}" cy="${y}" r="2" fill="${WHITE}"/><circle cx="${x + 4}" cy="${y}" r="2" fill="${WHITE}"/>`;
  const crown = (x, y) =>
    `<path d="M${x - 11} ${y + 9} V${y - 4} L${x - 5} ${y + 1} L${x} ${y - 8} L${x + 5} ${y + 1} L${x + 11} ${y - 4} V${y + 9} Z" fill="${CROWN}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
    eyes(x, y + 3);
  const orb = (x, y) =>
    `<ellipse cx="${x}" cy="${y}" rx="11" ry="8" fill="${ORB}" stroke="${INK}" stroke-width="3"/>` +
    eyes(x, y);
  const dart = (x, y) =>
    `<path d="M${x} ${y + 9} L${x - 11} ${y - 6} L${x} ${y - 2} L${x + 11} ${y - 6} Z" fill="${DART}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const bunker = `<path d="M60 86 V78 Q60 72 66 72 H84 Q90 72 90 78 V86 H80 V82 H70 V86 Z" fill="${BUNKER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const ship = `<path d="M110 92 L120 108 H100 Z" fill="${SHIP}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const shots = `<path d="M110 84 V76 M110 64 V56" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  return (
    shadowed(crown(52, 22) + crown(108, 22)) +
    shadowed(orb(40, 46) + orb(80, 46)) +
    shadowed(dart(124, 44)) +
    shadowed(bunker) +
    shots +
    shadowed(ship) +
    sparkle(146, 90) +
    sparkle(18, 86, 6)
  );
}
