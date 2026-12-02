// Every pack at once, for the servers and tests, which bundle them all
// (ADR-0060). The browser loads only the pack it plays (`CONTENT.load`).
import { CONTENT } from "./index";
import ar from "../content/ar.json";
import bg from "../content/bg.json";
import de from "../content/de.json";
import en from "../content/en.json";
import es from "../content/es.json";
import fr from "../content/fr.json";
import pt from "../content/pt.json";
import ru from "../content/ru.json";

/** Provides every language's Mini Crossword content. */
export function provideAllContent(): void {
  CONTENT.provide("en", en);
  CONTENT.provide("bg", bg);
  CONTENT.provide("de", de);
  CONTENT.provide("es", es);
  CONTENT.provide("fr", fr);
  CONTENT.provide("pt", pt);
  CONTENT.provide("ru", ru);
  CONTENT.provide("ar", ar);
}
