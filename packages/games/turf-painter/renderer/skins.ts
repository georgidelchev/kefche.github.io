// Turf Painter skins: a colour (the trail and the head, and softened, the
// ground) and an accent (round the head). The colours and names are Worm
// Rush's, checked on the same night background for every kind of colour
// vision; the pattern is kept for the skins' order but not drawn here.
// Which skins are free and how the rest unlock is engine/looks.ts.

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
