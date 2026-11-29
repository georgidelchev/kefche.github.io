# Glossary: German (`de`)

How kefche writes German, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/de/` differ, the locale file wins and the table is updated.

## Style

- **Address:** informal _du_, written lower case; imperatives in the _du_ form (_Tippe_, _Wähle_).
- **Quotes:** „…“. Nouns capitalised, compound nouns written as one word or with a hyphen, never split.
- **Loanwords:** keep the ones German players use (Chat, Bot, Level, Avatar, Emoji, Lobby); otherwise German.
- **Gender:** neutral wording where it reads naturally (_alle, die spielen_); no gender star.
- **Length:** German runs about a third longer than English; keep buttons short (_Nochmal_ rather than _Noch einmal spielen_ where space is tight).
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | German                   | Key                               |
| ------------------- | ------------------------ | --------------------------------- |
| Home                | Start                    | `nav:home`                        |
| Games               | Spiele                   | `nav:games`                       |
| Profile             | Profil                   | `nav:profile`                     |
| Settings            | Einstellungen            | `nav:settings`                    |
| Sign in             | Anmelden                 | `account:signIn`                  |
| Play vs bots        | Gegen Bots spielen       | `games:turn.start.soloBots`       |
| Play on this device | Auf diesem Gerät spielen | `games:turn.start.hotseat`        |
| Play online         | Online spielen           | `lobby:room.playOnline`           |
| Bot                 | Bot                      | `games:turn.bot`                  |
| Room                | Raum                     | `admin:audit.targets.room`        |
| Host                | Gastgeber                | `admin:games.host`                |
| Guest               | Gast                     | `admin:players.guest`             |
| Match               | Partie                   | `admin:audit.targets.match`       |
| I'm ready           | Ich bin bereit           | `lobby:room.setReady`             |
| Ready               | Bereit                   | `lobby:room.ready`                |
| Rematch             | Revanche                 | `lobby:room.rematch`              |
| Leave room          | Raum verlassen           | `lobby:room.leave`                |
| Allow spectators    | Zuschauer erlauben       | `lobby:room.allowSpectators`      |
| Invite              | Einladen                 | `lobby:invite.send`               |
| Quick match         | Schnelles Spiel          | `admin:flags.names.quickMatch`    |
| Rated               | Gewertet                 | `admin:players.rated`             |
| Casual              | Ungewertet               | `lobby:rated.casual`              |
| Rating              | Wertung                  | `profile:chart.rating`            |
| Race                | Rennen                   | `admin:integrity.modes.race`      |
| Solo                | Allein                   | `admin:integrity.modes.solo`      |
| Daily challenge     | Tägliche Herausforderung | `admin:audit.targets.daily`       |
| Play streak: {days} | Tage in Folge: {days}    | `games:results.streak`            |
| Level               | Level                    | `admin:players.level`             |
| XP                  | XP                       | `admin:integrity.xpBoard`         |
| Achievements        | Erfolge                  | `admin:content.achievementsTitle` |
| Leaderboard         | Bestenliste              | `leaderboards:section`            |
| Friends             | Freunde                  | `friends:title`                   |
| Block               | Blockieren               | `friends:actions.block`           |
| Report              | Melden                   | `common:report.action`            |
| Mute                | Stummschaltung           | `admin:players.kinds.mute`        |
| Play again          | Nochmal spielen          | `games:playAgain`                 |
| New game            | Neues Spiel              | `games:restart`                   |
| Pause               | Pause                    | `games:pause`                     |
| Resume              | Weiter                   | `games:resume`                    |
| Timer               | Zeitlimit                | `games:turn.timer`                |
| Wins                | Siege                    | `profile:stats.wins`              |
| Draw                | Remis                    | `admin:players.outcomes.draw`     |
| Notifications       | Benachrichtigungen       | `common:notifications.label`      |
