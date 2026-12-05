# 站点规则包（`touched.page/site-rules/v1`）

站点规则包告诉扩展如何识别作品页，并提取平台 ID、标题、封面等字段。规则包只含声明式 JSON：CSS 选择器、HTML 属性（包括 `<meta>` 的 `content`）、JSON-LD 点路径和受限正则。解析器随扩展发布；规则包不包含或加载远程 JavaScript，也不使用 `eval` 或 `new Function`，符合 Chrome Web Store 对远程代码的限制。

## 1. JSON Schema

根对象为 `RulePack`。三个子类型定义在 `$defs` 中，`required` 之外的字段可省略。下列结构之外，导入还需通过第 3 节的安全校验。

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "RulePack",
  "type": "object",
  "required": ["protocol", "id", "name", "version", "rules"],
  "properties": {
    "protocol": { "const": "touched.page/site-rules/v1" },
    "id": { "type": "string" },
    "name": { "type": "string" },
    "description": { "type": "string" },
    "version": { "type": "string" },
    "author": { "type": "string" },
    "updatedAt": { "type": "string" },
    "rules": { "type": "array", "maxItems": 100, "items": { "$ref": "#/$defs/DeclarativeSiteRule" } }
  },
  "$defs": {
    "DeclarativeSiteRule": {
      "type": "object",
      "required": ["id", "name", "namespace", "hosts", "pathPattern", "category", "externalId", "extract"],
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" },
        "namespace": { "type": "string" },
        "hosts": { "type": "array", "minItems": 1, "items": { "type": "string" } },
        "pathPattern": { "type": "string", "maxLength": 200 },
        "category": { "enum": ["game", "book", "video", "music", "other"] },
        "subtype": { "type": "string" },
        "canonicalUrlTemplate": { "type": "string" },
        "badge": { "$ref": "#/$defs/DeclarativeRuleBadge" },
        "externalId": { "$ref": "#/$defs/ExternalIdConfig" },
        "extract": {
          "type": "object",
          "required": ["title"],
          "properties": {
            "title": { "$ref": "#/$defs/ExtractorSteps" },
            "originalTitle": { "$ref": "#/$defs/ExtractorSteps" },
            "localizedTitles": { "$ref": "#/$defs/ExtractorSteps" },
            "cover": { "$ref": "#/$defs/ExtractorSteps" },
            "creator": { "$ref": "#/$defs/ExtractorSteps" },
            "releaseYear": { "$ref": "#/$defs/ExtractorSteps" },
            "subtype": { "$ref": "#/$defs/ExtractorSteps" }
          }
        }
      }
    },
    "DeclarativeRuleBadge": {
      "type": "object",
      "additionalProperties": false,
      "required": ["label", "bg", "fg"],
      "properties": {
        "label": { "type": "string", "pattern": "^[A-Za-z0-9.+]{1,3}$" },
        "bg": { "type": "string", "pattern": "^#[0-9A-Fa-f]{6}$" },
        "fg": { "type": "string", "pattern": "^#[0-9A-Fa-f]{6}$" },
        "icon": {
          "enum": [
            "steam", "bangumi", "douban", "bilibili", "vndb", "tmdb",
            "qidian", "weread", "dlsite", "fanza", "spotify", "netease",
            "game", "film", "book", "music", "globe"
          ]
        }
      }
    },
    "ExternalIdConfig": {
      "type": "object",
      "required": ["from"],
      "properties": {
        "from": { "enum": ["path", "query", "selector", "meta"] },
        "pattern": { "type": "string", "maxLength": 200 },
        "group": { "type": "integer" },
        "param": { "type": "string" },
        "selector": { "type": "string" },
        "attr": { "type": "string" }
      }
    },
    "ExtractorStep": {
      "type": "object",
      "properties": {
        "selector": { "type": "string" },
        "attr": { "type": "string" },
        "jsonLdPath": { "type": "string" },
        "regex": { "type": "string", "maxLength": 200 },
        "group": { "type": "integer" }
      }
    },
    "ExtractorSteps": {
      "type": "array",
      "items": { "$ref": "#/$defs/ExtractorStep" }
    }
  }
}
```

## 2. 匹配与提取

- `hosts` 填具体主机名，不含协议和路径；`pathPattern` 匹配 URL 路径，不是完整 URL。
- `namespace` 和提取的 `externalId` 共同标识作品来源。`externalId.from` 可从路径、查询参数、DOM 元素或元数据取值；`pattern` 和 `group` 可提取其中的匹配内容。
- `ExtractorStep` 用 `selector` 取 DOM 文本，或用 `attr` 读取属性；也可用 `jsonLdPath` 从 JSON-LD 取值。`regex` 与 `group` 可在取值后选出所需片段。字段的步骤按数组顺序尝试。
- `category` 的 `video` 转为平台类别 `screen`，`music` 转为 `audio`；`game`、`book`、`other` 保持不变。
- `canonicalUrlTemplate` 可用 `{id}` 插入已提取的 ID、`{host}` 插入当前主机名、`$1` 插入 `pathPattern` 的第一个捕获组。

优先级从高到低：旧版 `customRules` → 内置 `builtinRules` → 当前启用的 `declarativeRules` → Open Graph 通用回退。站点同时有内置规则和订阅规则时，优先使用成功提取的内置规则。

## 3. 安全限制

| 项目 | 限制 |
| --- | --- |
| 规则数 | 每包最多 100 条。 |
| JSON 大小 | UTF-8 最多 512 KB（524,288 字节）。 |
| 正则 | 每个表达式最多 200 字符，拒绝可能导致 ReDoS 的嵌套量词。 |
| 主机名 | 必须列出具体主机，不能使用 `<all_urls>` 或裸 `*`。 |
| JSON-LD 路径 | 仅支持安全点路径；禁止 `__proto__`、`prototype`、`constructor` 等原型相关键。 |
| 徽章 (`badge`) | 仅允许严格 1–3 位 ASCII 简标 (`^[A-Za-z0-9.+]{1,3}$`)、6 位十六进制颜色 (`#RRGGBB`) 与内置白名单图标键；禁止原始 `<svg>`、HTML 与远程图标 URL。 |
| 提取失败 | 单步未匹配、取值为空或抛错时跳到下一步，不中断检测。 |

