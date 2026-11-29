// Tower Defense Co-op: the map on a Canvas, the wave, the team's lives and
// your coins above, and below it what you can do on the square you chose:
// build one of the three towers, or upgrade or sell one of yours. Tap a
// square (or move to it with the arrows) to choose it; keys 1, 2 and 3
// build, U upgrades, S sells. Against bots the game runs here; online the
// arena server runs it and this draws its snapshots. Two on one device:
// the panel says who is building, and either can switch.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { createMatchSession, type GameContext, type MatchSession } from "@kefche/game-sdk/browser";

import {
  CELL,
  GRID,
  MAPS,
  MAX_LEVEL,
  SIZE,
  TOWERS,
  bots,
  configFrom,
  engine,
  rangeOf,
  refundOf,
  upgradeCost,
  type Input,
  type Snapshot,
  type TowerKind,
} from "../engine";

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

/** Creeps by kind: colour and size. */
const CREEP_LOOK: Record<number, { fill: string; r: number }> = {
  1: { fill: "#d9534f", r: 2 },
  2: { fill: "#f2b233", r: 1.6 },
  3: { fill: "#8a5a2b", r: 2.8 },
  4: { fill: "#6b3fa0", r: 4 },
};
const FROST = "#7cc4f2";
const SHOT_MS = 140;
const KEY_ACTIONS: Record<string, number> = { "1": 1, "2": 2, "3": 3, u: 4, U: 4, s: 5, S: 5 };

