// The prompt packs (SPEC §5 content packs), one per language the game is
// offered in: each prompt with its most common associations, most common
// first (the bots draw on them). Each must list PACK_SIZE prompts; the
// engine only knows their numbers.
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

export interface Prompt {
  word: string;
  associations: readonly string[];
}

const PACKS: Record<Pack, readonly Prompt[]> = {
  en: en.prompts,
  bg: bg.prompts,
  de: de.prompts,
  es: es.prompts,
  fr: fr.prompts,
  pt: pt.prompts,
  ru: ru.prompts,
  ar: ar.prompts,
  hi: hi.prompts,
  ja: ja.prompts,
  zh: zh.prompts,
};

for (const [pack, list] of Object.entries(PACKS)) {
  if (list.length !== PACK_SIZE)
    throw new Error(`Pack ${pack} has ${String(list.length)} prompts, not ${String(PACK_SIZE)}`);
}

export const promptsOf = (pack: Pack): readonly Prompt[] => PACKS[pack];
