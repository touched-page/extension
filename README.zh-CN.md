<div align="center">

# touched.page 浏览器扩展

面向 [touched.page](https://touched.page) 与自建 [`touched-node`](https://github.com/touched-page/touched-node) 的可选 Chrome / Edge 扩展，逛作品页时一键打分、写评并入库。

[![CI](https://github.com/touched-page/extension/actions/workflows/ci.yml/badge.svg)](https://github.com/touched-page/extension/actions/workflows/ci.yml) [![Chrome / Edge](https://img.shields.io/badge/browser-Chrome%20%2F%20Edge-2563EB)](https://touched.page/extension.zip) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3B82F6)](./LICENSE) [![Rule Validator](https://img.shields.io/badge/validator-Try%20in%20Browser-0F172A)](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)

[English](./README.md) | 简体中文 | [扩展指南](https://touched-page.github.io/zh/guide/extension) | [规则校验器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/zh/work-detail-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/zh/work-detail-light.png" />
  <img alt="作品页展示来自多个平台的来源链接" src="https://touched-page.github.io/screenshots/zh/work-detail-light.png" />
</picture>

---

## 核心功能

- **浏览时一键入库**：不用切换标签页，在当前作品页弹窗内直接完成五档打分、标签、状态与关联。
- **支持需登录或有访问限制的站点**：直接从浏览器当前页面读取标题、封面与年份，适合自动抓取无法访问的页面。
- **多平台来源关联**：将 Steam、豆瓣、Bangumi、VNDB、TMDB、起点、微信读书、Letterboxd 等不同站点的页面关联到同一部作品。
- **纯 JSON 社区规则**：可从 [`extension-store`](https://github.com/touched-page/extension-store) 一键安装更多站点规则，不执行任何远程脚本。

## 三步快速安装

1. 从 `https://touched.page/extension.zip`（或自建节点的 `/extension.zip`）下载压缩包并解压。
2. 打开 `chrome://extensions` 或 `edge://extensions`，开启 **开发者模式**，点击 **加载已解压的扩展程序** 选择解压后的目录。
3. 点击浏览器工具栏图标，填入站点地址（`https://touched.page` 或自建节点域名）以及在 `/settings` 生成的 API 密钥（`tp_live_...`）。

## 支持的站点与自定义规则

扩展内置支持 Steam、豆瓣、Bangumi、VNDB、ErogameScape、DLsite 以及通用网页信息；官方入门规则包（[`rules/starter.json`](./rules/starter.json)）额外支持 Xbox、NeoDB、Letterboxd、MyAnimeList、Goodreads、HowLongToBeat、TapTap、IGDB、起点中文网、TMDB、哔哩哔哩番剧、微信读书、RateYourMusic 与 MusicBrainz。

想补充其他站点，可在 **[在线规则校验器](https://touched-page.github.io/zh/guide/extension#%E5%9C%A8%E7%BA%BF%E8%A7%84%E5%88%99%E5%8C%85%E6%A0%A1%E9%AA%8C%E4%B8%8E-url-%E6%B5%8B%E8%AF%95%E5%99%A8)** 里测试 JSON 规则后向 [`touched-page/extension-store`](https://github.com/touched-page/extension-store) 提交 PR。

## 本地开发与文档

- 官方网站：[https://touched.page](https://touched.page)
- 扩展与站点规则说明：[docs/SITE-RULES.md](./docs/SITE-RULES.md) · [在线指南](https://touched-page.github.io/zh/guide/extension)

```bash
pnpm install --frozen-lockfile && pnpm typecheck && pnpm build && pnpm test && pnpm zip
```

## 生态仓库

| 仓库 | 协议 | 用途 | 文档 |
| --- | --- | --- | --- |
| [`touched-page/touched-app`](https://github.com/touched-page/touched-app) | `AGPL-3.0` | 跨平台客户端（`touched`，支持 Windows、macOS、Linux、Android 与 iOS），支持离线阅读、本机游戏扫描、系统分享入库、本地海报导出与节点切换 | [客户端指南](https://touched-page.github.io/zh/guide/app) · [下载版本](https://github.com/touched-page/touched-app/releases) |
| [`touched-page/touched-node`](https://github.com/touched-page/touched-node) | `AGPL-3.0` | 单人自建个人媒体库与博客节点，支持 Docker 一键启动、RSS、`touched.json` 与内置 MCP | [自建文档](https://touched-page.github.io/zh/guide/self-hosting) |
| [`touched-page/catalog-edge`](https://github.com/touched-page/catalog-edge) | `AGPL-3.0` | 独立 Cloudflare Worker，用于站内目录搜索与粘贴链接自动读取作品信息 | [一键部署](https://deploy.workers.cloudflare.com/?url=https://github.com/touched-page/catalog-edge) |
| [`touched-page/extension`](https://github.com/touched-page/extension) | `AGPL-3.0` | 可选 Chrome / Edge 浏览器扩展，浏览作品页时一键打分、归类与入库 | [扩展指南](https://touched-page.github.io/zh/guide/extension) |
| [`touched-page/touched-frontend`](https://github.com/touched-page/touched-frontend) | `Apache-2.0` | 可自由定制的 Vercel 个人博客模板与可嵌入任意网页的 `<touched-work-card>` 卡片 | [前端模板](https://touched-page.github.io/zh/guide/frontend) |
| [`touched-page/extension-store`](https://github.com/touched-page/extension-store) | `Apache-2.0` | 浏览器扩展的社区纯 JSON 站点规则目录 | [提交规则](https://touched-page.github.io/zh/guide/extension#%E6%8F%90%E4%BA%A4%E4%BD%A0%E7%9A%84%E7%AB%99%E7%82%B9%E8%A7%84%E5%88%99) |
| [`touched-page/mcp`](https://github.com/touched-page/mcp) | `Apache-2.0` | 官方 MCP 服务，让 Claude、Cursor、OpenCode 直接读取你的个人库与品味画像 | [MCP 指南](https://touched-page.github.io/zh/guide/mcp) |
| [`touched-page/feedback`](https://github.com/touched-page/feedback) | — | `touched.page` 公开问题反馈与功能建议 | [提交反馈](https://github.com/touched-page/feedback/issues) |
| [`touched-page/touched-page.github.io`](https://github.com/touched-page/touched-page.github.io) | `Apache-2.0` | 官方网站、使用指南、开放协议文档与在线工具 | [中文文档](https://touched-page.github.io/zh/) · [协议演练场](https://touched-page.github.io/zh/guide/protocol#%E5%9C%A8%E7%BA%BF%E5%8D%8F%E8%AE%AE%E6%A0%A1%E9%AA%8C%E4%B8%8E%E9%A2%84%E8%A7%88%E6%BC%94%E7%BB%83%E5%9C%BA) |
| [`touched-page/.github`](https://github.com/touched-page/.github) | `Apache-2.0` | 组织主页与公开仓库导航 | [中文简介](https://github.com/touched-page/.github/blob/main/profile/README.zh-CN.md) |

## 开源协议

本项目采用 [AGPL-3.0-only](./LICENSE) 开源，署名说明见 [NOTICE](./NOTICE)。参与贡献请阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)。
