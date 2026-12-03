// Full-screen game player (SPEC §9.1): loads the game's code when Play is
// pressed, mounts it, and owns the chrome around it: pause menu, mute, exit,
// results, screen wake lock. The game draws everything inside the stage.
// Turn-based games (Phase 4) first get a setup screen (seats, bots, timer)
// and a HUD with every seat, whose turn it is and the clocks. Real-time
// games (Phase 9) get the way into the online arena (context.arena): a
// guest identity when needed, and a guest's name asked for first. Their solo
// lives are plays of their own (context.lives), replayed by the server.
import {
  Bot,
  CalendarDays,
  LoaderCircle,
  Pause,
  Play,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { randomSeed, type GameCategory, type GameResult } from "@kefche/game-sdk";
import {
  HAPTICS,
  formatDuration,
  isMuted,
  setMuted as saveMuted,
  vibrate,
  type ArenaLives,
  type GameInstance,
  type MatchSetup,
  type TurnReport,
} from "@kefche/game-sdk/browser";
import { Button } from "@kefche/ui/components/button";

import { localStorageOrUndefined } from "@/features/account/account-state";
import { ensureIdentity } from "@/features/account/identity";
import { setPresenceContext } from "@/features/live/presence-context";
import { getSupabase } from "@/lib/supabase/client";

import { fetchDaily, startDaily, type DailyChallenge } from "./daily";
import { dailyAccess } from "./daily-puzzles";
import { loadGame } from "./loaders";
import { createPlayRecorder } from "./play-recorder";
import {
  buzzForResult,
  createLowTimeSound,
  gameSettingsFrom,
  gameStorage,
  Overlay,
  useGameMusic,
  useGameScreen,
} from "./player-parts";
import { createPlaySupply, isAccount, submitPlay } from "./plays";
import { playerProgress } from "./progress";
import { noteRecent } from "./recent";
import { rewardsState, type RewardsState } from "./rewards";
import { fill, resultText, seatName, type TurnStrings } from "./turn/labels";
import {
  loadChoice,
  saveChoice,
  toMatch,
  type SetupChoice,
  type TurnConfig,
  type TurnMode,
} from "./turn/match-setup";

import type { ResultsStrings } from "./GameResults";
import type { ArenaProps } from "./page-props";

// One lazy component for the setup screen and the HUD: loaded once, for setup.
const TurnUi = lazy(() => import("./turn/TurnUi").then((m) => ({ default: m.TurnUi })));
// The results screen, fetched as a game starts.
const loadResults = () => import("./GameResults");
const GameResults = lazy(loadResults);
const GuestProfileForm = lazy(() =>
  import("@/features/lobby/GuestProfileForm").then((m) => ({ default: m.GuestProfileForm })),
);

export interface PlayerStrings {
  play: string;
  loading: string;
  loadFailed: string;
  retry: string;
  pause: string;
  paused: string;
  resume: string;
  restart: string;
  exit: string;
  mute: string;
  unmute: string;
  won: string;
  gameOver: string;
  /** With a {score} placeholder already formatted for the locale. */
  score: string;
  time: string;
  playAgain: string;
  /** Sets the results aside to look at the finished game, and brings them back. */
  seeGame: string;
  showResults: string;
  /** "Play today's challenge" */
  daily: string;
  results: ResultsStrings;
}

interface Props {
  id: string;
  /** The manifest's version: a played game's record names it. */
  version: number;
  name: string;
  /** Picks the background music's mood. */
  category: GameCategory;
  locale: string;
  dir: "ltr" | "rtl";
  strings: PlayerStrings;
  /** The game's own UI strings (i18n/<locale>.json "ui"). */
  ui: Record<string, string>;
  /** Turn-based games: what the setup screen offers, and its text. */
  turn?: { config: TurnConfig; strings: TurnStrings };
  /** A real-time game (Phase 9): its lives aren't recorded as plays yet (step 9c). */
  realtime?: boolean;
  /** Real-time games: the online arena, when this build has one. */
  arena?: ArenaProps;
}

type Phase = "idle" | "setup" | "loading" | "playing" | "paused" | "finished" | "error";

const MODE_ICONS = { "solo-bots": Bot, hotseat: Users } as const;

const focusOnMount = (element: HTMLElement | null) => {
  element?.focus();
};

export function GamePlayer({
  id,
  version,
  name,
  category,
  locale,
  dir,
  strings,
  ui,
  turn,
  realtime = false,
  arena,
}: Props) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<GameResult | null>(null);
  // A line the game adds about its finish (a word puzzle's answer).
  const [note, setNote] = useState<string | null>(null);
  // The results set aside, to look at the finished game.
  const [resultsHidden, setResultsHidden] = useState(false);
  const [rewards, setRewards] = useState<RewardsState>({ kind: "none" });
  // Each game's number: a late answer about an earlier game is dropped.
  const gameRef = useRef(0);
  const [muted, setMuted] = useState(false);
  const [mode, setMode] = useState<TurnMode>("solo-bots");
  const [choice, setChoice] = useState<SetupChoice | null>(null);
  const [match, setMatch] = useState<MatchSetup | null>(null);

  // Online status: playing this game while a game is on (paused included).
  const inGame = phase === "playing" || phase === "paused";
  useEffect(() => {
    if (!inGame) return;
    setPresenceContext({ status: "playing", game: id });
    return () => {
      setPresenceContext({ status: "online" });
    };
  }, [inGame, id]);
  const [report, setReport] = useState<TurnReport | null>(null);
  const [codeReady, setCodeReady] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<GameInstance | null>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  // The main button of the pause, results or setup screen, focused when it opens.
  const overlayActionRef = useRef<HTMLButtonElement>(null);
  const storage = useRef(gameStorage(id)).current;
  const lowTimeSoundRef = useRef<ReturnType<typeof createLowTimeSound> | null>(null);
  // An account's games run on seeds the server issued, and their records go
  // back to it (Phase 7): the next play is asked for as the page loads.
  const [supply] = useState(() => createPlaySupply(id, version));
  const [recorder] = useState(() => createPlayRecorder());
  useEffect(() => {
    supply.prefetch();
  }, [supply]);
  // The daily challenge (?daily, from the home page): offered when it's this
  // game today. Its games run with the day's settings (as in a race) on the
  // day's seed, each on a play of its own for an account.
  const [daily, setDaily] = useState<DailyChallenge | null>(null);
  const dailyRef = useRef<DailyChallenge | null>(null);
  useEffect(() => {
    if (turn || realtime || !new URLSearchParams(location.search).has("daily")) return;
    void fetchDaily().then((today) => {
      if (today?.gameId === id) setDaily(today);
    });
  }, [id, turn, realtime]);

  const open = phase !== "idle";

  // A guest's name, asked for before their first online arena game.
  const [naming, setNaming] = useState<{ done: () => void; cancel: () => void } | null>(null);
  const arenaAccess = arena && {
    url: arena.url,
    token: async () => {
      const supabase = await getSupabase();
      if (!supabase) throw new Error("no_supabase");
      const identity = await ensureIdentity(supabase);
      if (identity.guest && identity.nickname === null) {
        await new Promise<void>((resolve, reject) => {
          setNaming({
            done: () => {
              setNaming(null);
              resolve();
            },
            cancel: () => {
              setNaming(null);
              reject(new Error("cancelled"));
            },
          });
        });
      }
      // A stored session past its expiry is refreshed here.
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("no_session");
      return data.session.access_token;
    },
  };

  // Real-time games: each solo life is a play of its own (Phase 9 step 9c).
  const lives: ArenaLives = {
    start: () => {
      const play = supply.take();
      recorder.start(play);
      return play?.seed ?? randomSeed();
    },
    finish: async (life) => {
      const record = recorder.finishLife({ id, version }, life);
      return record ? ((await submitPlay(record))?.xpGained ?? null) : null;
    },
  };

  /** The next game's seed: the ready play's, or a local one (not recorded). */
  function nextSeed(): string {
    if (realtime) return randomSeed();
    const play = supply.take();
    recorder.start(play);
    return play?.seed ?? randomSeed();
  }

  async function mount(seed: string, setup: MatchSetup | null) {
    instanceRef.current?.destroy();
    instanceRef.current = null;
    setPhase("loading");
    setResult(null);
    setReport(null);
    setRewards({ kind: "none" });
    gameRef.current += 1;
    void loadResults().catch(() => undefined);
    setMuted(isMuted());
    try {
      const game = await loadGame(id);
      const dailyPuzzle = dailyAccess(id);
      const stage = stageRef.current;
      if (!stage) return;
      instanceRef.current = game.mount(stage, {
        locale,
        dir,
        seed,
        t: (key, values) => fill(ui[key] ?? key, values),
        settings: gameSettingsFrom(),
        storage,
        ...(setup ? { match: setup } : realtime ? {} : { log: recorder.log }),
        ...(dailyRef.current ? { race: { config: dailyRef.current.config } } : {}),
        ...(arenaAccess ? { arena: arenaAccess } : {}),
        ...(realtime ? { lives } : {}),
        progress: () => playerProgress(id),
        ...(dailyPuzzle ? { daily: dailyPuzzle } : {}),
        report: (event) => {
          if (event.type === "turn") {
            setReport((previous) => {
              warnLowTime(previous, event, setup);
              return event;
            });
          } else if (event.type === "finish") {
            buzzForResult(
              event.result,
              setup ? setup.seats.flatMap((seat, i) => (seat.kind === "human" ? [i] : [])) : [0],
            );
            setResult(event.result);
            setNote(event.note ?? null);
            setResultsHidden(false);
            setPhase("finished");
            const record = recorder.finish(
              { id, version },
              event.result,
              event.turns,
              setup,
              event.matchLog,
            );
            if (!isAccount()) {
              setRewards({ kind: "guest" });
            } else if (record) {
              const game = gameRef.current;
              setRewards({ kind: "saving" });
              void submitPlay(record).then((answer) => {
                if (gameRef.current === game) setRewards(rewardsState(answer));
              });
            }
          }
        },
      });
      noteRecent(localStorageOrUndefined(), id);
      setPhase("playing");
    } catch {
      setPhase("error");
    }
  }

  /** Colour in the HUD, plus a sound and a buzz when a person's time runs low. */
  function warnLowTime(previous: TurnReport | null, next: TurnReport, setup: MatchSetup | null) {
    const started = next.lowTime.some(
      (low, seat) => low && !previous?.lowTime[seat] && setup?.seats[seat]?.kind === "human",
    );
    if (!started) return;
    lowTimeSoundRef.current ??= createLowTimeSound();
    lowTimeSoundRef.current.play("low");
    vibrate(HAPTICS.hit, gameSettingsFrom().haptics);
  }

  function openSetup(next: TurnMode) {
    if (!turn) return;
    setMode(next);
    setChoice(loadChoice(storage, turn.config, next));
    setResult(null);
    setPhase("setup");
    setMuted(isMuted());
    // Fetch the game's code while the player picks seats.
    void loadGame(id).then(
      () => {
        setCodeReady(true);
      },
      () => {
        setCodeReady(true);
      },
    );
  }

  function beginMatch() {
    if (!turn || !choice) return;
    saveChoice(storage, mode, choice);
    const seed = nextSeed();
    const setup = toMatch(
      choice,
      turn.config,
      { you: turn.strings.you, player: turn.strings.player, bots: turn.strings.botNames },
      seed,
      locale,
    );
    setMatch(setup);
    void mount(seed, setup);
  }

  function pause() {
    instanceRef.current?.pause();
    recorder.pause();
    setPhase("paused");
  }
  function resume() {
    instanceRef.current?.resume();
    recorder.resume();
    setPhase("playing");
  }
  /** Today's challenge, on a play of its own (none for a guest: not recorded). */
  async function playDaily() {
    const today = dailyRef.current;
    if (!today) return;
    recorder.start(await startDaily(version));
    // A game set up as a race plays one round: each try is mounted afresh.
    await mount(today.seed, null);
  }

  function restart() {
    setResult(null);
    setReport(null);
    setRewards({ kind: "none" });
    gameRef.current += 1;
    if (dailyRef.current) void playDaily();
    else instanceRef.current?.restart(nextSeed());
    setPhase("playing");
  }
  function changeSetup() {
    instanceRef.current?.destroy();
    instanceRef.current = null;
    setResult(null);
    setReport(null);
    setPhase("setup");
  }
  function exit() {
    instanceRef.current?.destroy();
    instanceRef.current = null;
    setMatch(null);
    setReport(null);
    setPhase("idle");
  }

  // While open: no page scroll, screen stays awake, Escape pauses, tab
  // switches pause.
  useGameScreen(open);
  useGameMusic(category, phase === "playing");
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (instanceRef.current) pauseRef.current?.click();
      }
    };
    const onHidden = () => {
      if (document.hidden && instanceRef.current) pauseRef.current?.click();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [open]);

  // Move focus to the overlay's main button when the pause menu or the setup
  // screen opens (keyboard and screen-reader users land on it); the results
  // screen's focuses itself (focusOnMount).
  useEffect(() => {
    if (phase === "paused" || phase === "setup") {
      overlayActionRef.current?.focus();
    }
  }, [phase]);

  // The game is torn down if the page unmounts mid-game.
  useEffect(
    () => () => {
      instanceRef.current?.destroy();
      lowTimeSoundRef.current?.dispose();
    },
    [],
  );

  const scoreText =
    result?.score !== undefined
      ? fill(strings.score, { score: result.score.toLocaleString(locale) })
      : null;
  const timeText =
    result?.timeMs !== undefined
      ? fill(strings.time, { time: formatDuration(result.timeMs) })
      : null;
  const headline =
    result && match && turn
      ? resultText(result, match, turn.strings, locale)
      : result?.completed
        ? strings.won
        : strings.gameOver;
  // Only when running out of time loses; a per-move timer that plays a random
  // move leaves a zero on the clock without ending the match.
  const losesOnTime =
    match?.timer.kind === "clock" ||
    (match?.timer.kind === "per-move" && match.timer.onExpiry === "loss");
  const timedOut =
    result && match && losesOnTime
      ? match.seats.find((_, i) => report?.clocks[i] === 0)
      : undefined;
  /** One device, hidden information: who the device goes to next. */
  const handoffSeat = report?.handoff === undefined ? undefined : match?.seats[report.handoff];
  const handoffName = handoffSeat && turn ? seatName(handoffSeat, turn.strings) : null;
  const showHud =
    match && turn && (phase === "playing" || phase === "paused" || phase === "finished");

  return (
    <>
      {turn ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          {turn.config.modes.map((m) => {
            const Icon = MODE_ICONS[m];
            return (
              <Button
                key={m}
                size="lg"
                variant={m === turn.config.modes[0] ? "primary" : "outline"}
                className="w-full py-2 whitespace-normal sm:w-auto sm:min-w-48"
                onClick={() => {
                  openSetup(m);
                }}
              >
                <Icon aria-hidden="true" />
                {turn.strings.start[m]}
              </Button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          {daily && (
            <Button
              size="lg"
              className="w-full py-2 whitespace-normal sm:w-auto sm:min-w-48"
              onClick={() => {
                instanceRef.current?.destroy();
                instanceRef.current = null;
                dailyRef.current = daily;
                void playDaily();
              }}
            >
              <CalendarDays aria-hidden="true" />
              {strings.daily}
            </Button>
          )}
          <Button
            size="lg"
            variant={daily ? "outline" : "primary"}
            className="w-full py-2 whitespace-normal sm:w-auto sm:min-w-48"
            onClick={() => {
              dailyRef.current = null;
              void mount(nextSeed(), null);
            }}
          >
            <Play aria-hidden="true" />
            {strings.play}
          </Button>
        </div>
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-label={name}
        hidden={!open}
        className="fixed inset-0 z-[70] flex flex-col bg-bg pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex min-h-14 items-center gap-2 border-b border-border bg-surface ps-[max(0.75rem,env(safe-area-inset-left))] pe-[max(0.75rem,env(safe-area-inset-right))]">
          <h2 className="min-w-0 flex-1 truncate text-lg">{name}</h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label={muted ? strings.unmute : strings.mute}
            aria-pressed={muted}
            onClick={() => {
              saveMuted(!muted);
              setMuted(!muted);
            }}
          >
            {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
          </Button>
          <Button
            ref={pauseRef}
            variant="ghost"
            size="icon"
            aria-label={strings.pause}
            disabled={phase !== "playing"}
            onClick={pause}
          >
            <Pause aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label={strings.exit} onClick={exit}>
            <X aria-hidden="true" />
          </Button>
        </div>

        {showHud && (
          <Suspense fallback={null}>
            <TurnUi
              part="hud"
              seats={match.seats}
              locale={locale}
              timer={match.timer}
              report={report}
              strings={turn.strings}
            />
          </Suspense>
        )}

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-3">
          {/* The game centred by auto margins: one taller than the screen starts at the top and scrolls. */}
          <div ref={stageRef} className="gk-stage flex h-full w-full [&>*]:m-auto" />

          {naming && arena && (
            <div className="absolute inset-0 z-20 overflow-auto bg-bg p-4">
              <div className="mx-auto grid max-w-sm gap-4">
                <Suspense fallback={null}>
                  <GuestProfileForm
                    strings={arena.guest}
                    privacyHref={arena.privacy}
                    onDone={naming.done}
                  />
                </Suspense>
                <Button variant="ghost" onClick={naming.cancel}>
                  {arena.cancel}
                </Button>
              </div>
            </div>
          )}
          {phase === "setup" && turn && choice && (
            <div className="absolute inset-0 z-10 overflow-auto bg-bg p-4">
              <Suspense fallback={null}>
                <TurnUi
                  part="setup"
                  mode={mode}
                  config={turn.config}
                  choice={choice}
                  strings={turn.strings}
                  locale={locale}
                  loading={!codeReady}
                  startRef={overlayActionRef}
                  onChange={setChoice}
                  onStart={beginMatch}
                />
              </Suspense>
            </div>
          )}
          {phase === "loading" && (
            <p
              role="status"
              className="absolute inset-0 flex items-center justify-center gap-3 text-lg"
            >
              <LoaderCircle
                aria-hidden="true"
                className="size-6 animate-spin motion-reduce:animate-none"
              />
              {strings.loading}
            </p>
          )}
          {phase === "error" && (
            <Overlay>
              <p role="alert" className="text-lg">
                {strings.loadFailed}
              </p>
              <Button
                onClick={() => {
                  if (match) void mount(randomSeed(), match);
                  else void mount(randomSeed(), null);
                }}
              >
                {strings.retry}
              </Button>
            </Overlay>
          )}
          {phase === "playing" && handoffName !== null && turn && (
            <Overlay key={report?.handoff}>
              <p className="text-2xl font-semibold">
                {fill(turn.strings.handoffTitle, { name: handoffName })}
              </p>
              <p className="max-w-sm text-muted">
                {fill(turn.strings.handoffBody, { name: handoffName })}
              </p>
              <Button ref={focusOnMount} onClick={() => instanceRef.current?.reveal?.()}>
                {fill(turn.strings.handoffReady, { name: handoffName })}
              </Button>
            </Overlay>
          )}
          {phase === "paused" && (
            <Overlay>
              <p className="text-2xl font-semibold">{strings.paused}</p>
              <Button ref={overlayActionRef} onClick={resume}>
                {strings.resume}
              </Button>
              <Button variant="outline" onClick={restart}>
                {strings.restart}
              </Button>
              {turn && (
                <Button variant="outline" onClick={changeSetup}>
                  {turn.strings.changeSetup}
                </Button>
              )}
              <Button variant="ghost" onClick={exit}>
                {strings.exit}
              </Button>
            </Overlay>
          )}
          {phase === "finished" && !resultsHidden && (
            <Suspense fallback={null}>
              <GameResults
                headline={headline}
                details={
                  <>
                    {note && <p className="text-lg">{note}</p>}
                    {timedOut && turn && (
                      <p className="text-lg">
                        {fill(turn.strings.outOfTime, { name: seatName(timedOut, turn.strings) })}
                      </p>
                    )}
                    {scoreText && <p className="text-xl tabular-nums">{scoreText}</p>}
                    {timeText && <p className="text-lg tabular-nums">{timeText}</p>}
                  </>
                }
                result={result}
                rewards={rewards}
                game={name}
                locale={locale}
                dir={dir}
                strings={strings.results}
                placement={match ? "bottom" : "cover"}
              >
                {/* Focused as the screen opens, which can be after the code loads. */}
                <Button ref={focusOnMount} onClick={restart}>
                  {strings.playAgain}
                </Button>
                {turn && (
                  <Button variant="outline" onClick={changeSetup}>
                    {turn.strings.changeSetup}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    setResultsHidden(true);
                  }}
                >
                  {strings.seeGame}
                </Button>
                <Button variant="ghost" onClick={exit}>
                  {strings.exit}
                </Button>
              </GameResults>
            </Suspense>
          )}
        </div>
        {/* With the results set aside: a bar under the game, covering none of it. */}
        {phase === "finished" && resultsHidden && (
          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-border bg-surface p-3">
            <Button
              ref={focusOnMount}
              onClick={() => {
                setResultsHidden(false);
              }}
            >
              {strings.showResults}
            </Button>
            <Button variant="outline" onClick={restart}>
              {strings.playAgain}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
