<div align="center">

# touched.page Browser Extension

Optional Chrome and Edge extension to save, rate, and link works to [touched.page](https://touched.page) or your self-hosted [`touched-node`](https://github.com/touched-page/touched-node) in one click while browsing.

[![CI](https://github.com/touched-page/extension/actions/workflows/ci.yml/badge.svg)](https://github.com/touched-page/extension/actions/workflows/ci.yml) [![Chrome / Edge](https://img.shields.io/badge/browser-Chrome%20%2F%20Edge-2563EB)](https://touched.page/extension.zip) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3B82F6)](./LICENSE) [![Rule Validator](https://img.shields.io/badge/validator-Try%20in%20Browser-0F172A)](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)

English | [简体中文](./README.zh-CN.md) | [Extension Guide](https://touched-page.github.io/guide/extension) | [Rule Validator](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/en/work-detail-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/en/work-detail-light.png" />
  <img alt="Work page with platform links captured from multiple media sites" src="https://touched-page.github.io/screenshots/en/work-detail-light.png" />
</picture>

---

## What You Can Do

- **Save without leaving the page**: Rate, tag, and add a work directly from the page you are reading in three seconds.
- **Works behind login walls**: Captures details directly from your open browser tab when a site requires sign-in or blocks automated link previews.
- **Link editions across sites**: Attach Steam, Douban, Bangumi, VNDB, TMDB, Goodreads, Letterboxd, Qidian, and other pages to the same work.
- **Community site rules with no remote code**: Install plain-JSON rule packs from [`extension-store`](https://github.com/touched-page/extension-store) or write your own—zero remote JavaScript.

## Quick Start (3 Steps)

1. Download and unzip `https://touched.page/extension.zip` (or `/extension.zip` from your own `touched-node`).
2. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, and click **Load unpacked** to select the unzipped folder.
3. Click the extension icon, enter your server URL (`https://touched.page` or your node URL), and paste an API key (`tp_live_...`) created in `/settings`.

## Supported Sites & Custom Rules

Built-in support covers Steam, Douban, Bangumi, VNDB, ErogameScape, DLsite, and standard Open Graph pages. The bundled starter pack ([`rules/starter.json`](./rules/starter.json)) adds Xbox, NeoDB, Letterboxd, MyAnimeList, Goodreads, HowLongToBeat, TapTap, IGDB, Qidian, TMDB, Bilibili Bangumi, WeRead, RateYourMusic, and MusicBrainz.

To add another site, test a JSON rule in the **[Rule Pack Validator](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)** and submit a short pull request to [`touched-page/extension-store`](https://github.com/touched-page/extension-store).

## Local Development & Docs

- Main site: [https://touched.page](https://touched.page)
- Extension & site-rule reference: [docs/SITE-RULES.md](./docs/SITE-RULES.md) · [Online Guide](https://touched-page.github.io/guide/extension)

```bash
pnpm install --frozen-lockfile && pnpm typecheck && pnpm build && pnpm test && pnpm zip
```

## Ecosystem

| Repository | License | What it does | Docs |
| --- | --- | --- | --- |
| [`touched-page/touched-app`](https://github.com/touched-page/touched-app) | `AGPL-3.0` | Cross-platform `touched` app for Windows, macOS, Linux, Android, and iOS with offline reading, local game scanning, share-to-add, local poster export, and node switching | [App Guide](https://touched-page.github.io/guide/app) · [Releases](https://github.com/touched-page/touched-app/releases) |
| [`touched-page/touched-node`](https://github.com/touched-page/touched-node) | `AGPL-3.0` | Self-hosted personal media library and blog with Docker, RSS, `touched.json`, and built-in MCP | [Self-Hosting](https://touched-page.github.io/guide/self-hosting) |
| [`touched-page/catalog-edge`](https://github.com/touched-page/catalog-edge) | `AGPL-3.0` | Cloudflare Worker for searching public catalogs and reading work details from pasted links | [1-Click Deploy](https://deploy.workers.cloudflare.com/?url=https://github.com/touched-page/catalog-edge) |
| [`touched-page/extension`](https://github.com/touched-page/extension) | `AGPL-3.0` | Optional Chrome and Edge extension for one-click saving and rating while browsing | [Extension Guide](https://touched-page.github.io/guide/extension) |
| [`touched-page/touched-frontend`](https://github.com/touched-page/touched-frontend) | `Apache-2.0` | Customizable Vercel personal blog template and embeddable `<touched-work-card>` widget | [Frontend Guide](https://touched-page.github.io/guide/frontend) |
| [`touched-page/extension-store`](https://github.com/touched-page/extension-store) | `Apache-2.0` | Community directory of plain-JSON site capture rules for the browser extension | [Submit a Rule](https://touched-page.github.io/guide/extension#submit-a-site-rule-pr) |
| [`touched-page/mcp`](https://github.com/touched-page/mcp) | `Apache-2.0` | Official MCP server connecting your library and taste profile to Claude, Cursor, and OpenCode | [MCP Guide](https://touched-page.github.io/guide/mcp) |
| [`touched-page/feedback`](https://github.com/touched-page/feedback) | — | Public bug reports, product feedback, and feature requests for `touched.page` | [Open Issue](https://github.com/touched-page/feedback/issues) |
| [`touched-page/touched-page.github.io`](https://github.com/touched-page/touched-page.github.io) | `Apache-2.0` | Official website, guides, open protocol docs, and browser tools | [Docs](https://touched-page.github.io/) · [Playground](https://touched-page.github.io/guide/protocol#interactive-protocol-playground) |
| [`touched-page/.github`](https://github.com/touched-page/.github) | `Apache-2.0` | Organization profile and repository directory | [Profile](https://github.com/touched-page) |

## License

Released under [AGPL-3.0-only](./LICENSE) with attribution terms in [NOTICE](./NOTICE). See [CONTRIBUTING.md](./CONTRIBUTING.md) to contribute.
