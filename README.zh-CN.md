<div align="center">

# touched.page 浏览器扩展

**面向 [touched.page](https://touched.page) 与自建 [touched-node](https://github.com/touched-page/touched-node) 的 Chrome / Edge（Manifest V3）一键收录扩展与声明式站点规则引擎。**

[![CI](https://github.com/touched-page/extension/actions/workflows/ci.yml/badge.svg)](https://github.com/touched-page/extension/actions/workflows/ci.yml) [![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-2563EB)](https://touched.page/extension.zip) [![Starter Pack](https://img.shields.io/badge/starter--rules-12%20sites%20%2F%2014%20rules-059669)](./rules/starter.json) [![License: MIT](https://img.shields.io/badge/license-MIT-3B82F6)](./LICENSE) [![Rule Validator](https://img.shields.io/badge/validator-Interactive%20Tool-0F172A)](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)

[English](./README.md) | 简体中文 | [扩展指南](https://touched-page.github.io/zh/guide/extension) | [在线规则校验器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8) | [系统架构](https://touched-page.github.io/zh/guide/architecture)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/zh/discover-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/zh/discover-light.png" />
  <img alt="touched.page 跨媒介发现流界面" src="https://touched-page.github.io/screenshots/zh/discover-light.png" />
</picture>

---

## 为什么需要这款扩展

跨媒介个人媒体库能否长期用下去，取决于随手记一部作品是否只需三秒钟——就在你正在看的作品页上。本 MV3 扩展在浏览器本地提取 `namespace:externalId` 来源键、多语言标题、封面与 NSFW 信号，支持多平台来源合并，可自由连接主站或你的自建 `touched-node`。

- **不执行远程 JavaScript**：社区规则包只包含纯 JSON（CSS 选择器、JSON-LD 路径、受限正则与可选声明式圆形徽标 `badge: { label, bg, fg, icon? }`，严禁原始 SVG/HTML/URL）。
- **多平台来源关联与认证域名门控**：在同一弹窗内将 Steam、豆瓣、Bangumi、VNDB 等条目合并到同一部作品；个人库可私密保存任意 `https://` 链接，公开页面仅输出已认证来源徽标。
- **内置规则商店与在线校验器**：一键订阅 [`touched-page/extension-store`](https://github.com/touched-page/extension-store) 规则包，或先在 **[在线规则包校验与 URL 测试器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8)** 里调试正则与实时预览圆形徽标。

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

## 内置规则与官方 12 站点入门包（`v1.2.0`）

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

## 60 秒自写站点规则与提交流程

1. 打开 **[在线规则包校验与 URL 测试器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8)**，实时检查 ReDoS/Schema 安全、验证样本 URL 提取结果（如 `steam:632470`），并一键复制 `registry.json` PR 片段。
2. 在扩展「站点规则」面板导入本地 JSON，打开目标作品页点击 **测试当前页** 确认字段完整。
3. 向 [`touched-page/extension-store`](https://github.com/touched-page/extension-store) 提交 10 行 PR，让全网用户一键安装。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/zh/mobile-feed-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/zh/mobile-feed-light.png" />
  <img alt="跨媒介媒体库毛玻璃筛选视图" src="https://touched-page.github.io/screenshots/zh/mobile-feed-light.png" width="340" />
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

| 仓库 | 定位 | 文档与在线工具 |
| --- | --- | --- |
| [`touched-page/touched-node`](https://github.com/touched-page/touched-node) | 单人自建个人媒体库、博客、`/t/:id` 分享主题与 `/mcp` 节点（Docker + 嵌入式 PGlite / PostgreSQL） | [自建部署](https://touched-page.github.io/zh/guide/self-hosting) · [系统架构](https://touched-page.github.io/zh/guide/architecture) |
| [`touched-page/touched-frontend`](https://github.com/touched-page/touched-frontend) | 零数据库 Vercel 独立前端模板与 `<touched-work-card>` 独立嵌入卡片 | [前端与卡片](https://touched-page.github.io/zh/guide/frontend) |
| [`touched-page/extension`](https://github.com/touched-page/extension) | Chrome / Edge（Manifest V3）一键收录扩展与 `v1.2.0` 12 站点声明式规则包（含安全圆形徽标） | [扩展指南](https://touched-page.github.io/zh/guide/extension) · [规则校验器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8) |
| [`touched-page/extension-store`](https://github.com/touched-page/extension-store) | 社区声明式站点规则商店注册表（`registry.json` + 自动 ReDoS/徽标/Schema 校验） | [提交规则 PR](https://touched-page.github.io/zh/guide/extension#%E6%8F%90%E4%BA%A4%E4%BD%A0%E7%9A%84%E7%AB%99%E7%82%B9%E8%A7%84%E5%88%99) |
| [`touched-page/touched-android`](https://github.com/touched-page/touched-android) | 轻量级 Android WebView 薄壳客户端（系统分享直收 + 端侧零跨域桥接） | [Android 客户端](https://touched-page.github.io/zh/guide/android) · [下载 APK](https://github.com/touched-page/touched-android/releases/download/v0.1.0-preview.1/touched-android-v0.1.0-preview.1.apk) |
| [`touched-page/mcp`](https://github.com/touched-page/mcp) | 官方 Model Context Protocol (MCP) 服务端（远程 Streamable HTTP `/mcp` + 本地 `stdio` CLI），直连 Claude / Cursor / OpenCode | [MCP 指南](https://touched-page.github.io/zh/guide/mcp) |
| [`touched-page/touched-page.github.io`](https://github.com/touched-page/touched-page.github.io) | 官方网站、产品理念、系统架构、`touched.json v1` 演练场与规则/徽标校验器 | [中文文档](https://touched-page.github.io/zh/) · [协议演练场](https://touched-page.github.io/zh/guide/protocol#%E5%9C%A8%E7%BA%BF%E5%8D%8F%E8%AE%AE%E6%A0%A1%E9%AA%8C%E4%B8%8E%E9%A2%84%E8%A7%88%E6%BC%94%E7%BB%83%E5%9C%BA) |

## 参与共建与协议

欢迎阅读 [CONTRIBUTING.md](./CONTRIBUTING.md) 或使用 **Site Rule Request** 模板提交新站点需求。本项目采用 [MIT License](./LICENSE) 开源。
