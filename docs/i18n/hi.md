# Glossary: Hindi (`hi`)

How kefche writes Hindi, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/hi/` differ, the locale file wins and the table is updated.

## Style

- **Address:** _आप_; imperatives in the _-एँ_ form (_चुनें_, _टैप करें_), not _-इए_ (_चुनिए_) and never _तुम_ (_चुनो_). Only a player's own message to a friend, the room's share text, stays informal.
- **Gender:** questions a player asks avoid _सकता हूँ_/_सकती हूँ_ (_क्या अकेले खेल सकते हैं?_); another player or a bot takes the respectful plural (_{name} सोच रहे हैं_, _{name} जीते!_).
- **Script:** Devanagari, with the gaming words Hindi players use written in Devanagari (_गेम_, _बॉट_, _लेवल_, _चैट_) rather than in Latin letters; full stop ।; button names in prose in “…”.
- **Spelling:** with the nukta (_ख़त्म_, _ख़ाली_, _बाक़ी_, _ज़्यादा_, _ग़लत_, _नक़्शा_, _लायक़_, _क़दम_); _उलटा_, _बल्गेरियाई_, _मेनू_.
- **Register:** everyday Hindi, not highly Sanskritised.
- **Game names:** a noun where Hindi has a natural one (_गोदाम पहेली_, _बत्ती गुल_, _जोड़ी मिलान_), so a name never addresses the player.
- **Terms:** _निकनेम_ (not _उपनाम_, which also means surname), _खाता_ (not _अकाउंट_), _रूम_ (not _कमरा_), _मेहमान_, _विरोधी_, _न्योता_, _दौर_ (a round; golf keeps _राउंड_), _सिलसिला_ (a streak), _कॉलम_, _वापस लें_ (undo).
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Hindi                  | Key                               |
| ------------------- | ---------------------- | --------------------------------- |
| Home                | होम                    | `nav:home`                        |
| Games               | गेम                    | `nav:games`                       |
| Profile             | प्रोफ़ाइल              | `nav:profile`                     |
| Settings            | सेटिंग्स               | `nav:settings`                    |
| Sign in             | साइन इन करें           | `account:signIn`                  |
| Play vs bots        | बॉट्स के ख़िलाफ़ खेलें | `games:turn.start.soloBots`       |
| Play on this device | इसी डिवाइस पर खेलें    | `games:turn.start.hotseat`        |
| Play online         | ऑनलाइन खेलें           | `lobby:room.playOnline`           |
| Bot                 | बॉट                    | `games:turn.bot`                  |
| Room                | रूम                    | `admin:audit.targets.room`        |
| Host                | होस्ट                  | `admin:games.host`                |
| Guest               | मेहमान                 | `admin:players.guest`             |
| Match               | मैच                    | `admin:audit.targets.match`       |
| I'm ready           | मैं तैयार हूँ          | `lobby:room.setReady`             |
| Ready               | तैयार                  | `lobby:room.ready`                |
| Rematch             | रीमैच                  | `lobby:room.rematch`              |
| Leave room          | रूम छोड़ें             | `lobby:room.leave`                |
| Allow spectators    | दर्शकों को अनुमति दें  | `lobby:room.allowSpectators`      |
| Invite              | बुलाएँ                 | `lobby:invite.send`               |
| Quick match         | क्विक मैच              | `admin:flags.names.quickMatch`    |
| Rated               | रेटेड                  | `admin:players.rated`             |
| Casual              | बिना रेटिंग            | `lobby:rated.casual`              |
| Rating              | रेटिंग                 | `profile:chart.rating`            |
| Race                | रेस                    | `admin:integrity.modes.race`      |
| Solo                | अकेले                  | `admin:integrity.modes.solo`      |
| Daily challenge     | दैनिक चुनौती           | `admin:audit.targets.daily`       |
| Play streak: {days} | लगातार दिन: {days}     | `games:results.streak`            |
| Level               | लेवल                   | `admin:players.level`             |
| XP                  | XP                     | `admin:integrity.xpBoard`         |
| Achievements        | उपलब्धियाँ             | `admin:content.achievementsTitle` |
| Leaderboard         | लीडरबोर्ड              | `leaderboards:section`            |
| Friends             | दोस्त                  | `friends:title`                   |
| Block               | ब्लॉक करें             | `friends:actions.block`           |
| Report              | रिपोर्ट करें           | `common:report.action`            |
| Mute                | म्यूट                  | `admin:players.kinds.mute`        |
| Play again          | फिर से खेलें           | `games:playAgain`                 |
| New game            | नया गेम                | `games:restart`                   |
| Pause               | रोकें                  | `games:pause`                     |
| Resume              | जारी रखें              | `games:resume`                    |
| Timer               | टाइमर                  | `games:turn.timer`                |
| Wins                | जीत                    | `profile:stats.wins`              |
| Draw                | ड्रॉ                   | `admin:players.outcomes.draw`     |
| Notifications       | सूचनाएँ                | `common:notifications.label`      |
