// Mini Crossword: a menu with today's puzzle (the same for everyone, from
// the server) and practice, then the 5 × 5 grid with the current clue above
// it, the language's keyboard below, and every clue in two lists.
// - Tap a square to choose it, and tap it again to turn between across and
//   down; arrow keys move; Enter goes to the next clue. A letter moves on to
//   the next empty square of the word, Backspace back.
// - Help: Check marks the wrong letters, Reveal shows the chosen square's
//   letter, and Reveal all gives up (asked twice).
// - Today's game is kept on this device as it goes, so it carries on after
//   leaving the page and isn't played twice. Finishing it records the
//   player's streak: on the server for an account, on this device for a
//   guest. At the end: the time, a line to share, the streak and when the
//   next puzzle comes.
// - In a room's race everyone gets the same practice puzzle from the seed.
import { createElement, useEffect, useEffectEvent, useRef, useState } from "react";

import {
  formatDuration,
  HAPTICS,
  vibrate,
  type DailyStreak,
  type GameContext,
} from "@kefche/game-sdk/browser";
import {
  KIT_CSS,
  LayoutSwitch,
  LetterKeyboard,
  mountPuzzle,
  shownLetter,
  usePuzzle,
  useTypedKeys,
  WORD_CSS,
  wordText,
  type PuzzleHandle,
} from "@kefche/game-sdk/react";

import {
  BLACK,
  CELLS,
  configFrom,
  CONTENT,
  dailyPuzzle,
  engine,
  PACKS,
  SIZE,
  slotsOf,
  type Action,
  type Config,
  type Direction,
  type Pack,
  type Slot,
  type State,
} from "../engine";
import {
  localStreak,
  readDay,
  recordLocal,
  saveDay,
  SPREAD_SLOTS,
  untilNext,
  utcToday,
  type SavedDay,
} from "./daily";
import { createSounds, type Sounds } from "./sounds";

const timeKey = (config: Config) => (config.daily ? "daily" : "practice");
/** Literal keys for the wins by time. */
const SPREAD_KEYS = ["spread1", "spread2", "spread3", "spread4", "spread5", "spread6"] as const;
const DIR_KEYS: Record<Direction, string> = { across: "acrossN", down: "downN" };
/** Every square, in reading order. */
const SQUARES = Array.from({ length: CELLS }, (_, i) => i);
/** How long Reveal all waits for its second tap. */
const SURE_MS = 4000;

type Today =
  { status: "loading" } | { status: "none" } | { status: "ready"; day: string; puzzle: string };

interface Cursor {
  cell: number;
  dir: Direction;
}

/** The slot through a square in a direction, if any. */
const slotAt = (slots: readonly Slot[], cell: number, dir: Direction): Slot | undefined =>
  slots.find((s) => s.dir === dir && s.cells.includes(cell));

/** The slot to show for a cursor: its own direction's, or the other one's. */
function slotOf(slots: readonly Slot[], cursor: Cursor): Slot | undefined {
  return (
    slotAt(slots, cursor.cell, cursor.dir) ??
    slotAt(slots, cursor.cell, cursor.dir === "across" ? "down" : "across")
  );
}

/** The first square of a slot still empty (or its first). */
const firstEmpty = (s: State, slot: Slot): number =>
  slot.cells.find((c) => s.letters[c] === "") ?? slot.cells[0] ?? 0;

/** The cursor at the start of the slot `step` slots on from the current one. */
function stepSlot(s: State, slots: readonly Slot[], cursor: Cursor, step: number): Cursor {
  const current = slotOf(slots, cursor);
  const at = current ? slots.indexOf(current) : 0;
  // Across ones first, then down ones, as the lists show them.
  const ordered = [
    ...slots.filter((x) => x.dir === "across"),
    ...slots.filter((x) => x.dir === "down"),
  ];
  const from = current ? ordered.indexOf(current) : at;
  const next = ordered[(from + step + ordered.length * 2) % ordered.length];
  return next ? { cell: firstEmpty(s, next), dir: next.dir } : cursor;
}

/** How a finished game ended, in a line. */
function resultLine(s: State, ms: number, t: GameContext["t"]): string {
  if (!s.solved) return t("revealedNote");
  return t("solvedIn", { time: formatDuration(ms) });
}

