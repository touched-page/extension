import { parseHTML } from 'linkedom';
import { describe, expect, it, vi } from 'vitest';
import { testActiveDocument, testPageDetection } from '../src/content-detector';
import { createRulePacksStore, RulePackError } from '../src/rule-packs-storage';
import { installBackground, type ExtensionBrowser, type MessageSender } from '../src/runtime';
import {
  extractFromHtmlAndUrl,
  extractWithDeclarativeRules,
  isSafeJsonLdPath,
  isSafeRegex,
  isValidRuleHost,
  STARTER_RULE_PACK,
  validateRulePack,
  validateRulePackJson,
  type DeclarativeSiteRule,
  type ExtractedWorkCandidate,
} from '../src/site-rules/index';
import { v2DeclarativeOnlyFixtures, v2DirectRuleFixtures } from './starter-rule-fixtures';

const starterRules = STARTER_RULE_PACK.rules;
const starterJson = JSON.stringify(STARTER_RULE_PACK);
const maxBytes = 512 * 1024;
const customRule: DeclarativeSiteRule = {
  id: 'example-work',
  name: 'Example Works',
  namespace: 'example',
  hosts: ['works.example.com'],
  pathPattern: '^/work/([a-z0-9-]+)$',
  category: 'video',
  canonicalUrlTemplate: 'https://{host}/work/{id}',
  externalId: { from: 'path' },
  extract: { title: [{ selector: '.work-title' }] },
};
const withRule = (overrides: Partial<DeclarativeSiteRule>) => ({
  ...STARTER_RULE_PACK,
  rules: [{ ...customRule, ...overrides }],
});
const page = (body: string, head = '') => `<html><head>${head}</head><body>${body}</body></html>`;

