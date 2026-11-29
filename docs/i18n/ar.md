# Glossary: Arabic (`ar`)

How kefche writes Arabic, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/ar/` differ, the locale file wins and the table is updated.

## Style

- **Register:** Modern Standard Arabic; imperatives in the masculine singular, the usual neutral form in Arabic interfaces.
- **Punctuation:** Arabic comma ، semicolon ؛ and question mark ؟; quotes «…».
- **Direction:** text is right to left; Latin names, numbers and codes inside a sentence are isolated by the page, so don't add direction marks by hand.
- **Plurals:** ICU _zero_, _one_, _two_, _few_, _many_ and _other_.
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Arabic               | Key                               |
| ------------------- | -------------------- | --------------------------------- |
| Home                | الرئيسية             | `nav:home`                        |
| Games               | الألعاب              | `nav:games`                       |
| Profile             | الملف الشخصي         | `nav:profile`                     |
| Settings            | الإعدادات            | `nav:settings`                    |
| Sign in             | تسجيل الدخول         | `account:signIn`                  |
| Play vs bots        | العب ضد الروبوتات    | `games:turn.start.soloBots`       |
| Play on this device | العب على هذا الجهاز  | `games:turn.start.hotseat`        |
| Play online         | العب عبر الإنترنت    | `lobby:room.playOnline`           |
| Bot                 | روبوت                | `games:turn.bot`                  |
| Room                | غرفة                 | `admin:audit.targets.room`        |
| Host                | المضيف               | `admin:games.host`                |
| Guest               | ضيف                  | `admin:players.guest`             |
| Match               | مباراة               | `admin:audit.targets.match`       |
| I'm ready           | أنا جاهز             | `lobby:room.setReady`             |
| Ready               | جاهز                 | `lobby:room.ready`                |
| Rematch             | مباراة ثأرية         | `lobby:room.rematch`              |
| Leave room          | غادر الغرفة          | `lobby:room.leave`                |
| Allow spectators    | اسمح بالمشاهدين      | `lobby:room.allowSpectators`      |
| Invite              | ادعُ                 | `lobby:invite.send`               |
| Quick match         | المباراة السريعة     | `admin:flags.names.quickMatch`    |
| Rated               | مصنّفة               | `admin:players.rated`             |
| Casual              | ودية                 | `lobby:rated.casual`              |
| Rating              | التصنيف              | `profile:chart.rating`            |
| Race                | سباق                 | `admin:integrity.modes.race`      |
| Solo                | فردي                 | `admin:integrity.modes.solo`      |
| Daily challenge     | التحدي اليومي        | `admin:audit.targets.daily`       |
| Play streak: {days} | أيام متتالية: {days} | `games:results.streak`            |
| Level               | المستوى              | `admin:players.level`             |
| XP                  | الخبرة               | `admin:integrity.xpBoard`         |
| Achievements        | الإنجازات            | `admin:content.achievementsTitle` |
| Leaderboard         | لوحة الصدارة         | `leaderboards:section`            |
| Friends             | الأصدقاء             | `friends:title`                   |
| Block               | حظر                  | `friends:actions.block`           |
| Report              | إبلاغ                | `common:report.action`            |
| Mute                | كتم                  | `admin:players.kinds.mute`        |
| Play again          | العب مرة أخرى        | `games:playAgain`                 |
| New game            | لعبة جديدة           | `games:restart`                   |
| Pause               | إيقاف مؤقت           | `games:pause`                     |
| Resume              | متابعة               | `games:resume`                    |
| Timer               | المؤقت               | `games:turn.timer`                |
| Wins                | انتصارات             | `profile:stats.wins`              |
| Draw                | تعادل                | `admin:players.outcomes.draw`     |
| Notifications       | الإشعارات            | `common:notifications.label`      |