function Game({
  context,
  seed,
  handle,
  sounds,
}: {
  context: GameContext;
  seed: string;
  handle: PuzzleHandle;
  sounds: Sounds;
}) {
  const { t, storage } = context;
  const pack: Pack = PACKS.find((p) => context.locale.startsWith(p)) ?? "en";
  const text = wordText(t);
  const puzzle = usePuzzle({
    context,
    seed,
    handle,
    engine,
    raceConfig: configFrom,
    timeKey,
    create: async (s, config) => {
      await CONTENT.load(config.pack);
      return engine.initialState(config, s);
    },
    // The results show the time; a puzzle given up says so.
    finishNote: (s) => (s.solved ? null : t("revealedNote")),
  });
  const state = puzzle.state;
  const playing = puzzle.screen === "playing";
  const [today, setToday] = useState<Today>({ status: "loading" });
  const [streak, setStreak] = useState<DailyStreak | null>(null);
  const [chosen, setChosen] = useState<Cursor>({ cell: -1, dir: "across" });
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const [shared, setShared] = useState(false);
  const [finalMs, setFinalMs] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const restoreRef = useRef<SavedDay | null>(null);
  const actionsRef = useRef<Action[]>([]);
  // Time spent on today's game on earlier visits.
  const [earlier, setEarlier] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

  // Today's puzzle, and the player's streak (the server's, or this device's).
  useEffect(() => {
    if (puzzle.racing) return;
    let live = true;
    void Promise.all([
      context.daily?.today(pack) ?? Promise.resolve(null),
      CONTENT.load(pack),
    ]).then(([found]) => {
      if (!live) return;
      const id = (found?.data as { puzzle?: unknown } | undefined)?.puzzle;
      setToday(
        found && typeof id === "string" && dailyPuzzle(pack, id)
          ? { status: "ready", day: found.day, puzzle: id }
          : { status: "none" },
      );
    });
    void (context.daily?.streak(pack) ?? Promise.resolve(null)).then((server) => {
      if (live) setStreak(server ?? localStreak(storage, pack, utcToday()));
    });
    return () => {
      live = false;
    };
  }, [context.daily, pack, puzzle.racing, storage]);

  // The countdown to the next puzzle, on the menu and at the end.
  useEffect(() => {
    if (playing) return;
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => {
      clearInterval(timer);
    };
  }, [playing]);

  // Today's game carries on from where it was left, once play starts.
  const restore = useEffectEvent(() => {
    const saved = restoreRef.current;
    restoreRef.current = null;
    if (!saved) return;
    for (const action of saved.actions) {
      if (puzzle.dispatch(action)) actionsRef.current.push(action);
    }
  });
  useEffect(() => {
    if (playing) restore();
  }, [playing]);

  // Reveal all's second tap waits a moment, then it asks again.
  useEffect(() => {
    if (!sure) return;
    const timer = setTimeout(() => {
      setSure(false);
    }, SURE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [sure]);

  function start(config: Config, saved: SavedDay | null = null) {
    restoreRef.current = saved;
    actionsRef.current = [];
    setEarlier(saved?.ms ?? 0);
    setNote("");
    setSure(false);
    setShared(false);
    setChosen({ cell: -1, dir: "across" });
    puzzle.start(config);
  }

  const slots = state ? slotsOf(state.puzzle) : [];
  // Until a square is chosen, the first square of the first word.
  const firstSlot = slots[0];
  const cursor: Cursor =
    state && chosen.cell >= 0 && state.letters[chosen.cell] !== BLACK
      ? chosen
      : { cell: firstSlot?.cells[0] ?? 0, dir: firstSlot?.dir ?? "across" };

  function finishDay(next: State) {
    const day = next.day;
    const ms = Math.round(earlier + puzzle.elapsedMs);
    setFinalMs(ms);
    if (day === null) return;
    const local = recordLocal(storage, next.pack, day, next.solved, ms);
    setStreak(local);
    void (
      context.daily?.finish(next.pack, { puzzle: next.puzzle.id, ms, solved: next.solved }) ??
      Promise.resolve(null)
    ).then((server) => {
      if (server) setStreak(server);
    });
  }

  /** Applies an action; keeps today's game on the device; the new state. */
  function act(action: Action): State | null {
    if (!state || !playing || handle.paused) return null;
    const next = puzzle.dispatch(action);
    if (!next) return null;
    actionsRef.current.push(action);
    if (next.day !== null)
      saveDay(storage, next.pack, next.day, {
        puzzle: next.puzzle.id,
        actions: actionsRef.current,
        ms: Math.round(earlier + puzzle.elapsedMs),
        over: next.over,
      });
    if (next.over) {
      sounds.play(next.solved ? "win" : "lose");
      finishDay(next);
    }
    return next;
  }

  function move(to: Cursor) {
    setChosen(to);
    setSure(false);
    // Focus follows the cursor while it's in the grid.
    if (gridRef.current?.contains(document.activeElement)) {
      requestAnimationFrame(() => {
        gridRef.current?.querySelector<HTMLElement>(`[data-cell="${String(to.cell)}"]`)?.focus();
      });
    }
  }

  function letter(ch: string) {
    if (!state) return;
    const slot = slotOf(slots, cursor);
    const next = act({ cell: cursor.cell, letter: ch });
    if (!next || next.over || !slot) {
      if (state.revealed[cursor.cell] && slot) move(advance(state, slot));
      return;
    }
    setNote("");
    vibrate(HAPTICS.tap, context.settings.haptics);
    move(advance(next, slot));
  }

  /** Where the cursor goes after a letter: the word's next empty square, or the next word. */
  function advance(s: State, slot: Slot): Cursor {
    const i = slot.cells.indexOf(cursor.cell);
    const after = slot.cells.slice(i + 1).find((c) => s.letters[c] === "");
    if (after !== undefined) return { cell: after, dir: slot.dir };
    const before = slot.cells.slice(0, i).find((c) => s.letters[c] === "");
    if (before !== undefined && slot.cells.some((c, k) => k > i && s.letters[c] !== "")) {
      return { cell: before, dir: slot.dir };
    }
    const nextCell = slot.cells[i + 1];
    if (nextCell !== undefined) return { cell: nextCell, dir: slot.dir };
    return stepSlot(s, slots, { cell: cursor.cell, dir: slot.dir }, 1);
  }

  function backspace() {
    if (!state || !playing || handle.paused) return;
    const slot = slotOf(slots, cursor);
    if (state.letters[cursor.cell] !== "" && !state.revealed[cursor.cell]) {
      act({ cell: cursor.cell, letter: "" });
      return;
    }
    if (!slot) return;
    const i = slot.cells.indexOf(cursor.cell);
    const back = slot.cells[i - 1];
    if (back === undefined) return;
    move({ cell: back, dir: slot.dir });
    if (state.letters[back] !== "" && !state.revealed[back]) act({ cell: back, letter: "" });
  }

  function choose(cell: number) {
    if (!state) return;
    if (cell === cursor.cell) {
      const other: Direction = cursor.dir === "across" ? "down" : "across";
      if (slotAt(slots, cell, other)) move({ cell, dir: other });
      return;
    }
    move({
      cell,
      dir: slotAt(slots, cell, cursor.dir)
        ? cursor.dir
        : cursor.dir === "across"
          ? "down"
          : "across",
    });
  }

  /** An arrow key: the next white square that way. */
  function arrow(dr: number, dc: number) {
    if (!state) return;
    const dir: Direction = dc !== 0 ? "across" : "down";
    let r = Math.floor(cursor.cell / SIZE);
    let c = cursor.cell % SIZE;
    for (;;) {
      r += dr;
      c += dc;
      if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) {
        if (dir !== cursor.dir && slotAt(slots, cursor.cell, dir)) move({ cell: cursor.cell, dir });
        return;
      }
      const cell = r * SIZE + c;
      if (state.letters[cell] !== BLACK) {
        move({ cell, dir: slotAt(slots, cell, dir) ? dir : cursor.dir });
        return;
      }
    }
  }

  const keys = playing && !!state && !state.over;
  useTypedKeys(
    state?.pack ?? pack,
    {
      onLetter: letter,
      onEnter: () => {
        if (state) move(stepSlot(state, slots, cursor, 1));
      },
      onBackspace: backspace,
    },
    keys,
  );
  const onArrow = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("input, textarea, select")) return;
    const moves: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const delta = moves[event.key];
    if (delta) {
      event.preventDefault();
      // Arabic's grid runs right to left, so left and right swap.
      arrow(delta[0], state?.pack === "ar" ? -delta[1] : delta[1]);
    } else if (event.key === "Delete") {
      event.preventDefault();
      if (state && state.letters[cursor.cell] !== "" && !state.revealed[cursor.cell])
        act({ cell: cursor.cell, letter: "" });
    }
  });
  useEffect(() => {
    if (!keys) return;
    const listener = (event: KeyboardEvent) => {
      onArrow(event);
    };
    window.addEventListener("keydown", listener);
    return () => {
      window.removeEventListener("keydown", listener);
    };
  }, [keys]);

  function check() {
    const next = act({ check: true });
    if (!next) return;
    const wrong = next.wrong.filter(Boolean).length;
    setNote(wrong === 0 ? t("checkAllRight") : t("checkWrong", { n: wrong }));
    sounds.play(wrong === 0 ? "right" : "wrong");
  }

  function reveal() {
    if (!state) return;
    const slot = slotOf(slots, cursor);
    const next = act({ reveal: cursor.cell });
    setNote("");
    if (next && !next.over && slot) move(advance(next, slot));
  }

  function revealAll() {
    if (!sure) {
      setSure(true);
      return;
    }
    setSure(false);
    act({ revealAll: true });
  }

  const nextIn = untilNext(now);
  const nextPuzzle = t("nextPuzzle", {
    h: Math.floor(nextIn / 3_600_000),
    m: Math.floor((nextIn % 3_600_000) / 60_000),
  });

  if (puzzle.screen === "menu" || puzzle.screen === "failed") {
    const saved = today.status === "ready" ? readDay(storage, pack, today.day) : null;
    const resumable =
      saved && today.status === "ready" && saved.puzzle === today.puzzle ? saved : null;
    return (
      <div className="gk gxw">
        <style>{KIT_CSS + WORD_CSS + CSS}</style>
        <h2 className="gxw-title">{t("chooseGame")}</h2>
        {puzzle.screen === "failed" && <p role="alert">{t("loadFailed")}</p>}
        <div className="gxw-choices">
          {today.status === "loading" ? (
            <p className="gxw-muted" aria-busy="true">
              {t("loadingToday")}
            </p>
          ) : today.status === "none" ? (
            <p className="gxw-muted">{t("noPuzzleToday")}</p>
          ) : resumable?.over ? (
            <div className="gxw-done" role="status">
              <p>{t("doneToday")}</p>
              <p className="gxw-muted">{nextPuzzle}</p>
            </div>
          ) : (
            <button
              type="button"
              className="gk-choice"
              onClick={() => {
                start({ pack, daily: { day: today.day, puzzle: today.puzzle } }, resumable);
              }}
            >
              {t("todaysPuzzle")}
              <span>{resumable ? t("continueDetail") : t("todaysDetail")}</span>
            </button>
          )}
          <button
            type="button"
            className="gk-choice"
            onClick={() => {
              start({ pack });
            }}
          >
            {t("practice")}
            <span>{t("practiceDetail")}</span>
          </button>
        </div>
        {streak && streak.played > 0 && <Stats streak={streak} t={t} />}
      </div>
    );
  }
  if (puzzle.screen === "loading" || !state) {
    return (
      <p className="gk" aria-busy="true">
        {t("loading")}
      </p>
    );
  }

  const over = state.over;
  const daily = state.day !== null;
  const current = slotOf(slots, cursor);
  const inWord = new Set(current?.cells ?? []);
  const numbers = new Map<number, number>();
  for (const slot of slots) {
    const first = slot.cells[0];
    if (first !== undefined) numbers.set(first, slot.number);
  }
  const shownMs = over && finalMs > 0 ? finalMs : earlier + puzzle.elapsedMs;
  const shareText = () => {
    const result = state.solved ? `✅ ${formatDuration(shownMs)}` : "❌";
    return daily
      ? t("shareDaily", { day: state.day ?? "", result })
      : t("sharePractice", { result });
  };
  /** Phones and tablets open their share sheet; elsewhere the text is copied. */
  async function share() {
    const body = shareText();
    try {
      if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text: body });
      } else {
        await navigator.clipboard.writeText(body);
        setShared(true);
      }
    } catch {
      // Cancelled, or the clipboard is off: nothing to say.
    }
  }

  const clueList = (dir: Direction) => (
    <section className="gxw-list" aria-label={t(dir === "across" ? "acrossTitle" : "downTitle")}>
      <h3>{t(dir === "across" ? "acrossTitle" : "downTitle")}</h3>
      <ol lang={state.pack}>
        {slots
          .filter((s) => s.dir === dir)
          .map((s) => (
            <li key={`${dir}${String(s.number)}`}>
              <button
                type="button"
                className="gxw-clue-btn"
                aria-current={current === s ? "true" : undefined}
                disabled={over}
                onClick={() => {
                  move({ cell: firstEmpty(state, s), dir });
                }}
              >
                <strong>{s.number}</strong> {s.clue}
              </button>
            </li>
          ))}
      </ol>
    </section>
  );

  return (
    <div className="gk gxw">
      <style>{KIT_CSS + WORD_CSS + CSS}</style>
      <div className="gk-hud">
        <span className="gk-chip">{daily ? t("todaysPuzzle") : t("practice")}</span>
        <span className="gk-stat">
          <span>{t("time")}</span> <strong>{formatDuration(shownMs)}</strong>
        </span>
      </div>
      {!over && current && (
        <div className="gxw-bar">
          <button
            type="button"
            className="gk-btn gxw-step"
            aria-label={t("prevClue")}
            onClick={() => {
              move(stepSlot(state, slots, cursor, -1));
            }}
          >
            <span aria-hidden="true">‹</span>
          </button>
          <p className="gxw-current" aria-live="polite" lang={state.pack}>
            <strong>{t(DIR_KEYS[current.dir], { n: current.number })}</strong> {current.clue}
          </p>
          <button
            type="button"
            className="gk-btn gxw-step"
            aria-label={t("nextClue")}
            onClick={() => {
              move(stepSlot(state, slots, cursor, 1));
            }}
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>
      )}
      <div
        className="gxw-grid"
        ref={gridRef}
        role="group"
        aria-label={t("grid")}
        lang={state.pack}
        dir={state.pack === "ar" ? "rtl" : "ltr"}
      >
        {SQUARES.map((cell) => {
          const ch = state.letters[cell] ?? BLACK;
          if (ch === BLACK) return <span key={cell} className="gxw-black" aria-hidden="true" />;
          const row = Math.floor(cell / SIZE) + 1;
          const col = (cell % SIZE) + 1;
          const shown = ch ? shownLetter(state.pack, ch) : "";
          const number = numbers.get(cell);
          const label = [
            shown ? t("cell", { row, col, letter: shown }) : t("cellEmpty", { row, col }),
            state.wrong[cell] ? t("cellWrong") : "",
            state.revealed[cell] ? t("cellRevealed") : "",
          ]
            .filter(Boolean)
            .join(", ");
          return (
            <button
              key={cell}
              type="button"
              className="gxw-cell"
              data-cell={cell}
              data-selected={!over && cell === cursor.cell ? "" : undefined}
              data-word={!over && inWord.has(cell) ? "" : undefined}
              data-wrong={state.wrong[cell] ? "" : undefined}
              data-revealed={state.revealed[cell] ? "" : undefined}
              tabIndex={cell === cursor.cell ? 0 : -1}
              aria-label={label}
              disabled={over}
              onClick={() => {
                choose(cell);
              }}
            >
              {/* Drawn by CSS, so a square's name is its letter alone. */}
              {number !== undefined && (
                <span className="gxw-num" data-num={number} aria-hidden="true" />
              )}
              <span aria-hidden="true">{shown}</span>
            </button>
          );
        })}
      </div>
      <p className="gxw-note" role="status">
        {note}
      </p>
      {over ? (
        <div className="gxw-end">
          <p className="gxw-result" role="status">
            {resultLine(state, shownMs, t)}
          </p>
          {state.solved && state.checks + state.reveals > 0 && (
            <p className="gxw-muted">
              {t("helpUsed", { checks: state.checks, reveals: state.reveals })}
            </p>
          )}
          <div className="gk-bar">
            <button
              type="button"
              className="gk-btn"
              onClick={() => {
                void share();
              }}
            >
              {t("share")}
            </button>
            {!puzzle.racing && daily && (
              <button
                type="button"
                className="gk-btn"
                onClick={() => {
                  start({ pack: state.pack });
                }}
              >
                {t("practice")}
              </button>
            )}
            {!puzzle.racing && (
              <button type="button" className="gk-btn" onClick={puzzle.menu}>
                {t("menu")}
              </button>
            )}
          </div>
          <p className="gxw-muted" role="status">
            {shared ? t("shared") : ""}
          </p>
          {daily && streak && <Stats streak={streak} t={t} />}
          {daily && <p className="gxw-muted">{nextPuzzle}</p>}
          {!daily && !puzzle.racing && state.solved && puzzle.newBest && <p>{t("newBest")}</p>}
        </div>
      ) : (
        <>
          <LetterKeyboard
            lang={state.pack}
            text={text}
            label={(ch) => shownLetter(state.pack, ch)}
            onLetter={letter}
            onEnter={() => {
              move(stepSlot(state, slots, cursor, 1));
            }}
            onBackspace={backspace}
          />
          <LayoutSwitch lang={state.pack} text={text} />
          <div className="gk-bar">
            <button type="button" className="gk-btn" onClick={check}>
              {t("check")}
            </button>
            <button
              type="button"
              className="gk-btn"
              disabled={state.revealed[cursor.cell]}
              onClick={reveal}
            >
              {t("revealSquare")}
            </button>
            <button type="button" className="gk-btn" aria-pressed={sure} onClick={revealAll}>
              {sure ? t("revealAllSure") : t("revealAll")}
            </button>
            {!puzzle.racing && (
              <button type="button" className="gk-btn" onClick={puzzle.menu}>
                {t("menu")}
              </button>
            )}
          </div>
        </>
      )}
      <div className="gxw-lists">
        {clueList("across")}
        {clueList("down")}
      </div>
    </div>
  );
}