describe('declarative rule pack validation', () => {
  it('accepts the starter pack as both an object and serialized JSON', () => {
    expect(STARTER_RULE_PACK.protocol).toBe('touched.page/site-rules/v1');
    expect(STARTER_RULE_PACK.version).toBe('1.4.0');
    expect(STARTER_RULE_PACK.rules).toHaveLength(21);
    expect(new Set(STARTER_RULE_PACK.rules.map(rule => rule.namespace)).size).toBe(14);
    expect(STARTER_RULE_PACK.rules.every(rule => Boolean(rule.badge))).toBe(true);
    const expected = { ok: true, pack: STARTER_RULE_PACK };
    expect(validateRulePack(STARTER_RULE_PACK)).toEqual(expected);
    expect(validateRulePackJson(starterJson)).toEqual(expected);
  });

  it('validates declarative rule badges strictly and rejects XSS, SVG, URLs, bad hex, long labels, and unknown icons', () => {
    expect(validateRulePack(withRule({ badge: { label: 'ST', bg: '#132E53', fg: '#FFFFFF', icon: 'steam' } }))).toMatchObject({ ok: true });
    expect(validateRulePack(withRule({ badge: { label: 'A+1', bg: '#0a0b0c', fg: '#f8fafc' } }))).toMatchObject({ ok: true });
    const invalidBadges: unknown[] = [
      { label: '', bg: '#112233', fg: '#FFFFFF' },
      { label: 'ABCD', bg: '#112233', fg: '#FFFFFF' },
      { label: '<b>', bg: '#112233', fg: '#FFFFFF' },
      { label: '<svg/onload=1>', bg: '#112233', fg: '#FFFFFF' },
      { label: 'ST\n', bg: '#112233', fg: '#FFFFFF' },
      { label: '豆瓣', bg: '#112233', fg: '#FFFFFF' },
      { label: 'ST', bg: '#fff', fg: '#000000' },
      { label: 'ST', bg: '#112233;background:url(x)', fg: '#FFFFFF' },
      { label: 'ST', bg: '#112233', fg: 'white' },
      { label: 'ST', bg: '#112233', fg: 'https://evil.example/a.png' },
      { label: 'ST', bg: '#112233', fg: '#FFFFFF', icon: 'data:image/svg+xml,<svg/>' },
      { label: 'ST', bg: '#112233', fg: '#FFFFFF', icon: 'https://evil.example/i.svg' },
      { label: 'ST', bg: '#112233', fg: '#FFFFFF', icon: 'custom-evil' },
      { label: 'ST', bg: '#112233', fg: '#FFFFFF', svg: '<svg></svg>' },
      { label: 'ST', bg: '#112233', fg: '#FFFFFF', iconUrl: 'https://evil.example/a.png' },
    ];
    for (const badBadge of invalidBadges) {
      expect(validateRulePack(withRule({ badge: badBadge as DeclarativeSiteRule['badge'] }))).toMatchObject({ ok: false });
      expect(validateRulePackJson(JSON.stringify(withRule({ badge: badBadge as DeclarativeSiteRule['badge'] })))).toMatchObject({ ok: false });
    }
  });

  it.each([
    ['wrong protocol', { ...STARTER_RULE_PACK, protocol: 'touched.page/site-rules/v2' }],
    ['empty rules', { ...STARTER_RULE_PACK, rules: [] }],
    ['101 unique rules', { ...STARTER_RULE_PACK, rules: Array.from({ length: 101 }, (_, i) => ({ ...customRule, id: `example-${i}` })) }],
    ['duplicate rule IDs', { ...STARTER_RULE_PACK, rules: [customRule, { ...customRule, name: 'Another name' }] }],
  ])('rejects a pack with %s', (_label, pack) => {
    expect(validateRulePack(pack)).toMatchObject({ ok: false });
    expect(validateRulePackJson(JSON.stringify(pack))).toMatchObject({ ok: false });
  });

  it('caps raw JSON bytes, including multibyte input', () => {
    const starterBytes = new TextEncoder().encode(starterJson).byteLength;
    const padded = starterJson + ' '.repeat(maxBytes - starterBytes);
    expect(validateRulePackJson(padded)).toMatchObject({ ok: true });
    expect(validateRulePackJson(`${padded} `)).toMatchObject({ ok: false });
    const oversized = { ...STARTER_RULE_PACK, padding: '界'.repeat(Math.ceil(maxBytes / 3)) };
    const raw = JSON.stringify(oversized);
    expect(raw.length).toBeLessThan(maxBytes);
    expect(new TextEncoder().encode(raw).byteLength).toBeGreaterThan(maxBytes);
    expect(validateRulePack(oversized)).toMatchObject({ ok: false });
    expect(validateRulePackJson(raw)).toMatchObject({ ok: false });
  });

  it.each(['', '<all_urls>', '*', '*.*', '*.com', 'https://letterboxd.com', 'letterboxd.com/film'])(
    'rejects unsafe host %j', host => {
      expect(isValidRuleHost(host)).toBe(false);
      expect(validateRulePack(withRule({ hosts: [host] }))).toMatchObject({ ok: false });
    },
  );
  it.each(['letterboxd.com', 'www.taptap.cn', '*.taptap.cn'])('accepts supported host %s', host => {
    expect(isValidRuleHost(host)).toBe(true);
    expect(validateRulePack(withRule({ hosts: [host] }))).toMatchObject({ ok: true });
  });

  it.each([
    ['over 200 characters', 'a'.repeat(201)],
    ...['(a+)+', '(.*)*', '(.+)+', '([a-z]+)+', '(a|aa)+', '.*.*', '(a)\\1', '['].map(pattern => [pattern, pattern]),
  ])('rejects regex %s in paths, IDs and extractors', (_label, pattern) => {
    expect(isSafeRegex(pattern)).toBe(false);
    expect(validateRulePack(withRule({ pathPattern: pattern }))).toMatchObject({ ok: false });
    expect(validateRulePack(withRule({ externalId: { from: 'path', pattern } }))).toMatchObject({ ok: false });
    expect(validateRulePack(withRule({ extract: { title: [{ selector: 'h1', regex: pattern }] } }))).toMatchObject({ ok: false });
  });

  it.each(['__proto__.name', 'constructor.prototype', 'author.__proto__'])('rejects unsafe JSON-LD path %s', jsonLdPath => {
    expect(isSafeJsonLdPath(jsonLdPath)).toBe(false);
    expect(validateRulePack(withRule({ extract: { title: [{ jsonLdPath }] } }))).toMatchObject({ ok: false });
  });
});

