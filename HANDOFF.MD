# 发布

部分网络会给 Vercel 域名返回代理证书。GitHub Pages 另从 main 分支的 docs 目录提供单文件版。更新游戏后先运行 `npm test` 和 `npm run build`，再将 `dist/Pinefall.html` 复制到 `docs/index.html`。直接发布源目录会让浏览器加载未编译的 TypeScript。
