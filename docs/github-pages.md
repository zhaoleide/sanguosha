# 发布到 GitHub Pages

本项目的 `main` 分支保留源码和开发文档，`gh-pages` 分支只存放构建后的网页。游戏使用相对路径加载立绘、动态贴图、音频和牌面，可以部署在项目子目录。

## 首次启用

1. GitHub Free 个人账号需要公开仓库才能使用 Pages。公开仓库会同时公开其中的源码、资源和提交历史。
2. 打开仓库的 **Settings → Pages → Build and deployment**，将 **Source** 设为 **Deploy from a branch**。
3. 选择 **gh-pages** 分支和 **/ (root)** 目录，点 **Save**。不要把源码分支设为发布目录。
4. 等待部署成功后从 **Visit site** 打开网页。该仓库默认的项目网址是 `https://zhaoleide.github.io/sanguosha/`。

## 本地复验

使用 Node.js 24 和 pnpm 11，在源码目录运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm preview
```

本机预览使用终端显示的网址。浏览器直接打开 `dist/index.html` 时可能拦截本地模块。

## 更新网页

构建后，将 `dist/` **里面的内容**同步到 `gh-pages` 分支根目录，再提交并推送该分支。需要保留 `.nojekyll`、`index.html`、`cloud.svg`、`assets/`、`LICENSE.txt`、`THIRD_PARTY_NOTICES.txt`、`404.html` 和 `_headers`。更新时保留该分支的提交历史，无需合并到 `main`。

发布后可打开选将页，选择一名神魔武将，再预览貂蝉的「绯月倾城」和八人对局。若出现空白页面，先核对发布分支和目录，再检查网络面板。项目站点的资源请求应落在 `/sanguosha/assets/` 下。
