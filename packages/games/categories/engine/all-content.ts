// Every pack at once, for the servers and tests, which bundle them all
// (ADR-0060). The browser loads only the pack it plays (`CONTENT.load`).
import { CONTENT, type PackFile } from "./index";
import ar from "../content/ar.json";
import bg from "../content/bg.json";
import de from "../content/de.json";
import en from "../content/en.json";
import es from "../content/es.json";
import fr from "../content/fr.json";
import hi from "../content/hi.json";
import ja from "../content/ja.json";
import pt from "../content/pt.json";
import ru from "../content/ru.json";
import zhInitials from "../content/zh-initials.json";
import zh from "../content/zh.json";

/** Provides every language's Categories pack. */
export function provideAllContent(): void {
  CONTENT.provide("en", en);
  CONTENT.provide("bg", bg);
  CONTENT.provide("de", de);
  CONTENT.provide("es", es);
  CONTENT.provide("fr", fr);
  CONTENT.provide("pt", pt);
  CONTENT.provide("ru", ru);
  CONTENT.provide("ar", ar);
  CONTENT.provide("hi", hi);
  CONTENT.provide("ja", ja);
  CONTENT.provide("zh", { ...zh, initials: zhInitials.initials } satisfies PackFile);
}
