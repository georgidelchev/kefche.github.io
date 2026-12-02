// Categories bots, off the main thread (SPEC §9.5). They read the word
// lists (ADR-0050) to vote, which the worker loads for the language of the
// game in hand when its first request comes; the request waits for them.
// Hindi, Japanese and Chinese have none (ADR-0058).
import { isWordLang } from "@kefche/game-sdk";
import { serveBots } from "@kefche/game-sdk/browser";
import { loadLexicons } from "@kefche/lexicons/browser";

import { bots } from "../bots";
import { CONTENT } from "../engine";
import { manifest } from "../manifest";

serveBots(bots, async (state) => {
  await Promise.all([
    CONTENT.load(state.config.pack),
    isWordLang(state.config.pack) ? loadLexicons(state.config.pack, manifest.lexicons) : null,
  ]);
});
