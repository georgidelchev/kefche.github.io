// The skin picker on the setup screen: every skin drawn as two cells on
// the arena's night colour, the locked ones dimmed with what unlocks them.
// The name and how to unlock the focused or chosen skin show under the grid;
// screen readers get them from each button.
import { useId, useState } from "react";

import type { AchievementTier, PlayerProgress } from "@kefche/game-sdk";
import type { GameContext } from "@kefche/game-sdk/browser";

import { LOOK_UNLOCKS, lookUnlocked, type LookUnlock } from "../engine";
import { manifest } from "../manifest";
import { patternMarks, SKINS, type Skin, type SkinName } from "./skins";

type T = GameContext["t"];

const NAME_KEYS = {
  ember: "skinEmber",
  lagoon: "skinLagoon",
  honey: "skinHoney",
  dusk: "skinDusk",
  sky: "skinSky",
  moss: "skinMoss",
  berry: "skinBerry",
  glacier: "skinGlacier",
  orchid: "skinOrchid",
  bee: "skinBee",
  sunset: "skinSunset",
  comet: "skinComet",
} as const satisfies Record<SkinName, string>;

const TIER_INDEX = { bronze: 0, silver: 1, gold: 2 } as const satisfies Record<
  AchievementTier,
  number
>;

/** What unlocks a locked skin, in words; empty for a free one. */
function unlockText(t: T, number: Intl.NumberFormat, unlock: LookUnlock): string {
  switch (unlock.kind) {
    case "free":
      return "";
    case "level":
      return t("unlockLevel", { level: number.format(unlock.level) });
    case "achievement": {
      const def = manifest.achievements.find((a) => a.id === unlock.achievement);
      const goal = number.format(def?.tiers[TIER_INDEX[unlock.tier]] ?? 0);
      return unlock.achievement === "big-cell"
        ? t("unlockMass", { mass: goal })
        : t("unlockLives", { count: goal });
    }
  }
}

const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}`;
/** A big cell and a small one beside it, in the skin, its pattern over them. */
function SkinArt({ skin }: { skin: Skin }) {
  const id = useId();
  const cell = (cx: number, cy: number, r: number, key: string) => (
    <g key={key}>
      <circle cx={cx} cy={cy} r={r} fill={hex(skin.color)} />
      <g clipPath={`url(#${id}${key})`}>
        <clipPath id={`${id}${key}`}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
        {patternMarks(skin.pattern).map((mark) =>
          mark.kind === "band" ? (
            <rect
              key={JSON.stringify(mark)}
              x={cx - r}
              y={cy + (mark.y - mark.height / 2) * r}
              width={r * 2}
              height={mark.height * r}
              fill={hex(skin.accent)}
            />
          ) : mark.kind === "ring" ? (
            <circle
              key={JSON.stringify(mark)}
              cx={cx}
              cy={cy}
              r={mark.r * r}
              fill="none"
              stroke={hex(skin.accent)}
              strokeWidth={mark.width * r}
            />
          ) : mark.kind === "dot" ? (
            <circle
              key={JSON.stringify(mark)}
              cx={cx + mark.x * r}
              cy={cy + mark.y * r}
              r={mark.r * r}
              fill={hex(skin.accent)}
            />
          ) : (
            <circle
              key={JSON.stringify(mark)}
              cx={cx}
              cy={cy}
              r={r * 0.8}
              fill="none"
              stroke={hex(skin.accent)}
              strokeWidth={r * 0.4}
              opacity={0.7}
            />
          ),
        )}
      </g>
    </g>
  );
  return (
    <svg className="gcc-skin-art" viewBox="0 0 64 30" aria-hidden="true">
      {cell(24, 15, 12.5, "a")}
      {cell(48, 17, 7.5, "b")}
    </svg>
  );
}

const LOCK =
  "M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z";

export function SkinPicker({
  t,
  locale,
  look,
  progress,
  onLook,
}: {
  t: T;
  locale: string;
  look: number;
  progress: PlayerProgress;
  onLook: (look: number) => void;
}) {
  const id = useId();
  const [shown, setShown] = useState<number | null>(null);
  const number = new Intl.NumberFormat(locale);
  const caption = shown ?? look;
  const captionSkin = SKINS[caption];
  const captionUnlock = LOOK_UNLOCKS[caption];
  const captionLocked = !lookUnlocked(caption, progress);
  return (
    <fieldset className="gcc-skins">
      <legend>{t("skinTitle")}</legend>
      <div className="gcc-skin-grid">
        {SKINS.map((skin, i) => {
          const unlock = LOOK_UNLOCKS[i];
          const locked = !lookUnlocked(i, progress);
          return (
            <button
              key={skin.name}
              type="button"
              className="gcc-skin"
              aria-label={t(NAME_KEYS[skin.name])}
              aria-pressed={i === look}
              aria-disabled={locked || undefined}
              aria-describedby={locked ? `${id}-${String(i)}` : undefined}
              onClick={() => {
                if (!locked) onLook(i);
              }}
              onFocus={() => {
                setShown(i);
              }}
              onBlur={() => {
                setShown(null);
              }}
              onPointerEnter={() => {
                setShown(i);
              }}
              onPointerLeave={() => {
                setShown(null);
              }}
            >
              <SkinArt skin={skin} />
              {locked && (
                <svg className="gcc-skin-lock" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={LOCK} fill="currentColor" />
                </svg>
              )}
              {locked && unlock && (
                <span id={`${id}-${String(i)}`} className="gcc-sr">
                  {unlockText(t, number, unlock)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="gcc-skin-caption" aria-hidden="true">
        <strong>{captionSkin ? t(NAME_KEYS[captionSkin.name]) : ""}</strong>
        {captionLocked && captionUnlock && <span> · {unlockText(t, number, captionUnlock)}</span>}
      </p>
    </fieldset>
  );
}
