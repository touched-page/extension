<div align="center">

# touched.page 浏览器扩展

**面向 [touched.page](https://touched.page) 与自建 [touched-node](https://github.com/touched-page/touched-node) 的 Chrome / Edge（Manifest V3）一键收录扩展与声明式站点规则引擎。**

[![CI](https://github.com/touched-page/extension/actions/workflows/ci.yml/badge.svg)](https://github.com/touched-page/extension/actions/workflows/ci.yml) [![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-2563EB)](https://touched.page/extension.zip) [![Starter Pack](https://img.shields.io/badge/starter--rules-12%20sites%20%2F%2014%20rules-059669)](./rules/starter.json) [![License: MIT](https://img.shields.io/badge/license-MIT-3B82F6)](./LICENSE) [![Docs](https://img.shields.io/badge/docs-touched--page.github.io-0F172A)](https://touched-page.github.io/guide/extension)

[English](./README.md) | 简体中文 | [在线中文文档](https://touched-page.github.io/zh/guide/extension)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/discover-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/discover-light.png" />
  <img alt="touched.page 跨媒介发现流界面" src="https://touched-page.github.io/screenshots/discover-light.png" />
</picture>

---

## 为什么需要这款扩展

跨媒介个人媒体库能坚持用下去的前提，是记录一部游戏、电影、书或唱片只需三秒钟——就在你正在浏览的作品页面上。本 MV3 扩展在浏览器本地提取标准 `namespace:externalId` 来源键、多语言标题、封面与 NSFW 信号，支持多平台来源合并，可自由连接主站或你的自建 `touched-node`。

- **零远程 JavaScript**：社区站点规则完全采用声明式 JSON（`touched.page/site-rules/v1`：CSS 选择器、JSON-LD 路径、ReDoS 安全正则），天然符合 Chrome Web Store 安全策略。
- **多平台来源关联**：在同一弹窗内将 Steam、豆瓣、Bangumi、VNDB 等条目合并到同一部作品。
- **内置社区规则商店**：一键订阅 [`touched-page/extension-store`](https://github.com/touched-page/extension-store) 社区规则包，并支持对当前网页实时测试提取结果。

## 采集与识别流程

```mermaid
flowchart LR
  Page["作品页 (Steam / 豆瓣 / Bangumi / TMDB ...)"] --> MV3["MV3 页面脚本"]
  Store["touched-page/extension-store"] -- "声明式 JSON 规则 (零远程 JS)" --> MV3
  MV3 --> Rules["规则引擎: 内置规则 -> site-rules/v1 -> Open Graph"]
  Rules --> Popup["扩展弹窗与侧栏面板"]
  Popup -- "Bearer tp_live_..." --> Target["touched.page 主站或自建 touched-node"]
```

## 30 秒安装与连接

1. 从 `https://touched.page/extension.zip`（或自建节点的 `/extension.zip`）下载压缩包并解压。
2. 打开 `chrome://extensions`（或 `edge://extensions`），开启 **开发者模式**，点击 **加载已解压的扩展程序** 选择解压目录。
3. 点击工具栏扩展图标填写连接信息：
   - **服务器地址**：填写 `https://touched.page` 或你的自建 `touched-node` HTTPS 域名（不含末尾斜杠）。
   - **API Key**：在主站 `/settings` 生成的作用域密钥（`tp_live_...`，含 `read:self` 与 `mark:write`），或自建节点 `.env` 中的 `OWNER_KEY`。

## 内置规则与官方 12 站点入门包（`v1.1.0`）

扩展内置识别覆盖 **Steam、豆瓣（书影音游）、Bangumi、VNDB、ErogameScape、DLsite** 及通用 Open Graph 回退；在此基础上，[`rules/starter.json`](./rules/starter.json) 额外提供 **12 个跨媒介站点的 14 条声明式规则**：

| 站点 | 规则 ID | 分类 | 匹配主机 |
| --- | --- | --- | --- |
| Letterboxd | `letterboxd-film` | `video`（电影） | `letterboxd.com`, `www.letterboxd.com` |
| MyAnimeList | `mal-anime`, `mal-manga` | `video`（动画）、`book`（漫画） | `myanimelist.net`, `www.myanimelist.net` |
| Goodreads | `goodreads-book` | `book`（小说） | `goodreads.com`, `www.goodreads.com` |
| HowLongToBeat | `howlongtobeat-game` | `game` | `howlongtobeat.com`, `www.howlongtobeat.com` |
| TapTap | `taptap-app` | `game` | `taptap.cn`, `www.taptap.cn`, `taptap.io`, `www.taptap.io` |
| IGDB | `igdb-game` | `game` | `igdb.com`, `www.igdb.com` |
| 起点中文网 | `qidian-book` | `book`（网文） | `book.qidian.com` |
| TMDB | `tmdb-movie`, `tmdb-tv` | `video`（电影、剧集） | `themoviedb.org`, `www.themoviedb.org` |
| 哔哩哔哩番剧 | `bilibili-bangumi` | `video`（动画） | `www.bilibili.com`, `bilibili.com` |
| 微信读书 | `weread-book` | `book` | `weread.qq.com` |
| RateYourMusic | `rym-release` | `music`（专辑） | `rateyourmusic.com`, `www.rateyourmusic.com` |
| MusicBrainz | `musicbrainz-release-group` | `music` | `musicbrainz.org`, `www.musicbrainz.org` |

规则包 Raw 订阅链接：

```text
https://raw.githubusercontent.com/touched-page/extension/main/rules/starter.json
```

## 5 分钟编写自定义站点规则

1. 查看 [docs/SITE-RULES.md](./docs/SITE-RULES.md) 了解声明式 Schema 与安全边界。
2. 在扩展「站点规则」面板导入本地 JSON，打开目标作品页点击 **测试当前页** 验证提取字段。
3. 向 [`touched-page/extension-store`](https://github.com/touched-page/extension-store) 提交一个 10 行 PR，让所有用户一键安装。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/mobile-feed-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/mobile-feed-light.png" />
  <img alt="跨媒介媒体库毛玻璃筛选视图" src="https://touched-page.github.io/screenshots/mobile-feed-light.png" width="340" />
</picture>

## 本地开发（Node 24 + pnpm 10）

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
pnpm zip
```

## 开源生态矩阵

| 仓库 | 定位 | 文档 |
| --- | --- | --- |
| [`touched-page/touched-node`](https://github.com/touched-page/touched-node) | 单人自建个人媒体库、博客与开放协议节点（Docker + 嵌入式 PGlite / PostgreSQL） | [自建部署](https://touched-page.github.io/zh/guide/self-hosting) |
| [`touched-page/touched-frontend`](https://github.com/touched-page/touched-frontend) | 零数据库 Vercel 独立前端模板与 `<touched-work-card>` 独立嵌入卡片 | [前端与卡片](https://touched-page.github.io/zh/guide/frontend) |
| [`touched-page/extension`](https://github.com/touched-page/extension) | Chrome / Edge（Manifest V3）一键收录扩展与 12 站点官方声明式规则包 | [扩展指南](https://touched-page.github.io/zh/guide/extension) |
| [`touched-page/extension-store`](https://github.com/touched-page/extension-store) | 社区声明式站点规则商店注册表（`registry.json` + 自动化安全校验） | [提交规则 PR](https://touched-page.github.io/zh/guide/extension#%E6%8F%90%E4%BA%A4%E4%BD%A0%E7%9A%84%E7%AB%99%E7%82%B9%E8%A7%84%E5%88%99) |
| [`touched-page/touched-android`](https://github.com/touched-page/touched-android) | 轻量级 Android WebView 薄壳客户端（系统分享直收 + 端侧零跨域桥接） | [Android 客户端](https://touched-page.github.io/zh/guide/android) |
| [`touched-page/touched-page.github.io`](https://github.com/touched-page/touched-page.github.io) | 官方网站、产品理念、`touched.json v1` 开放协议与双语开发文档 | [在线中文文档](https://touched-page.github.io/zh/) |

## 参与共建与协议

欢迎阅读 [CONTRIBUTING.md](./CONTRIBUTING.md) 或使用 **Site Rule Request** 模板提交新站点需求。本项目采用 [MIT License](./LICENSE) 开源。
