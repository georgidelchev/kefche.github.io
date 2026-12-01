# Glossary: Chinese (Simplified) (`zh`)

How kefche writes Chinese (Simplified), for translators and reviewers (Phase 15). New strings follow it, and a change of term changes every string that uses it. The locale files are the source: where this table and `apps/web/locales/zh/` differ, the locale file wins and the table is updated.

## Style

- **Address:** _你_ (not _您_), as the whole site does.
- **Punctuation:** full width ，。！？：；（） and quotes “…” (button names in prose too); no spaces between Chinese and numbers, placeholders or Latin letters (_kefche的_, _{name}的_, _1小时_).
- **Terms:** _撤销_ (undo; _请求悔棋_ only for asking to take back a chess move), _账号_ (not 账户), _机器人_, _房间_, _积分赛_ and _休闲_, _新的最佳用时！_, _简单／中等／困难_, the Bulgarian keyboard's _语音式_ layout.
- **Variety:** Mainland usage and Simplified characters (_房间_, _对局_, _机器人_, _排行榜_).
- **Placeholders:** `{name}`-style placeholders and ICU plurals stay as they are; only the words around them change. Game texts take placeholders but no ICU plurals.
- **Limits:** a game's description ≤ 170 characters, its tagline ≤ 90, an achievement's description ≤ 120.
- **Game names:** a game's name is translated for meaning, never a trademark (SPEC §19).

## Terms

| English             | Chinese (Simplified) | Key                               |
| ------------------- | -------------------- | --------------------------------- |
| Home                | 首页                 | `nav:home`                        |
| Games               | 游戏                 | `nav:games`                       |
| Profile             | 个人资料             | `nav:profile`                     |
| Settings            | 设置                 | `nav:settings`                    |
| Sign in             | 登录                 | `account:signIn`                  |
| Play vs bots        | 与机器人对战         | `games:turn.start.soloBots`       |
| Play on this device | 在此设备上对战       | `games:turn.start.hotseat`        |
| Play online         | 在线玩               | `lobby:room.playOnline`           |
| Bot                 | 机器人               | `games:turn.bot`                  |
| Room                | 房间                 | `admin:audit.targets.room`        |
| Host                | 房主                 | `admin:games.host`                |
| Guest               | 游客                 | `admin:players.guest`             |
| Match               | 对局                 | `admin:audit.targets.match`       |
| I'm ready           | 我准备好了           | `lobby:room.setReady`             |
| Ready               | 已准备               | `lobby:room.ready`                |
| Rematch             | 再来一局             | `lobby:room.rematch`              |
| Leave room          | 离开房间             | `lobby:room.leave`                |
| Allow spectators    | 允许观战             | `lobby:room.allowSpectators`      |
| Invite              | 邀请                 | `lobby:invite.send`               |
| Quick match         | 快速匹配             | `admin:flags.names.quickMatch`    |
| Rated               | 排位                 | `admin:players.rated`             |
| Casual              | 休闲                 | `lobby:rated.casual`              |
| Rating              | 积分                 | `profile:chart.rating`            |
| Race                | 竞速                 | `admin:integrity.modes.race`      |
| Solo                | 单人                 | `admin:integrity.modes.solo`      |
| Daily challenge     | 每日挑战             | `admin:audit.targets.daily`       |
| Play streak: {days} | 连续游玩天数：{days} | `games:results.streak`            |
| Level               | 等级                 | `admin:players.level`             |
| XP                  | 经验                 | `admin:integrity.xpBoard`         |
| Achievements        | 成就                 | `admin:content.achievementsTitle` |
| Leaderboard         | 排行榜               | `leaderboards:section`            |
| Friends             | 好友                 | `friends:title`                   |
| Block               | 屏蔽                 | `friends:actions.block`           |
| Report              | 举报                 | `common:report.action`            |
| Mute                | 禁言                 | `admin:players.kinds.mute`        |
| Play again          | 再玩一次             | `games:playAgain`                 |
| New game            | 新游戏               | `games:restart`                   |
| Pause               | 暂停                 | `games:pause`                     |
| Resume              | 继续                 | `games:resume`                    |
| Timer               | 计时                 | `games:turn.timer`                |
| Wins                | 胜                   | `profile:stats.wins`              |
| Draw                | 平                   | `admin:players.outcomes.draw`     |
| Notifications       | 通知                 | `common:notifications.label`      |
