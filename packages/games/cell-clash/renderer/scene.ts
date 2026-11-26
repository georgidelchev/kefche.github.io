// The arena drawn with PixiJS (WebGL, ADR-0039): a grid that scrolls with the
// camera, the arena's edge, glowing specks, and cells as shaded discs with
// their skin's pattern over them in the accent colour. Sprites are pooled
// and reused frame to frame, so a crowded arena is still a few draw calls.
// Names are page text laid over the canvas: the browser shapes every script.
// The arena keeps its own night colours in both site themes.

import "pixi.js/unsafe-eval"; // no eval(), for the Content-Security-Policy (Phase 17)
import "pixi.js/graphics";
import "pixi.js/sprite-tiling";
import { Application, Container, Graphics, Sprite, Texture, TilingSprite } from "pixi.js";

import { MAX_DPR } from "@kefche/game-sdk/browser";

import { ARENA_RADIUS, SPECK_HUES, speckRadius } from "../engine";
import { cameraZoom, type Frame } from "./frame";
import { patternMarks, skinOf, type SkinPattern } from "./skins";

export const ARENA_BACKGROUND = 0x0b1020;
/** The specks' colours, by the engine's hue (0 to SPECK_HUES − 1). */
export const SPECK_COLORS = [0xffd166, 0x06d6a0, 0x4cc9f0, 0xef476f, 0xc77dff, 0xf8961e] as const;
const EDGE_COLOR = 0xff4d6d;
const GRID_SIZE = 160;
/** How quickly the zoom follows the player's growth (per second). */
const ZOOM_RATE = 2;
/** A cell's name shows once it's this many px across. */
const NAME_FROM_PX = 28;
const PATTERN_SIZE = 128;

export interface ArenaScene {
  readonly canvas: HTMLCanvasElement;
  /** Draws `frame`; `now` is performance.now(). Does nothing once disposed. */
  draw(frame: Frame, now: number): void;
  dispose(): void;
}

function canvasTexture(size: number, paint: (g: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) paint(g, size);
  return Texture.from(canvas);
}

