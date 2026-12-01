// The location packs (SPEC §5 content packs), one per language the game is
// offered in. Each must list PACK_SIZE places; the engine only knows their
// numbers.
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
import zh from "../content/zh.json";
import { PACK_SIZE, type Pack } from "../engine";

const PACKS: Record<Pack, readonly string[]> = {
  en: en.locations,
  bg: bg.locations,
  de: de.locations,
  es: es.locations,
  fr: fr.locations,
  pt: pt.locations,
  ru: ru.locations,
  ar: ar.locations,
  hi: hi.locations,
  ja: ja.locations,
  zh: zh.locations,
};

for (const [pack, list] of Object.entries(PACKS)) {
  if (list.length !== PACK_SIZE)
    throw new Error(`Pack ${pack} has ${String(list.length)} locations, not ${String(PACK_SIZE)}`);
}

export const locationsOf = (pack: Pack): readonly string[] => PACKS[pack];
