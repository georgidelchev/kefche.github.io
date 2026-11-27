// The skin picker on the setup screen: every skin drawn as a patch of ground on
// the arena's night colour, the locked ones dimmed with what unlocks them.
// The name and how to unlock the focused or chosen skin show under the grid;
// screen readers get them from each button.
import { useId, useState } from "react";

import type { AchievementTier, PlayerProgress } from "@kefche/game-sdk";
import type { GameContext } from "@kefche/game-sdk/browser";

import { LOOK_UNLOCKS, lookUnlocked, type LookUnlock } from "../engine";
import { manifest } from "../manifest";
import { SKINS, type Skin, type SkinName } from "./skins";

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
      return unlock.achievement === "big-turf"
        ? t("unlockMass", { mass: goal })
        : t("unlockLives", { count: goal });
    }
  }
}

const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}`;
/** A patch of ground in the skin, a trail leading off it and the head, as in the arena. */
function SkinArt({ skin }: { skin: Skin }) {
  const land = hex(mixColor(skin.color, 0x141b33, 0.4));
  return (
    <svg className="gtp-skin-art" viewBox="0 0 64 30" aria-hidden="true">
      <rect x="4" y="6" width="24" height="18" rx="2" fill={land} />
      {[32, 39, 46].map((x) => (
        <rect key={x} x={x} y={13} width={5} height={5} rx={1} fill={hex(skin.color)} />
      ))}
      <rect x="51" y="10" width="11" height="11" rx="2" fill={hex(skin.accent)} />
      <rect x="53" y="12" width="7" height="7" rx="1.5" fill={hex(skin.color)} />
    </svg>
  );
}

/** Two colours mixed, t of the way from a to b. */
function mixColor(a: number, b: number, t: number): number {
  const channel = (shift: number) => {
    const x = (a >> shift) & 0xff;
    const y = (b >> shift) & 0xff;
    return Math.round(x + (y - x) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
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
    <fieldset className="gtp-skins">
      <legend>{t("skinTitle")}</legend>
      <div className="gtp-skin-grid">
        {SKINS.map((skin, i) => {
          const unlock = LOOK_UNLOCKS[i];
          const locked = !lookUnlocked(i, progress);
          return (
            <button
              key={skin.name}
              type="button"
              className="gtp-skin"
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
                <svg className="gtp-skin-lock" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={LOCK} fill="currentColor" />
                </svg>
              )}
              {locked && unlock && (
                <span id={`${id}-${String(i)}`} className="gtp-sr">
                  {unlockText(t, number, unlock)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="gtp-skin-caption" aria-hidden="true">
        <strong>{captionSkin ? t(NAME_KEYS[captionSkin.name]) : ""}</strong>
        {captionLocked && captionUnlock && <span> · {unlockText(t, number, captionUnlock)}</span>}
      </p>
    </fieldset>
  );
}
