# SEALFALL 落印

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Darius577/makefun-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Darius577/makefun-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Made for the make.fun bounty **"Make the best card game"** ([best-card-game-20261218-0000](https://make.fun/bounty/best-card-game-20261218-0000)).

**SEALFALL: a vermilion-seal card duel on three scrolls — 192 seal cards, 4 countering inks, chain-stamp combos, 12 named seal masters who read your last stamp, 24 relics, 18 events.**

一款篆刻印章题材的卡牌对决：把印牌盖到天 / 地 / 人三卷上，四墨克制（朱克青、青克墨、墨克金、金克朱，克制 ×1.5），同卷连盖同墨触发连印翻倍、点数递增叠印 +3；每位印师都会读你上一张印并预告意图，提示行用搜索给出最优应对。手牌打空后逐卷结算，输的一方纸寿被撕掉差值；撕光对方纸寿获胜，三选一 draft 遗物，沿 12 位具名印师的阶梯攀登，途中随机事件改变下一局。

## 内容量（全部程序化生成、数字同源实算）

- **192 张印牌**：4 墨色 × 8 点数 × 6 印缀（疾 Swift / 重 Heavy / 守 Guard / 破 Break / 润 Wet / 干 Dry），由 `buildPool()` 生成，`test.mjs` 校验唯一性。
- **12 位具名印师**：各有偏好墨色、招牌印缀、意图台词与递增的读牌能力。
- **24 件遗物**：每位印师 2 件战利品，胜后三选一 draft，效果叠加。
- **18 个事件**：6 种 × 3 档，战役途中随机触发。
- 3 卷战线（天 / 地 / 人）、4 墨克制轮、连印 / 叠印、对手意图预告、hint 搜索、战斗日志。

## 操作

- 鼠标：点一张手牌，再点一卷盖印。
- 键盘：1–5 选牌，Q / W / E 盖到天 / 地 / 人卷，Enter 开始 / 下一局，M 静音。

## 本地运行

```sh
node serve.ts        # 打开 http://localhost:8080
node test.mjs        # 引擎与内容量检查
node shots.mjs       # 重拍 4 张截图（1280×800）
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # 生成 dossier
```

## 结构

- `game/src/data.js` — 墨色 / 印缀 / 192 牌池生成器 / 12 对手 / 24 遗物 / 18 事件，规模数字同源计算。
- `game/src/engine.js` — 纯对决逻辑：克制、连印、叠印、对手读牌 AI、hint 搜索、逐卷结算。
- `game/src/main.js` — Canvas 渲染与输入：菜单徽章、密集中局牌桌、胜负大印屏、遗物 draft。
- `main.ts` — hand-in 程序，复制 game/ 与 screenshots/ 并用 kit 的 `buildDossier` 写 dossier。
- `vendor/makefun-game.ts` — kit 原样副本，未改动。

MIT 许可证，见 LICENSE。原创游戏，题材、美术与名称均为原创。
