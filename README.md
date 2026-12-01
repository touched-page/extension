<div align="center">

# touched.page Browser Extension

**One-click cross-medium capture (Manifest V3), multi-source linking, and declarative site-rules engine for [touched.page](https://touched.page) & [touched-node](https://github.com/touched-page/touched-node).**

[![CI](https://github.com/touched-page/extension/actions/workflows/ci.yml/badge.svg)](https://github.com/touched-page/extension/actions/workflows/ci.yml) [![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-2563EB)](https://touched.page/extension.zip) [![Starter Pack](https://img.shields.io/badge/starter--rules-12%20sites%20%2F%2014%20rules-059669)](./rules/starter.json) [![License: MIT](https://img.shields.io/badge/license-MIT-3B82F6)](./LICENSE) [![Docs](https://img.shields.io/badge/docs-touched--page.github.io-0F172A)](https://touched-page.github.io/guide/extension)

English | [简体中文](./README.zh-CN.md) | [Full Documentation](https://touched-page.github.io/guide/extension)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/discover-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/discover-light.png" />
  <img alt="touched.page cross-medium discovery stream fed by captured works" src="https://touched-page.github.io/screenshots/discover-light.png" />
</picture>

---

## Why This Extension Exists

Maintaining a cross-medium library only works if logging a game, book, movie, or album takes three seconds—right on the page you are already viewing. This MV3 extension extracts canonical `namespace:externalId` keys, multilingual titles, covers, and NSFW signals locally in your browser, links duplicate entries across platforms, and talks directly to either `touched.page` or your self-hosted `touched-node`.

- **Zero remote JavaScript**: Community rules use declarative JSON (`touched.page/site-rules/v1` — CSS selectors, JSON-LD dot paths, bounded safe regex) and pass strict Chrome Web Store MV3 constraints.
- **Multi-source work linking**: Attach Steam + Douban + VNDB + Bangumi links to the same canonical work without leaving the popup.
- **Built-in Rule Store**: 1-click subscribe to [`touched-page/extension-store`](https://github.com/touched-page/extension-store) packs or test custom JSON rules live on the current tab.

## Capture Pipeline

```mermaid
flowchart LR
  Page["Work Page (Steam / Douban / Bangumi / TMDB ...)"] --> MV3["MV3 Content Script"]
  Store["touched-page/extension-store"] -- "Declarative JSON Rules (Zero JS)" --> MV3
  MV3 --> Rules["Rule Engine: Built-in -> site-rules/v1 -> Open Graph"]
  Rules --> Popup["Extension Popup / Side Panel"]
  Popup -- "Bearer tp_live_..." --> Target["touched.page Cloud or touched-node"]
```

## Install & Connect (30 Seconds)

1. Download the prebuilt package from `https://touched.page/extension.zip` (or your `touched-node` `/extension.zip`) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`), enable **Developer mode**, and click **Load unpacked** pointing at the extracted folder.
3. Click the extension icon and configure:
   - **Server URL**: `https://touched.page` or your self-hosted `touched-node` HTTPS origin (no trailing slash).
   - **API Key**: Scoped `tp_live_...` key (`read:self` + `mark:write`) from `/settings`, or your node `OWNER_KEY`.

## Built-In & Official 12-Site Starter Pack (`v1.1.0`)

Core built-in extractors cover **Steam**, **Douban** (books, movies, games, music), **Bangumi**, **VNDB**, **ErogameScape**, **DLsite**, and **Open Graph** fallback. On top of those, [`rules/starter.json`](./rules/starter.json) adds **14 rules across 12 cross-media sites**:

| Site | Rule ID(s) | Category | Hosts |
| --- | --- | --- | --- |
| Letterboxd | `letterboxd-film` | `video` (movie) | `letterboxd.com`, `www.letterboxd.com` |
| MyAnimeList | `mal-anime`, `mal-manga` | `video` (anime), `book` (comic) | `myanimelist.net`, `www.myanimelist.net` |
| Goodreads | `goodreads-book` | `book` (novel) | `goodreads.com`, `www.goodreads.com` |
| HowLongToBeat | `howlongtobeat-game` | `game` | `howlongtobeat.com`, `www.howlongtobeat.com` |
| TapTap | `taptap-app` | `game` | `taptap.cn`, `www.taptap.cn`, `taptap.io`, `www.taptap.io` |
| IGDB | `igdb-game` | `game` | `igdb.com`, `www.igdb.com` |
| Qidian | `qidian-book` | `book` (web novel) | `book.qidian.com` |
| TMDB | `tmdb-movie`, `tmdb-tv` | `video` (movie, tv) | `themoviedb.org`, `www.themoviedb.org` |
| Bilibili Bangumi | `bilibili-bangumi` | `video` (anime) | `www.bilibili.com`, `bilibili.com` |
| WeRead | `weread-book` | `book` | `weread.qq.com` |
| RateYourMusic | `rym-release` | `music` (album) | `rateyourmusic.com`, `www.rateyourmusic.com` |
| MusicBrainz | `musicbrainz-release-group` | `music` | `musicbrainz.org`, `www.musicbrainz.org` |

Raw subscription URL:

```text
https://raw.githubusercontent.com/touched-page/extension/main/rules/starter.json
```

## 5-Minute Custom Rule Quick Start

1. Read the schema and security boundaries in [docs/SITE-RULES.md](./docs/SITE-RULES.md).
2. Open the **Site Rules** panel in the extension, import your JSON pack, open a target work page, and click **Test current page**.
3. Share it with every user by opening a 10-line PR to [`touched-page/extension-store`](https://github.com/touched-page/extension-store).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/mobile-feed-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/mobile-feed-light.png" />
  <img alt="Cross-medium library filtering across captured works" src="https://touched-page.github.io/screenshots/mobile-feed-light.png" width="340" />
</picture>

## Local Development (Node 24 + pnpm 10)

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
pnpm zip
```

## Ecosystem

| Repository | Role | Docs |
| --- | --- | --- |
| [`touched-page/touched-node`](https://github.com/touched-page/touched-node) | Single-user self-hosted Personal Media Library, blog & open-protocol node (Docker + embedded PGlite / PostgreSQL) | [Self-Hosting](https://touched-page.github.io/guide/self-hosting) |
| [`touched-page/touched-frontend`](https://github.com/touched-page/touched-frontend) | Zero-DB Vercel personal blog & library template + `<touched-work-card>` Web Component | [Frontend & Embeds](https://touched-page.github.io/guide/frontend) |
| [`touched-page/extension`](https://github.com/touched-page/extension) | Chrome / Edge Manifest V3 1-click capture extension & 12-site starter rule pack | [Extension Guide](https://touched-page.github.io/guide/extension) |
| [`touched-page/extension-store`](https://github.com/touched-page/extension-store) | Community declarative site-rules registry (`registry.json` + automated security validator) | [Submit Rule PR](https://touched-page.github.io/guide/extension#submit-a-site-rule-pr) |
| [`touched-page/touched-android`](https://github.com/touched-page/touched-android) | Lightweight Android WebView thin-shell with `ACTION_SEND` share capture & zero-CORS native bridge | [Android Shell](https://touched-page.github.io/guide/android) |
| [`touched-page/touched-page.github.io`](https://github.com/touched-page/touched-page.github.io) | Official website, manifesto, `touched.json v1` open protocol & bilingual developer docs | [Live Docs](https://touched-page.github.io/) |

## Contributing & License

Read [CONTRIBUTING.md](./CONTRIBUTING.md) or request a new site via the **Site Rule Request** issue form. Released under the [MIT License](./LICENSE).
