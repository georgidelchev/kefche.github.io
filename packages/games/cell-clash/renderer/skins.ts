// Cell skins: a colour, an accent and a pattern drawn over the cell in the
// accent, so two cells of a similar colour still look different (SPEC
// §12.6). The colours are Worm Rush's, checked on the same night background
// for every kind of colour vision; which skins are free and how the rest
// unlock is engine/looks.ts.

export type SkinPattern = "solid" | "stripes" | "rings" | "fade" | "beads";

export type SkinName =
  | "ember"
  | "lagoon"
  | "honey"
  | "dusk"
  | "sky"
  | "moss"
  | "berry"
  | "glacier"
  | "orchid"
  | "bee"
  | "sunset"
  | "comet";

export interface Skin {
  name: SkinName;
  color: number;
  accent: number;
  pattern: SkinPattern;
}

const FIRST: Skin = { name: "ember", color: 0xff6b4a, accent: 0xffd2c4, pattern: "solid" };

/** By look (engine/looks.ts). */
export const SKINS: readonly Skin[] = [
  FIRST,
  { name: "lagoon", color: 0x2ec4b6, accent: 0x0b6e66, pattern: "stripes" },
  { name: "honey", color: 0xffbe3d, accent: 0x8a5a00, pattern: "rings" },
  { name: "dusk", color: 0x8f6bff, accent: 0xe0d6ff, pattern: "fade" },
  { name: "sky", color: 0x3a9bff, accent: 0xffffff, pattern: "stripes" },
  { name: "moss", color: 0xb4f08a, accent: 0x4f9f38, pattern: "beads" },
  { name: "berry", color: 0xff5c9a, accent: 0xffd6e7, pattern: "beads" },
  { name: "glacier", color: 0x4fe0ff, accent: 0x1b4bd1, pattern: "fade" },
  { name: "orchid", color: 0xc56bff, accent: 0xffe066, pattern: "rings" },
  { name: "bee", color: 0xffe066, accent: 0x4d4d4d, pattern: "stripes" },
  { name: "sunset", color: 0xffd166, accent: 0xff6f91, pattern: "fade" },
  { name: "comet", color: 0xff9f43, accent: 0x3f51e0, pattern: "beads" },
];

export const skinOf = (look: number): Skin => SKINS[look % SKINS.length] ?? FIRST;

/**
 * The pattern's marks inside a cell of radius 1 at the origin, for drawing
 * with any 2D API: stripes as bands across, rings as circles, beads as dots
 * round the rim, fade as an edge from the middle out.
 */
export type PatternMark =
  | { kind: "band"; y: number; height: number }
  | { kind: "ring"; r: number; width: number }
  | { kind: "dot"; x: number; y: number; r: number }
  | { kind: "fade" };

export function patternMarks(pattern: SkinPattern): PatternMark[] {
  switch (pattern) {
    case "solid":
      return [];
    case "stripes":
      return [-0.5, 0, 0.5].map((y) => ({ kind: "band", y, height: 0.2 }));
    case "rings":
      return [
        { kind: "ring", r: 0.78, width: 0.12 },
        { kind: "ring", r: 0.42, width: 0.1 },
      ];
    case "fade":
      return [{ kind: "fade" }];
    case "beads":
      return Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return { kind: "dot", x: Math.cos(a) * 0.72, y: Math.sin(a) * 0.72, r: 0.13 };
      });
  }
}
