// A room's match (SPEC §10.4, §10.5), full screen like the offline player: a
// short countdown, then the game with `context.online`. The room's host runs
// the match and everyone else mirrors it. The HUD shows who is away, and the
// results offer the host a rematch, which takes the room back to the lobby.
// In a rated room each player's actions also go to the server's record, and
// the results show the rating change the server works out from it. In a
// casual room each account reports the result it saw (Phase 7).
import { LoaderCircle, LogOut, Volume2, VolumeX } from "lucide-react";
import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";

import type { GameCategory, GameResult, Transport } from "@kefche/game-sdk";
import {
  isMuted,
  setMuted as saveMuted,
  type GameInstance,
  type OnlineMatch as OnlineContext,
  type TurnReport,
} from "@kefche/game-sdk/browser";
import { Button } from "@kefche/ui/components/button";

import { localStorageOrUndefined } from "@/features/account/account-state";
import type { PlayerStrings } from "@/features/games/GamePlayer";
import { loadGame } from "@/features/games/loaders";
import {
  buzzForResult,
  gameSettingsFrom,
  gameStorage,
  Overlay,
  useGameMusic,
  useGameScreen,
} from "@/features/games/player-parts";
import { isAccount, submitRoomResult, submitTableResult } from "@/features/games/plays";
import { noteRecent } from "@/features/games/recent";
import { rewardsState, type RewardsState } from "@/features/games/rewards";
import { fill, resultText, type TurnStrings } from "@/features/games/turn/labels";
import { send, type Supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.gen";

import { fetchRatedOutcome, recordRatedAction, type RatedOutcome } from "./rated-result";
import { roomErrorCode } from "./room-store";
import { measureServerOffset } from "./server-clock";

import type { RoomMatch } from "./room-match";
import type { RatedRoom } from "./room-settings";
import type { RoomStrings } from "./strings";

const TurnUi = lazy(() =>
  import("@/features/games/turn/TurnUi").then((m) => ({ default: m.TurnUi })),
);
const loadResults = () => import("@/features/games/GameResults");
const GameResults = lazy(loadResults);

const COUNTDOWN_S = 3;
/**
 * A rated game's clocks start this long after the match's start, on the
 * database's clock, for both browsers and for submit-match, which counts
 * white's time from then (supabase/functions/_shared/chess-rated.ts).
 */
export const RATED_COUNTDOWN_MS = COUNTDOWN_S * 1000;

interface Props {
  /** The room's chat, as a drawer opened from the match's bar. */
  chat: ReactNode;
  supabase: Supabase;
  transport: Transport;
  roomId: string;
  self: string;
  host: string | null;
  match: RoomMatch;
  seed: string;
  /** A rated room's pool and clock, or null. */
  rated: RatedRoom | null;
  /** Rated rooms: when the clocks start, on the database's clock (ms); the countdown ends then. */
  startsAt: number | null;
  /** Rated matchmaking's rooms: search for another rated game (they have no rematch). */
  onNewOpponent: () => void;
  /** A finished game's own page (the PGN and the players' ratings). */
  matchHref: (id: string) => string;
  /** Seats whose person is disconnected or has left. */
  away: readonly boolean[];
  /** The match just started (not a reload mid-match): count down first. */
  countdown: boolean;
  game: {
    id: string;
    name: string;
    category: GameCategory;
    ui: Record<string, string>;
    table: { url: string | null } | null;
  };
  locale: string;
  dir: "ltr" | "rtl";
  strings: RoomStrings;
  player: PlayerStrings;
  turn: TurnStrings;
  onLeave: () => void;
}

export function OnlineMatch({
  chat,
  supabase,
  transport,
  roomId,
  self,
  host,
  match,
  seed,
  rated,
  startsAt,
  onNewOpponent,
  matchHref,
  away,
  countdown,
  game,
  locale,
  dir,
  strings: s,
  player,
  turn,
  onLeave,
}: Props) {
  // A rated game counts down to `startsAt`, unless that is long past (a reload).
  const [count, setCount] = useState(() =>
    startsAt === null
      ? countdown
        ? COUNTDOWN_S
        : 0
      : Date.now() > startsAt + 10_000
        ? 0
        : COUNTDOWN_S,
  );
  const [loadFailed, setLoadFailed] = useState(false);
  // A game with hidden information can't be played online without the arena server's table.
  const failed = loadFailed || game.table?.url === null;
  const [attempt, setAttempt] = useState(0);
  const [report, setReport] = useState<TurnReport | null>(null);
  // A real-time match reports no turns: it says when it has started instead.
  const [started, setStarted] = useState(false);
  // A real-time match whose server couldn't be reached (past the free plan's daily limit).
  const [unreachable, setUnreachable] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [muted, setMuted] = useState(isMuted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef(host);
  const hostHandlersRef = useRef(new Set<(host: string | null) => void>());
  const isHost = host === self;
  const [rating, setRating] = useState<RatedOutcome | "checking" | null>(null);
  const [rewards, setRewards] = useState<RewardsState>({ kind: "none" });
  // Each player's actions reach the server's record in the order taken.
  const recordingRef = useRef<Promise<void>>(Promise.resolve());
  const isRated = rated !== null;
  const seat = match.setup.localSeat;
  useGameScreen(true);
  useGameMusic(game.category, result === null);

  // The session reads the host through a getter and hears of changes.
  useEffect(() => {
    hostRef.current = host;
    for (const handler of hostHandlersRef.current) handler(host);
  }, [host]);

  useEffect(() => {
    if (startsAt !== null || count <= 0) return;
    const timer = setTimeout(() => {
      setCount(count - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [count, startsAt]);

  // Rated: the countdown ends at `startsAt` on the database's clock, the
  // moment the server starts white's clock, however late this browser heard
  // of the pairing.
  useEffect(() => {
    if (startsAt === null) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void measureServerOffset(supabase).then((offset) => {
      const tick = () => {
        if (stopped) return;
        const left = Math.ceil((startsAt - (Date.now() + (offset ?? 0))) / 1000);
        // A game already under way (a device clock far off guessed so) stays on.
        setCount((now) => (now === 0 ? 0 : Math.min(COUNTDOWN_S, Math.max(0, left))));
        if (left > 0) timer = setTimeout(tick, 200);
      };
      tick();
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [startsAt, supabase]);

  // Loaded during the countdown, so the board is up the moment it ends.
  useEffect(() => {
    loadGame(game.id).catch(() => undefined);
    loadResults().catch(() => undefined);
  }, [game.id]);

  const finished = useEffectEvent((over: GameResult) => {
    if (seat !== undefined) buzzForResult(over, [seat]);
    setResult(over);
    // The host records the end; the room then offers a rematch.
    if (hostRef.current === self) send(supabase.rpc("finish_room", { p_room: roomId }));
    // Casual: each account reports what it saw; the match counts when the
    // reports agree. A table reports its match itself; each account asks for its record.
    if (!isRated && seat !== undefined) {
      if (isAccount()) {
        setRewards({ kind: "saving" });
        const asked = game.table
          ? submitTableResult(roomId, seed)
          : submitRoomResult(roomId, seed, over);
        void asked.then((answer) => {
          if (!closedRef.current) setRewards(rewardsState(answer));
        });
      } else {
        setRewards({ kind: "guest" });
      }
    }
    // The players ask the server for the rated result (each its own rating).
    if (isRated && seat !== undefined) {
      setRating("checking");
      setRewards({ kind: "saving" });
      void fetchRatedOutcome(supabase, { roomId, seed, seat }, () => closedRef.current).then(
        (outcome) => {
          if (!outcome) return;
          setRating(outcome);
          setRewards(rewardsState(outcome.kind === "rated" ? outcome.rewards : null));
        },
      );
    }
  });
  const closedRef = useRef(false);
  useEffect(
    () => () => {
      closedRef.current = true;
    },
    [],
  );

  useEffect(() => {
    if (count > 0) return;
    let instance: GameInstance | null = null;
    let cancelled = false;
    const online: OnlineContext = {
      transport,
      roomId,
      self,
      seatMembers: match.seatMembers,
      host: () => hostRef.current,
      claimHost: async (from) => {
        // No `p_from` means "nobody hosts" (the host's account was deleted).
        const { error: rpcError } = await supabase.rpc("claim_host", {
          p_room: roomId,
          ...(from === null ? {} : { p_from: from }),
        });
        return !rpcError;
      },
      onHostChange: (handler) => {
        hostHandlersRef.current.add(handler);
        return () => hostHandlersRef.current.delete(handler);
      },
      ...(isRated
        ? {
            rated: true,
            recordAction: (_seat: number, action: unknown) => {
              recordingRef.current = recordingRef.current
                .then(() => recordRatedAction(supabase, roomId, action as Json))
                .catch(() => undefined);
            },
          }
        : {}),
    };
    // A game with hidden information plays only on a table: never with a host who could see it all.
    const table = game.table;
    if (table) {
      if (table.url === null) return;
      online.table = {
        url: table.url,
        token: async () => {
          const { data } = await supabase.auth.getSession();
          if (!data.session) throw new Error("signed_out");
          return data.session.access_token;
        },
      };
    }
    loadGame(game.id).then(
      (module) => {
        const stage = stageRef.current;
        if (cancelled || !stage) return;
        instance = module.mount(stage, {
          locale,
          dir,
          seed,
          t: (key, values) => fill(game.ui[key] ?? key, values),
          settings: gameSettingsFrom(),
          storage: gameStorage(game.id),
          match: match.setup,
          online,
          report: (event) => {
            if (event.type === "turn") setReport(event);
            else if (event.type === "start") setStarted(true);
            else if (event.type === "unreachable") setUnreachable(true);
            else if (event.type === "finish") finished(event.result);
          },
        });
        noteRecent(localStorageOrUndefined(), game.id);
      },
      () => {
        if (!cancelled) setLoadFailed(true);
      },
    );
    return () => {
      cancelled = true;
      // The game has its own React root, which can't unmount while this one
      // commits (the room going back to the lobby): right after it instead.
      const closing = instance;
      queueMicrotask(() => closing?.destroy());
    };
  }, [count, attempt, transport, roomId, self, match, seed, game, locale, dir, supabase, isRated]);

  async function rematch() {
    setBusy(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc("reopen_room", { p_room: roomId });
    setBusy(false);
    if (rpcError) {
      setError(s.errors[roomErrorCode(rpcError)]);
    }
  }

  const spectating = match.setup.localSeat === undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={game.name}
      className="fixed inset-0 z-[70] flex flex-col bg-bg pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex min-h-14 items-center gap-2 border-b border-border bg-surface ps-[max(0.75rem,env(safe-area-inset-left))] pe-[max(0.75rem,env(safe-area-inset-right))]">
        <h2 className="min-w-0 flex-1 truncate text-lg">
          {game.name}
          {rated && (
            <span className="ms-2 rounded-full bg-surface-2 px-2 py-0.5 align-middle text-sm font-semibold">
              {fill(s.rated.badge, { pool: s.rated.pools[rated.pool] ?? rated.pool })}
            </span>
          )}
        </h2>
        {chat}
        <Button
          variant="ghost"
          size="icon"
          aria-label={muted ? player.unmute : player.mute}
          aria-pressed={muted}
          onClick={() => {
            saveMuted(!muted);
            setMuted(!muted);
          }}
        >
          {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </Button>
        <Button variant="ghost" size="icon" aria-label={s.leave} onClick={onLeave}>
          <LogOut aria-hidden="true" className="rtl:-scale-x-100" />
        </Button>
      </div>

      {count === 0 && (
        <Suspense fallback={null}>
          <TurnUi
            part="hud"
            seats={match.setup.seats}
            locale={locale}
            timer={match.setup.timer}
            report={report}
            strings={turn}
            away={{ seats: away, label: s.away }}
          />
        </Suspense>
      )}
      {spectating && <p className="bg-surface-2 px-3 py-1 text-center text-sm">{s.spectating}</p>}

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-3">
        <div ref={stageRef} className="gk-stage flex h-full w-full items-center justify-center" />

        {count > 0 && (
          <Overlay>
            <p role="status" className="text-3xl font-semibold tabular-nums">
              {fill(s.countdown, { seconds: count.toLocaleString(locale) })}
            </p>
          </Overlay>
        )}
        {count === 0 && !report && !started && !failed && !unreachable && (
          <p
            role="status"
            className="absolute inset-0 flex items-center justify-center gap-3 text-lg"
          >
            <LoaderCircle
              aria-hidden="true"
              className="size-6 animate-spin motion-reduce:animate-none"
            />
            {player.loading}
          </p>
        )}
        {failed && (
          <Overlay>
            <p role="alert" className="text-lg">
              {player.loadFailed}
            </p>
            <Button
              onClick={() => {
                setLoadFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              {player.retry}
            </Button>
          </Overlay>
        )}
        {unreachable && !result && (
          <Overlay>
            <p role="alert" className="text-lg">
              {s.matchUnreachable}
            </p>
            <Button
              onClick={() => {
                setUnreachable(false);
                setAttempt(attempt + 1);
              }}
            >
              {player.retry}
            </Button>
            {/* Leaving goes back to the game's page, which offers bots on this device. */}
            <Button variant="ghost" onClick={onLeave}>
              {s.playBots}
            </Button>
          </Overlay>
        )}
        {result && (
          <Suspense fallback={null}>
            <GameResults
              headline={resultText(result, match.setup, turn, locale)}
              result={result}
              rewards={rewards}
              {...(rating
                ? {
                    rating: (
                      <RatingLine
                        rating={rating}
                        strings={s.rated}
                        locale={locale}
                        matchHref={matchHref}
                      />
                    ),
                  }
                : {})}
              game={game.name}
              locale={locale}
              dir={dir}
              strings={player.results}
              placement="bottom"
            >
              {/* Rated matchmaking's rooms play one game; a lobby, rated or not, offers a rematch. */}
              {rated && !rated.lobby ? (
                !spectating && <Button onClick={onNewOpponent}>{s.rated.newOpponent}</Button>
              ) : isHost ? (
                <Button disabled={busy} onClick={() => void rematch()}>
                  {s.rematch}
                </Button>
              ) : (
                <p className="text-muted">{s.waitingHost}</p>
              )}
              <Button variant="ghost" onClick={onLeave}>
                {s.leave}
              </Button>
              {error && (
                <p role="alert" className="font-semibold text-danger">
                  {error}
                </p>
              )}
            </GameResults>
          </Suspense>
        )}
      </div>
    </div>
  );
}

function RatingLine({
  rating,
  strings: r,
  locale,
  matchHref,
}: {
  rating: RatedOutcome | "checking";
  strings: RoomStrings["rated"];
  locale: string;
  matchHref: (id: string) => string;
}) {
  if (rating === "checking") return <p className="text-muted">{r.checking}</p>;
  if (rating.kind === "review") return <p className="text-muted">{r.review}</p>;
  if (rating.kind === "failed") return <p className="text-muted">{r.failed}</p>;
  const whole = (n: number) => Math.round(n).toLocaleString(locale);
  const change = new Intl.NumberFormat(locale, { signDisplay: "exceptZero" }).format(
    Math.round(rating.after) - Math.round(rating.before),
  );
  return (
    <>
      <p role="status" className="text-lg font-semibold tabular-nums">
        {fill(r.change, { before: whole(rating.before), after: whole(rating.after), change })}
      </p>
      <a
        href={matchHref(rating.matchId)}
        className="font-semibold text-link underline-offset-4 hover:underline"
      >
        {r.viewGame}
      </a>
    </>
  );
}
