// Left–right steering for one-player action games (Sky Jumper, Downhill Ski):
// hold an arrow key (or A and D), hold a side of the game with a finger or
// the mouse, or tilt the device. Steering is a level from −2 (full left) to
// 2 (full right); keys win over a held side, which wins over the tilt.
//
// Tilt needs a gesture to start: iOS asks permission (`askTilt` from a
// click), and some devices have no sensor, so a game always offers touch too
// and turns tilt off when no reading comes (`onMissing`).

export interface SteeringOptions {
  /** The game's area: holding its left or right half steers that way. */
  board: HTMLElement;
  /** Called whenever the level the inputs ask for may have changed. */
  onChange: (level: number) => void;
  /** Called on any steering input (a key, a press, a tilt reading): alone, the first starts a game. */
  onInput?: () => void;
  /** Extra keys that only start a game (Space by default). */
  startKeys?: readonly string[];
}

export interface Steering {
  /** The level the inputs ask for now. */
  level(): number;
  /** Listens to the tilt sensor (after `askTilt`); `onMissing` runs if no reading comes within 1.5 s. */
  tilt(on: boolean, onMissing?: () => void): void;
  dispose(): void;
}

const KEYS: Record<string, "left" | "right"> = {
  ArrowLeft: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  d: "right",
  D: "right",
};

/** Whether this device can steer by tilt (a touch screen with motion events). */
export const canTilt = () =>
  typeof window !== "undefined" &&
  "DeviceOrientationEvent" in window &&
  window.matchMedia("(pointer: coarse)").matches;

/** Asks for the motion sensor where the browser asks (iOS); call it from a click. */
export async function askTilt(): Promise<"granted" | "denied"> {
  const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
    .requestPermission;
  if (typeof ask !== "function") return "granted";
  const answer = await ask().catch(() => "denied");
  return answer === "granted" ? "granted" : "denied";
}

/** The tilt's level (−2 to 2) from degrees of left–right tilt, holding the last level a little. */
export function tiltLevel(degrees: number, previous: number): number {
  const held = Math.abs(previous);
  const one = held >= 1 ? 2.5 : 4;
  const two = held >= 2 ? 9 : 11;
  const size = Math.abs(degrees);
  const level = size >= two ? 2 : size >= one ? 1 : 0;
  return degrees < 0 ? -level : level;
}

/** Left–right tilt in degrees (+ is right), whichever way the screen is turned. */
function sideways(event: DeviceOrientationEvent): number | null {
  const { beta, gamma } = event;
  if (beta === null || gamma === null) return null;
  // Older Safari has no screen.orientation.
  const angle = "orientation" in screen ? screen.orientation.angle : 0;
  if (angle === 90) return beta;
  if (angle === 270 || angle === -90) return -beta;
  if (angle === 180) return -gamma;
  return gamma;
}

export function createSteering(options: SteeringOptions): Steering {
  const { board, onChange, onInput } = options;
  const startKeys = options.startKeys ?? [" "];
  const keys = new Set<"left" | "right">();
  const pointers = new Map<number, number>();
  let tilted: number | null = null;
  let stopTilt: (() => void) | null = null;

  const level = () => {
    const left = keys.has("left");
    const right = keys.has("right");
    if (left !== right) return left ? -2 : 2;
    const last = [...pointers.values()].at(-1);
    if (last !== undefined) return last;
    return tilted ?? 0;
  };
  const changed = () => {
    onChange(level());
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const side = KEYS[event.key];
    if (side === undefined && !startKeys.includes(event.key)) return;
    event.preventDefault();
    if (event.repeat) return;
    onInput?.();
    if (side) keys.add(side);
    changed();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    const side = KEYS[event.key];
    if (!side) return;
    keys.delete(side);
    changed();
  };
  const sideOf = (event: PointerEvent) => {
    const box = board.getBoundingClientRect();
    return event.clientX < box.left + box.width / 2 ? -2 : 2;
  };
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    board.setPointerCapture(event.pointerId);
    onInput?.();
    pointers.set(event.pointerId, sideOf(event));
    changed();
  };
  const onMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, sideOf(event));
    changed();
  };
  const onUp = (event: PointerEvent) => {
    if (pointers.delete(event.pointerId)) changed();
  };
  const onBlur = () => {
    keys.clear();
    pointers.clear();
    changed();
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  board.addEventListener("pointerdown", onDown);
  board.addEventListener("pointermove", onMove);
  board.addEventListener("pointerup", onUp);
  board.addEventListener("pointercancel", onUp);

  return {
    level,
    tilt(on, onMissing) {
      stopTilt?.();
      stopTilt = null;
      if (!on) return;
      let heard = false;
      const onTilt = (event: DeviceOrientationEvent) => {
        const degrees = sideways(event);
        if (degrees === null) return;
        if (!heard) onInput?.();
        heard = true;
        const next = tiltLevel(degrees, tilted ?? 0);
        if (next !== tilted) {
          tilted = next;
          changed();
        }
      };
      window.addEventListener("deviceorientation", onTilt);
      const silent = setTimeout(() => {
        if (!heard) onMissing?.();
      }, 1500);
      stopTilt = () => {
        window.removeEventListener("deviceorientation", onTilt);
        clearTimeout(silent);
        tilted = null;
        changed();
      };
    },
    dispose() {
      stopTilt?.();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      board.removeEventListener("pointerdown", onDown);
      board.removeEventListener("pointermove", onMove);
      board.removeEventListener("pointerup", onUp);
      board.removeEventListener("pointercancel", onUp);
    },
  };
}
