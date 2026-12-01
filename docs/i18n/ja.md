# Glossary: Japanese (`ja`)

How kefche writes Japanese, for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/ja/` differ, the locale file wins and the table is updated.

## Style

- **Register:** polite _です／ます_ in sentences, game captions included (_手球が落ちました。_); buttons as short verbs or nouns (_もう一度遊ぶ_, _設定_). Taglines may invite with _〜しよう_, never command with a bare imperative (_生き残れ_, _止まるな_).
- **Punctuation:** full width 。、！？：（） and 「」 (button names in prose too); ranges with 〜; no spaces between words, and none between Japanese and numbers, placeholders or Latin words (_kefcheの_, _{name}を_, _5ゲーム_).
- **Loanwords:** in katakana (_ゲーム_, _ボット_, _ルーム_, _チャット_).
- **Game names:** generic names Japanese players know, never a trademark: _ナンプレ_ (数独 is a trademark in Japan), _ノノグラム_ (not お絵かきロジック), _リバーシ_, _神経衰弱_.
- **Terms:** _元に戻す_ (undo, never 待った or 取り消し), _再試行_, _もう一度遊ぶ_, _やさしい・ふつう・むずかしい_, _レーティング戦_ and _フリー対局_, _回す_ (Durak's transfer).
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Japanese               | Key                               |
| ------------------- | ---------------------- | --------------------------------- |
| Home                | ホーム                 | `nav:home`                        |
| Games               | ゲーム                 | `nav:games`                       |
| Profile             | プロフィール           | `nav:profile`                     |
| Settings            | 設定                   | `nav:settings`                    |
| Sign in             | ログイン               | `account:signIn`                  |
| Play vs bots        | ボットと対戦           | `games:turn.start.soloBots`       |
| Play on this device | この端末で対戦         | `games:turn.start.hotseat`        |
| Play online         | オンラインで遊ぶ       | `lobby:room.playOnline`           |
| Bot                 | ボット                 | `games:turn.bot`                  |
| Room                | ルーム                 | `admin:audit.targets.room`        |
| Host                | ホスト                 | `admin:games.host`                |
| Guest               | ゲスト                 | `admin:players.guest`             |
| Match               | 対戦                   | `admin:audit.targets.match`       |
| I'm ready           | 準備できた             | `lobby:room.setReady`             |
| Ready               | 準備完了               | `lobby:room.ready`                |
| Rematch             | リマッチ               | `lobby:room.rematch`              |
| Leave room          | ルームを出る           | `lobby:room.leave`                |
| Allow spectators    | 観戦を許可             | `lobby:room.allowSpectators`      |
| Invite              | 招待                   | `lobby:invite.send`               |
| Quick match         | クイックマッチ         | `admin:flags.names.quickMatch`    |
| Rated               | レーティング戦         | `admin:players.rated`             |
| Casual              | フリー対局             | `lobby:rated.casual`              |
| Rating              | レーティング           | `profile:chart.rating`            |
| Race                | レース                 | `admin:integrity.modes.race`      |
| Solo                | ひとりで               | `admin:integrity.modes.solo`      |
| Daily challenge     | デイリーチャレンジ     | `admin:audit.targets.daily`       |
| Play streak: {days} | 連続プレイ日数：{days} | `games:results.streak`            |
| Level               | レベル                 | `admin:players.level`             |
| XP                  | XP                     | `admin:integrity.xpBoard`         |
| Achievements        | 実績                   | `admin:content.achievementsTitle` |
| Leaderboard         | ランキング             | `leaderboards:section`            |
| Friends             | フレンド               | `friends:title`                   |
| Block               | ブロック               | `friends:actions.block`           |
| Report              | 通報                   | `common:report.action`            |
| Mute                | ミュート               | `admin:players.kinds.mute`        |
| Play again          | もう一度遊ぶ           | `games:playAgain`                 |
| New game            | 新しいゲーム           | `games:restart`                   |
| Pause               | 一時停止               | `games:pause`                     |
| Resume              | 再開                   | `games:resume`                    |
| Timer               | タイマー               | `games:turn.timer`                |
| Wins                | 勝ち                   | `profile:stats.wins`              |
| Draw                | 引き分け               | `admin:players.outcomes.draw`     |
| Notifications       | 通知                   | `common:notifications.label`      |
