// Asteroid Blaster sticker art (`pnpm art:generate`): a ship firing at a big
// rock breaking in two, smaller rocks drifting around, drawn in a 160 × 120
// box with the shared kit.

const ROCK = "#9a8f84";
const SHIP = "#3f73e0";
const FLASH = "#f2b233";

/** @param {typeof import("../../../../scripts/game-art/kit.mjs")} kit */
export function emblem({ INK, shadowed, sparkle }) {
  const rock = (x, y, r) => {
    const points = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (i / 8) * Math.PI * 2;
      const k = [1, 0.82, 0.95, 0.78, 1, 0.86, 0.92, 0.8][i];
      return `${(x + Math.cos(a) * r * k).toFixed(1)},${(y + Math.sin(a) * r * k).toFixed(1)}`;
    });
    return `<polygon points="${points.join(" ")}" fill="${ROCK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  };
  const ship = `<path d="M54 92 L66 72 L78 92 L66 86 Z" fill="${SHIP}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const shots = `<path d="M70 66 L76 56 M80 48 L85 40" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  const flash = `<path d="M92 28 L96 34 L103 33 L98 38 L101 45 L94 41 L88 45 L90 38 L85 33 L92 33 Z" fill="${FLASH}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
  return (
    shadowed(rock(104, 26, 15) + rock(126, 52, 9) + rock(30, 40, 10) + rock(122, 92, 6)) +
    flash +
    shots +
    shadowed(ship) +
    sparkle(20, 92) +
    sparkle(146, 14, 6)
  );
}
