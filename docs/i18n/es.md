# Glossary: Spanish (`es`)

How kefche writes Spanish, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/es/` differ, the locale file wins and the table is updated.

## Style

- **Address:** informal _tú_; imperatives in the _tú_ form (_Elige_, _Toca_).
- **Variety:** neutral international Spanish: avoid words that belong to one country (_teléfono_ rather than _móvil_ or _celular_; _pantalla_, _tocar_).
- **Punctuation:** opening ¿ and ¡; quotes “…”.
- **Loanwords:** _chat_, _bot_, _emoji_ and _avatar_ are fine; _nivel_, _partida_, _sala_, _clasificación_ rather than English.
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Spanish                   | Key                               |
| ------------------- | ------------------------- | --------------------------------- |
| Home                | Inicio                    | `nav:home`                        |
| Games               | Juegos                    | `nav:games`                       |
| Profile             | Perfil                    | `nav:profile`                     |
| Settings            | Ajustes                   | `nav:settings`                    |
| Sign in             | Iniciar sesión            | `account:signIn`                  |
| Play vs bots        | Jugar contra bots         | `games:turn.start.soloBots`       |
| Play on this device | Jugar en este dispositivo | `games:turn.start.hotseat`        |
| Play online         | Jugar en línea            | `lobby:room.playOnline`           |
| Bot                 | Bot                       | `games:turn.bot`                  |
| Room                | Sala                      | `admin:audit.targets.room`        |
| Host                | Anfitrión                 | `admin:games.host`                |
| Guest               | Invitado                  | `admin:players.guest`             |
| Match               | Partida                   | `admin:audit.targets.match`       |
| I'm ready           | Estoy listo               | `lobby:room.setReady`             |
| Ready               | Listo                     | `lobby:room.ready`                |
| Rematch             | Revancha                  | `lobby:room.rematch`              |
| Leave room          | Salir de la sala          | `lobby:room.leave`                |
| Allow spectators    | Permitir espectadores     | `lobby:room.allowSpectators`      |
| Invite              | Invitar                   | `lobby:invite.send`               |
| Quick match         | Partida rápida            | `admin:flags.names.quickMatch`    |
| Rated               | Puntuada                  | `admin:players.rated`             |
| Casual              | Amistosa                  | `lobby:rated.casual`              |
| Rating              | Puntuación                | `profile:chart.rating`            |
| Race                | Carrera                   | `admin:integrity.modes.race`      |
| Solo                | En solitario              | `admin:integrity.modes.solo`      |
| Daily challenge     | Reto diario               | `admin:audit.targets.daily`       |
| Play streak: {days} | Días seguidos: {days}     | `games:results.streak`            |
| Level               | Nivel                     | `admin:players.level`             |
| XP                  | XP                        | `admin:integrity.xpBoard`         |
| Achievements        | Logros                    | `admin:content.achievementsTitle` |
| Leaderboard         | Clasificación             | `leaderboards:section`            |
| Friends             | Amigos                    | `friends:title`                   |
| Block               | Bloquear                  | `friends:actions.block`           |
| Report              | Denunciar                 | `common:report.action`            |
| Mute                | Silencio                  | `admin:players.kinds.mute`        |
| Play again          | Jugar otra vez            | `games:playAgain`                 |
| New game            | Nueva partida             | `games:restart`                   |
| Pause               | Pausa                     | `games:pause`                     |
| Resume              | Continuar                 | `games:resume`                    |
| Timer               | Temporizador              | `games:turn.timer`                |
| Wins                | Victorias                 | `profile:stats.wins`              |
| Draw                | Empate                    | `admin:players.outcomes.draw`     |
| Notifications       | Notificaciones            | `common:notifications.label`      |
