# 发布到 GitHub Pages

项目使用相对资源路径，支持站点根目录和项目子目录。GitHub Pages 只需托管构建好的静态文件。玩家可以通过网址打开游戏，其他座位由本地 AI 操作。

## 构建

使用当前的 Node.js LTS 和 pnpm，在仓库根目录执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

构建产物在 `dist/`。运行 `pnpm preview` 可在本机查看。直接双击 `dist/index.html` 时，浏览器可能拦截本地模块。

## 发布网页并让源码仓库保持私有

1. 使用单独的网页仓库，将 `dist/` **里面的内容**提交到该仓库的 `main` 分支根目录。保留隐藏文件 `.nojekyll`，以及 `assets/`、`index.html`、`cloud.svg` 和 `THIRD_PARTY_NOTICES.txt`。
2. 在网页仓库的 **Settings → Pages → Build and deployment** 中，把 **Source** 设为 **Deploy from a branch**，选择 `main` 和 `/ (root)` 后保存。
3. 等待 Pages 部署成功，从 **Visit site** 打开网址。首次发布通常需要几分钟。确认选将、神魔原画背景、动态皮肤、卡牌和音效均可用。

网页仓库公开后，任何人都能下载网站提供的图片、音频和编译后的 JavaScript。公开的网页无需提交 TypeScript 源码、开发文档、参考素材或源码仓库的 Git 历史。玩家导入的自选立绘只保存在浏览器内。

## 更新和排查

每次更新都重新构建，并用新版产物更新网页仓库的工作区，保留该仓库的 Git 历史。网页仓库根目录需要直接包含 `index.html`。项目站点的资源地址应以 `/<网页仓库名>/assets/` 开头。若网页空白，先在 Pages 设置中核对发布分支和目录，再检查开发者工具的网络面板中是否有 404。
