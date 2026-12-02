// Word Builder: the players' scores and tiles, the 15 × 15 board, your rack,
// and what your tiles make as you place them (the words and their points,
// or why the play won't do). Place a tile by choosing it and then a square,
// or type its letter onto the square in focus, which then moves on along
// the chosen direction (a second tap on a square turns it). A placed tile
// goes back with a tap, or Backspace. A blank asks which letter it is. Swap
// picks tiles to change; Pass asks twice. Every play is listed, newest
// first, and the end shows what the tiles left took or gave.
import { useEffect, useState, useSyncExternalStore } from "react";

import type { GameContext, TurnSession, TurnViewStore } from "@kefche/game-sdk/browser";
import {
  KIT_CSS,
  LetterKeyboard,
  seatStyle,
  gridStep,
  shownLetter,
  useGridFocus,
  useTurnFeedback,
  useTypedKeys,
  WORD_CSS,
  wordText,
} from "@kefche/game-sdk/react";

import {
  BLANK,
  BONUSES,
  canExchange,
  CENTRE,
  judge,
  over,
  RACK,
  SIZE,
  valueOf,
  type Action,
  type Bonus,
  type Pack,
  type Placed,
  type State,
} from "../engine";

import type { Sounds } from "./sounds";

interface Props {
  context: GameContext;
  store: TurnViewStore<State, Action>;
  session: TurnSession<Action>;
  sounds: Sounds;
}

/** How long a "really pass?" question waits for its answer. */
const SURE_MS = 4000;
const SQUARES = Array.from({ length: SIZE * SIZE }, (_, i) => i);
const COLUMNS = "ABCDEFGHIJKLMNO";

/** Literal keys for the bonus squares' tags and names. */
const BONUS_TAG: Readonly<Record<Exclude<Bonus, "">, string>> = {
  dl: "tagDl",
  tl: "tagTl",
  dw: "tagDw",
  tw: "tagTw",
};
const BONUS_NAME: Readonly<Record<Exclude<Bonus, "">, string>> = {
  dl: "bonusDl",
  tl: "bonusTl",
  dw: "bonusDw",
  tw: "bonusTw",
};
/** Literal keys for why a placement won't do. */
const REASON: Readonly<Record<string, string>> = {
  cells: "whyCells",
  line: "whyLine",
  gap: "whyGap",
  centre: "whyCentre",
  touch: "whyTouch",
  short: "whyShort",
  word: "whyWord",
};

/** A tile on the board or the rack: its letter, and its points (none for a blank). */
function Tile({ pack, letter, blank }: { pack: Pack; letter: string; blank: boolean }) {
  // The letter and points are drawn from attributes (CSS), so a square or a
  // rack tile is named by its label alone (WCAG 2.5.3).
  return (
    <span
      className="gwb-tile"
      data-blank={blank ? "" : undefined}
      data-letter={letter === BLANK ? "" : shownLetter(pack, letter)}
      data-points={blank || letter === BLANK ? undefined : String(valueOf(pack, letter))}
      aria-hidden="true"
    />
  );
}

interface Pending extends Placed {
  /** Which rack tile it is. */
  from: number;
}

/** A placed tile as the engine takes it. */
const toPlaced = ({ cell, letter, blank }: Pending): Placed =>
  blank ? { cell, letter, blank } : { cell, letter };

export function Game({ context, store, session, sounds }: Props) {
  const { match } = context;
  const view = useSyncExternalStore(store.subscribe, store.get);
  const names = match?.names ?? [];
  const name = (seat: number) => names[seat] ?? "";

  useTurnFeedback({
    context,
    view,
    moves: view?.state.moves ?? 0,
    sounds,
    onMove: (current) => {
      const play = current.state.plays.at(-1);
      sounds.play(play?.kind === "place" ? "word" : "pass");
    },
  });

  const s = view?.state;
  if (!view || !s) return <div className="gk" aria-busy="true" />;
  return (
    <Turn
      // A new move, or the device handed on, starts the turn's own state afresh.
      key={`${String(s.moves)}:${String(view.viewer)}`}
      context={context}
      s={s}
      human={view.humanSeat}
      viewer={view.viewer}
      thinking={view.thinking}
      session={session}
      sounds={sounds}
      name={name}
    />
  );
}