const letterboxdUrl = 'https://letterboxd.com/film/parasite-2019/';
const letterboxdHtml = page(`
  <h1 class="headline-1"><span class="name">Parasite</span></h1>
  <div class="original-title">기생충</div><div class="releaseyear"><a href="/films/year/2019/">2019</a></div>
  <div class="film-poster"><img class="image" src="/poster/parasite.jpg"></div>
  <div class="credits"><a href="/director/bong-joon-ho/">Bong Joon Ho</a></div>
`, '<meta property="og:title" content="Parasite on Letterboxd">');
const goodreadsHtml = page(`
  <h1 data-testid="bookTitle">Dune</h1>
  <div class="BookCover"><img class="ResponsiveImage" src="https://images.example/dune.jpg"></div>
  <a class="ContributorLink__name" href="/author/show/58.Frank_Herbert">Frank Herbert</a>
  <p data-testid="publicationInfo">First published August 1, 1965</p>
`);
const goodreadsExpected = {
  namespace: 'goodreads', externalId: '44767458', canonicalUrl: 'https://www.goodreads.com/book/show/44767458',
  extractedCategory: 'book', extractedTitle: 'Dune', extractedCoverUrl: 'https://images.example/dune.jpg',
  creatorText: 'Frank Herbert', releaseYear: 1965,
} satisfies Partial<ExtractedWorkCandidate>;
const tapTapHtml = page(`
  <h1 class="app-info__title">Reverse: 1999</h1>
  <div class="app-info__icon"><img src="https://images.example/reverse-1999.png"></div>
  <div class="app-info__developer"><a href="/developer/120">Bluepoch</a></div>
  <time itemprop="datePublished" datetime="2023-05-31">May 31, 2023</time>
`);

