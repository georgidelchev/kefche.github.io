// Offers installing the site (Phase 16, SPEC §16): counts this device's visits,
// keeps the browser's install prompt for later, and shows the banner
// (InstallBanner.astro) when install.ts says so. Never on a game's page or in
// a room, where someone may be playing; never once installed.
import {
  DISMISSED_KEY,
  GAMES_KEY,
  isIos,
  readCount,
  SESSION_KEY,
  shouldOffer,
  VISITS_KEY,
  type InstallWay,
} from "./install";

/** Chrome's install prompt event (not in the DOM types). */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** Counts this visit once per tab session. */
function countVisit(): void {
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return;
    sessionStorage.setItem(SESSION_KEY, "1");
    const s = storage();
    s?.setItem(VISITS_KEY, String(readCount(s.getItem(VISITS_KEY)) + 1));
  } catch {
    // Storage off: no counts, no banner.
  }
}

const standalone = (): boolean =>
  matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** A game's page or a room's page, where the banner would get in the way. */
const playing = (): boolean =>
  document.querySelector("[data-game-page]") !== null ||
  /^\/[a-z]{2}\/play\/[^/]+\//.test(location.pathname);

let deferred: InstallPromptEvent | null = null;

function offer(way: InstallWay): void {
  const banner = document.querySelector<HTMLElement>("[data-install]");
  if (!banner || playing()) return;
  const s = storage();
  const dismissed = readCount(s?.getItem(DISMISSED_KEY) ?? null);
  const show = shouldOffer({
    standalone: standalone(),
    way,
    visits: readCount(s?.getItem(VISITS_KEY) ?? null),
    games: readCount(s?.getItem(GAMES_KEY) ?? null),
    dismissedAt: dismissed > 0 ? dismissed : null,
    now: Date.now(),
  });
  if (!show) return;
  const ios = way === "ios";
  banner.querySelector<HTMLElement>("[data-install-prompt-text]")?.toggleAttribute("hidden", ios);
  banner.querySelector<HTMLElement>("[data-install-ios-text]")?.toggleAttribute("hidden", !ios);
  // iOS has no prompt to open: only the instructions and Not now.
  banner.querySelector<HTMLElement>("[data-install-go]")?.toggleAttribute("hidden", ios);
  banner.hidden = false;
}

function hide(): void {
  const banner = document.querySelector<HTMLElement>("[data-install]");
  if (banner) banner.hidden = true;
}

function later(): void {
  try {
    storage()?.setItem(DISMISSED_KEY, String(Date.now()));
  } catch {
    // Storage off: it simply may show again.
  }
  hide();
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest("[data-install-later]")) later();
  else if (target?.closest("[data-install-go]") && deferred) {
    const prompt = deferred;
    deferred = null;
    hide();
    void prompt.prompt().then(async () => {
      const choice = await prompt.userChoice;
      // Turned down in the browser's own dialog: as "Not now".
      if (choice.outcome === "dismissed") later();
    });
  }
});

countVisit();
window.addEventListener("beforeinstallprompt", (event) => {
  // Keep the browser's own prompt for the banner's Install button.
  event.preventDefault();
  deferred = event as InstallPromptEvent;
  offer("prompt");
});
window.addEventListener("appinstalled", hide);
if (isIos(navigator.userAgent, navigator.maxTouchPoints)) offer("ios");
