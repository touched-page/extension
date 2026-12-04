<div align="center">

# touched.page Browser Extension

**Optional Chrome / Edge (Manifest V3) companion for Cloudflare/login-walled sites, 1-click capture while browsing, multi-source linking, and declarative site rules across [touched.page](https://touched.page) & [touched-node](https://github.com/touched-page/touched-node).**

[![CI](https://github.com/touched-page/extension/actions/workflows/ci.yml/badge.svg)](https://github.com/touched-page/extension/actions/workflows/ci.yml) [![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge-Manifest%20V3-2563EB)](https://touched.page/extension.zip) [![Starter Pack](https://img.shields.io/badge/starter--rules-12%20sites%20%2F%2014%20rules-059669)](./rules/starter.json) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-3B82F6)](./LICENSE) [![Rule Validator](https://img.shields.io/badge/validator-Interactive%20Tool-0F172A)](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)

English | [简体中文](./README.zh-CN.md) | [Extension Guide](https://touched-page.github.io/guide/extension) | [Interactive Rule Validator](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator) | [Architecture](https://touched-page.github.io/guide/architecture)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/en/work-detail-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/en/work-detail-light.png" />
  <img alt="touched.page Work Detail with official Steam, VN, and Bangumi circular badges across 84 verified sources" src="https://touched-page.github.io/screenshots/en/work-detail-light.png" />
</picture>

---

## Optional Companion to Zero-Extension Capture

Most public catalog links already work **without installing any browser extension**: paste a URL directly inside `/works/search` (Add Work Studio) or Mobile PWA `/share` to extract via [`https://catalog.touched.page`](https://github.com/touched-page/catalog-edge) (`/v1/extract` across **84 verified authoritative sources** + **15 keyless & CJK federated search providers**).

Install this optional MV3 extension when you want two things servers cannot do:
- **Capture behind Cloudflare, WAF, or login walls**: When `/v1/extract` honestly reports `challenge_blocked`, your own active browser session already holds the rendered DOM—this extension extracts canonical `namespace:externalId` keys, multilingual titles, covers, and NSFW signals locally.
- **1-click capture while browsing**: Rate, file, tag, and link cross-site editions in three seconds without leaving the work page.

- **Aligned `defaultVisibility: public` (toggleable per capture)**: New captures follow your `/settings` Default Work Visibility (`public` by default under your pseudonymous identity, 1-click toggle to `private` right in the popup; private items display a pure monochrome lock icon in your library).
- **No remote JavaScript & official badge single source of truth**: Community packs contain pure JSON rules—CSS selectors, JSON-LD paths, bounded regular expressions, and declarative circular `badge: { label, bg, fg, icon? }` definitions across **84 verified authoritative sources** (rendered with official Simple Icons vectors and bold geometric monograms like `VN`, `ES`, `DL`—zero raw SVG/HTML/URLs).
- **Multi-source work linking & Verified Public Domains**: Attach Steam + Douban + VNDB + Bangumi links to the same canonical work without leaving the popup. Personal libraries accept any `https://` URL privately while public pages emit verified catalog badges only.
- **Built-in Rule Store & Browser Validator**: 1-click install packs from [`touched-page/extension-store`](https://github.com/touched-page/extension-store), or test new site rules and circular badges live in the **[Interactive Rule Pack Validator](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)**.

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

## Built-In & Official 12-Site Starter Pack (`v1.2.0`)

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

## 60-Second Custom Rule Authoring & PR Flow

1. Open the **[Interactive Rule Pack Validator & URL Tester](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)** to verify ReDoS/schema safety, test live URL extraction (e.g. `steam:632470`), and copy a ready-to-paste `registry.json` snippet.
2. Import the JSON in the extension **Site Rules** panel and click **Test current page** on a real work page.
3. Open a 10-line PR to [`touched-page/extension-store`](https://github.com/touched-page/extension-store) so every user gets 1-click install.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://touched-page.github.io/screenshots/en/mobile-app-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="https://touched-page.github.io/screenshots/en/mobile-app-light.png" />
  <img alt="touched.page mobile library with pure lock icon and floating glass dock" src="https://touched-page.github.io/screenshots/en/mobile-app-light.png" width="340" />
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

| Repository | License | Role | Docs & Tools |
| --- | --- | --- | --- |
| [`touched-page/touched-node`](https://github.com/touched-page/touched-node) | `AGPL-3.0` | Single-user self-hosted Personal Media Library & blog (Reviews + Posts) with `/t/:id` topics, `/mcp`, embedded PGlite / PostgreSQL, and optional [`catalog-edge`](https://github.com/touched-page/catalog-edge) integration | [Self-Hosting](https://touched-page.github.io/guide/self-hosting) · [Architecture](https://touched-page.github.io/guide/architecture) |
| [`touched-page/catalog-edge`](https://github.com/touched-page/catalog-edge) | `AGPL-3.0` | Standalone Cloudflare Worker for 84-site SSRF-hardened URL metadata extraction (`/v1/extract`), keyless & CJK book federated search, and optional HMAC `catalogSig` signing (zero runtime deps) | [1-Click Deploy](https://deploy.workers.cloudflare.com/?url=https://github.com/touched-page/catalog-edge) · [Architecture](https://touched-page.github.io/guide/architecture) |
| [`touched-page/extension`](https://github.com/touched-page/extension) | `AGPL-3.0` | Optional Chrome / Edge (MV3) companion for Cloudflare/login-walled sites & 1-click capture while browsing (`84` verified sources + `v1.2.0` 12-site / 14-rule starter pack with safe circular badges) | [Extension Guide](https://touched-page.github.io/guide/extension) · [Rule Validator](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator) |
| [`touched-page/touched-android`](https://github.com/touched-page/touched-android) | `AGPL-3.0` | Lightweight Android thin-shell (`touched`) complementing Mobile PWA `/share` & [`catalog-edge`](https://github.com/touched-page/catalog-edge) with `ACTION_SEND`, zero-CORS on-device bridge & native Soft-Nav shell | [Android Shell](https://touched-page.github.io/guide/android) · [Preview APK](https://github.com/touched-page/touched-android/releases/download/v0.1.0-preview.1/touched-android-v0.1.0-preview.1.apk) |
| [`touched-page/touched-frontend`](https://github.com/touched-page/touched-frontend) | `Apache-2.0` | Zero-DB Vercel personal blog (`Me · Posts · Library`) & `<touched-work-card>` Web Component | [Frontend Guide](https://touched-page.github.io/guide/frontend) |
| [`touched-page/extension-store`](https://github.com/touched-page/extension-store) | `Apache-2.0` | Community declarative site-rules registry (`registry.json` + automated ReDoS/badge/schema validator) | [Submit Rule PR](https://touched-page.github.io/guide/extension#submit-a-site-rule-pr) |
| [`touched-page/mcp`](https://github.com/touched-page/mcp) | `Apache-2.0` | Official Model Context Protocol (MCP) server (Remote Streamable HTTP `/mcp` + local `stdio` CLI) with 12 safe tools | [MCP Guide](https://touched-page.github.io/guide/mcp) |
| [`touched-page/touched-page.github.io`](https://github.com/touched-page/touched-page.github.io) | `Apache-2.0` | Official site, manifesto, Open-Core architecture, `touched.json v1` playground & badge/rule validator | [Live Docs](https://touched-page.github.io/) · [Playground](https://touched-page.github.io/guide/protocol#interactive-protocol-playground) |
| [`touched-page/.github`](https://github.com/touched-page/.github) | `Apache-2.0` | Organization profile, 9-repo ecosystem index & community standards | [EN Profile](https://github.com/touched-page) · [简体中文](https://github.com/touched-page/.github/blob/main/profile/README.zh-CN.md) |

## Contributing & License

Read [CONTRIBUTING.md](./CONTRIBUTING.md) or request a new site via the **Site Rule Request** issue form. Released under the [GNU Affero General Public License v3.0 (AGPL-3.0-only)](./LICENSE) with Section 7(b) attribution preservation in [NOTICE](./NOTICE).