describe('starter rule DOM fixtures', () => {
  const fixtures: { ruleId: string; url: string; html: string; expected: Partial<ExtractedWorkCandidate> }[] = [
    {
      ruleId: 'letterboxd-film', url: letterboxdUrl, html: letterboxdHtml,
      expected: {
        namespace: 'letterboxd', externalId: 'parasite-2019', canonicalUrl: letterboxdUrl,
        extractedCategory: 'screen', extractedSubtype: 'movie', extractedTitle: 'Parasite',
        originalTitle: '기생충', creatorText: 'Bong Joon Ho', releaseYear: 2019,
        extractedCoverUrl: 'https://letterboxd.com/poster/parasite.jpg',
      },
    },
    {
      ruleId: 'mal-anime', url: 'https://myanimelist.net/anime/52991/Sousou_no_Frieren',
      html: page(`
        <h1 class="title-name"><strong>Sousou no Frieren</strong></h1>
        <p class="title-english">Frieren: Beyond Journey's End</p>
        <img itemprop="image" data-src="https://images.example/frieren-anime.jpg" src="/placeholder.png">
        <div class="spaceit_pad"><span>Japanese:</span> 葬送のフリーレン</div>
        <div class="spaceit_pad"><a href="/anime/producer/11/Madhouse">Madhouse</a></div>
        <a href="/anime/season/2023/fall">Fall 2023</a>
      `),
      expected: {
        namespace: 'mal', externalId: 'anime/52991', canonicalUrl: 'https://myanimelist.net/anime/52991',
        extractedCategory: 'screen', extractedSubtype: 'anime', extractedTitle: 'Sousou no Frieren',
        originalTitle: '葬送のフリーレン', localizedTitles: { ja: ['葬送のフリーレン'], en: ["Frieren: Beyond Journey's End"] },
        extractedCoverUrl: 'https://images.example/frieren-anime.jpg', creatorText: 'Madhouse', releaseYear: 2023,
      },
    },
    {
      ruleId: 'mal-manga', url: 'https://myanimelist.net/manga/126287/Sousou_no_Frieren',
      html: page(`
        <h1 class="title-name"><strong>Sousou no Frieren</strong></h1>
        <img itemprop="image" src="https://images.example/frieren-manga.jpg">
        <div class="spaceit_pad"><span>Published:</span> Apr 28, 2020 to ?</div>
        <div class="spaceit_pad"><a href="/people/31343/Kanehito_Yamada">Yamada, Kanehito</a></div>
      `),
      expected: {
        namespace: 'mal', externalId: 'manga/126287', canonicalUrl: 'https://myanimelist.net/manga/126287',
        extractedCategory: 'book', extractedSubtype: 'comic', extractedTitle: 'Sousou no Frieren',
        extractedCoverUrl: 'https://images.example/frieren-manga.jpg', creatorText: 'Yamada, Kanehito', releaseYear: 2020,
      },
    },
    {
      ruleId: 'goodreads-book', url: 'https://goodreads.com/book/show/44767458-dune', html: goodreadsHtml,
      expected: goodreadsExpected,
    },
    {
      ruleId: 'howlongtobeat-game', url: 'https://howlongtobeat.com/game/68151',
      html: page(`
        <h1 class="GameHeader_profile_header__A1">Disco Elysium</h1>
        <div class="GameHeader_profile_image__B2"><img src="https://images.example/hltb-disco.jpg"></div>
        <div class="GameSummary_profile_info__C3">Publisher: ZA/UM Publishing</div>
        <div class="GameSummary_profile_info__C3">Developer: ZA/UM</div>
        <div class="GameSummary_profile_info__C3">NA: October 15, 2019</div>
      `),
      expected: {
        namespace: 'howlongtobeat', externalId: '68151', canonicalUrl: 'https://howlongtobeat.com/game/68151',
        extractedCategory: 'game', extractedTitle: 'Disco Elysium', creatorText: 'ZA/UM', releaseYear: 2019,
        extractedCoverUrl: 'https://images.example/hltb-disco.jpg',
      },
    },
    ...['www.taptap.cn', 'www.taptap.io'].map(host => ({
      ruleId: 'taptap-app', url: `https://${host}/app/231540`, html: tapTapHtml,
      expected: {
        namespace: 'taptap', externalId: '231540', canonicalUrl: `https://${host}/app/231540`,
        extractedCategory: 'game' as const, extractedTitle: 'Reverse: 1999', creatorText: 'Bluepoch', releaseYear: 2023,
        extractedCoverUrl: 'https://images.example/reverse-1999.png',
      },
    })),
    {
      ruleId: 'igdb-game', url: 'https://www.igdb.com/games/disco-elysium',
      html: page(`
        <h1 itemprop="name">Disco Elysium</h1>
        <div class="game-cover"><img src="//images.example/igdb-disco.jpg"></div>
        <div class="game-developers"><a href="/companies/za-um">ZA/UM</a></div>
        <time itemprop="datePublished" datetime="2019-10-15">October 15, 2019</time>
        <ul class="alternative-names"><li>极乐迪斯科</li><li>ディスコ エリジウム</li></ul>
      `),
      expected: {
        namespace: 'igdb', externalId: 'disco-elysium', canonicalUrl: 'https://www.igdb.com/games/disco-elysium',
        extractedCategory: 'game', extractedTitle: 'Disco Elysium', creatorText: 'ZA/UM', releaseYear: 2019,
        extractedCoverUrl: 'https://images.example/igdb-disco.jpg',
        localizedTitles: { 'zh-CN': ['极乐迪斯科'], ja: ['ディスコ エリジウム'] },
      },
    },
    ...v2DeclarativeOnlyFixtures,
  ];

  it.each(fixtures)('extracts $ruleId from $url', async ({ ruleId, url, html, expected }) => {
    expect(await extractFromHtmlAndUrl({ url, html, declarativeRules: starterRules })).toMatchObject({
      ...expected, rawUrl: url, extractionMethod: 'site_rule', rawMetadata: { declarativeRuleId: ruleId, warnings: [] },
    });
  });

  it.each(v2DirectRuleFixtures)('extracts $ruleId directly, independently of built-in rules', async ({ ruleId, url, html, expected }) => {
    const document = parseHTML(html).document;
    const fallback = await extractFromHtmlAndUrl({ url, html: page('', '<title>Fallback title</title>') });
    expect(extractWithDeclarativeRules({ url, document, rules: starterRules, fallback })).toMatchObject({
      matchedRule: { id: ruleId }, warnings: [],
      candidate: { ...expected, extractionMethod: 'site_rule' },
    });
  });

  it('extracts www Goodreads directly, independently of its built-in rule', async () => {
    const url = 'https://www.goodreads.com/book/show/44767458-dune';
    const document = parseHTML(goodreadsHtml).document;
    const fallback = await extractFromHtmlAndUrl({ url, html: page('', '<title>Fallback title</title>') });
    expect(extractWithDeclarativeRules({ url, document, rules: starterRules, fallback })).toMatchObject({
      matchedRule: { id: 'goodreads-book' }, warnings: [],
      candidate: { ...goodreadsExpected, extractedSubtype: 'novel', extractionMethod: 'site_rule' },
    });
  });
});