## 4. 示例：Letterboxd 电影

把以下内容保存为 `site-rules.json`。标题依次尝试 DOM、JSON-LD、Open Graph。

```json
{
  "protocol": "touched.page/site-rules/v1",
  "id": "example-letterboxd",
  "name": "Letterboxd 电影",
  "version": "1.0.0",
  "rules": [
    {
      "id": "letterboxd-film",
      "name": "Letterboxd Film",
      "namespace": "letterboxd",
      "hosts": ["letterboxd.com", "www.letterboxd.com"],
      "pathPattern": "^/film/([a-z0-9-]+)/?$",
      "category": "video",
      "subtype": "movie",
      "externalId": { "from": "path", "pattern": "^/film/([a-z0-9-]+)/?$", "group": 1 },
      "canonicalUrlTemplate": "https://letterboxd.com/film/{id}/",
      "extract": {
        "title": [
          { "selector": "h1.headline-1" },
          { "jsonLdPath": "name" },
          { "selector": "meta[property=\"og:title\"]", "attr": "content" }
        ],
        "cover": [
          { "jsonLdPath": "image" },
          { "selector": "meta[property=\"og:image\"]", "attr": "content" }
        ]
      }
    }
  ]
}
```

## 5. 官方入门包、社区规则商店与自定义订阅

官方扩展内建「社区规则商店」，默认拉取 **[`touched-page/extension-store`](https://github.com/touched-page/extension-store)** 的索引文件（`https://raw.githubusercontent.com/touched-page/extension-store/main/registry.json`），当 GitHub 不可达时自动回退到当前节点的 `GET /api/extension/rules/starter.json`（无需登录，返回 `Access-Control-Allow-Origin: *` 和 `Cache-Control: public, max-age=300`）。

官方入门包源码与静态文件维护在 **[`touched-page/extension`](https://github.com/touched-page/extension)**（`https://raw.githubusercontent.com/touched-page/extension/main/rules/starter.json`，当前版本 `1.4.0`，包含 21 条规则，覆盖 14 个跨媒介站点：Xbox、NeoDB（书/影/剧/游/音乐/播客）、Letterboxd、MyAnimeList（动画和漫画）、Goodreads、HowLongToBeat、TapTap、IGDB、起点中文网、TMDB（电影和剧集）、哔哩哔哩番剧、微信读书、RateYourMusic、MusicBrainz，每条规则均含声明式 `badge` 定义）。

1. 将符合 `touched.page/site-rules/v1` 的规则包 JSON 提交到公开 GitHub 仓库（或发布为 GitHub Gist），复制 `raw.githubusercontent.com` 或 `gist.githubusercontent.com` 上的 HTTPS Raw 链接。
2. 如希望让所有用户在扩展内一键安装，可向 **[`touched-page/extension-store`](https://github.com/touched-page/extension-store)** 提交 Pull Request，将规则包条目加入 `registry.json`（CI 会自动拉取并校验规则包安全限制）。
3. 也可直接在扩展的「站点规则」面板粘贴 Raw 链接或导入 JSON，启用规则包后打开目标作品页点击「测试当前页」确认提取结果。
