# Glossary: Bulgarian (`bg`)

How kefche writes Bulgarian, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/bg/` differ, the locale file wins and the table is updated.

## Style

- **Address:** informal _ти_, as the whole site does; imperatives in the singular (_Избери_, _Натисни_).
- **Quotes:** „…“. Numbers and dates as `Intl` formats them; nothing hand-written.
- **Loanwords:** keep the ones players use (_чат_, _бот_); _стая_ rather than _лоби_, and a Bulgarian word wherever one is common.
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Bulgarian                | Key                               |
| ------------------- | ------------------------ | --------------------------------- |
| Home                | Начало                   | `nav:home`                        |
| Games               | Игри                     | `nav:games`                       |
| Profile             | Профил                   | `nav:profile`                     |
| Settings            | Настройки                | `nav:settings`                    |
| Sign in             | Вход                     | `account:signIn`                  |
| Play vs bots        | Играй срещу ботове       | `games:turn.start.soloBots`       |
| Play on this device | Играй на това устройство | `games:turn.start.hotseat`        |
| Play online         | Игра онлайн              | `lobby:room.playOnline`           |
| Bot                 | Бот                      | `games:turn.bot`                  |
| Room                | Стая                     | `admin:audit.targets.room`        |
| Host                | Домакин                  | `admin:games.host`                |
| Guest               | Гост                     | `admin:players.guest`             |
| Match               | Мач                      | `admin:audit.targets.match`       |
| I'm ready           | Готов съм                | `lobby:room.setReady`             |
| Ready               | Готов                    | `lobby:room.ready`                |
| Rematch             | Реванш                   | `lobby:room.rematch`              |
| Leave room          | Напусни стаята           | `lobby:room.leave`                |
| Allow spectators    | Разреши зрители          | `lobby:room.allowSpectators`      |
| Invite              | Покани                   | `lobby:invite.send`               |
| Quick match         | Бърза игра               | `admin:flags.names.quickMatch`    |
| Rated               | С рейтинг                | `admin:players.rated`             |
| Casual              | Без рейтинг              | `lobby:rated.casual`              |
| Rating              | Рейтинг                  | `profile:chart.rating`            |
| Race                | Надпревара               | `admin:integrity.modes.race`      |
| Solo                | Сам                      | `admin:integrity.modes.solo`      |
| Daily challenge     | Дневно предизвикателство | `admin:audit.targets.daily`       |
| Play streak: {days} | Поредни дни: {days}      | `games:results.streak`            |
| Level               | Ниво                     | `admin:players.level`             |
| XP                  | Опит                     | `admin:integrity.xpBoard`         |
| Achievements        | Постижения               | `admin:content.achievementsTitle` |
| Leaderboard         | Класация                 | `leaderboards:section`            |
| Friends             | Приятели                 | `friends:title`                   |
| Block               | Блокирай                 | `friends:actions.block`           |
| Report              | Докладвай                | `common:report.action`            |
| Mute                | Заглушаване              | `admin:players.kinds.mute`        |
| Play again          | Играй отново             | `games:playAgain`                 |
| New game            | Нова игра                | `games:restart`                   |
| Pause               | Пауза                    | `games:pause`                     |
| Resume              | Продължи                 | `games:resume`                    |
| Timer               | Таймер                   | `games:turn.timer`                |
| Wins                | Победи                   | `profile:stats.wins`              |
| Draw                | Равенство                | `admin:players.outcomes.draw`     |
| Notifications       | Известия                 | `common:notifications.label`      |
