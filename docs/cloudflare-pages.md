# 发布到 Cloudflare Pages

游戏是静态网页，可由 Cloudflare Pages 直接托管。源码仓库可以保持私有。网站里的立绘、音频和浏览器执行的脚本会随网页公开。导入的自选立绘仅保存在玩家自己的浏览器里。

## 已有上传包

1. 登录 Cloudflare，在 **Workers & Pages** 中选择 **Create application**，进入 **Pages** 的 **Get started** 入口。
2. 选择 **Direct Upload** 或 **Drag and drop your files**。输入项目名称（例如 `yunque-sanguosha`），创建项目。
3. 直接上传 `yunque-sanguosha.zip`，再点击 **Deploy site**。如果浏览器已自动解压，选择直接包含 `index.html` 和 `assets/` 的文件夹。
4. 打开 Cloudflare 显示的生产地址。检查点将台、神魔原画、动态换肤、八人开局和音效。实际网址以控制台为准。

后续发布时进入同一个 Pages 项目，选择 **Create deployment** 和 **Production**，再上传新版压缩包。网址会保留。使用直接上传无需连接 GitHub。

## 从源码重新打包

在仓库根目录使用 Node.js 24、pnpm 11 和 Python 3 运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run build:pages
```

压缩包生成在仓库根目录。脚本会核对文件格式、入口文件、大小、数量和 ZIP 完整性，跳过 GitHub Pages 使用的 `.nojekyll`。无需上传源码、依赖目录或 Git 历史。

## 本地检查

可用 `pnpm preview` 预览构建结果。要验证 Cloudflare 的 `_headers` 与 404 页面，可使用官方 Wrangler，在构建后执行下方命令。

```sh
npx wrangler pages dev dist
```

上线前检查首页是否能正常进入点将台。若网页报 404，请先确认压缩包根目录直接包含 `index.html`。若更新后仍显示旧版，确认选择了 Production，并在无痕窗口重新打开生产地址。
