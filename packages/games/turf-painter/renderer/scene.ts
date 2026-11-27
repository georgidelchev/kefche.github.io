// The arena drawn with PixiJS (WebGL, ADR-0039): a square of night ground,
// each player's land as runs of their colour (softened), their trail as
// squares in the full colour, and heads as squares with the skin's accent
// round them and eyes looking the way they go. Sprites are pooled and reused
// frame to frame. Names are page text laid over the canvas. The arena keeps
// its own night colours in both site themes.

import "pixi.js/unsafe-eval"; // no eval(), for the Content-Security-Policy (Phase 17)
import "pixi.js/graphics";
import { Application, Container, Graphics, Sprite, Texture } from "pixi.js";

import { MAX_DPR } from "@kefche/game-sdk/browser";

import { DX, DY, GRID } from "../engine";
import { cameraZoom, type Frame } from "./frame";
import { skinOf } from "./skins";

export const ARENA_BACKGROUND = 0x0b1020;
const FLOOR = 0x141b33;
const EDGE_COLOR = 0xff4d6d;

export interface ArenaScene {
  readonly canvas: HTMLCanvasElement;
  /** Draws `frame`; `now` is performance.now(). Does nothing once disposed. */
  draw(frame: Frame, now: number): void;
  dispose(): void;
}

const mix = (a: number, b: number, t: number): number => {
  const channel = (shift: number) => {
    const x = (a >> shift) & 0xff;
    const y = (b >> shift) & 0xff;
    return Math.round(x + (y - x) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
};

function canvasTexture(size: number, paint: (g: CanvasRenderingContext2D, size: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  if (g) paint(g, size);
  return Texture.from(canvas);
}

/** Sprites handed out in order each frame (so their order is the drawing order). */
class SpritePool {
  private readonly items: Sprite[] = [];
  private used = 0;

  constructor(
    private readonly layer: Container,
    private readonly anchor: number,
  ) {}

  begin(): void {
    this.used = 0;
  }

  next(texture: Texture): Sprite {
    let sprite = this.items[this.used];
    if (!sprite) {
      sprite = new Sprite(texture);
      sprite.anchor.set(this.anchor);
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

/** Nothing here moves for show, so it needs no reduced-motion option. */
export async function createArenaScene(parent: HTMLElement): Promise<ArenaScene> {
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
  const white = Texture.WHITE;
  const dot = canvasTexture(32, (g, s) => {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2);
    g.fill();
  });

  const world = new Container();
  // The floor with faint square lines, the edge round it.
  const floor = new Graphics().rect(0, 0, GRID, GRID).fill(FLOOR);
  for (let i = 5; i < GRID; i += 5) {
    floor.moveTo(i, 0).lineTo(i, GRID).moveTo(0, i).lineTo(GRID, i);
  }
  floor.stroke({ width: 0.05, color: 0x2a3560, alpha: 0.8 });
  floor.rect(0, 0, GRID, GRID).stroke({ width: 0.3, color: EDGE_COLOR, alpha: 0.9 });
  const groundLayer = new Container();
  const trailLayer = new Container();
  const headLayer = new Container();
  world.addChild(floor, groundLayer, trailLayer, headLayer);
  app.stage.addChild(world);
  const ground = new SpritePool(groundLayer, 0);
  const trails = new SpritePool(trailLayer, 0.5);
  const heads = new SpritePool(headLayer, 0.5);
  const labels = new Map<number, HTMLElement>();
  let disposed = false;

  const resize = () => {
    if (disposed) return;
    app.renderer.resize(Math.max(1, parent.clientWidth), Math.max(1, parent.clientHeight));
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
    draw(frame) {
      if (disposed) return;
      const width = app.screen.width;
      const height = app.screen.height;
      const zoom = cameraZoom(width, height);
      const ox = width / 2 - frame.x * zoom;
      const oy = height / 2 - frame.y * zoom;
      world.scale.set(zoom);
      world.position.set(ox, oy);

      ground.begin();
      for (const run of frame.ground) {
        const skin = skinOf(run.look);
        const sprite = ground.next(white);
        sprite.position.set(run.x, run.y);
        sprite.width = run.length;
        sprite.height = 1;
        sprite.tint = mix(skin.color, FLOOR, run.self ? 0.35 : 0.5);
      }
      ground.end();

      trails.begin();
      for (const trail of frame.trails) {
        const skin = skinOf(trail.look);
        for (let i = 0; i < trail.cells.length; i += 2) {
          const sprite = trails.next(white);
          sprite.position.set((trail.cells[i] ?? 0) + 0.5, (trail.cells[i + 1] ?? 0) + 0.5);
          sprite.width = 0.62;
          sprite.height = 0.62;
          sprite.tint = skin.color;
          sprite.alpha = 0.9;
        }
      }
      trails.end();

      heads.begin();
      const named = new Set<number>();
      for (const head of frame.heads) {
        const skin = skinOf(head.look);
        const rim = heads.next(white);
        rim.position.set(head.x, head.y);
        rim.width = 1.2;
        rim.height = 1.2;
        rim.tint = skin.accent;
        const body = heads.next(white);
        body.position.set(head.x, head.y);
        body.width = 0.9;
        body.height = 0.9;
        body.tint = skin.color;
        // Eyes, looking the way it goes.
        const fx = DX[head.dir];
        const fy = DY[head.dir];
        for (const side of [-1, 1]) {
          const ex = head.x + fx * 0.15 - fy * side * 0.22;
          const ey = head.y + fy * 0.15 + fx * side * 0.22;
          const eye = heads.next(dot);
          eye.position.set(ex, ey);
          eye.scale.set(0.3 / 32);
          eye.tint = 0xffffff;
          const pupil = heads.next(dot);
          pupil.position.set(ex + fx * 0.06, ey + fy * 0.06);
          pupil.scale.set(0.15 / 32);
          pupil.tint = 0x111122;
        }
        if (!head.self && head.name !== "") {
          const x = Math.round(head.x * zoom + ox);
          const y = Math.round((head.y - 0.7) * zoom + oy);
          label(head.id, head.name).style.transform =
            `translate(${String(x)}px, ${String(y)}px) translate(-50%, -100%)`;
          named.add(head.id);
        }
      }
      heads.end();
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