describe('declarative extraction and precedence', () => {
  it('extracts nested JSON-LD and array values when the DOM selectors are absent', async () => {
    const url = 'https://works.example.com/work/123';
    const data = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', name: 'Example Catalog' },
        {
          '@type': 'Movie', name: 'The Graph Film', image: [{ url: '/posters/graph.jpg' }],
          author: { name: 'Catalog Editor' },
          director: [{ name: 'A. Director' }, { name: 'B. Director' }], releaseDate: '2024-08-05',
          alternateName: ['映画の名前', { name: '电影名' }],
        },
      ],
    };
    const html = page('', `
      <meta property="og:title" content="Catalog listing">
      <meta property="og:image" content="/generic.jpg">
      <script type="application/ld+json">${JSON.stringify(data)}</script>
    `);
    const extract = {
      title: [{ selector: '.work-title' }, { jsonLdPath: '@graph[1].name' }],
      cover: [{ selector: '.work-poster', attr: 'src' }, { jsonLdPath: 'image.url' }],
      creator: [{ selector: '.director' }, { jsonLdPath: 'director.name' }],
      releaseYear: [{ selector: 'time', attr: 'datetime' }, { jsonLdPath: 'releaseDate' }],
      localizedTitles: [{ jsonLdPath: 'alternateName' }],
    };
    expect(isSafeJsonLdPath('@graph[1].name')).toBe(true);
    expect(await extractFromHtmlAndUrl({ url, html, declarativeRules: [{ ...customRule, extract }] })).toMatchObject({
      extractedTitle: 'The Graph Film', extractedCoverUrl: 'https://works.example.com/posters/graph.jpg',
      creatorText: 'A. Director', releaseYear: 2024, localizedTitles: { ja: ['映画の名前'], 'zh-CN': ['电影名'] },
      rawMetadata: { declarativeRuleId: customRule.id, warnings: [] },
    });
  });

  const idFixtures: {
    externalId: DeclarativeSiteRule['externalId']; suffix: string; html: string; expectedId: string;
  }[] = [
    {
      externalId: { from: 'query', param: 'id', pattern: '^entry-([0-9]+)$' },
      suffix: '?id=entry%2D721&other=wrong', html: page('<h1 class="work-title">Query ID</h1>'), expectedId: '721',
    },
    {
      externalId: { from: 'selector', selector: '[data-work-id]', attr: 'data-work-id' },
      suffix: '', html: page('<h1 class="work-title" data-work-id=" 832 ">Selector ID</h1>'), expectedId: '832',
    },
    {
      externalId: { from: 'meta', selector: 'catalog:work-id' },
      suffix: '', html: page('<h1 class="work-title">Meta ID</h1>', '<meta property="catalog:work-id" content="943">'), expectedId: '943',
    },
  ];
  it.each(idFixtures)('extracts an ID using $externalId.from', async ({ externalId, suffix, html, expectedId }) => {
    expect(await extractFromHtmlAndUrl({
      url: `https://works.example.com/work/placeholder${suffix}`, html, declarativeRules: [{ ...customRule, externalId }],
    })).toMatchObject({
      namespace: 'example', externalId: expectedId, canonicalUrl: `https://works.example.com/work/${expectedId}`,
      rawMetadata: { declarativeRuleId: customRule.id, warnings: [] },
    });
  });

  it('reports an invalid CSS selector and continues to the next extractor step', async () => {
    const rule = { ...customRule, extract: { title: [{ selector: '[' }, ...customRule.extract.title] } };
    expect(await testPageDetection({
      url: 'https://works.example.com/work/123', html: page('<h1 class="work-title">Recovered title</h1>'),
      declarativeRules: [rule],
    })).toMatchObject({
      matchKind: 'declarative', matchedRuleId: rule.id, warnings: ['example-work: title: invalid selector'],
      detection: { work: { extractedTitle: 'Recovered title' } },
    });
  });

  it.each([
    ['steam', 'https://store.steampowered.com/app/632470/Disco_Elysium/', '/app/', '632470'],
    ['goodreads', 'https://www.goodreads.com/book/show/44767458-dune', '/book/show/', '44767458'],
  ])('keeps the built-in %s rule ahead of overlapping declarative matches', async (builtinId, url, path, externalId) => {
    const overlappingRule = {
      ...customRule, hosts: [new URL(url).hostname], pathPattern: `^${path}([0-9]+)`,
      canonicalUrlTemplate: 'https://{host}/overridden/{id}',
    };
    const html = page('<h1>Built-in title</h1><p class="work-title">Declarative title</p>');
    expect(await testPageDetection({ url, html, declarativeRules: [overlappingRule, ...starterRules] })).toMatchObject({
      matchKind: 'builtin', matchedRuleId: builtinId, warnings: [],
      detection: { work: { namespace: builtinId, externalId, extractedTitle: 'Built-in title' } },
    });
  });

  it('uses a declarative rule on a new path on a built-in host', async () => {
    const url = 'https://www.goodreads.com/work/edition-44767458';
    const rule = { ...customRule, hosts: ['www.goodreads.com'] };
    expect(await testPageDetection({
      url, html: page('<h1 class="work-title">Alternate Edition</h1>'), declarativeRules: [rule, ...starterRules],
    })).toMatchObject({
      matchKind: 'declarative', matchedRuleId: rule.id,
      detection: { work: { externalId: 'edition-44767458', canonicalUrl: url, extractedTitle: 'Alternate Edition' } },
    });
  });
});