/** A pattern's marks in white on a transparent disc, to tint with the accent. */
const patternTexture = (pattern: SkinPattern) =>
  canvasTexture(PATTERN_SIZE, (g, s) => {
    const half = s / 2;
    g.save();
    g.beginPath();
    g.arc(half, half, half - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#ffffff";
    g.strokeStyle = "#ffffff";
    for (const mark of patternMarks(pattern)) {
      if (mark.kind === "band") {
        g.fillRect(0, half + (mark.y - mark.height / 2) * half, s, mark.height * half);
      } else if (mark.kind === "ring") {
        g.lineWidth = mark.width * half;
        g.beginPath();
        g.arc(half, half, mark.r * half, 0, Math.PI * 2);
        g.stroke();
      } else if (mark.kind === "dot") {
        g.beginPath();
        g.arc(half + mark.x * half, half + mark.y * half, mark.r * half, 0, Math.PI * 2);
        g.fill();
      } else {
        const grad = g.createRadialGradient(half, half, half * 0.2, half, half, half);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(1, "rgba(255,255,255,0.95)");
        g.fillStyle = grad;
        g.fillRect(0, 0, s, s);
      }
    }
    g.restore();
  });

const textures = () => ({
  // A disc lit from the top left, tinted per cell, with a darker rim.
  cell: canvasTexture(128, (g, s) => {
    const grad = g.createRadialGradient(s * 0.4, s * 0.38, s * 0.05, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.8, "#e0e0e0");
    grad.addColorStop(0.93, "#bdbdbd");
    grad.addColorStop(1, "#7a7a7a");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2);
    g.fill();
  }),
  glow: canvasTexture(64, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.3, "rgba(255,255,255,0.75)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }),
  grid: canvasTexture(GRID_SIZE, (g, s) => {
    g.fillStyle = "#0b1020";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "rgba(120, 140, 200, 0.12)";
    g.lineWidth = 2;
    g.strokeRect(0, 0, s, s);
  }),
  patterns: {
    stripes: patternTexture("stripes"),
    rings: patternTexture("rings"),
    fade: patternTexture("fade"),
    beads: patternTexture("beads"),
  } satisfies Partial<Record<SkinPattern, Texture>>,
});

/** Sprites handed out in order each frame (so their order is the drawing order). */
class SpritePool {
  private readonly items: Sprite[] = [];
  private used = 0;

  constructor(private readonly layer: Container) {}

  begin(): void {
    this.used = 0;
  }

  next(texture: Texture): Sprite {
    let sprite = this.items[this.used];
    if (!sprite) {
      sprite = new Sprite(texture);
      sprite.anchor.set(0.5);
      this.layer.addChild(sprite);
      this.items.push(sprite);
    }
    sprite.texture = texture;
    sprite.visible = true;
    sprite.alpha = 1;
    this.used++;
    return sprite;
  }

  end(): void {
    for (let i = this.used; i < this.items.length; i++) {
      const sprite = this.items[i];
      if (sprite) sprite.visible = false;
    }
  }
}

export interface ArenaSceneOptions {
  /** Still specks (the player's setting); default: the system's. */
  reducedMotion?: boolean;
}

export async function createArenaScene(
  parent: HTMLElement,
  options: ArenaSceneOptions = {},
): Promise<ArenaScene> {
  const app = new Application();
  await app.init({
    width: Math.max(1, parent.clientWidth),
    height: Math.max(1, parent.clientHeight),
    resolution: Math.min(window.devicePixelRatio || 1, MAX_DPR),
    autoDensity: true,
    background: ARENA_BACKGROUND,
    preference: "webgl",
    antialias: false,
    autoStart: false,
    skipExtensionImports: true,
  });
  const canvas = app.canvas;
  canvas.style.display = "block";
  // Names: decorative (the HUD's board names players for screen readers).
  const names = document.createElement("div");
  names.setAttribute("aria-hidden", "true");
  Object.assign(names.style, {
    position: "absolute",
    inset: "0",
    overflow: "hidden",
    pointerEvents: "none",
    color: "#ffffff",
    font: "600 13px/1 system-ui, sans-serif",
    textShadow: "0 0 3px #000, 0 1px 2px #000",
    whiteSpace: "nowrap",
  });
  if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
  parent.append(canvas, names);
  const tex = textures();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const grid = new TilingSprite({
    texture: tex.grid,
    width: app.screen.width,
    height: app.screen.height,
  });
  const world = new Container();
  // Past the edge: dimmed, then the edge itself.
  const outside = new Graphics()
    .circle(0, 0, ARENA_RADIUS + 3000)
    .stroke({ width: 6000, color: 0x000000, alpha: 0.6 })
    .circle(0, 0, ARENA_RADIUS)
    .stroke({ width: 12, color: EDGE_COLOR, alpha: 0.85 });
  const speckLayer = new Container();
  const cellLayer = new Container();
  world.addChild(outside, speckLayer, cellLayer);
  app.stage.addChild(grid, world);
  const specks = new SpritePool(speckLayer);
  const cells = new SpritePool(cellLayer);
  const speckBorn = new Map<number, number>();
  const labels = new Map<number, HTMLElement>();

  let zoom = 0;
  let lastDraw = 0;
  let disposed = false;

  // One frame with every texture and shader now, while the game is loading,
  // instead of a stall on the first frame of play.
  for (const texture of [tex.cell, tex.glow, ...Object.values(tex.patterns)]) {
    specks.next(texture).position.set(0, 0);
  }
  app.render();
  specks.begin();
  specks.end();

  const resize = () => {
    if (disposed) return;
    const width = Math.max(1, parent.clientWidth);
    const height = Math.max(1, parent.clientHeight);
    app.renderer.resize(width, height);
    grid.width = width;
    grid.height = height;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(parent);

  const label = (id: number, name: string) => {
    let element = labels.get(id);
    if (!element) {
      element = document.createElement("span");
      element.style.position = "absolute";
      element.style.left = "0";
      element.style.top = "0";
      names.append(element);
      labels.set(id, element);
    }
    if (element.textContent !== name) element.textContent = name;
    return element;
  };

  return {
    canvas,
    draw(frame, now) {
      if (disposed) return;
      const width = app.screen.width;
      const height = app.screen.height;
      const dt = lastDraw === 0 ? 1 : Math.min(1, (now - lastDraw) / 1000);
      lastDraw = now;
      const target = cameraZoom(width, height, frame.mass);
      zoom = zoom === 0 ? target : zoom + (target - zoom) * Math.min(1, dt * ZOOM_RATE);
      const ox = width / 2 - frame.x * zoom;
      const oy = height / 2 - frame.y * zoom;
      world.scale.set(zoom);
      world.position.set(ox, oy);
      grid.tileScale.set(zoom);
      grid.tilePosition.set(ox, oy);
      const motion = !(options.reducedMotion ?? still.matches);
      // What's on screen, in world units, with a margin.
      const halfW = width / 2 / zoom + 40;
      const halfH = height / 2 / zoom + 40;
      const onScreen = (x: number, y: number, r: number) =>
        Math.abs(x - frame.x) < halfW + r && Math.abs(y - frame.y) < halfH + r;

      specks.begin();
      const seen = new Set<number>();
      for (const speck of frame.specks) {
        seen.add(speck.id);
        const born = speckBorn.get(speck.id) ?? now;
        if (!speckBorn.has(speck.id)) speckBorn.set(speck.id, now);
        const x = speck.x;
        const y = speck.y;
        if (!onScreen(x, y, 10)) continue;
        const grow = motion ? Math.min(1, (now - born) / 250) : 1;
        const sprite = specks.next(tex.glow);
        sprite.position.set(x, y);
        sprite.scale.set(((speckRadius(speck.value) * 2.6) / 64) * grow);
        sprite.tint = SPECK_COLORS[speck.hue % SPECK_HUES] ?? 0xffffff;
      }
      specks.end();
      for (const id of speckBorn.keys()) if (!seen.has(id)) speckBorn.delete(id);

      cells.begin();
      const named = new Set<number>();
      for (const cell of frame.cells) {
        if (!onScreen(cell.x, cell.y, cell.radius)) continue;
        const skin = skinOf(cell.look);
        const disc = cells.next(tex.cell);
        disc.position.set(cell.x, cell.y);
        disc.scale.set((cell.radius * 2) / 128);
        disc.tint = skin.color;
        const pattern = skin.pattern === "solid" ? null : tex.patterns[skin.pattern];
        if (pattern) {
          const marks = cells.next(pattern);
          marks.position.set(cell.x, cell.y);
          marks.scale.set((cell.radius * 2 * 0.96) / PATTERN_SIZE);
          marks.tint = skin.accent;
          marks.alpha = 0.85;
        }
        const px = cell.radius * 2 * zoom;
        if (cell.name !== "" && px >= NAME_FROM_PX) {
          const x = Math.round(cell.x * zoom + ox);
          const y = Math.round(cell.y * zoom + oy);
          const element = label(cell.id, cell.name);
          element.style.fontSize = `${String(Math.round(Math.min(22, Math.max(11, px / 6))))}px`;
          element.style.transform = `translate(${String(x)}px, ${String(y)}px) translate(-50%, -50%)`;
          named.add(cell.id);
        }
      }
      cells.end();
      for (const [id, element] of labels) {
        if (named.has(id)) continue;
        element.remove();
        labels.delete(id);
      }
      app.render();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      names.remove();
      app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true });
    },
  };
}
