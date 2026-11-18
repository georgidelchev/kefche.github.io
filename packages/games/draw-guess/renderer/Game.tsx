// Draw & Guess: the players (points, who's drawing, who has guessed), the
// word (the drawer's, blanks for the others until they guess it), the
// drawing, and the guesses. The drawer chooses a word, then draws with a
// finger, mouse or pen: colours, three brush sizes, undo and clear; the
// strokes go to the others every 100 ms over the table's relay, never
// recorded. Everyone else types guesses; a close one gets a private hint.
// Between turns the last word shows, and at the end every word drawn.
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

import type {
  GameContext,
  RelayChannel,
  Relayed,
  TurnSession,
  TurnViewStore,
} from "@kefche/game-sdk/browser";
import { KIT_CSS, seatStyle, useTurnFeedback, WORD_CSS, WordInput } from "@kefche/game-sdk/react";

import {
  drawerOf,
  guessOf,
  HIDDEN,
  MAX_GUESS,
  MAX_GUESSES,
  over,
  WORDS,
  type Action,
  type Guess,
  type State,
} from "../engine";
import {
  applyOp,
  COLOURS,
  HEIGHT,
  paint,
  relaySchema,
  SIZES,
  WIDTH,
  type Op,
  type Stroke,
} from "./canvas";

import type { Sounds } from "./sounds";

interface Props {
  context: GameContext;
  store: TurnViewStore<State, Action>;
  session: TurnSession<Action>;
  sounds: Sounds;
}

/** How often the drawer's strokes go out. */
const RELAY_MS = 100;
/** How long a "really give up?" question waits for its answer. */
const SURE_MS = 4000;
/** Literal keys for the colours' and sizes' names. */
const COLOUR_KEYS = [
  "colourBlack",
  "colourGrey",
  "colourRed",
  "colourOrange",
  "colourYellow",
  "colourGreen",
  "colourBlue",
  "colourPurple",
  "colourBrown",
  "colourWhite",
] as const;
const SIZE_KEYS = ["sizeSmall", "sizeMedium", "sizeLarge"] as const;

