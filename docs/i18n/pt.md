# Glossary: Portuguese (Brazil) (`pt`)

How kefche writes Portuguese (Brazil), for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/pt/` differ, the locale file wins and the table is updated.

## Style

- **Variety:** Brazilian Portuguese (_tela_, _celular_, _time_).
- **Address:** _você_; imperatives in the third person (_Escolha_, _Toque_).
- **Quotes:** “…”.
- **Loanwords:** _chat_, _bot_, _emoji_, _avatar_, _ranking_ are fine; _partida_, _sala_, _nível_.
- **Capitals:** only the first word of a title or button, and proper names (_Torre de Hanói_, _Mestre do Morse_).
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Portuguese (Brazil)     | Key                               |
| ------------------- | ----------------------- | --------------------------------- |
| Home                | Início                  | `nav:home`                        |
| Games               | Jogos                   | `nav:games`                       |
| Profile             | Perfil                  | `nav:profile`                     |
| Settings            | Configurações           | `nav:settings`                    |
| Sign in             | Entrar                  | `account:signIn`                  |
| Play vs bots        | Jogar contra bots       | `games:turn.start.soloBots`       |
| Play on this device | Jogar neste dispositivo | `games:turn.start.hotseat`        |
| Play online         | Jogar online            | `lobby:room.playOnline`           |
| Bot                 | Bot                     | `games:turn.bot`                  |
| Room                | Sala                    | `admin:audit.targets.room`        |
| Host                | Anfitrião               | `admin:games.host`                |
| Guest               | Convidado               | `admin:players.guest`             |
| Match               | Partida                 | `admin:audit.targets.match`       |
| I'm ready           | Estou pronto            | `lobby:room.setReady`             |
| Ready               | Pronto                  | `lobby:room.ready`                |
| Rematch             | Revanche                | `lobby:room.rematch`              |
| Leave room          | Sair da sala            | `lobby:room.leave`                |
| Allow spectators    | Permitir espectadores   | `lobby:room.allowSpectators`      |
| Invite              | Convidar                | `lobby:invite.send`               |
| Quick match         | Partida rápida          | `admin:flags.names.quickMatch`    |
| Rated               | Ranqueada               | `admin:players.rated`             |
| Casual              | Casual                  | `lobby:rated.casual`              |
| Rating              | Rating                  | `profile:chart.rating`            |
| Race                | Corrida                 | `admin:integrity.modes.race`      |
| Solo                | Sozinho                 | `admin:integrity.modes.solo`      |
| Daily challenge     | Desafio diário          | `admin:audit.targets.daily`       |
| Play streak: {days} | Dias seguidos: {days}   | `games:results.streak`            |
| Level               | Nível                   | `admin:players.level`             |
| XP                  | XP                      | `admin:integrity.xpBoard`         |
| Achievements        | Conquistas              | `admin:content.achievementsTitle` |
| Leaderboard         | Ranking                 | `leaderboards:section`            |
| Friends             | Amigos                  | `friends:title`                   |
| Block               | Bloquear                | `friends:actions.block`           |
| Report              | Denunciar               | `common:report.action`            |
| Mute                | Silenciamento           | `admin:players.kinds.mute`        |
| Play again          | Jogar de novo           | `games:playAgain`                 |
| New game            | Novo jogo               | `games:restart`                   |
| Pause               | Pausar                  | `games:pause`                     |
| Resume              | Continuar               | `games:resume`                    |
| Timer               | Cronômetro              | `games:turn.timer`                |
| Wins                | Vitórias                | `profile:stats.wins`              |
| Draw                | Empate                  | `admin:players.outcomes.draw`     |
| Notifications       | Notificações            | `common:notifications.label`      |