/** The streak: games played, the share won, days in a row, and wins by time. */
function Stats({ streak, t }: { streak: DailyStreak; t: GameContext["t"] }) {
  const most = Math.max(1, ...streak.spread);
  const rate = streak.played === 0 ? 0 : Math.round((streak.won / streak.played) * 100);
  return (
    <section className="gxw-stats" aria-label={t("statsTitle")}>
      <dl className="gxw-numbers">
        <div>
          <dt>{t("played")}</dt>
          <dd>{streak.played}</dd>
        </div>
        <div>
          <dt>{t("won")}</dt>
          <dd>{t("percent", { n: rate })}</dd>
        </div>
        <div>
          <dt>{t("streak")}</dt>
          <dd>{streak.current}</dd>
        </div>
        <div>
          <dt>{t("bestStreak")}</dt>
          <dd>{streak.best}</dd>
        </div>
      </dl>
      <p className="gxw-spread-title">{t("spreadTitle")}</p>
      <ol className="gxw-spread">
        {SPREAD_KEYS.slice(0, SPREAD_SLOTS).map((key, i) => {
          const n = streak.spread[i] ?? 0;
          const label = t(key);
          return (
            <li key={key} aria-label={t("spreadRow", { label, n })}>
              <span aria-hidden="true">{label}</span>
              <span
                className="gxw-bar-fill"
                aria-hidden="true"
                style={{ inlineSize: `${String(Math.max(8, (n / most) * 100))}%` }}
              >
                {n}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function mount(container: HTMLElement, context: GameContext) {
  const sounds = createSounds(context);
  sounds.preload();
  return mountPuzzle(
    container,
    context,
    (seed, handle) => createElement(Game, { context, seed, handle, sounds }),
    () => {
      sounds.dispose();
    },
  );
}

const CSS = `
.gxw { max-width: 40rem; margin-inline: auto; --cell: min(3.6rem, 16vw); }
.gxw-title { margin: 0; font-size: 1.25rem; }
.gxw-choices { display: grid; gap: 0.6rem; width: 100%; max-width: 24rem; }
.gxw-muted { margin: 0; color: var(--text-muted); text-align: center; }
.gxw-done { display: grid; gap: 0.25rem; padding: 0.75rem 1rem; border-radius: 0.75rem; background: var(--surface-2); text-align: center; }
.gxw-done p { margin: 0; }
.gxw-bar { display: flex; align-items: center; gap: 0.4rem; width: 100%; max-width: 24rem; }
.gxw-step { padding-inline: 0; font-size: 1.4rem; }
.gxw-current { flex: 1; min-width: 0; overflow-wrap: anywhere; margin: 0; min-height: 2.75rem; display: flex; align-items: center; gap: 0.4rem; padding: 0.35rem 0.75rem; border-radius: 0.75rem; background: var(--surface-2); line-height: 1.3; }
.gxw-current strong { flex: none; }
.gxw-grid { display: grid; grid-template-columns: repeat(${String(SIZE)}, var(--cell)); gap: 2px; padding: 2px; background: var(--text); border-radius: 0.4rem; }
.gxw-black { background: var(--text); width: var(--cell); height: var(--cell); }
.gxw-cell { position: relative; display: grid; place-items: center; width: var(--cell); height: var(--cell); padding: 0; border: 0; background: var(--surface); color: var(--text); font: inherit; font-weight: 700; font-size: calc(var(--cell) * 0.5); line-height: 1; cursor: pointer; }
.gxw-cell:disabled { cursor: default; opacity: 1; }
.gxw-cell[data-word] { background: color-mix(in srgb, var(--accent) 22%, var(--surface)); }
.gxw-cell[data-selected] { background: var(--accent); color: var(--on-accent); }
.gxw-cell:focus-visible { outline: 3px solid var(--focus); outline-offset: -3px; z-index: 1; }
.gxw-num::before { content: attr(data-num); }
.gxw-num { position: absolute; top: 0.15rem; inset-inline-start: 0.2rem; font-size: calc(var(--cell) * 0.22); font-weight: 600; }
.gxw-cell[data-wrong]::after { content: ""; position: absolute; inset: 15%; background: linear-gradient(to top right, transparent calc(50% - 1.5px), var(--danger) calc(50% - 1.5px), var(--danger) calc(50% + 1.5px), transparent calc(50% + 1.5px)); pointer-events: none; }
.gxw-cell[data-revealed]::before { content: ""; position: absolute; top: 0; inset-inline-end: 0; border-style: solid; border-width: 0 calc(var(--cell) * 0.22) calc(var(--cell) * 0.22) 0; border-color: transparent var(--info) transparent transparent; }
.gxw-note { margin: 0; min-height: 1.5rem; font-weight: 600; text-align: center; }
.gxw-end { display: grid; justify-items: center; gap: 0.6rem; width: 100%; }
.gxw-result { margin: 0; font-size: 1.35rem; font-weight: 800; text-align: center; }
.gxw-lists { display: grid; gap: 1rem; width: 100%; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); }
.gxw-list h3 { margin: 0 0 0.35rem; font-size: 1rem; }
.gxw-list ol { display: grid; gap: 0.15rem; margin: 0; padding: 0; list-style: none; }
.gxw-clue-btn { display: block; width: 100%; min-height: 2.5rem; padding: 0.35rem 0.6rem; border: 0; border-radius: 0.5rem; background: transparent; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
.gxw-clue-btn:hover:not(:disabled) { background: var(--surface-2); }
.gxw-clue-btn[aria-current="true"] { background: color-mix(in srgb, var(--accent) 22%, var(--surface)); }
.gxw-clue-btn:disabled { cursor: default; }
.gxw-clue-btn:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.gxw-stats { display: grid; gap: 0.5rem; width: 100%; max-width: 24rem; }
.gxw-numbers { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem; margin: 0; text-align: center; }
.gxw-numbers dt { font-size: 0.8rem; color: var(--text-muted); }
.gxw-numbers dd { margin: 0; font-size: 1.4rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.gxw-spread-title { margin: 0; font-weight: 700; }
.gxw-spread { display: grid; gap: 0.25rem; margin: 0; padding: 0; list-style: none; }
.gxw-spread li { display: grid; grid-template-columns: 6.5rem 1fr; align-items: center; gap: 0.4rem; font-variant-numeric: tabular-nums; font-size: 0.875rem; }
.gxw-bar-fill { display: block; min-inline-size: 1.6rem; padding-inline: 0.4rem; border-radius: 0.3rem; background: var(--tile-miss); color: var(--tile-miss-ink); text-align: end; font-weight: 700; }
@media (forced-colors: active) {
  .gxw-cell[data-selected], .gxw-cell[data-word] { outline: 2px solid Highlight; outline-offset: -2px; }
}
`;
