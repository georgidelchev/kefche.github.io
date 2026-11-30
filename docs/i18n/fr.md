# Glossary: French (`fr`)

How kefche writes French, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/fr/` differ, the locale file wins and the table is updated.

## Style

- **Address:** formal _vous_; imperatives in the _vous_ form (_Choisissez_, _Touchez_).
- **Punctuation:** a non-breaking space (U+00A0) before ; : ! ? and inside « »; straight apostrophes ('), never ’.
- **Capitals:** only the first word of a title or button.
- **Loanwords:** _chat_, _bot_, _emoji_, _avatar_ are fine; _partie_, _salon_, _niveau_, _classement_, _e-mail_ (or _adresse e-mail_).
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | French                    | Key                               |
| ------------------- | ------------------------- | --------------------------------- |
| Home                | Accueil                   | `nav:home`                        |
| Games               | Jeux                      | `nav:games`                       |
| Profile             | Profil                    | `nav:profile`                     |
| Settings            | Paramètres                | `nav:settings`                    |
| Sign in             | Se connecter              | `account:signIn`                  |
| Play vs bots        | Jouer contre des bots     | `games:turn.start.soloBots`       |
| Play on this device | Jouer sur cet appareil    | `games:turn.start.hotseat`        |
| Play online         | Jouer en ligne            | `lobby:room.playOnline`           |
| Bot                 | Bot                       | `games:turn.bot`                  |
| Room                | Salon                     | `admin:audit.targets.room`        |
| Host                | Hôte                      | `admin:games.host`                |
| Guest               | Invité                    | `admin:players.guest`             |
| Match               | Partie                    | `admin:audit.targets.match`       |
| I'm ready           | Je suis prêt              | `lobby:room.setReady`             |
| Ready               | Prêt                      | `lobby:room.ready`                |
| Rematch             | Revanche                  | `lobby:room.rematch`              |
| Leave room          | Quitter le salon          | `lobby:room.leave`                |
| Allow spectators    | Autoriser les spectateurs | `lobby:room.allowSpectators`      |
| Invite              | Inviter                   | `lobby:invite.send`               |
| Quick match         | Partie rapide             | `admin:flags.names.quickMatch`    |
| Rated               | Classée                   | `admin:players.rated`             |
| Casual              | Amicale                   | `lobby:rated.casual`              |
| Rating              | Classement                | `profile:chart.rating`            |
| Race                | Course                    | `admin:integrity.modes.race`      |
| Solo                | En solo                   | `admin:integrity.modes.solo`      |
| Daily challenge     | Défi du jour              | `admin:audit.targets.daily`       |
| Play streak: {days} | Jours d'affilée : {days}  | `games:results.streak`            |
| Level               | Niveau                    | `admin:players.level`             |
| XP                  | XP                        | `admin:integrity.xpBoard`         |
| Achievements        | Succès                    | `admin:content.achievementsTitle` |
| Leaderboard         | Classement                | `leaderboards:section`            |
| Friends             | Amis                      | `friends:title`                   |
| Block               | Bloquer                   | `friends:actions.block`           |
| Report              | Signaler                  | `common:report.action`            |
| Mute                | Mise en sourdine          | `admin:players.kinds.mute`        |
| Play again          | Rejouer                   | `games:playAgain`                 |
| New game            | Nouvelle partie           | `games:restart`                   |
| Pause               | Pause                     | `games:pause`                     |
| Resume              | Reprendre                 | `games:resume`                    |
| Timer               | Minuteur                  | `games:turn.timer`                |
| Wins                | Victoires                 | `profile:stats.wins`              |
| Draw                | Nul                       | `admin:players.outcomes.draw`     |
| Notifications       | Notifications             | `common:notifications.label`      |