function Turn({
  context,
  s,
  human,
  viewer,
  thinking,
  session,
  sounds,
  name,
}: {
  context: GameContext;
  s: State;
  human: number | null;
  viewer: number | null;
  thinking: boolean;
  session: TurnSession<Action>;
  sounds: Sounds;
  name: (seat: number) => string;
}) {
  const { t } = context;
  const pack = s.config.pack;
  const done = over(s);
  // Whose rack shows: the person to move, or on one device the last viewer.
  const owner = human ?? viewer;
  const rack = owner === null ? [] : (s.racks[owner] ?? []);
  const mine = !done && human !== null && human === s.turn;

  const [order, setOrder] = useState(() => rack.map((_, i) => i));
  const [pending, setPending] = useState<Pending[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [across, setAcross] = useState(true);
  const [swapping, setSwapping] = useState(false);
  const [swapPicks, setSwapPicks] = useState<number[]>([]);
  const [blankAt, setBlankAt] = useState<{ cell: number; from: number } | null>(null);
  const [sure, setSure] = useState(false);

  useEffect(() => {
    if (!sure) return;
    const id = setTimeout(() => {
      setSure(false);
    }, SURE_MS);
    return () => {
      clearTimeout(id);
    };
  }, [sure]);

  const used = new Set(pending.map((p) => p.from));
  const pendingAt = new Map(pending.map((p) => [p.cell, p]));
  const lastPlay = s.plays.at(-1);
  const lastCells = new Set(lastPlay?.kind === "place" ? lastPlay.cells : []);
  const blankSet = new Set(s.blanks);
  const free = (cell: number) => s.board[cell] === "" && !pendingAt.has(cell);

  // Arabic is written right to left, so its board is mirrored: a word across
  // runs from the right, and the arrow keys follow what's on screen. (The
  // layout is the same under reflection.)
  const rtl = pack === "ar";
  const grid = useGridFocus({
    cols: SIZE,
    rows: SIZE,
    initial: CENTRE,
    step: (key, index) =>
      gridStep(
        rtl && key === "ArrowLeft" ? "ArrowRight" : rtl && key === "ArrowRight" ? "ArrowLeft" : key,
        index,
        SIZE,
        SIZE,
      ),
    onActivate: (cell) => {
      tapSquare(cell);
    },
  });

  /** The next free square after `cell` along the direction, or the same one at the edge. */
  const onward = (cell: number): number => {
    const step = across ? 1 : SIZE;
    for (let c = cell + step; c < SIZE * SIZE; c += step) {
      if (across && Math.floor(c / SIZE) !== Math.floor(cell / SIZE)) break;
      if (free(c)) return c;
    }
    return cell;
  };

  const place = (cell: number, from: number, letter?: string) => {
    const tile = rack[from];
    if (tile === undefined || !free(cell) || used.has(from)) return;
    if (tile === BLANK && letter === undefined) {
      setBlankAt({ cell, from });
      return;
    }
    const placed: Pending =
      tile === BLANK
        ? { cell, letter: letter ?? "", blank: true, from }
        : { cell, letter: tile, from };
    setPending((p) => [...p, placed]);
    setChosen(null);
    setBlankAt(null);
    sounds.play("tile");
    grid.setFocus(onward(cell));
  };

  function tapSquare(cell: number) {
    if (!mine || swapping) return;
    const here = pendingAt.get(cell);
    if (here) {
      setPending((p) => p.filter((x) => x.cell !== cell));
      return;
    }
    if (chosen !== null && free(cell)) {
      place(cell, chosen);
      return;
    }
    // A second tap on the square in focus turns the direction.
    if (cell === grid.focus) setAcross((a) => !a);
  }

  const typed = (letter: string) => {
    if (!mine || swapping) return;
    if (blankAt) {
      place(blankAt.cell, blankAt.from, letter);
      return;
    }
    const cell = grid.focus;
    if (!free(cell)) return;
    const from =
      order.find((i) => !used.has(i) && rack[i] === letter) ??
      order.find((i) => !used.has(i) && rack[i] === BLANK);
    if (from === undefined) return;
    place(cell, from, rack[from] === BLANK ? letter : undefined);
  };

  const backspace = () => {
    const last = pending.at(-1);
    if (!mine || !last) return;
    setPending((p) => p.slice(0, -1));
    grid.setFocus(last.cell);
  };

  const verdict =
    pending.length === 0 ? null : judge(pack, s.board, s.blanks, pending.map(toPlaced));

  const play = () => {
    if (!mine || !verdict?.ok) return;
    if (!session.act(human, { place: pending.map(toPlaced) })) sounds.play("wrong");
  };

  useTypedKeys(
    pack,
    {
      onLetter: typed,
      onBackspace: backspace,
      onEnter: () => {
        // On the board, Enter acts on the square in focus.
        if (document.activeElement?.closest(".gwb-board")) return;
        play();
      },
    },
    mine && !swapping,
  );

  const shuffle = () => {
    const keyed = order.map((i) => ({ i, key: Math.random() }));
    setOrder(keyed.sort((x, y) => x.key - y.key).map((x) => x.i));
  };

  const swap = () => {
    if (human === null || swapPicks.length === 0) return;
    session.act(human, { exchange: swapPicks.map((i) => rack[i] ?? "") });
  };

  const pass = () => {
    if (human === null) return;
    if (!sure) {
      setSure(true);
      return;
    }
    session.act(human, { pass: true });
  };

  const squareLabel = (cell: number): string => {
    const where = `${COLUMNS[cell % SIZE] ?? ""}${String(Math.floor(cell / SIZE) + 1)}`;
    const letter = pendingAt.get(cell)?.letter ?? s.board[cell] ?? "";
    if (letter !== "") {
      const blank = blankSet.has(cell) || pendingAt.get(cell)?.blank === true;
      return t(blank ? "squareBlank" : "squareLetter", {
        square: where,
        letter: shownLetter(pack, letter),
        points: valueOf(pack, letter),
      });
    }
    const bonus = BONUSES[cell] ?? "";
    const parts = [
      bonus === "" ? t("squareEmpty", { square: where }) : t(BONUS_NAME[bonus], { square: where }),
    ];
    if (cell === CENTRE && s.board.every((l) => l === "")) parts.push(t("centreNote"));
    return parts.join(", ");
  };

  const playLine = (i: number) => {
    const p = s.plays[i];
    if (!p) return "";
    if (p.kind === "pass") return t("logPass", { name: name(p.seat) });
    if (p.kind === "exchange") return t("logSwap", { name: name(p.seat), n: p.tiles });
    return t("logPlay", {
      name: name(p.seat),
      words: p.words.map((w) => w.word.toLocaleUpperCase(pack)).join(", "),
      points: p.score,
    });
  };

  return (
    <div className="gk gwb">
      <style>{KIT_CSS + WORD_CSS + CSS}</style>
      <div className="gwb-top">
        <ol className="gwb-players" aria-label={t("scores")}>
          {s.scores.map((points, seat) => (
            <li
              // eslint-disable-next-line @eslint-react/no-array-index-key -- one line per seat
              key={seat}
              style={seatStyle(seat)}
              data-turn={!done && seat === s.turn ? "" : undefined}
            >
              <span className="gwb-name">{name(seat)}</span>{" "}
              <strong>{t("points", { n: points })}</strong>{" "}
              <span className="gwb-muted">{t("tilesHeld", { n: s.racks[seat]?.length ?? 0 })}</span>
            </li>
          ))}
        </ol>
        <p className="gwb-bag">{t("bagLeft", { n: s.bag.length })}</p>
      </div>

      <div className="gwb-layout">
        <div className="gwb-board-wrap">
          <div
            className="gwb-board"
            role="grid"
            aria-label={t("boardLabel")}
            dir={rtl ? "rtl" : "ltr"}
            lang={pack}
            data-dir={across ? "across" : "down"}
          >
            {Array.from({ length: SIZE }, (_, r) => (
              <div key={r} role="row" className="gwb-row">
                {SQUARES.slice(r * SIZE, r * SIZE + SIZE).map((cell) => {
                  const focus = grid.cellProps(cell);
                  const p = pendingAt.get(cell);
                  const letter = p?.letter ?? s.board[cell] ?? "";
                  const bonus = BONUSES[cell] ?? "";
                  return (
                    <div
                      key={cell}
                      ref={focus.ref}
                      tabIndex={focus.tabIndex}
                      onFocus={focus.onFocus}
                      onKeyDown={focus.onKeyDown}
                      role="gridcell"
                      aria-label={squareLabel(cell)}
                      className="gwb-sq"
                      data-bonus={bonus === "" ? undefined : bonus}
                      data-centre={cell === CENTRE ? "" : undefined}
                      data-pending={p ? "" : undefined}
                      data-last={lastCells.has(cell) ? "" : undefined}
                      data-cursor={mine && cell === grid.focus && letter === "" ? "" : undefined}
                      onClick={() => {
                        grid.setFocus(cell);
                        tapSquare(cell);
                      }}
                    >
                      {letter !== "" ? (
                        <Tile
                          pack={pack}
                          letter={letter}
                          blank={blankSet.has(cell) || p?.blank === true}
                        />
                      ) : (
                        bonus !== "" && (
                          <span
                            className="gwb-tag"
                            data-tag={t(BONUS_TAG[bonus])}
                            aria-hidden="true"
                          />
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="gwb-side">
          {!done && (
            <p className="gwb-status" role="status">
              {mine
                ? swapping
                  ? t("swapPrompt")
                  : verdict === null
                    ? t(s.board.every((l) => l === "") ? "yourFirst" : "yourTurn")
                    : verdict.ok
                      ? t("playPreview", {
                          words: verdict.words
                            .map((w) => w.word.toLocaleUpperCase(pack))
                            .join(", "),
                          points: verdict.score,
                        })
                      : t(REASON[verdict.reason] ?? "whyCells", {
                          word: (verdict.word ?? "").toLocaleUpperCase(pack),
                        })
                : thinking
                  ? t("thinking", { name: name(s.turn) })
                  : t("waiting", { name: name(s.turn) })}
            </p>
          )}

          {owner !== null && rack.length > 0 && !done && (
            <div className="gwb-rack" role="group" aria-label={t("rackLabel")}>
              {order.map((i) => {
                const tile = rack[i];
                if (tile === undefined) return null;
                const gone = used.has(i);
                const picked = swapping ? swapPicks.includes(i) : chosen === i;
                return (
                  <button
                    key={i}
                    type="button"
                    className="gwb-rack-tile"
                    aria-pressed={picked}
                    disabled={!mine || gone}
                    data-gone={gone ? "" : undefined}
                    aria-label={
                      tile === BLANK
                        ? t("rackBlank")
                        : t("rackTile", {
                            letter: shownLetter(pack, tile),
                            points: valueOf(pack, tile),
                          })
                    }
                    onClick={() => {
                      if (swapping) {
                        setSwapPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
                        return;
                      }
                      setChosen((c) => (c === i ? null : i));
                    }}
                  >
                    <Tile pack={pack} letter={tile} blank={tile === BLANK} />
                  </button>
                );
              })}
            </div>
          )}

          {blankAt !== null && (
            <div className="gwb-blank" role="group" aria-label={t("blankPrompt")}>
              <p>{t("blankPrompt")}</p>
              <LetterKeyboard
                lang={pack}
                text={wordText(t)}
                label={(l) => shownLetter(pack, l)}
                onLetter={(l) => {
                  place(blankAt.cell, blankAt.from, l);
                }}
              />
              <button
                type="button"
                className="gk-btn"
                onClick={() => {
                  setBlankAt(null);
                }}
              >
                {t("cancel")}
              </button>
            </div>
          )}

          {mine && blankAt === null && (
            <div className="gk-bar gwb-actions">
              {swapping ? (
                <>
                  <button
                    type="button"
                    className="gk-btn"
                    data-primary=""
                    disabled={swapPicks.length === 0}
                    onClick={swap}
                  >
                    {t("swapThese", { n: swapPicks.length })}
                  </button>
                  <button
                    type="button"
                    className="gk-btn"
                    onClick={() => {
                      setSwapping(false);
                      setSwapPicks([]);
                    }}
                  >
                    {t("cancel")}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="gk-btn"
                    data-primary=""
                    disabled={!verdict?.ok}
                    onClick={play}
                  >
                    {t("play")}
                  </button>
                  <button
                    type="button"
                    className="gk-btn"
                    disabled={pending.length === 0}
                    onClick={() => {
                      setPending([]);
                    }}
                  >
                    {t("recall")}
                  </button>
                  <button type="button" className="gk-btn" onClick={shuffle}>
                    {t("shuffle")}
                  </button>
                  <button
                    type="button"
                    className="gk-btn"
                    disabled={!canExchange(s)}
                    onClick={() => {
                      setPending([]);
                      setSwapping(true);
                    }}
                  >
                    {t("swap")}
                  </button>
                  <button type="button" className="gk-btn" onClick={pass}>
                    {sure ? t("passSure") : t("pass")}
                  </button>
                </>
              )}
            </div>
          )}
          {mine && !swapping && !canExchange(s) && (
            <p className="gwb-muted gwb-note">{t("swapClosed", { n: RACK })}</p>
          )}
          {mine && !swapping && blankAt === null && (
            <p className="gwb-muted gwb-note">
              {t(across ? (rtl ? "typingAcrossRtl" : "typingAcross") : "typingDown")}
            </p>
          )}

          {done && s.final && (
            <ol className="gwb-final" aria-label={t("finalTitle")}>
              {s.scores.map((points, seat) => {
                const change = s.final?.[seat] ?? 0;
                return (
                  <li
                    // eslint-disable-next-line @eslint-react/no-array-index-key -- one line per seat
                    key={seat}
                    style={seatStyle(seat)}
                  >
                    <strong>{name(seat)}</strong>{" "}
                    {t("finalLine", {
                      points,
                      change: change > 0 ? `+${String(change)}` : String(change),
                    })}
                  </li>
                );
              })}
            </ol>
          )}

          {s.plays.length > 0 && (
            <section className="gwb-log" aria-label={t("logTitle")}>
              <h2 className="gwb-log-title">{t("logTitle")}</h2>
              <ol reversed>
                {s.plays
                  .map((p, i) => ({ p, i }))
                  .reverse()
                  .slice(0, 12)
                  .map(({ p, i }) => (
                    <li key={i} style={seatStyle(p.seat)}>
                      {playLine(i)}
                    </li>
                  ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// The board keeps its own colours in both themes, like a printed board; the
// bonus squares are told apart by their tags too, not only by colour.
const CSS = `
.gwb { width: 100%; max-width: 64rem; margin-inline: auto; gap: 0.5rem; }
.gwb-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.3rem 0.6rem; font-size: 0.8rem; }
.gwb-players { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem; margin: 0; padding: 0; list-style: none; }
.gwb-players li { padding: 0.05rem 0.5rem; border-radius: 999px; border: 2px solid var(--seat, var(--border)); font-variant-numeric: tabular-nums; }
@media (min-width: 48rem) { .gwb-top { font-size: 0.9rem; } }
.gwb-players li[data-turn] { background: var(--surface-2); }
.gwb-muted { color: var(--text-muted); }
.gwb-bag { margin: 0; text-align: center; color: var(--text-muted); }
.gwb-layout { display: grid; gap: 0.75rem; width: 100%; justify-items: center; }
@media (min-width: 64rem) { .gwb-layout { grid-template-columns: minmax(0, 38rem) minmax(16rem, 1fr); align-items: start; } }
.gwb-board-wrap { width: 100%; max-width: 38rem; container-type: inline-size; }
.gwb-board { display: grid; grid-template-rows: repeat(15, 1fr); aspect-ratio: 1; width: 100%; padding: 2px; gap: 1px; border-radius: 0.5rem; background: #3d3a33; touch-action: manipulation; user-select: none; }
.gwb-row { display: grid; grid-template-columns: repeat(15, 1fr); gap: 1px; }
.gwb-sq { position: relative; display: grid; place-items: center; min-width: 0; background: #e9e2cf; color: #1f1c16; cursor: pointer; font-size: 2.6cqi; }
.gwb-sq[data-bonus="dl"] { background: #b9dcf2; }
.gwb-sq[data-bonus="tl"] { background: #6fa8dc; }
.gwb-sq[data-bonus="dw"] { background: #f4c2c2; }
.gwb-sq[data-bonus="tw"] { background: #e57373; }
.gwb-sq[data-centre] { background: #f4c2c2; }
.gwb-sq[data-centre]:not(:has(.gwb-tile))::after { content: "★"; position: absolute; font-size: 4cqi; color: #1f1c16; }
.gwb-sq[data-centre] .gwb-tag { display: none; }
.gwb-sq:focus-visible { outline: 3px solid var(--focus); outline-offset: -1px; z-index: 1; }
.gwb-sq[data-cursor]::before { content: "→"; position: absolute; inset-block-start: 0; inset-inline-end: 1px; font-size: 2.4cqi; font-weight: 700; color: #1f1c16; }
.gwb-board[dir="rtl"] .gwb-sq[data-cursor]::before { content: "←"; }
.gwb-board[data-dir="down"] .gwb-sq[data-cursor]::before { content: "↓"; }
.gwb-tag { font-weight: 700; letter-spacing: -0.02em; line-height: 1; }
.gwb-tag::before { content: attr(data-tag); }
.gwb-tile { position: relative; display: grid; place-items: center; width: 100%; height: 100%; border-radius: 0.2rem; background: #f6dfa4; color: #231a0c; box-shadow: inset 0 -2px 0 rgb(0 0 0 / 0.25); }
.gwb-sq .gwb-tile { font-size: 4.4cqi; }
.gwb-tile::before { content: attr(data-letter); font-weight: 800; line-height: 1; }
.gwb-tile[data-points]::after { content: attr(data-points); position: absolute; inset-block-end: 6%; inset-inline-end: 8%; font-size: 0.45em; font-weight: 700; line-height: 1; }
.gwb-tile[data-blank]::before { color: #6b4f12; font-style: italic; }
.gwb-sq[data-pending] .gwb-tile { background: #ffe9a8; box-shadow: inset 0 0 0 2px #b7791f; }
.gwb-sq[data-last] .gwb-tile { box-shadow: inset 0 0 0 2px #2f6f4f; }
.gwb-side { display: grid; gap: 0.6rem; width: 100%; max-width: 38rem; justify-items: center; }
.gwb-status { margin: 0; min-height: 1.5rem; font-size: 0.95rem; text-align: center; font-weight: 700; overflow-wrap: anywhere; }
.gwb-rack { display: flex; justify-content: center; gap: 0.3rem; padding: 0.4rem; border-radius: 0.6rem; background: #5c4a32; }
.gwb-rack-tile { width: min(3rem, 11.5vw); height: min(3rem, 11.5vw); padding: 0; border: 0; border-radius: 0.3rem; background: none; font-size: min(1.6rem, 6vw); cursor: pointer; }
.gwb-rack-tile:disabled { cursor: default; }
.gwb-rack-tile[data-gone] { visibility: hidden; }
.gwb-rack-tile[aria-pressed="true"] { transform: translateY(-0.3rem); outline: 3px solid #f59e0b; outline-offset: 1px; }
.gwb-rack-tile:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
.gwb-blank { display: grid; gap: 0.4rem; justify-items: center; width: 100%; text-align: center; }
.gwb-blank p { margin: 0; font-weight: 600; }
.gwb-actions .gk-btn[data-primary] { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
.gwb-note { margin: 0; text-align: center; font-size: 0.875rem; }
.gwb-final { display: grid; gap: 0.3rem; margin: 0; padding: 0; list-style: none; text-align: center; }
.gwb-final li { padding: 0.3rem 0.8rem; border-radius: 0.6rem; border: 2px solid var(--seat, var(--border)); }
.gwb-log { width: 100%; }
.gwb-log-title { margin: 0 0 0.3rem; font-size: 1rem; text-align: center; }
.gwb-log ol { display: grid; gap: 0.2rem; margin: 0; padding: 0; list-style: none; font-size: 0.9rem; }
.gwb-log li { padding-inline-start: 0.5rem; border-inline-start: 3px solid var(--seat, var(--border)); overflow-wrap: anywhere; }
@media (prefers-reduced-motion: reduce) { .gwb-rack-tile[aria-pressed="true"] { transform: none; } }
@media (forced-colors: active) { .gwb-tile { border: 1px solid CanvasText; } .gwb-sq { border: 1px solid CanvasText; } }
`;
