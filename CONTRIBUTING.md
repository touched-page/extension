# Contributing to touched.page Browser Extension

For `touched-page/extension`, keep each PR to one change and include the checks you ran.

- Co-Creation Guide: [English](https://touched-page.github.io/guide/contributing) | [简体中文](https://touched-page.github.io/zh/guide/contributing)
- Architecture & Open-Core Boundaries: [English](https://touched-page.github.io/guide/architecture) | [简体中文](https://touched-page.github.io/zh/guide/architecture)
- Interactive Browser Tools: [Protocol Playground](https://touched-page.github.io/guide/protocol#interactive-protocol-playground) · [Rule Pack Validator](https://touched-page.github.io/guide/extension#interactive-rule-pack-validator)
- Repository Docs: [English](https://touched-page.github.io/guide/extension) | [简体中文](https://touched-page.github.io/zh/guide/extension)

## Local Verification Before Opening a PR

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
pnpm zip
```

## Core Guardrails

1. **Two content concepts only**: Keep content strictly converged on **Reviews (`评价`)** and **Posts (`随笔`)**.
2. **Privacy & NSFW text/media separation**: Never proxy or server-cache NSFW covers (`isNsfw: true` / `contentWarning: "nsfw"`), and never leak private records, archive items, mutes, or unconsented external bindings into public endpoints.
3. **Zero SSRF on cross-node features**: External `touched.json` reads run client-side over CORS (or on-device with strict public-IP checks in Android).
4. **Plain copy, zero emoji UI chrome**: Keep UI text factual and concise across locales; use monochrome linear SVG icons (`stroke="currentColor"`) instead of system color emojis.
5. **Light & Dark parity**: Verify UI changes in both Dark mode and Light mode (including Light mode under an OS dark color scheme).
6. **Focused PRs**: Keep each PR scoped to one clear bug fix, rule pack, or feature with matching unit tests.

## Reporting Security Issues

Do not open public issues for exploitable vulnerabilities. Report security details via the contact address listed at `https://touched.page/guidelines`.