export function Game({ context, store, session, sounds }: Props) {
  const { t, match } = context;
  const view = useSyncExternalStore(store.subscribe, store.get);
  const names = match?.names ?? [];
  const name = (seat: number) => names[seat] ?? "";

  useTurnFeedback({
    context,
    view,
    moves: view?.state.moves ?? 0,
    sounds,
    onMove: (current) => {
      const st = current.state;
      const me = current.viewer;
      const last = st.guesses.at(-1);
      if (st.phase === "choose" && st.guesses.length === 0) sounds.play("turn");
      else if (last?.mark === "right") sounds.play("right");
      else if (last?.mark === "close" && last.seat === me) sounds.play("close");
    },
  });

  const s = view?.state;
  if (!view || !s) return <div className="gk" aria-busy="true" />;
  const pack = s.config.pack;
  const done = over(s);
  const drawer = drawerOf(s);
  // This browser's seat (online: always known; it isn't to move while guessing).
  const me = view.viewer ?? match?.localSeat ?? null;
  const drawing = !done && me === drawer;
  const word = (w: string) => w.toLocaleUpperCase(pack);
  const lastTurn = s.history.at(-1);

  return (
    <div className="gk gdg">
      <style>{KIT_CSS + WORD_CSS + CSS}</style>
      <ol className="gdg-players" aria-label={t("scores")}>
        {s.scores.map((points, seat) => (
          <li
            // eslint-disable-next-line @eslint-react/no-array-index-key -- one line per seat
            key={seat}
            style={seatStyle(seat)}
            data-drawing={!done && seat === drawer ? "" : undefined}
          >
            <span>{name(seat)}</span> <strong>{t("points", { n: points })}</strong>
            {!done && seat === drawer && <span className="gdg-tag">{t("drawingTag")}</span>}
            {s.found.includes(seat) && <span className="gdg-tag">{t("guessedTag")}</span>}
          </li>
        ))}
      </ol>

      {!done && (
        <p className="gdg-turn">
          {t("turnOf", { n: s.turn + 1, total: s.config.rounds * s.players })}
        </p>
      )}

      {lastTurn && s.phase === "choose" && !done && (
        <p className="gdg-last" role="status">
          {t("wordWas", {
            word: word(lastTurn.word),
            n: lastTurn.found.length,
          })}
        </p>
      )}

      {!done && s.phase === "choose" && (
        <div className="gdg-choose">
          {drawing ? (
            <>
              <p>{t("chooseWord")}</p>
              <div className="gk-bar">
                {s.choices.map((index, choose) => (
                  <button
                    // eslint-disable-next-line @eslint-react/no-array-index-key -- three fixed choices
                    key={choose}
                    type="button"
                    className="gk-btn"
                    onClick={() => {
                      session.act(me, { choose });
                    }}
                  >
                    {word(WORDS[pack][index] ?? "")}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p>{t("choosing", { name: name(drawer) })}</p>
          )}
        </div>
      )}

      {!done && s.phase === "draw" && (
        <Round
          // A new turn starts a blank drawing.
          key={s.turn}
          context={context}
          s={s}
          me={me}
          drawing={drawing}
          session={session}
          name={name}
        />
      )}

      {done && (
        <section className="gdg-words" aria-label={t("wordsTitle")}>
          <h2>{t("wordsTitle")}</h2>
          <ol>
            {s.history.map((turn, i) => (
              <li
                // eslint-disable-next-line @eslint-react/no-array-index-key -- one line per turn
                key={i}
                style={seatStyle(turn.drawer)}
              >
                {t("historyLine", {
                  name: name(turn.drawer),
                  word: word(turn.word),
                  n: turn.found.length,
                })}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Round({
  context,
  s,
  me,
  drawing,
  session,
  name,
}: {
  context: GameContext;
  s: State;
  me: number | null;
  drawing: boolean;
  session: TurnSession<Action>;
  name: (seat: number) => string;
}) {
  const { t } = context;
  const pack = s.config.pack;
  const drawer = drawerOf(s);
  const [draft, setDraft] = useState("");
  const [sure, setSure] = useState(false);
  const found = me !== null && s.found.includes(me);
  const guessing = !drawing && me !== null && !found;
  const used = s.guesses.filter((g) => g.seat === me).length;
  const valid = guessOf(pack, draft) !== null;

  useEffect(() => {
    if (!sure) return;
    const id = setTimeout(() => {
      setSure(false);
    }, SURE_MS);
    return () => {
      clearTimeout(id);
    };
  }, [sure]);

  const send = () => {
    if (!guessing || !valid || used >= MAX_GUESSES) return;
    if (session.act(me, { guess: draft, turn: s.turn })) setDraft("");
  };

  const blanks = Array.from({ length: s.length }, () => "_").join(" ");
  const myClose = s.guesses.filter((g) => g.seat === me && g.mark === "close").at(-1);

  return (
    <div className="gdg-round">
      <p className="gdg-word" role="status">
        {drawing
          ? t("yourWord", { word: s.word.toLocaleUpperCase(pack) })
          : found
            ? t("youGotIt", { word: s.word.toLocaleUpperCase(pack) })
            : t("guessThis", { name: name(drawer), n: s.length })}
      </p>
      {!drawing && !found && (
        <p className="gdg-blanks" dir="ltr" aria-hidden="true">
          {blanks}
        </p>
      )}
      <Canvas
        context={context}
        turn={s.turn}
        drawer={drawer}
        drawing={drawing}
        relay={session.relay}
      />
      {drawing && (
        <button
          type="button"
          className="gk-btn"
          onClick={() => {
            if (!sure) {
              setSure(true);
              return;
            }
            if (me !== null) session.act(me, { end: true });
          }}
        >
          {sure ? t("giveUpSure") : t("giveUp")}
        </button>
      )}
      {guessing && (
        <form
          className="gdg-guess"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <WordInput
            lang={pack}
            value={draft}
            onChange={setDraft}
            onSubmit={send}
            label={t("guessLabel")}
            maxLength={MAX_GUESS}
          />
          <button
            type="submit"
            className="gk-btn"
            data-primary=""
            disabled={!valid || used >= MAX_GUESSES}
          >
            {t("guessSend")}
          </button>
          <p className="gdg-hint" role="status">
            {myClose
              ? t("closeHint", { guess: myClose.text.toLocaleUpperCase(pack) })
              : used >= MAX_GUESSES
                ? t("noGuessesLeft")
                : t("guessesLeft", { n: MAX_GUESSES - used })}
          </p>
        </form>
      )}
      <Feed context={context} s={s} me={me} name={name} />
    </div>
  );
}

/** The guesses so far, newest first, as this player may see them. */
function Feed({
  context,
  s,
  me,
  name,
}: {
  context: GameContext;
  s: State;
  me: number | null;
  name: (seat: number) => string;
}) {
  const { t } = context;
  const pack = s.config.pack;
  const line = (g: Guess) => {
    const who = g.seat === me ? t("you") : name(g.seat);
    const text = g.text === HIDDEN ? "" : g.text.toLocaleUpperCase(pack);
    if (g.mark === "right")
      return text === ""
        ? t("feedRight", { name: who })
        : t("feedRightWord", { name: who, guess: text });
    if (g.mark === "close") return t("feedClose", { name: who, guess: text });
    return text === ""
      ? t("feedHidden", { name: who })
      : t("feedWrong", { name: who, guess: text });
  };
  if (s.guesses.length === 0) return null;
  return (
    <section className="gdg-feed" aria-label={t("feedTitle")}>
      <ol>
        {s.guesses
          .map((g, i) => ({ g, i }))
          .reverse()
          .slice(0, 30)
          .map(({ g, i }) => (
            <li key={i} style={seatStyle(g.seat)} data-mark={g.mark}>
              {line(g)}
            </li>
          ))}
      </ol>
    </section>
  );
}

/**
 * The drawing. The drawer's pointer makes strokes, sent in batches; anyone
 * else's canvas replays the drawer's relays for this turn.
 */
function Canvas({
  context,
  turn,
  drawer,
  drawing,
  relay,
}: {
  context: GameContext;
  turn: number;
  drawer: number;
  drawing: boolean;
  relay: RelayChannel | undefined;
}) {
  const { t } = context;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const outboxRef = useRef<Op[]>([]);
  const penRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [colour, setColour] = useState(0);
  const [size, setSize] = useState(1);
  const [count, setCount] = useState(0);

  const redraw = () => {
    const el = canvasRef.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    paint(ctx, strokesRef.current, el.width / WIDTH);
  };

  const run = (op: Op, send: boolean) => {
    strokesRef.current = applyOp(strokesRef.current, op);
    if (send) outboxRef.current.push(op);
    redraw();
    setCount(strokesRef.current.length);
  };

  // Size the canvas to its box (sharp on high-density screens).
  const fit = useEffectEvent(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(el.clientWidth * ratio);
    el.height = Math.round((el.clientWidth * ratio * HEIGHT) / WIDTH);
    redraw();
  });
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    fit();
    const watch = new ResizeObserver(() => {
      fit();
    });
    watch.observe(el);
    return () => {
      watch.disconnect();
    };
  }, []);

  // The drawer's strokes go out every RELAY_MS.
  useEffect(() => {
    if (!drawing || !relay) return;
    const id = setInterval(() => {
      if (outboxRef.current.length === 0) return;
      if (relay.send(turn, { o: outboxRef.current })) outboxRef.current = [];
    }, RELAY_MS);
    return () => {
      clearInterval(id);
    };
  }, [drawing, relay, turn]);

  // Everyone's canvas takes the drawer's relays for this turn (the drawer's
  // too, after a reload: the table keeps the turn's relays).
  const relayed = useEffectEvent((r: Relayed) => {
    if (r.key !== turn || r.seat !== drawer) return;
    const parsed = relaySchema.safeParse(r.data);
    if (!parsed.success) return;
    for (const op of parsed.data.o) run(op, false);
  });
  useEffect(() => {
    if (!relay) return;
    return relay.listen((r) => {
      relayed(r);
    });
  }, [relay]);

  /** Where a pointer is on the drawing, in its own units. */
  const at = (box: DOMRect, e: { clientX: number; clientY: number }) => ({
    x: Math.max(0, Math.min(WIDTH, Math.round(((e.clientX - box.left) / box.width) * WIDTH))),
    y: Math.max(0, Math.min(HEIGHT, Math.round(((e.clientY - box.top) / box.height) * HEIGHT))),
  });

  return (
    <div className="gdg-board">
      <div
        className="gdg-paper"
        role="img"
        aria-label={drawing ? t("canvasDrawing") : t("canvasLabel", { n: count })}
      >
        <canvas
          ref={canvasRef}
          className="gdg-canvas"
          data-drawing={drawing ? "" : undefined}
          onPointerDown={(event) => {
            if (!drawing || penRef.current) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const { x, y } = at(event.currentTarget.getBoundingClientRect(), event);
            penRef.current = { id: event.pointerId, x, y };
            run([0, colour, size, x, y], true);
          }}
          onPointerMove={(event) => {
            const p = penRef.current;
            if (!drawing || p?.id !== event.pointerId) return;
            const points: number[] = [];
            const box = event.currentTarget.getBoundingClientRect();
            const native = event.nativeEvent;
            const all =
              typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
            for (const e of all.length > 0 ? all : [native]) {
              const { x, y } = at(box, e);
              // Points closer than 3 units add nothing a viewer would see.
              if (Math.abs(x - p.x) + Math.abs(y - p.y) < 3) continue;
              points.push(x, y);
              p.x = x;
              p.y = y;
            }
            if (points.length > 0) run([1, ...points], true);
          }}
          onPointerUp={() => {
            penRef.current = null;
          }}
          onPointerCancel={() => {
            penRef.current = null;
          }}
        />
      </div>
      {drawing && (
        <div className="gdg-tools">
          <div className="gdg-colours" role="radiogroup" aria-label={t("colours")}>
            {COLOURS.map((hex, i) => (
              <button
                key={hex}
                type="button"
                role="radio"
                aria-checked={colour === i}
                aria-label={t(COLOUR_KEYS[i] ?? "colourBlack")}
                className="gdg-swatch"
                style={{ background: hex }}
                onClick={() => {
                  setColour(i);
                }}
              />
            ))}
          </div>
          <div className="gk-bar">
            {SIZES.map((w, i) => (
              <button
                key={w}
                type="button"
                className="gk-btn"
                aria-pressed={size === i}
                onClick={() => {
                  setSize(i);
                }}
              >
                {t(SIZE_KEYS[i] ?? "sizeMedium")}
              </button>
            ))}
            <button
              type="button"
              className="gk-btn"
              disabled={count === 0}
              onClick={() => {
                run([2], true);
              }}
            >
              {t("undo")}
            </button>
            <button
              type="button"
              className="gk-btn"
              disabled={count === 0}
              onClick={() => {
                run([3], true);
              }}
            >
              {t("clear")}
            </button>
          </div>
          <p className="gdg-note">{t("drawNote")}</p>
        </div>
      )}
    </div>
  );
}

// The paper stays white in both themes, like a sheet of paper.
const CSS = `
.gdg { width: 100%; max-width: 44rem; margin-inline: auto; gap: 0.5rem; }
.gdg-players { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem; margin: 0; padding: 0; list-style: none; font-size: 0.85rem; }
.gdg-players li { display: inline-flex; gap: 0.3rem; align-items: baseline; padding: 0.05rem 0.55rem; border-radius: 999px; border: 2px solid var(--seat, var(--border)); font-variant-numeric: tabular-nums; }
.gdg-players li[data-drawing] { background: var(--surface-2); }
.gdg-tag { font-size: 0.75rem; color: var(--text-muted); }
.gdg-turn, .gdg-last { margin: 0; text-align: center; color: var(--text-muted); font-size: 0.9rem; }
.gdg-last { color: var(--text); font-weight: 600; }
.gdg-choose { display: grid; gap: 0.4rem; justify-items: center; text-align: center; }
.gdg-choose p { margin: 0; font-weight: 600; }
.gdg-round { display: grid; gap: 0.5rem; justify-items: center; width: 100%; }
.gdg-word { margin: 0; font-weight: 700; text-align: center; overflow-wrap: anywhere; }
.gdg-blanks { margin: 0; font-size: 1.4rem; font-weight: 700; letter-spacing: 0.1em; }
.gdg-board { display: grid; gap: 0.4rem; justify-items: center; width: 100%; }
.gdg-paper { width: 100%; max-width: 40rem; }
.gdg-canvas { display: block; width: 100%; aspect-ratio: 4 / 3; border-radius: 0.6rem; border: 2px solid var(--border-strong); background: #ffffff; touch-action: none; }
.gdg-canvas[data-drawing] { cursor: crosshair; }
.gdg-tools { display: grid; gap: 0.4rem; justify-items: center; width: 100%; }
.gdg-colours { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.3rem; }
.gdg-swatch { width: 2rem; height: 2rem; border-radius: 50%; border: 2px solid var(--border-strong); cursor: pointer; }
.gdg-swatch[aria-checked="true"] { outline: 3px solid var(--focus); outline-offset: 2px; }
.gdg-swatch:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
.gdg-note, .gdg-hint { margin: 0; font-size: 0.85rem; color: var(--text-muted); text-align: center; }
.gdg-guess { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.4rem; width: 100%; }
.gdg-guess .gk-input { flex: 1 1 10rem; }
.gdg-guess .gdg-hint { flex-basis: 100%; }
.gdg .gk-btn[data-primary] { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
.gdg-feed { width: 100%; max-width: 40rem; }
.gdg-feed ol { display: grid; gap: 0.2rem; margin: 0; padding: 0; list-style: none; font-size: 0.9rem; max-height: 12rem; overflow-y: auto; }
.gdg-feed li { padding-inline-start: 0.5rem; border-inline-start: 3px solid var(--seat, var(--border)); overflow-wrap: anywhere; }
.gdg-feed li[data-mark="right"] { font-weight: 700; }
.gdg-words { width: 100%; max-width: 40rem; }
.gdg-words h2 { margin: 0 0 0.3rem; font-size: 1rem; text-align: center; }
.gdg-words ol { display: grid; gap: 0.2rem; margin: 0; padding: 0; list-style: none; }
.gdg-words li { padding-inline-start: 0.5rem; border-inline-start: 3px solid var(--seat, var(--border)); }
@media (forced-colors: active) { .gdg-swatch { forced-color-adjust: none; } }
`;