function localStorageMock(initial: Record<string, unknown> = {}) {
  const values = structuredClone(initial);
  const adapter = {
    get: vi.fn(async (key: string) => ({ [key]: structuredClone(values[key]) })),
    set: vi.fn(async (items: Record<string, unknown>) => { Object.assign(values, structuredClone(items)); }),
    setAccessLevel: vi.fn(async () => undefined),
  };
  return { adapter, values };
}

describe('rule pack storage and background messaging', () => {
  it('persists packs and disabled IDs, filters detection, and cleans up orphaned IDs on removal', async () => {
    const { adapter, values } = localStorageMock();
    const store = createRulePacksStore(adapter);
    await store.installOrUpdatePack(STARTER_RULE_PACK, { isOfficial: true });
    expect(adapter.setAccessLevel).toHaveBeenCalledWith({ accessLevel: 'TRUSTED_CONTEXTS' });
    expect(values.tp_declarative_rule_packs).toMatchObject([{ pack: STARTER_RULE_PACK, isOfficial: true }]);
    expect(values.tp_disabled_rule_ids).toEqual([]);

    const restored = createRulePacksStore(adapter);
    expect(await restored.getActiveRules()).toEqual(starterRules);
    const detect = async () => testPageDetection({
      url: letterboxdUrl, html: letterboxdHtml, declarativeRules: await restored.getActiveRules(),
    });
    await restored.toggleRule('letterboxd-film', false);
    expect(values.tp_disabled_rule_ids).toEqual(['letterboxd-film']);
    expect(await restored.getActiveRules()).toEqual(starterRules.filter(rule => rule.id !== 'letterboxd-film'));
    expect(await detect()).toMatchObject({
      matchKind: 'opengraph', detection: { work: { extractedTitle: 'Parasite on Letterboxd', extractionMethod: 'opengraph' } },
    });
    await restored.toggleRule('letterboxd-film', true);
    expect(values.tp_disabled_rule_ids).toEqual([]);
    expect(await detect()).toMatchObject({
      matchKind: 'declarative', matchedRuleId: 'letterboxd-film', detection: { work: { extractedTitle: 'Parasite' } },
    });

    await restored.toggleRule('letterboxd-film', false);
    expect(await restored.removePack(STARTER_RULE_PACK.id)).toEqual({ packs: [], disabledRuleIds: [] });
    expect(values.tp_declarative_rule_packs).toEqual([]);
    expect(values.tp_disabled_rule_ids).toEqual([]);
  });

  it('rejects remote HTTP before attempting a fetch', async () => {
    const store = createRulePacksStore(localStorageMock().adapter);
    const fetcher = vi.fn<typeof fetch>();
    await expect(store.fetchAndInstallPack('http://rules.example/starter.json', fetcher)).rejects.toThrow(/HTTPS/);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(['length header', 'stream'])('rejects a response over 512 KB via its %s', async mode => {
    const store = createRulePacksStore(localStorageMock().adapter);
    const response = mode === 'length header'
      ? new Response(starterJson, { headers: { 'Content-Length': String(maxBytes + 1) } })
      : new Response(starterJson.padEnd(maxBytes + 1, ' '));
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    await expect(store.fetchAndInstallPack('https://rules.example/starter.json', fetcher)).rejects.toThrow(/512 KB/);
    await expect(store.getState()).resolves.toEqual({ packs: [], disabledRuleIds: [] });
  });

  it('fetches and installs valid HTTPS JSON without sending credentials', async () => {
    const store = createRulePacksStore(localStorageMock().adapter);
    const sourceUrl = 'https://rules.example/starter.json';
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(starterJson, {
      headers: { 'Content-Type': 'application/json' },
    }));
    await expect(store.fetchAndInstallPack(`${sourceUrl}#starter`, fetcher, { isOfficial: true })).resolves.toMatchObject({
      pack: STARTER_RULE_PACK, state: { packs: [{ pack: STARTER_RULE_PACK, sourceUrl, isOfficial: true }] },
    });
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(sourceUrl, { credentials: 'omit', redirect: 'error' });
    expect(await store.getActiveRules()).toEqual(starterRules);
  });

  it('denies rule mutations from tabs while delivering only active rules to content detection', async () => {
    const { adapter } = localStorageMock({ 'touched.settings': { apiKey: 'tp_live_test-only' } });
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => new Response(starterJson));
    let listener: Parameters<ExtensionBrowser['runtime']['onMessage']['addListener']>[0] | undefined;
    const api: ExtensionBrowser = {
      storage: { local: adapter },
      runtime: {
        getURL: path => `chrome-extension://test-extension/${path}`,
        sendMessage: vi.fn(),
        onMessage: { addListener: callback => { listener = callback; } },
      },
      tabs: { query: vi.fn(), sendMessage: vi.fn() },
    };
    installBackground(api, fetcher);
    const send = (message: unknown, sender: MessageSender) => new Promise<{ data?: unknown; error?: string }>(resolve => {
      if (!listener) throw new Error('Background listener was not registered');
      listener(message, sender, response => resolve(response as { data?: unknown; error?: string }));
    });
    const trusted = { url: api.runtime.getURL('options.html') };
    const contentSender = { url: letterboxdUrl, tab: { id: 1, url: letterboxdUrl } };
    const importMessage = { type: 'IMPORT_RULE_PACK_JSON', json: starterJson };
    const installMessage = { type: 'INSTALL_RULE_PACK_URL', url: 'https://rules.example/starter.json', isOfficial: true };
    const toggleMessage = { type: 'TOGGLE_RULE_ENABLED', ruleId: 'letterboxd-film', enabled: false };
    await expect(send(importMessage, trusted)).resolves.toMatchObject({ data: { pack: STARTER_RULE_PACK } });
    adapter.set.mockClear();
    for (const sender of [contentSender, { ...trusted, tab: contentSender.tab }]) {
      for (const message of [importMessage, installMessage, toggleMessage]) {
        const response = await send(message, sender);
        expect(response).toEqual({ error: expect.any(String) });
      }
    }
    expect(adapter.set).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
    await expect(send(installMessage, trusted)).resolves.toMatchObject({
      data: { state: { packs: [{ pack: STARTER_RULE_PACK, sourceUrl: installMessage.url, isOfficial: true }] } },
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    const document = parseHTML(letterboxdHtml).document;
    Object.defineProperty(document, 'URL', { value: letterboxdUrl });
    const messenger = {
      async sendMessage(message: unknown) {
        const result = await send(message, contentSender);
        if (result.error) throw new RulePackError(result.error);
        return result.data;
      },
    };
    await expect(send({ type: 'GET_SITE_RULES' }, contentSender)).resolves.toEqual({
      data: { customSiteRules: [], declarativeRules: starterRules },
    });
    await expect(testActiveDocument(document, messenger)).resolves.toMatchObject({
      matchKind: 'declarative', matchedRuleId: 'letterboxd-film', detection: { work: { extractedTitle: 'Parasite' } },
    });
    await expect(send(toggleMessage, trusted)).resolves.toMatchObject({ data: { disabledRuleIds: ['letterboxd-film'] } });
    await expect(testActiveDocument(document, messenger)).resolves.toMatchObject({ matchKind: 'opengraph' });
    await expect(send({ ...toggleMessage, enabled: true }, trusted)).resolves.toMatchObject({ data: { disabledRuleIds: [] } });
    await expect(testActiveDocument(document, messenger)).resolves.toMatchObject({ matchKind: 'declarative' });
  });
});
