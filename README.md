# 云阙三国 · 幻世杀

一款可在电脑或手机浏览器里游玩的三国题材单机卡牌游戏。你操作一名武将，其他席位由本地 AI 操作。

通过 GitHub Pages 部署后，玩家可从[网页版入口](https://zhaoleide.github.io/sanguosha/)直接进入点将台。也可在本地运行。

## 使用许可

**个人免费游玩，未经书面授权禁止商用。** 允许个人学习、备份和自用修改，也可以分享原网址及非商业游玩截图与录像。收费运营、广告变现、售卖皮肤或将项目内容用于商业产品等行为须事先取得相关权利人书面许可。公开架设镜像、分发修改版或单独发布素材需另行获得授权。

完整条款见[个人非商业使用许可协议](LICENSE)，也可在游戏的「设置 → 使用许可」中查看。本协议不改变[第三方软件](public/game/THIRD_PARTY_NOTICES.txt)和[字体](public/game/assets/fx/OFL.txt)各自的许可条件。

## 开始一局

1. 从 52 位武将中选择一位。貂蝉、赵云、吕布、诸葛亮、甄姬和小乔各有独立的本、神、魔形态，体力和技能各不相同。
2. 点「换肤」预览原画和五款动态皮肤。选中「使用皮肤」后，浏览器会保留该形态的选择。
3. 选择五人或八人身份场，再选经典牌组（109 张）或扩展牌组（161 张）。可以指定身份，也可以随机分配。
4. 点「开始对局」。主公先手，其他身份随阵亡或结算揭晓。

更多玩法见[武将与身份场说明](docs/phase-one.md)和[动态换肤说明](docs/animated-skins.md)。

## 本地运行

已使用 Node.js 24 与 pnpm 11 验证。在仓库根目录运行以下命令，然后打开终端显示的地址。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## 测试与构建

```sh
pnpm test
pnpm build
pnpm preview
```

源码位于 `main`，静态网页位于 `gh-pages`。维护者可按 [GitHub Pages 指南](docs/github-pages.md)发布和更新网站。另有 [Cloudflare Pages 打包说明](docs/cloudflare-pages.md)。
