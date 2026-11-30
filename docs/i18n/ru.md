# Glossary: Russian (`ru`)

How kefche writes Russian, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/ru/` differ, the locale file wins and the table is updated.

## Style

- **Address:** formal _вы_, written lower case; imperatives plural (_Выберите_, _Нажмите_).
- **Quotes:** «…» (inner „…“). Write ё where the word has it.
- **Plurals:** ICU _one_, _few_, _many_ and _other_ in every count.
- **Loanwords:** _чат_, _бот_, _аватар_, _эмодзи_; _комната_, _партия_ (a game played), _уровень_, _рейтинг_.
- **Game names:** a noun or a «мы» form rather than an imperative (_Пары_, _Гасим свет_), so a name never addresses the player as _ты_. Calls in a game avoid it too (_Враньё!_).
- **Terms:** _ник_ (not _никнейм_), _ежедневное испытание_, _хозяин_ (of a room).
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Russian                   | Key                               |
| ------------------- | ------------------------- | --------------------------------- |
| Home                | Главная                   | `nav:home`                        |
| Games               | Игры                      | `nav:games`                       |
| Profile             | Профиль                   | `nav:profile`                     |
| Settings            | Настройки                 | `nav:settings`                    |
| Sign in             | Войти                     | `account:signIn`                  |
| Play vs bots        | Играть с ботами           | `games:turn.start.soloBots`       |
| Play on this device | Играть на этом устройстве | `games:turn.start.hotseat`        |
| Play online         | Играть онлайн             | `lobby:room.playOnline`           |
| Bot                 | Бот                       | `games:turn.bot`                  |
| Room                | Комната                   | `admin:audit.targets.room`        |
| Host                | Хозяин                    | `admin:games.host`                |
| Guest               | Гость                     | `admin:players.guest`             |
| Match               | Матч                      | `admin:audit.targets.match`       |
| I'm ready           | Я готов                   | `lobby:room.setReady`             |
| Ready               | Готов                     | `lobby:room.ready`                |
| Rematch             | Реванш                    | `lobby:room.rematch`              |
| Leave room          | Выйти из комнаты          | `lobby:room.leave`                |
| Allow spectators    | Разрешить зрителей        | `lobby:room.allowSpectators`      |
| Invite              | Пригласить                | `lobby:invite.send`               |
| Quick match         | Быстрая игра              | `admin:flags.names.quickMatch`    |
| Rated               | Рейтинговый               | `admin:players.rated`             |
| Casual              | Без рейтинга              | `lobby:rated.casual`              |
| Rating              | Рейтинг                   | `profile:chart.rating`            |
| Race                | Гонка                     | `admin:integrity.modes.race`      |
| Solo                | Один                      | `admin:integrity.modes.solo`      |
| Daily challenge     | Ежедневное испытание      | `admin:audit.targets.daily`       |
| Play streak: {days} | Дней подряд: {days}       | `games:results.streak`            |
| Level               | Уровень                   | `admin:players.level`             |
| XP                  | Опыт                      | `admin:integrity.xpBoard`         |
| Achievements        | Достижения                | `admin:content.achievementsTitle` |
| Leaderboard         | Таблица лидеров           | `leaderboards:section`            |
| Friends             | Друзья                    | `friends:title`                   |
| Block               | Заблокировать             | `friends:actions.block`           |
| Report              | Пожаловаться              | `common:report.action`            |
| Mute                | Запрет чата               | `admin:players.kinds.mute`        |
| Play again          | Сыграть ещё               | `games:playAgain`                 |
| New game            | Новая игра                | `games:restart`                   |
| Pause               | Пауза                     | `games:pause`                     |
| Resume              | Продолжить                | `games:resume`                    |
| Timer               | Таймер                    | `games:turn.timer`                |
| Wins                | Победы                    | `profile:stats.wins`              |
| Draw                | Ничья                     | `admin:players.outcomes.draw`     |
| Notifications       | Уведомления               | `common:notifications.label`      |
