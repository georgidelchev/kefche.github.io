// Controls for real-time matches on one device (Phase 14 step 14): one person
// against bots, or two people sharing the screen. Each player has a part of
// the board for their finger (two people: a half each, side by side or end to
// end) and their own keys (WASD and Space, or the arrows and Enter); one
// person alone has the whole board and both sets of keys.
//
// A player's state is where their finger is on the board (fractions 0–1
// across and down, or null), which keys they hold as a direction (−1, 0 or 1
// on each axis), and whether their action key or a second finger is down.
// The game turns that into its own input (a paddle following the finger, a
// mallet moving towards it).

export interface PlayerControl {
  /** Where the player's finger (or the mouse, held) is, as fractions of the board; null when none. */
  pointer: { x: number; y: number } | null;
  /** Held keys as a direction: −1, 0 or 1 across (x) and down (y). */
  x: number;
  y: number;
  /** The action key held (or a second finger on their part). */
  action: boolean;
}

export interface SplitControlsOptions {
  board: HTMLElement;
  /** How many people play on this device: 1 or 2. */
  players: number;
  /** Two people: who has which part. "sides": player 0 the left half; "ends": player 0 the bottom half. */
  split: "sides" | "ends";
  /** Called whenever a player's control changes. */
  onChange: (player: number, control: PlayerControl) => void;
}

export interface SplitControls {
  control(player: number): PlayerControl;
  dispose(): void;
}

const KEYS: readonly Record<string, [axis: "x" | "y" | "action", value: number]>[] = [
  {
    w: ["y", -1],
    W: ["y", -1],
    s: ["y", 1],
    S: ["y", 1],
    a: ["x", -1],
    A: ["x", -1],
    d: ["x", 1],
    D: ["x", 1],
    " ": ["action", 1],
  },
  {
    ArrowUp: ["y", -1],
    ArrowDown: ["y", 1],
    ArrowLeft: ["x", -1],
    ArrowRight: ["x", 1],
    Enter: ["action", 1],
  },
];

export function createSplitControls(options: SplitControlsOptions): SplitControls {
  const { board, players, split, onChange } = options;
  const controls: PlayerControl[] = Array.from({ length: players }, () => ({
    pointer: null,
    x: 0,
    y: 0,
    action: false,
  }));
  const held = Array.from({ length: players }, () => new Set<string>());
  // Pointers by id: whose they are, and the first of each player's is their aim.
  const pointers = new Map<number, { player: number; x: number; y: number }>();

  const keyOwner = (key: string): number | null => {
    for (let k = 0; k < KEYS.length; k++) {
      if (KEYS[k]?.[key]) return players === 1 ? 0 : k < players ? k : null;
    }
    return null;
  };
  const recompute = (player: number) => {
    const control = controls[player];
    if (!control) return;
    let x = 0;
    let y = 0;
    let action = false;
    for (const key of held[player] ?? []) {
      for (const map of KEYS) {
        const entry = map[key];
        if (!entry) continue;
        if (entry[0] === "x") x += entry[1];
        else if (entry[0] === "y") y += entry[1];
        else action = true;
      }
    }
    const own = [...pointers.values()].filter((p) => p.player === player);
    const first = own[0];
    const next: PlayerControl = {
      pointer: first ? { x: first.x, y: first.y } : null,
      x: Math.max(-1, Math.min(1, x)),
      y: Math.max(-1, Math.min(1, y)),
      action: action || own.length > 1,
    };
    controls[player] = next;
    onChange(player, next);
  };

  const fractionOf = (event: PointerEvent) => {
    const box = board.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
      y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)),
    };
  };
  const ownerOf = (x: number, y: number) =>
    players === 1 ? 0 : split === "sides" ? (x < 0.5 ? 0 : 1) : y >= 0.5 ? 0 : 1;

  const onDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    board.setPointerCapture(event.pointerId);
    const at = fractionOf(event);
    const player = ownerOf(at.x, at.y);
    pointers.set(event.pointerId, { player, ...at });
    recompute(player);
  };
  const onMove = (event: PointerEvent) => {
    const known = pointers.get(event.pointerId);
    if (!known) return;
    pointers.set(event.pointerId, { player: known.player, ...fractionOf(event) });
    recompute(known.player);
  };
  const onUp = (event: PointerEvent) => {
    const known = pointers.get(event.pointerId);
    if (!known) return;
    pointers.delete(event.pointerId);
    recompute(known.player);
  };
  const onKey = (event: KeyboardEvent, down: boolean) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const player = keyOwner(event.key);
    if (player === null) return;
    // Enter and Space on a focused button stay the button's.
    if ((event.key === "Enter" || event.key === " ") && event.target instanceof HTMLButtonElement)
      return;
    event.preventDefault();
    if (down) held[player]?.add(event.key);
    else held[player]?.delete(event.key);
    recompute(player);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.repeat) onKey(event, true);
    else if (keyOwner(event.key) !== null) event.preventDefault();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    onKey(event, false);
  };
  const onBlur = () => {
    pointers.clear();
    held.forEach((set) => {
      set.clear();
    });
    controls.forEach((_, player) => {
      recompute(player);
    });
  };
  board.addEventListener("pointerdown", onDown);
  board.addEventListener("pointermove", onMove);
  board.addEventListener("pointerup", onUp);
  board.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  return {
    control: (player) => controls[player] ?? { pointer: null, x: 0, y: 0, action: false },
    dispose() {
      board.removeEventListener("pointerdown", onDown);
      board.removeEventListener("pointermove", onMove);
      board.removeEventListener("pointerup", onUp);
      board.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    },
  };
}