export function Game({ context, handle, sounds }: Props) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  /** Acts for a player on this device (by their number here) at a square; set by the session. */
  const [act, setAct] = useState<{
    run: (player: number, cell: number, act: number) => void;
  } | null>(null);
  const cellsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const [config] = useState(() => configFrom(context.match?.config));
  const map = MAPS[config.map];
  const [names] = useState(() => context.match?.names ?? []);
  const [selected, setSelected] = useState<number | null>(null);
  const selectedRef = useRef<number | null>(null);
  const [builder, setBuilder] = useState(0);
  const [locals, setLocals] = useState<number[]>([]);
  const [view, setView] = useState<Snapshot | null>(null);
  const [said, setSaid] = useState("");

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const board = boardRef.current;
    if (!canvas || !board) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let last: Snapshot | null = null;
    const shots: { at: number; from: number; x: number; y: number; kind: number }[] = [];
    const session = createMatchSession(context, {
      engine,
      bots,
      config,
      onFrame: () => {
        const frame = session.frame();
        if (!frame) return;
        const now = frame.current;
        if (now === last) return;
        const before = last;
        last = now;
        const sound = (["", "build", "sell", "", "", "leak", "wave"] as const)[now.h];
        if (sound) sounds.play(sound);
        const time = performance.now();
        for (const [from, x, y] of now.f) {
          const kind = now.t.find((tw) => tw[0] === from)?.[1] ?? 1;
          shots.push({ at: time, from, x, y, kind });
        }
        setView(now);
        if (!before) return;
        if (now.v > before.v) setSaid(t("waveSaid", { wave: now.v, waves: now.w }));
        else if (now.l < before.l) setSaid(t("leakSaid", { lives: now.l }));
      },
    });
    const counts = [0, 0];
    const run = (player: number, cell: number, what: number) => {
      const seat = session.local[player];
      if (seat === undefined) return;
      counts[player] = ((counts[player] ?? 0) + 1) & 255;
      session.setInput(seat, { cell, act: what, n: counts[player] ?? 0 });
    };
    setAct({ run });
    handle.attach(session);
    setLocals([...session.local]);

    const read = () => {
      const css = getComputedStyle(board);
      const c = (name: string) => css.getPropertyValue(name).trim();
      return {
        grass: c("--surface-2"),
        path: c("--surface"),
        line: c("--border"),
        edge: c("--border-strong"),
        ink: c("--card-ink"),
        pick: c("--brand"),
        seats: Array.from({ length: 8 }, (_, i) => c(`--player-${String(i + 1)}`)),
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

    const centre = (cell: number) => ({
      x: (cell % GRID) * CELL + CELL / 2,
      y: Math.floor(cell / GRID) * CELL + CELL / 2,
    });
    let frame = 0;
    const draw = (time: number) => {
      const f = session.frame();
      const k = canvas.width / SIZE;
      ctx.setTransform(k, 0, 0, canvas.height / SIZE, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = colors.grass;
      ctx.fillRect(0, 0, SIZE, SIZE);
      // A faint grid on the grass, to show the squares.
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 0.15;
      for (let i = 1; i < GRID; i++) {
        ctx.beginPath();
        ctx.moveTo(i * CELL, 0);
        ctx.lineTo(i * CELL, SIZE);
        ctx.moveTo(0, i * CELL);
        ctx.lineTo(SIZE, i * CELL);
        ctx.stroke();
      }
      // The path.
      ctx.lineJoin = "miter";
      ctx.lineCap = "butt";
      const trace = () => {
        ctx.beginPath();
        map.corners.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
      };
      ctx.strokeStyle = colors.edge;
      ctx.lineWidth = CELL + 0.8;
      trace();
      ctx.stroke();
      ctx.strokeStyle = colors.path;
      ctx.lineWidth = CELL - 0.4;
      trace();
      ctx.stroke();
      const pick = selectedRef.current;
      if (f) {
        const { previous: a, current: b, alpha } = f;
        // Towers: a base in the owner's colour, a mark for the kind, pips for the level.
        for (const [cell, kind, level, owner] of b.t) {
          const { x, y } = centre(cell);
          ctx.fillStyle = colors.seats[owner] ?? colors.ink;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.4;
          ctx.beginPath();
          ctx.roundRect(x - 3.8, y - 3.8, 7.6, 7.6, 1.6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = colors.ink;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.6;
          if (kind === 1) {
            ctx.beginPath();
            ctx.moveTo(x, y - 2.4);
            ctx.lineTo(x + 2, y + 1.6);
            ctx.lineTo(x - 2, y + 1.6);
            ctx.closePath();
            ctx.fill();
          } else if (kind === 2) {
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            for (const [dx, dy] of [
              [0, 2.4],
              [2.1, 1.2],
              [2.1, -1.2],
            ] as const) {
              ctx.moveTo(x - dx, y - dy);
              ctx.lineTo(x + dx, y + dy);
            }
            ctx.stroke();
          }
          for (let i = 0; i < level; i++) {
            ctx.fillStyle = colors.ink;
            ctx.beginPath();
            ctx.arc(x - 2 + i * 2, y + 3.1, 0.45, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Shots, fading.
        while (shots.length > 0 && time - (shots[0]?.at ?? 0) > SHOT_MS) shots.shift();
        for (const shot of shots) {
          const fade = 1 - (time - shot.at) / SHOT_MS;
          const from = centre(shot.from);
          ctx.globalAlpha = Math.max(0, fade);
          if (shot.kind === 3) {
            ctx.strokeStyle = FROST;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.arc(from.x, from.y, rangeOf(3, 1) * (1 - fade * 0.5), 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.strokeStyle = colors.ink;
            ctx.lineWidth = shot.kind === 2 ? 0.7 : 0.35;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(shot.x, shot.y);
            ctx.stroke();
            if (shot.kind === 2) {
              ctx.fillStyle = CREEP_LOOK[2]?.fill ?? colors.ink;
              ctx.beginPath();
              ctx.arc(shot.x, shot.y, TOWERS[2].splash * (1 - fade) + 1, 0, Math.PI * 2);
              ctx.globalAlpha = Math.max(0, fade * 0.4);
              ctx.fill();
            }
          }
        }
        ctx.globalAlpha = 1;
        // Creeps, followed by their numbers between snapshots.
        const before = new Map(a.e.map((e) => [e[0], e]));
        for (const [id, x, y, kind, hp, slow] of b.e) {
          const was = before.get(id);
          const px = was ? was[1] + (x - was[1]) * alpha : x;
          const py = was ? was[2] + (y - was[2]) * alpha : y;
          const look = CREEP_LOOK[kind] ?? { fill: colors.ink, r: 2 };
          ctx.fillStyle = look.fill;
          ctx.strokeStyle = colors.ink;
          ctx.lineWidth = 0.35;
          ctx.beginPath();
          ctx.arc(px, py, look.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (slow) {
            ctx.strokeStyle = FROST;
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.arc(px, py, look.r + 0.7, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (hp < 100) {
            ctx.fillStyle = colors.ink;
            ctx.fillRect(px - look.r, py - look.r - 1.4, look.r * 2, 0.7);
            ctx.fillStyle = CREEP_LOOK[1]?.fill ?? colors.ink;
            ctx.fillRect(px - look.r, py - look.r - 1.4, (look.r * 2 * hp) / 100, 0.7);
          }
        }
        // The chosen square, and the reach of a tower on it.
        if (pick !== null) {
          const { x, y } = centre(pick);
          const tower = b.t.find((tw) => tw[0] === pick);
          if (tower) {
            ctx.strokeStyle = colors.pick;
            ctx.lineWidth = 0.4;
            ctx.setLineDash([1.2, 1.2]);
            ctx.beginPath();
            ctx.arc(x, y, rangeOf(tower[1] as TowerKind, tower[2]), 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.strokeStyle = colors.pick;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(x - CELL / 2 + 0.4, y - CELL / 2 + 0.4, CELL - 0.8, CELL - 0.8);
        }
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
      session.dispose();
      setAct(null);
      handle.attach(null);
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
    };
  }, [context, handle, sounds, t, config, map]);

  const local = locals[builder] ?? locals[0];
  const player = Math.min(builder, Math.max(0, locals.length - 1));
  // The arrows move between squares (and focus); 1, 2, 3, U and S act on the one chosen.
  const onKey = (event: KeyboardEvent<HTMLButtonElement>, cell: number) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      const col = Math.min(GRID - 1, Math.max(0, (cell % GRID) + move[0]));
      const row = Math.min(GRID - 1, Math.max(0, Math.floor(cell / GRID) + move[1]));
      const next = row * GRID + col;
      setSelected(next);
      cellsRef.current[next]?.focus();
      return;
    }
    const code = KEY_ACTIONS[event.key];
    if (code !== undefined) {
      event.preventDefault();
      setSelected(cell);
      act?.run(player, cell, code);
    }
  };

  const coins = local !== undefined ? (view?.c[local] ?? 0) : 0;
  const tower = selected !== null ? view?.t.find((tw) => tw[0] === selected) : undefined;
  const onPath = selected !== null && map.path.has(selected);
  const towerName = (kind: number) =>
    kind === 1 ? t("towerArrow") : kind === 2 ? t("towerCannon") : t("towerFrost");
  const where =
    selected === null
      ? t("cellNone")
      : onPath
        ? t("cellPath")
        : tower
          ? t("cellTower", {
              tower: towerName(tower[1]),
              level: tower[2],
              owner: names[tower[3]] ?? "",
            })
          : t("cellEmpty");
  // The squares as buttons over the canvas (a grid to move round with the
  // arrows), redrawn only when the towers or the choice change.
  const towersKey = view?.t.map((tw) => tw.join(":")).join(",") ?? "";
  const cells = useMemo(() => {
    const towers = new Map(
      towersKey === ""
        ? []
        : towersKey.split(",").map((s) => {
            const [cell = 0, kind = 1, level = 1, owner = 0] = s.split(":").map(Number);
            return [cell, { kind, level, owner }] as const;
          }),
    );
    const nameOf = (kind: number) =>
      kind === 1 ? t("towerArrow") : kind === 2 ? t("towerCannon") : t("towerFrost");
    return Array.from({ length: GRID }, (_, row) =>
      Array.from({ length: GRID }, (_, col) => {
        const cell = row * GRID + col;
        const there = towers.get(cell);
        const what = map.path.has(cell)
          ? t("cellPath")
          : there
            ? t("cellTower", {
                tower: nameOf(there.kind),
                level: there.level,
                owner: names[there.owner] ?? "",
              })
            : t("cellEmpty");
        return { cell, label: t("cellLabel", { col: col + 1, row: row + 1, what }) };
      }),
    );
  }, [towersKey, t, names, map]);
  const lives = view?.l ?? 20;
  const wave = view?.v ?? 0;
  const waves = view?.w ?? config.waves;
  return (
    <div className="gtd">
      <style>{CSS}</style>
      <p className="gtd-hud" aria-hidden="true">
        <strong>
          {view && view.n > 0
            ? t("nextShown", { seconds: view.n })
            : t("waveShown", { wave, waves })}
        </strong>
        <span>{t("livesShown", { lives })}</span>
        <span>{t("coinsShown", { coins })}</span>
      </p>
      <div ref={boardRef} className="gtd-map">
        <canvas ref={canvasRef} aria-hidden="true" />
        <div
          className="gtd-cells"
          role="grid"
          aria-label={t("mapLabel", { wave, waves, lives, coins })}
        >
          {cells.map((row) => (
            <div key={row[0]?.cell ?? 0} role="row" className="gtd-row">
              {row.map(({ cell, label }) => (
                <div key={cell} role="gridcell" aria-selected={selected === cell}>
                  <button
                    ref={(el) => {
                      cellsRef.current[cell] = el;
                    }}
                    type="button"
                    tabIndex={cell === (selected ?? 0) ? 0 : -1}
                    aria-label={label}
                    onClick={() => {
                      setSelected(cell);
                    }}
                    onKeyDown={(event) => {
                      onKey(event, cell);
                    }}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="gtd-panel">
        {locals.length > 1 ? (
          <div className="gtd-who" role="group" aria-label={t("whoBuilds")}>
            {locals.map((seat, i) => (
              <button
                key={seat}
                type="button"
                aria-pressed={builder === i}
                onClick={() => {
                  setBuilder(i);
                }}
              >
                {names[seat] ?? ""} · {view?.c[seat] ?? 0}
              </button>
            ))}
          </div>
        ) : null}
        <p id="gtd-where" className="gtd-where" aria-live="polite">
          {where}
        </p>
        <div className="gtd-actions">
          {selected !== null && !onPath && !tower
            ? ([1, 2, 3] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  disabled={coins < TOWERS[kind].cost}
                  onClick={() => {
                    act?.run(player, selected, kind);
                  }}
                >
                  {t("buildButton", { tower: towerName(kind), cost: TOWERS[kind].cost })}
                </button>
              ))
            : null}
          {tower && tower[3] === local ? (
            <>
              <button
                type="button"
                disabled={
                  tower[2] >= MAX_LEVEL || coins < upgradeCost(tower[1] as TowerKind, tower[2])
                }
                onClick={() => {
                  act?.run(player, tower[0], 4);
                }}
              >
                {tower[2] >= MAX_LEVEL
                  ? t("topLevel")
                  : t("upgradeButton", { cost: upgradeCost(tower[1] as TowerKind, tower[2]) })}
              </button>
              <button
                type="button"
                onClick={() => {
                  act?.run(player, tower[0], 5);
                }}
              >
                {t("sellButton", { coins: refundOf(tower[1] as TowerKind, tower[2]) })}
              </button>
            </>
          ) : null}
        </div>
      </div>
      <p className="gtd-hint gk-hint">{t("controlsHint")}</p>
      <p className="gk-sr" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

// Scoped by the gtd- prefix; the map reads the same in every language.
const CSS = `
.gtd { --gtd-w: min(100%, 34rem, calc(100dvh - var(--gk-chrome, 15.5rem) - 5.5rem)); display: grid; justify-items: center; gap: 0.5rem; width: 100%; user-select: none; -webkit-user-select: none; }
.gtd-hud { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; column-gap: 1rem; width: var(--gtd-w); min-width: min(100%, 18rem); margin: 0; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.gtd-hud strong { color: var(--text); font-size: 1.2rem; }
.gtd-map { position: relative; direction: ltr; width: var(--gtd-w); min-width: min(100%, 18rem); aspect-ratio: 1; border-radius: 0.75rem; overflow: hidden; border: 3px solid var(--border-strong); }
.gtd-map canvas { display: block; width: 100%; height: 100%; }
.gtd-cells { position: absolute; inset: 0; display: grid; grid-template-rows: repeat(10, 1fr); }
.gtd-row { display: grid; grid-template-columns: repeat(10, 1fr); }
.gtd-row > div { display: grid; }
.gtd-cells button { margin: 0; padding: 0; border: 0; background: transparent; cursor: pointer; touch-action: manipulation; }
.gtd-cells button:focus-visible { outline: 3px solid var(--focus); outline-offset: -3px; }
.gtd-panel { display: grid; gap: 0.4rem; width: var(--gtd-w); min-width: min(100%, 18rem); }
.gtd-where { margin: 0; color: var(--text); font-size: 0.95rem; min-height: 1.4em; }
.gtd-who, .gtd-actions { display: flex; flex-wrap: wrap; gap: 0.4rem; min-height: 2.75rem; }
.gtd-panel button { min-height: 2.75rem; padding: 0 0.8rem; border-radius: 0.6rem; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text); font: inherit; font-variant-numeric: tabular-nums; cursor: pointer; }
.gtd-panel button:disabled { opacity: 0.5; cursor: not-allowed; }
.gtd-panel button[aria-pressed="true"] { border-color: var(--brand); box-shadow: inset 0 0 0 2px var(--brand); }
.gtd-hint { width: var(--gtd-w); min-width: min(100%, 18rem); margin: 0; color: var(--text-muted); font-size: 0.85rem; text-align: center; }
.gk-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
/* A phone on its side: the map on the left as tall as the screen allows, the line above and the panel beside it. */
@media (orientation: landscape) and (max-height: 520px) {
  .gtd { --gtd-w: min(55vw, calc(100dvh - var(--gk-chrome, 15.5rem) + 1.5rem)); grid-template-columns: var(--gtd-w) minmax(12rem, 18rem); align-items: start; column-gap: 1rem; }
  .gtd-map { grid-column: 1; grid-row: 1 / span 3; min-width: 0; }
  .gtd-hud, .gtd-panel { grid-column: 2; width: 100%; min-width: 0; }
  .gtd-hud { grid-row: 1; }
  .gtd-panel { grid-row: 2; }
}
`;
