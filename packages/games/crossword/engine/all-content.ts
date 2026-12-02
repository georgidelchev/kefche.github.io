// Every pack at once, for the servers and tests, which bundle them all
// (ADR-0060). The browser loads only the pack it plays (`CONTENT.load`).
import { CONTENT } from "./index";
import bg from "../content/bg.json";
import en from "../content/en.json";

/** Provides every language's Mini Crossword content. */
export function provideAllContent(): void {
  CONTENT.provide("en", en);
  CONTENT.provide("bg", bg);
}
