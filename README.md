# touched.page Browser Extension

`touched.page` 与自建 [`touched-node`](https://github.com/touched-page/touched-node) 的官方 Chrome / Edge（Manifest V3）一键收录扩展，内置多平台作品识别、多来源关联、社区规则商店与 12 站点官方声明式规则包。

Official Chrome / Edge (Manifest V3) browser extension and curated 12-site declarative rule pack for `touched.page` and self-hosted `touched-node` instances.

---

## 安装与连接

1. 从 `https://touched.page/extension.zip`（或本仓库 Releases 的 `touched-extension.zip`）下载压缩包并解压。
2. 打开 `chrome://extensions`，启用 **开发者模式**，点击 **加载已解压的扩展程序** 并选择解压目录。
3. 点击扩展图标打开连接设置：
   - 连接主站：填写 `https://touched.page` 与在 `/settings` 生成的作用域 API Key（`tp_live_...`）。
   - 连接自建节点：填写你的 [`touched-node`](https://github.com/touched-page/touched-node) 域名与 `OWNER_KEY`。

---

## 官方声明式站点规则包（`rules/starter.json`）

静态规则包文件直接托管在本仓库，供扩展内置的 **社区规则商店**（[`touched-page/extension-store`](https://github.com/touched-page/extension-store)）拉取与一键安装：

```text
https://raw.githubusercontent.com/touched-page/extension/main/rules/starter.json
```

当前版本 `1.1.0` 包含 14 条规则，覆盖 12 个跨媒介站点：Letterboxd、MyAnimeList（动画与漫画）、Goodreads、HowLongToBeat、TapTap、IGDB、起点中文网、TMDB（电影与剧集）、哔哩哔哩番剧、微信读书、RateYourMusic、MusicBrainz。协议说明与安全限制见 [docs/SITE-RULES.md](./docs/SITE-RULES.md)。

---

## 本地开发（Node 24 + pnpm 10）

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
pnpm zip
```

## License

[MIT](./LICENSE) © touched.page
