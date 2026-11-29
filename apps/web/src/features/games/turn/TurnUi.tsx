// The setup screen and the HUD for turn-based games (Phase 4). Loaded by the
// player only for games of kind "turn", so other game pages don't carry it.
import { Bot, LoaderCircle, WifiOff } from "lucide-react";
import { useEffect, useId, type RefObject } from "react";

import type { BotDifficulty, Seat, TimerPreset } from "@kefche/game-sdk";
import type { TurnReport } from "@kefche/game-sdk/browser";
import { Button } from "@kefche/ui/components/button";
import { PlayerMarker, type PlayerSlot } from "@kefche/ui/components/player-marker";

import { botStrength, fill, formatClock, seatName, timerLabel, type TurnStrings } from "./labels";
import {
  fewestSeats,
  levelSeat,
  seatsFor,
  type SeatChoice,
  type SetupChoice,
  type TurnConfig,
  type TurnMode,
} from "./match-setup";

export const slot = (seat: number) => ((seat % 8) + 1) as PlayerSlot;

interface Option<T> {
  value: T;
  label: string;
}

export function Segmented<T extends string | number>({
  legend,
  hideLegend = false,
  value,
  options,
  onChange,
}: {
  legend: string;
  hideLegend?: boolean;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}) {
  const groupId = useId();
  // Longer lists (timers) go two to a row, so labels don't squeeze on phones.
  const layout = options.length > 3 ? "grid grid-cols-2" : "flex flex-wrap";
  return (
    <fieldset className="grid gap-1.5">
      <legend className={hideLegend ? "sr-only" : "mb-1.5 text-sm font-semibold"}>{legend}</legend>
      <div className={`${layout} gap-1 rounded-xl bg-surface-2 p-1`}>
        {options.map((option) => (
          <label key={String(option.value)} className="min-w-11 flex-1">
            <input
              type="radio"
              name={groupId}
              className="peer sr-only"
              checked={option.value === value}
              onChange={() => {
                onChange(option.value);
              }}
            />
            <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-sm font-semibold text-muted peer-checked:bg-surface peer-checked:text-text peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface SetupProps {
  mode: TurnMode;
  config: TurnConfig;
  choice: SetupChoice;
  strings: TurnStrings;
  locale: string;
  /** The game's code is still loading; Start waits for it. */
  loading: boolean;
  startRef: RefObject<HTMLButtonElement | null>;
  onChange: (choice: SetupChoice) => void;
  onStart: () => void;
}

function TurnSetup({
  mode,
  config,
  choice,
  strings: s,
  locale,
  loading,
  startRef,
  onChange,
  onStart,
}: SetupProps) {
  const humans = choice.seats.filter((seat) => seat.kind === "human").length;
  const { levels } = config;
  const setSeat = (index: number, seat: SeatChoice) => {
    const seats = choice.seats.map((old, i) => (i === index ? seat : old));
    // Someone has to play: turning the only person into a bot moves the
    // person to the next seat (with two players, a swap: you play second).
    if (!seats.some((s) => s.kind === "human")) {
      const next = (index + 1) % seats.length;
      seats[next] = { kind: "human" };
    }
    onChange({ ...choice, seats });
  };
  const fewest = fewestSeats(config, mode);
  const counts = Array.from({ length: config.players.max - fewest + 1 }, (_, i) => fewest + i);
  const difficulty = config.difficulties.includes("medium")
    ? "medium"
    : (config.difficulties[0] ?? "easy");

  // This screen loads on demand, so it focuses Start itself once it's there.
  useEffect(() => {
    startRef.current?.focus();
  }, [startRef]);

  return (
    <form
      className="mx-auto grid w-full max-w-md gap-5 rounded-2xl border border-border bg-surface p-5 shadow-lg"
      onSubmit={(e) => {
        e.preventDefault();
        if (!loading) onStart();
      }}
    >
      <h3 className="text-2xl">{s.setupTitle[mode]}</h3>

      {counts.length > 1 && (
        <Segmented
          legend={s.players}
          value={choice.players}
          options={counts.map((n) => ({ value: n, label: n.toLocaleString(locale) }))}
          onChange={(players) => {
            onChange({ ...choice, players, seats: seatsFor(players, mode, config, choice.seats) });
          }}
        />
      )}

      <ol className="grid gap-3">
        {choice.seats.map((seat, i) => {
          const label =
            seat.kind === "human" && humans === 1
              ? s.you
              : fill(s.player, { n: (i + 1).toLocaleString(locale) });
          return (
            // eslint-disable-next-line @eslint-react/no-array-index-key -- seats are positional: the index is the seat
            <li key={i} className="grid gap-2 rounded-xl border border-border p-3">
              <div className="flex items-center gap-2 font-semibold">
                <PlayerMarker player={slot(i)} className="size-7" />
                {seat.kind === "bot" ? s.bot : label}
              </div>
              {config.difficulties.length > 0 && (
                <Segmented
                  legend={label}
                  hideLegend
                  value={seat.kind}
                  options={[
                    { value: "human", label: s.person },
                    { value: "bot", label: s.bot },
                  ]}
                  onChange={(kind) => {
                    setSeat(i, kind === "bot" ? { kind: "bot", difficulty } : { kind: "human" });
                  }}
                />
              )}
              {seat.kind === "bot" && (
                <Segmented<BotDifficulty | "custom">
                  legend={s.difficulty}
                  hideLegend
                  value={seat.level === undefined ? seat.difficulty : "custom"}
                  options={[
                    ...config.difficulties.map((d) => ({ value: d, label: s.difficulties[d] })),
                    ...(levels ? [{ value: "custom" as const, label: s.custom }] : []),
                  ]}
                  onChange={(d) => {
                    if (d !== "custom") setSeat(i, { kind: "bot", difficulty: d });
                    else if (levels) {
                      setSeat(i, levelSeat(Math.round((levels.min + levels.max) / 2), levels));
                    }
                  }}
                />
              )}
              {seat.kind === "bot" && seat.level !== undefined && levels && (
                <label className="grid gap-1 text-sm font-semibold">
                  {fill(s.level, { level: seat.level.toLocaleString(locale) })}
                  <input
                    type="range"
                    min={levels.min}
                    max={levels.max}
                    step={1}
                    value={seat.level}
                    className="min-h-11 w-full accent-brand"
                    onChange={(e) => {
                      setSeat(i, levelSeat(Number(e.target.value), levels));
                    }}
                  />
                </label>
              )}
            </li>
          );
        })}
      </ol>

      {config.options.map(
        (option) =>
          option.values.length > 1 &&
          option.inRooms && (
            <Segmented
              key={option.key}
              legend={option.legend}
              value={Math.max(
                0,
                option.values.findIndex((v) => v.value === choice.options[option.key]),
              )}
              options={option.values.map((v, i) => ({ value: i, label: v.label }))}
              onChange={(i) => {
                const chosen = option.values[i];
                if (chosen) {
                  onChange({
                    ...choice,
                    options: { ...choice.options, [option.key]: chosen.value },
                  });
                }
              }}
            />
          ),
      )}

      {config.timers.length > 1 && (
        <Segmented
          legend={s.timer}
          value={choice.timer}
          options={config.timers.map((preset, i) => ({
            value: i,
            label: timerLabel(preset, s, locale),
          }))}
          onChange={(timer) => {
            onChange({ ...choice, timer });
          }}
        />
      )}

      {/* aria-disabled rather than disabled, so it keeps focus while the game loads. */}
      <Button ref={startRef} type="submit" size="lg" aria-disabled={loading}>
        {loading && (
          <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
        )}
        {s.begin}
      </Button>
    </form>
  );
}

interface HudProps {
  seats: readonly Seat[];
  /** BCP 47, for lists of names. */
  locale: string;
  timer: TimerPreset;
  report: TurnReport | null;
  strings: TurnStrings;
  /** Online: seats whose player is disconnected, and the word for it. */
  away?: { seats: readonly boolean[]; label: string };
}

/**
 * The player loads this module once, for the setup screen; the HUD then
 * comes from the same loaded component, so it shows with the first move.
 */
export function TurnUi(props: ({ part: "setup" } & SetupProps) | ({ part: "hud" } & HudProps)) {
  return props.part === "setup" ? <TurnSetup {...props} /> : <TurnHud {...props} />;
}

function TurnHud({ seats, locale, timer, report, strings: s, away }: HudProps) {
  const moving = report?.toMove[0];
  const mover = moving === undefined ? undefined : seats[moving];
  // Simultaneous choices: everyone still to choose ("Turn: Ana and Teo").
  const movers = (report?.toMove ?? []).flatMap((i) => {
    const seat = seats[i];
    return seat ? [seatName(seat, s)] : [];
  });
  const announcement =
    mover === undefined
      ? ""
      : report?.thinking && movers.length === 1
        ? fill(s.thinking, { name: seatName(mover, s) })
        : fill(s.toMove, {
            name: new Intl.ListFormat(locale, { type: "conjunction" }).format(movers),
          });

  return (
    // On a short landscape screen (a phone on its side), a compact line.
    <div className="flex flex-wrap items-center justify-center gap-2 border-b border-border bg-surface px-3 py-2 [@media(orientation:landscape)_and_(max-height:520px)]:py-0.5">
      <ol className="flex flex-wrap items-center justify-center gap-2">
        {seats.map((seat, i) => {
          const active = report?.toMove.includes(i) ?? false;
          const clock = report?.clocks[i] ?? null;
          const showClock = clock !== null && (timer.kind === "clock" || active);
          const low = report?.lowTime[i] ?? false;
          const name = seatName(seat, s);
          return (
            <li
              // eslint-disable-next-line @eslint-react/no-array-index-key -- seats are positional: the index is the seat
              key={i}
              aria-current={active ? "true" : undefined}
              className={`flex min-h-11 items-center gap-2 rounded-full border-2 py-1 ps-1 pe-3 text-sm [@media(orientation:landscape)_and_(max-height:520px)]:min-h-8 [@media(orientation:landscape)_and_(max-height:520px)]:py-0 ${
                active ? "border-text bg-surface-2 font-semibold" : "border-transparent text-muted"
              }`}
            >
              <PlayerMarker player={slot(i)} className="size-7" />
              <span className="max-w-32 truncate">{name}</span>
              {seat.kind === "bot" && (
                <span
                  className="flex items-center gap-1 text-xs text-muted"
                  title={fill(s.botBadge, { difficulty: botStrength(seat, s) })}
                >
                  <Bot aria-hidden="true" className="size-4" />
                  <span className="sr-only">
                    {fill(s.botBadge, { difficulty: botStrength(seat, s) })}
                  </span>
                  <span aria-hidden="true">{botStrength(seat, s)}</span>
                </span>
              )}
              {away?.seats[i] && (
                <span className="flex items-center gap-1 text-xs font-semibold text-warning">
                  <WifiOff aria-hidden="true" className="size-4" />
                  {away.label}
                </span>
              )}
              {active && report?.thinking && seat.kind === "bot" && (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
              )}
              {showClock && (
                <span
                  className={`rounded-md px-1.5 font-mono tabular-nums ${low ? "bg-danger text-on-danger" : "bg-bg"}`}
                  aria-label={fill(s.clockLabel, {
                    name,
                    time: formatClock(clock),
                  })}
                  role="timer"
                >
                  {formatClock(clock)}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
