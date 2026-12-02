// A game's content loaded per language (ADR-0060): questions, clues and
// categories written for each language, like the word lists (ADR-0050).
// The engine reads a pack with `of(pack)`, which must have been provided
// first:
// - the browser loads only the pack it plays (`load`, a dynamic import, so
//   each language is its own chunk), before the engine starts (the puzzle
//   flow's `create`, a turn game's `ready`) and in bot workers;
// - the servers and tests bundle every pack and `provide` them all at once
//   (each game's `engine/all-content.ts`).
// Pure: the store is the game's own, and nothing here touches the DOM.

export interface ContentPacks<P extends string, T> {
  /** A pack's content; throws if it hasn't been loaded. */
  of(pack: P): T;
  has(pack: P): boolean;
  /** Loads a pack once (later calls share it). */
  load(pack: P): Promise<T>;
  /** Provides a pack that was bundled. */
  provide(pack: P, data: T): void;
}

/** Each pack's loader: `() => import("../content/<pack>.json")`. */
export type ContentLoaders<P extends string> = Readonly<
  Record<P, () => Promise<{ default: unknown }>>
>;

/** A game's packs, typed by the caller: `contentPacks<Pack, Bank>("trivia", loaders)`. */
export function contentPacks<P extends string, T>(
  game: string,
  loaders: ContentLoaders<P>,
): ContentPacks<P, T> {
  const provided = new Map<P, T>();
  const loading = new Map<P, Promise<T>>();
  return {
    of(pack) {
      const data = provided.get(pack);
      if (data === undefined) throw new Error(`content ${game}:${pack} hasn't been loaded`);
      return data;
    },
    has: (pack) => provided.has(pack),
    load(pack) {
      const ready = provided.get(pack);
      if (ready !== undefined) return Promise.resolve(ready);
      let pending = loading.get(pack);
      if (!pending) {
        pending = loaders[pack]().then((module) => {
          const data = module.default as T;
          provided.set(pack, data);
          return data;
        });
        loading.set(pack, pending);
        // A failed load can be tried again.
        pending.catch(() => loading.delete(pack));
      }
      return pending;
    },
    provide(pack, data) {
      provided.set(pack, data);
    },
  };
}
