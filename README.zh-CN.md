<div align="center">

# touched.page 浏览器扩展

**面向 [touched.page](https://touched.page) 与自建 [touched-node](https://github.com/touched-page/touched-node) 的可选 Chrome / Edge（Manifest V3）采集伴侣——支持 Cloudflare/需登录站点抓取、浏览时一键收录与声明式规则引擎。**

[![CI](https://github.com/touched-page/extension/actions/workflows/ci.yml/badge.svg)](https://github.com/touched-page/extension/actions/workflows/ci.yml) [![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-2563EB)](https://touched.page/extension.zip) [![Starter Pack](https://img.shields.io/badge/starter--rules-12%20sites%20%2F%2014%20rules-059669)](./rules/starter.json) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3B82F6)](./LICENSE) [![Rule Validator](https://img.shields.io/badge/validator-Interactive%20Tool-0F172A)](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)

[English](./README.md) | 简体中文 | [扩展指南](https://touched-page.github.io/zh/guide/extension) | [在线规则校验器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8) | [系统架构](https://touched-page.github.io/zh/guide/architecture)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/zh/work-detail-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/zh/work-detail-light.png" />
  <img alt="touched.page 作品详情页展示覆盖 84 个认证来源的官方 Steam / VN / Bangumi 圆标" src="https://touched-page.github.io/screenshots/zh/work-detail-light.png" />
</picture>

---

## 免扩展直抓之外的可选伴侣

绝大多数公开作品页**无需安装扩展**就能收录：直接在 `/works/search`（新建工作室）或移动端 PWA `/share` 粘贴作品 URL，即可通过 [`https://catalog.touched.page`](https://github.com/touched-page/catalog-edge) 自动提取（`/v1/extract` 覆盖 **84 个认证权威来源**，另有 **15 个免密钥与中日韩书库联邦搜索源**）。

当遇到边缘服务无法替代浏览器会话的场景时，再安装这款可选 MV3 扩展：
- **突破 Cloudflare / WAF / 需登录站点**：当 `/v1/extract` 如实返回 `challenge_blocked` 时，你的当前浏览器标签页已拥有完整 DOM，扩展直接在本地提取 `namespace:externalId` 键、多语言标题、封面与 NSFW 信号。
- **浏览作品页时三秒一键入库**：不用切换标签页，原地完成五档评分、系统清单归类、标签与多平台来源关联。

- **对齐 `defaultVisibility: public`（弹窗内可随时切私密）**：新收录作品自动遵循你在 `/settings` 的默认入库可见性（默认匿名马甲下为 `public`，弹窗内一键切换为私密并在库内显示纯净单色锁头图标）。
- **不执行远程 JavaScript 与官方圆标单一真源**：社区规则包只包含纯 JSON（CSS 选择器、JSON-LD 路径、受限正则与声明式圆形徽标 `badge: { label, bg, fg, icon? }`，与全站 **84 个认证权威来源** 统一使用 Simple Icons 官方矢量标与 `VN` / `ES` / `DL` 饱满几何字标，严禁原始 SVG/HTML/URL）。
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
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/zh/mobile-app-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/zh/mobile-app-light.png" />
  <img alt="touched.page 移动端媒体库与纯净锁头徽标" src="https://touched-page.github.io/screenshots/zh/mobile-app-light.png" width="340" />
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

| 仓库 | 协议 | 定位 | 文档与在线工具 |
| --- | --- | --- | --- |
| [`touched-page/touched-node`](https://github.com/touched-page/touched-node) | `AGPL-3.0` | 单人自建个人媒体库与博客（评价 + 随笔），内置嵌入式 PGlite / PostgreSQL、`/t/:id` 主题页与 `/mcp`，可选对接独立 [`catalog-edge`](https://github.com/touched-page/catalog-edge) | [自建部署](https://touched-page.github.io/zh/guide/self-hosting) · [系统架构](https://touched-page.github.io/zh/guide/architecture) |
| [`touched-page/catalog-edge`](https://github.com/touched-page/catalog-edge) | `AGPL-3.0` | 独立 Cloudflare Worker 目录边缘服务：覆盖 84 个认证来源的防 SSRF 链接解析（`/v1/extract`）、免密钥与中日韩书库联邦搜索及可选 HMAC `catalogSig` 签名（零运行时依赖） | [一键部署](https://deploy.workers.cloudflare.com/?url=https://github.com/touched-page/catalog-edge) · [系统架构](https://touched-page.github.io/zh/guide/architecture) |
| [`touched-page/extension`](https://github.com/touched-page/extension) | `AGPL-3.0` | 可选 Chrome / Edge（MV3）采集伴侣，用于 Cloudflare/WAF/需登录站点与浏览时一键收录（`84` 个认证来源 + `v1.2.0` 12 站点 14 条声明式规则） | [扩展指南](https://touched-page.github.io/zh/guide/extension) · [规则校验器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8) |
| [`touched-page/touched-android`](https://github.com/touched-page/touched-android) | `AGPL-3.0` | 轻量级 Android 薄壳客户端（桌面短名 `touched`），配合 Mobile PWA `/share` 与 [`catalog-edge`](https://github.com/touched-page/catalog-edge)，支持系统分享直收、端侧零跨域桥接与原生软切页 | [Android 客户端](https://touched-page.github.io/zh/guide/android) · [下载 APK](https://github.com/touched-page/touched-android/releases/download/v0.1.0-preview.1/touched-android-v0.1.0-preview.1.apk) |
| [`touched-page/touched-frontend`](https://github.com/touched-page/touched-frontend) | `Apache-2.0` | 零数据库 Vercel 独立前端模板（`我 · 随笔 · 库`）与 `<touched-work-card>` 独立嵌入卡片 | [前端与卡片](https://touched-page.github.io/zh/guide/frontend) |
| [`touched-page/extension-store`](https://github.com/touched-page/extension-store) | `Apache-2.0` | 社区声明式站点规则商店注册表（`registry.json` + 自动 ReDoS/徽标/Schema 校验） | [提交规则 PR](https://touched-page.github.io/zh/guide/extension#%E6%8F%90%E4%BA%A4%E4%BD%A0%E7%9A%84%E7%AB%99%E7%82%B9%E8%A7%84%E5%88%99) |
| [`touched-page/mcp`](https://github.com/touched-page/mcp) | `Apache-2.0` | 官方 Model Context Protocol (MCP) 服务端（远程 Streamable HTTP `/mcp` + 本地 `stdio` CLI，12 个安全工具） | [MCP 指南](https://touched-page.github.io/zh/guide/mcp) |
| [`touched-page/touched-page.github.io`](https://github.com/touched-page/touched-page.github.io) | `Apache-2.0` | 官方网站、产品理念、系统架构、`touched.json v1` 演练场与规则/徽标校验器 | [中文文档](https://touched-page.github.io/zh/) · [协议演练场](https://touched-page.github.io/zh/guide/protocol#%E5%9C%A8%E7%BA%BF%E5%8D%8F%E8%AE%AE%E6%A0%A1%E9%AA%8C%E4%B8%8E%E9%A2%84%E8%A7%88%E6%BC%94%E7%BB%83%E5%9C%BA) |
| [`touched-page/.github`](https://github.com/touched-page/.github) | `Apache-2.0` | 开源组织主页、全生态 9 仓导航与社区协作约定 | [English](https://github.com/touched-page) · [简体中文](https://github.com/touched-page/.github/blob/main/profile/README.zh-CN.md) |

## 参与共建与协议

欢迎阅读 [CONTRIBUTING.md](./CONTRIBUTING.md) 或使用 **Site Rule Request** 模板提交新站点需求。本项目采用 [GNU Affero General Public License v3.0（AGPL-3.0-only）](./LICENSE) 开源，并附带 [NOTICE](./NOTICE) 中的第 7(b) 条合理署名保留条款。
