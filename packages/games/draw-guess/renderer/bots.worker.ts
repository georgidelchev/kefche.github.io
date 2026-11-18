// Draw & Guess has no bots; the turn runtime still wants a worker to start.
import { serveBots } from "@kefche/game-sdk/browser";

import { bots } from "../bots";

serveBots(bots);
