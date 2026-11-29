// Blast Arena: the board on a Canvas, the clock and your power-ups above.
// Hold a finger (or the mouse) where you want to go and your player walks
// there along the grid; a quick tap, a second finger, Space or Enter drops a
// bomb (the arrows or WASD walk too). Against bots the match runs here;
// online the arena server runs it and this draws its snapshots. Two on one
// device: each has the half of the screen on their side.
import { useEffect, useRef, useState } from "react";

import {
  createMatchSession,
  createSplitControls,
  HAPTICS,
  vibrate,
  type GameContext,
  type MatchSession,
  type PlayerControl,
} from "@kefche/game-sdk/browser";

import { COLS, CRATE, FUSE, ROWS, WALL, bots, engine, type Input, type Snapshot } from "../engine";

import type { Sounds } from "./sounds";

/** How the player's pause reaches the match: the game hands over its session. */
export interface GameHandle {
  attach(session: MatchSession<Input, Snapshot> | null): void;
}

interface Props {
  context: GameContext;
  handle: GameHandle;
  sounds: Sounds;
}

const CRATE_FILL = "#c8894a";
const CRATE_EDGE = "#8c5a2b";
const FIRE = "#f29a33";
const FIRE_CORE = "#ffd84d";
const BOMB = "#2a2d3a";
/** Power-up colours: one more bomb, a longer fire, faster feet. */
const ITEM_TOKENS = ["--cat-strategy", "--cat-party", "--cat-sports"];
/** A touch shorter than this, that hardly moved, is a tap (a bomb). */
const TAP_MS = 220;
const TAP_MOVE = 0.03;

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState({ left: 180, bombs: 1, fire: 2, speed: 0 });
  const [said, setSaid] = useState("");
  const [names] = useState(() => context.match?.names ?? []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const board = boardRef.current;
    if (!canvas || !board) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let last: Snapshot | null = null;
    const session = createMatchSession(context, {
      engine,
      bots,
      config: undefined,
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        const before = last;
        last = now;
        const sound = (["", "drop", "boom", "power", "out"] as const)[now.h];
        if (sound) sounds.play(sound);
        const mine = session.local[0];
        const me = mine !== undefined ? now.p[mine] : undefined;
        if (me) setHud({ left: now.t, bombs: me[3], fire: me[4], speed: me[5] });
        else setHud((h) => ({ ...h, left: now.t }));
        if (!before) return;
        now.p.forEach((p, seat) => {
          if (p[2] === 1 && before.p[seat]?.[2] === 0) {
            setSaid(t("outSaid", { name: names[seat] ?? "" }));
            if (seat === mine) vibrate(HAPTICS.hit, context.settings.haptics);
          }
        });
      },
    });
    handle.attach(session);

    const people = session.online ? 1 : Math.min(2, Math.max(1, session.local.length));
    // Each person's input, a touch just started, and the action last seen.
    const current: Input[] = [0, 1].map(() => ({ target: null, dir: 0, bomb: 0 }));
    const touches: ({ at: number; x: number; y: number; moved: boolean } | null)[] = [null, null];
    const acting = [false, false];
    const send = (player: number, input: Input) => {
      const seat = session.local[player];
      if (seat === undefined) return;
      current[player] = input;
      session.setInput(seat, input);
    };
    const bomb = (player: number) => {
      const now = current[player];
      if (now) send(player, { ...now, bomb: (now.bomb + 1) & 255 });
    };
    const controls = createSplitControls({
      board,
      players: people,
      split: "sides",
      onChange: (player, control: PlayerControl) => {
        const touch = touches[player];
        if (control.pointer) {
          if (!touch) {
            touches[player] = {
              at: performance.now(),
              x: control.pointer.x,
              y: control.pointer.y,
              moved: false,
            };
          } else if (
            Math.abs(control.pointer.x - touch.x) + Math.abs(control.pointer.y - touch.y) >
            TAP_MOVE
          ) {
            touch.moved = true;
          }
        }
        const dir =
          control.y < 0 ? 1 : control.x > 0 ? 2 : control.y > 0 ? 3 : control.x < 0 ? 4 : 0;
        const target = control.pointer
          ? { x: control.pointer.x * COLS, y: control.pointer.y * ROWS }
          : null;
        send(player, { target, dir, bomb: current[player]?.bomb ?? 0 });
        // A quick tap that hardly moved drops a bomb.
        if (!control.pointer && touch) {
          touches[player] = null;
          if (!touch.moved && performance.now() - touch.at < TAP_MS) bomb(player);
        }
        // The action key (or a second finger) drops one too.
        if (control.action && !acting[player]) bomb(player);
        acting[player] = control.action;
      },
    });

    const read = () => {
      const css = getComputedStyle(board);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        floor: c("--surface-2"),
        floorAlt: c("--surface"),
        wall: c("--border-strong"),
        ink: c("--card-ink"),
        eye: c("--card-face"),
        items: ITEM_TOKENS.map(c),
        seats: [c("--player-1"), c("--player-2"), c("--player-3"), c("--player-4")],
      };
    };
    let colors = read();
    const fit = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(canvas);

    let frame = 0;
    const draw = (time: number) => {
      const f = session.frame();
      ctx.setTransform(canvas.width / COLS, 0, 0, canvas.height / ROWS, 0, 0);
      if (f) {
        const { previous: a, current: b, alpha } = f;
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            const k = y * COLS + x;
            const tile = b.g.charCodeAt(k) - 48;
            ctx.fillStyle = (x + y) % 2 === 0 ? colors.floor : colors.floorAlt;
            ctx.fillRect(x, y, 1, 1);
            if (tile === WALL) {
              ctx.fillStyle = colors.wall;
              ctx.fillRect(x + 0.04, y + 0.04, 0.92, 0.92);
            } else if (tile === CRATE) {
              ctx.fillStyle = CRATE_FILL;
              ctx.fillRect(x + 0.08, y + 0.08, 0.84, 0.84);
              ctx.strokeStyle = CRATE_EDGE;
              ctx.lineWidth = 0.06;
              ctx.strokeRect(x + 0.08, y + 0.08, 0.84, 0.84);
              ctx.beginPath();
              ctx.moveTo(x + 0.12, y + 0.12);
              ctx.lineTo(x + 0.88, y + 0.88);
              ctx.moveTo(x + 0.88, y + 0.12);
              ctx.lineTo(x + 0.12, y + 0.88);
              ctx.stroke();
            }
            // A power-up: a coloured disc with its mark.
            const item = b.i[k];
            if (item && item !== "-") {
              const n = Number(item);
              ctx.fillStyle = colors.items[n] ?? colors.ink;
              ctx.beginPath();
              ctx.arc(x + 0.5, y + 0.5, 0.32, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = colors.eye;
              ctx.strokeStyle = colors.eye;
              ctx.lineWidth = 0.08;
              ctx.beginPath();
              if (n === 0) {
                ctx.moveTo(x + 0.5, y + 0.34);
                ctx.lineTo(x + 0.5, y + 0.66);
                ctx.moveTo(x + 0.34, y + 0.5);
                ctx.lineTo(x + 0.66, y + 0.5);
                ctx.stroke();
              } else if (n === 1) {
                ctx.moveTo(x + 0.5, y + 0.3);
                ctx.lineTo(x + 0.64, y + 0.62);
                ctx.lineTo(x + 0.36, y + 0.62);
                ctx.closePath();
                ctx.fill();
              } else {
                ctx.moveTo(x + 0.36, y + 0.4);
                ctx.lineTo(x + 0.5, y + 0.5);
                ctx.lineTo(x + 0.36, y + 0.6);
                ctx.moveTo(x + 0.52, y + 0.4);
                ctx.lineTo(x + 0.66, y + 0.5);
                ctx.lineTo(x + 0.52, y + 0.6);
                ctx.stroke();
              }
            }
            if (b.f[k] === "1") {
              ctx.fillStyle = FIRE;
              ctx.fillRect(x + 0.06, y + 0.06, 0.88, 0.88);
              ctx.fillStyle = FIRE_CORE;
              ctx.beginPath();
              ctx.arc(x + 0.5, y + 0.5, 0.26, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        // Bombs, swelling faster as the fuse runs out.
        for (const [x, y, fuse] of b.b) {
          const beat = 1 + 0.08 * Math.sin((time / 1000) * (6 + (1 - fuse / FUSE) * 18));
          ctx.fillStyle = BOMB;
          ctx.beginPath();
          ctx.arc(x + 0.5, y + 0.52, 0.32 * beat, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = FIRE_CORE;
          ctx.beginPath();
          ctx.arc(x + 0.7, y + 0.24, 0.07, 0, Math.PI * 2);
          ctx.fill();
        }
        // Players.
        b.p.forEach(([x, y, out], seat) => {
          if (out) return;
          const from = a.p[seat];
          const px = from ? from[0] + (x - from[0]) * alpha : x;
          const py = from ? from[1] + (y - from[1]) * alpha : y;
          ctx.fillStyle = colors.seats[seat] ?? colors.ink;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.06;
          ctx.beginPath();
          ctx.arc(px, py, 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = colors.eye;
          for (const ex of [-0.12, 0.12]) {
            ctx.beginPath();
            ctx.arc(px + ex, py - 0.06, 0.07, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const recolor = () => {
      colors = read();
    };
    const theme = new MutationObserver(recolor);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    scheme.addEventListener("change", recolor);
    session.start();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      session.dispose();
      handle.attach(null);
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [context, handle, sounds, t, names]);

  const clock = `${String(Math.floor(hud.left / 60))}:${String(hud.left % 60).padStart(2, "0")}`;
  return (
    <div className="gba">
      <style>{CSS}</style>
      <p className="gba-hud" aria-hidden="true">
        <strong>{clock}</strong>
        <span>{t("powersShown", { bombs: hud.bombs, fire: hud.fire, speed: hud.speed })}</span>
      </p>
      <div
        ref={boardRef}
        className="gba-board"
        role="img"
        aria-label={t("boardLabel", { time: clock, bombs: hud.bombs, fire: hud.fire })}
      >
        <canvas ref={canvasRef} />
      </div>
      <p className="gba-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gba- prefix; the board reads the same in every language.
const CSS = `
.gba { --gba-w: min(100%, 44rem, calc((100dvh - var(--gk-chrome, 15.5rem)) * ${String(COLS / ROWS)})); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gba-hud { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; width: var(--gba-w); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gba-hud strong { color: var(--text); font-size: 1.3rem; }
.gba-board { direction: ltr; width: var(--gba-w); aspect-ratio: ${String(COLS)} / ${String(ROWS)}; border-radius: 0.75rem; overflow: hidden; touch-action: none; border: 3px solid var(--border-strong); }
.gba-board canvas { display: block; width: 100%; height: 100%; }
.gba-hint { width: var(--gba-w); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;
