// @vitest-environment happy-dom
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SiteRule } from '../src/site-rules/index.js';
import { parseWorkCardSnippets } from '../src/vendor/widgets/index.js';
import { detectActiveDocument, detectPage } from '../src/content-detector';
import { createSettingsStore, defaultSettings, type StorageAdapter } from '../src/storage';
import { createBackgroundClient, type QuickMarkInput, type SideDrawerData } from '../src/background-client';
import { renderPopup, renderStandalonePopup } from '../src/popup-ui';
import { DEFAULT_SERVER_URL, generateManifest } from '../src/manifest';
import { installBackground, type ExtensionBrowser } from '../src/runtime';

const EXT_ROOT = existsSync(resolve(process.cwd(), 'apps/extension/src'))
  ? resolve(process.cwd(), 'apps/extension')
  : process.cwd();

function storage() {
  const values: Record<string, unknown> = {};
  const adapter: StorageAdapter = {
    get: vi.fn(async key => ({ [key]: values[key] })),
    set: vi.fn(async items => { Object.assign(values, items); }),
    setAccessLevel: vi.fn(async () => {}),
  };
  return { adapter, store: createSettingsStore(adapter) };
}
const steam = { url: 'https://store.steampowered.com/app/632470/Disco_Elysium/', html: '<div class="apphub_AppName">极乐迪斯科</div>' };
const douban = { url: 'https://book.douban.com/subject/100/', html: '<h1><span property="v:itemreviewed">长日将尽</span></h1>' };
const custom: SiteRule = {
  id: 'my-library', name: '我的书源', namespace: 'library', urlPattern: '^https://library.example/books/(\\d+)',
  extract: { externalId: '$1', canonicalUrlTemplate: 'https://library.example/books/$1', defaultCategory: 'book', titleSelector: '.book-name', coverSelector: '.cover@src', partContextSelector: '.chapter' },
};
afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('content detection', () => {
  it.each([
    [douban, 'douban', '100', 'book', '长日将尽'],
    [steam, 'steam', '632470', 'game', '极乐迪斯科'],
    [{ url: 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=123&ref=home', html: '<h1 id="soft-title">白色相簿</h1>' }, 'erogamescape', '123', 'game', '白色相簿'],
    [{ url: 'https://bgm.tv/subject/42', html: '<h1>动画</h1>' }, 'bangumi', '42', 'screen', '动画'],
    [{ url: 'https://vndb.org/v17', html: '<h1>视觉小说</h1>' }, 'vndb', 'v17', 'game', '视觉小说'],
    [{ url: 'https://www.imdb.com/title/tt123/', html: '<h1>电影</h1>' }, 'imdb', 'tt123', 'screen', '电影'],
    [{ url: 'https://www.bilibili.com/bangumi/play/ep123', html: '<h1>番剧</h1>' }, 'bilibili', 'ep123', 'screen', '番剧'],
  ])('extracts built-in %s', async (input, namespace, externalId, category, title) => {
    const result = await detectPage(input as { url: string; html: string });
    expect(result).toMatchObject({ type: 'PAGE_DETECTED', work: { namespace, externalId, extractedCategory: category, extractedTitle: title, extractionMethod: 'site_rule' } });
    expect(result.work).not.toHaveProperty('rawMetadata');
    if (namespace === 'erogamescape') expect(result.work.canonicalUrl).toContain('?game=123');
  });

  it('uses OpenGraph for unknown sites and supports manual fallback when metadata is absent', async () => {
    const result = await detectPage({ url: 'https://unknown.example/novel', html: '<meta property="og:title" content="雨天的书"><meta property="og:type" content="book"><meta property="og:image" content="/cover.jpg">' });
    expect(result.work).toMatchObject({ extractedTitle: '雨天的书', extractedCategory: 'book', extractionMethod: 'opengraph', extractedCoverUrl: 'https://unknown.example/cover.jpg' });
    expect((await detectPage({ url: 'https://unknown.example/empty', html: '' })).work.extractedCategory).toBe('other');
  });

  it('accepts imported declarative Legado-style rules', async () => {
    const result = await detectPage({ url: 'https://library.example/books/81', html: '<h2 class="book-name">自定义书籍</h2><img class="cover" src="/81.jpg"><div class="chapter">第十一章</div>', customRules: [JSON.parse(JSON.stringify(custom))] });
    expect(result.work).toMatchObject({ namespace: 'library', externalId: '81', extractedTitle: '自定义书籍', extractedCategory: 'book', partContext: '第十一章' });
  });

  it('never accesses credentials, modifies host DOM/window, or forwards arbitrary input fields', async () => {
    const secret = 'tp_live_super_secret';
    const get = vi.fn(() => { throw new Error('Content script must not read storage'); });
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'chrome');
    Object.defineProperty(globalThis, 'chrome', { configurable: true, value: { storage: { local: { get } } } });
    try {
      const before = document.documentElement.outerHTML;
      const keys = Object.keys(window);
      const result = await detectPage({ ...steam, apiKey: secret } as Parameters<typeof detectPage>[0]);
      expect(JSON.stringify(result)).not.toContain(secret);
      expect(document.documentElement.outerHTML).toBe(before);
      expect(Object.keys(window)).toEqual(keys);
      expect(get).not.toHaveBeenCalled();
      expect((window as unknown as Record<string, unknown>).apiKey).toBeUndefined();
    } finally {
      if (previous) Object.defineProperty(globalThis, 'chrome', previous);
      else Reflect.deleteProperty(globalThis, 'chrome');
    }
  });

  it('only requests public site rules over extension runtime messaging', async () => {
    const host = document.implementation.createHTMLDocument('作品');
    const sendMessage = vi.fn(async (message: unknown) => (message as { type: string }).type === 'GET_SITE_RULES' ? { customSiteRules: [custom] } : { ok: true });
    await detectActiveDocument({ URL: steam.url, documentElement: host.documentElement } as Document, { sendMessage });
    expect(sendMessage.mock.calls[0][0]).toEqual({ type: 'GET_SITE_RULES' });
    expect(sendMessage.mock.calls[1][0]).toMatchObject({ type: 'PAGE_DETECTED' });
    expect(JSON.stringify(sendMessage.mock.calls)).not.toContain('apiKey');
  });
});

describe('isolated settings and background API', () => {
  it('defaults serverUrl to https://touched.page, allows staging and local dev HTTP, and isolates the API key', async () => {
    expect(defaultSettings.serverUrl).toBe('https://touched.page');
    expect(DEFAULT_SERVER_URL).toBe('https://touched.page');
    const { adapter, store } = storage();
    expect(await store.getPublicSettings()).toMatchObject({ serverUrl: 'https://touched.page', hasApiKey: false });
    await store.saveSettings({ serverUrl: 'http://127.0.0.1:4200/', apiKey: 'tp_live_test_key', customSiteRules: [custom], preferredLanguages: ['zh', 'ja'] });
    expect(adapter.setAccessLevel).toHaveBeenCalledWith({ accessLevel: 'TRUSTED_CONTEXTS' });
    expect((await store.getSettings()).apiKey).toBe('tp_live_test_key');
    expect((await store.getSettings()).serverUrl).toBe('http://127.0.0.1:4200');
    const pub = await store.getPublicSettings();
    expect(pub).not.toHaveProperty('apiKey');
    expect(pub).toMatchObject({ hasApiKey: true, customSiteRules: [custom] });
    await store.saveSettings({ serverUrl: 'https://staging.touched.page/' });
    expect((await store.getSettings()).serverUrl).toBe('https://staging.touched.page');
    await expect(store.saveSettings({ serverUrl: 'http://evil.example' })).rejects.toThrow('HTTPS');
    await expect(store.saveSettings({ apiKey: 'session-cookie' })).rejects.toThrow('Invalid scoped');
  });

  it('authenticates POST marks and GET drawer with isolated scoped key and language preferences', async () => {
    const { store } = storage();
    await store.saveSettings({ apiKey: 'tp_live_extension_key', preferredLanguages: ['zh', 'ja'] });
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ impressions: [], articles: [] }), { status: 200 }));
    const client = createBackgroundClient(store, fetcher as typeof fetch);
    const mark: QuickMarkInput = { url: steam.url, namespace: 'steam', workId: '632470', status: '第三章太慢热先搁置', systemList: '4', rating: 4, statusText: '第三章太慢热先搁置', tags: ['#叙事', '叙事', ' #Sci-Fi ', '###'], note: '第三章再见', partProgressText: '第三章', visibility: 'private', allowComments: false, isReconsume: true };
    await client.submitQuickMark(mark);
    await client.fetchSideDrawerData(steam.url, { namespace: 'steam', workId: '632470' });
    const calls = fetcher.mock.calls as unknown as [string, RequestInit][];
    expect(calls[0]).toEqual(['https://touched.page/api/marks', expect.objectContaining({ method: 'POST', body: JSON.stringify({ ...mark, tags: ['叙事', 'Sci-Fi'] }), redirect: 'error', credentials: 'omit', headers: expect.objectContaining({ Authorization: 'Bearer tp_live_extension_key' }) })]);
    const url = new URL(calls[1][0]);
    expect(url.pathname).toBe('/api/works/by-url');
    expect(url.searchParams.get('url')).toBe(steam.url);
    expect(url.searchParams.get('namespace')).toBe('steam');
    expect(url.searchParams.get('workId')).toBe('632470');
    expect(url.searchParams.get('langs')).toBe('zh,ja');
    expect(calls[1][1].headers).toMatchObject({ Authorization: 'Bearer tp_live_extension_key' });
    expect(url.href).not.toContain('tp_live');
    await expect(client.submitQuickMark({ ...mark, rating: 6 })).rejects.toThrow('1 to 5');
    await expect(client.submitQuickMark({ ...mark, status: 'x'.repeat(121) })).rejects.toThrow('120 characters');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('verifies connection against GET /api/me/space across 200, 401, 403, network, and format errors', async () => {
    const { store } = storage();
    const okClient = createBackgroundClient(store, vi.fn(async () => new Response(JSON.stringify({
      user: { id: 'u1', handle: 'lin', displayName: 'Lin', canPublishPublicly: true }, works: [{ id: 'w1' }, { id: 'w2' }],
    }), { status: 200 })) as typeof fetch);
    expect(await okClient.verifyConnection()).toMatchObject({ ok: false, errorCode: 'MISSING_KEY' });
    expect(await okClient.verifyConnection({ apiKey: 'bad_key' })).toMatchObject({ ok: false, errorCode: 'INVALID_KEY_FORMAT' });
    expect(await okClient.verifyConnection({ apiKey: 'tp_live_ok_123' })).toMatchObject({
      ok: true, statusCode: 200, serverUrl: 'https://touched.page', worksCount: 2,
      user: { id: 'u1', handle: 'lin', displayName: 'Lin', canPublishPublicly: true },
    });

    const unauthClient = createBackgroundClient(store, vi.fn(async () => new Response('tp_live_secret_body', { status: 401 })) as typeof fetch);
    const unauth = await unauthClient.verifyConnection({ apiKey: 'tp_live_expired' });
    expect(unauth).toMatchObject({ ok: false, statusCode: 401, errorCode: 'UNAUTHORIZED' });
    expect(unauth.errorMessage).not.toContain('tp_live_secret_body');

    const forbidClient = createBackgroundClient(store, vi.fn(async () => new Response('forbidden', { status: 403 })) as typeof fetch);
    expect(await forbidClient.verifyConnection({ apiKey: 'tp_live_readonly' })).toMatchObject({ ok: false, statusCode: 403, errorCode: 'FORBIDDEN' });

    const netClient = createBackgroundClient(store, vi.fn(async () => { throw new Error('ECONNREFUSED'); }) as typeof fetch);
    expect(await netClient.verifyConnection({ apiKey: 'tp_live_ok_123' })).toMatchObject({ ok: false, errorCode: 'NETWORK' });
  });

  it('does not echo sensitive server error bodies', async () => {
    const { store } = storage(); await store.saveSettings({ apiKey: 'tp_live_secret' });
    const client = createBackgroundClient(store, vi.fn(async () => new Response('tp_live_secret', { status: 401 })) as typeof fetch);
    await expect(client.fetchSideDrawerData(steam.url)).rejects.toThrow('touched.page 请求失败 (401)');
  });

  it('links external sources via POST /api/works/:workKey/sources with validation and safe 400/409 messages', async () => {
    const { store } = storage();
    await store.saveSettings({ apiKey: 'tp_live_link_key' });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true, status: 'linked', workId: 'w-1' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: '该来源已绑定其他作品 tp_live_leak_123' }), { status: 409 }));
    const client = createBackgroundClient(store, fetcher as typeof fetch);

    const res = await client.linkSourceToWork({
      workKey: 'disco/elysium',
      url: 'https://www.douban.com/game/34841067/',
      canonicalUrl: 'https://www.douban.com/game/34841067/',
      namespace: 'douban',
      externalId: '34841067',
      title: '极乐迪斯科',
      coverUrl: 'https://img1.doubanio.com/lpic/s33492284.jpg',
      category: 'game',
      releaseYear: 2019,
    });
    expect(res).toEqual({ ok: true, status: 'linked', workId: 'w-1' });
    const [reqUrl, reqInit] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(reqUrl).toBe('https://touched.page/api/works/disco%2Felysium/sources');
    expect(reqInit).toMatchObject({
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      headers: expect.objectContaining({ Authorization: 'Bearer tp_live_link_key' }),
    });
    expect(JSON.parse(String(reqInit.body))).toEqual({
      namespace: 'douban',
      externalId: '34841067',
      url: 'https://www.douban.com/game/34841067/',
      canonicalUrl: 'https://www.douban.com/game/34841067/',
      title: '极乐迪斯科',
      coverUrl: 'https://img1.doubanio.com/lpic/s33492284.jpg',
      category: 'game',
      releaseYear: 2019,
    });

    await expect(client.linkSourceToWork({ workKey: 'w-1', namespace: 'douban', externalId: '34841067' }))
      .rejects.toThrow('该来源已绑定其他作品 [redacted]');
    await expect(client.linkSourceToWork({ workKey: '   ', namespace: 'douban', externalId: '1' })).rejects.toThrow('Invalid work key');
    await expect(client.linkSourceToWork({ workKey: 'w-1', namespace: '', externalId: '1' })).rejects.toThrow('Invalid source namespace');
    await expect(client.linkSourceToWork({ workKey: 'w-1', namespace: 'douban', externalId: '' })).rejects.toThrow('Invalid source externalId');
    await expect(client.linkSourceToWork({ workKey: 'w-1', namespace: 'douban', externalId: '1', url: 'javascript:alert(1)' })).rejects.toThrow('Invalid source URL');
    await expect(client.linkSourceToWork({ workKey: 'w-1', namespace: 'douban', externalId: '1', canonicalUrl: 'ftp://x' })).rejects.toThrow('Invalid canonical URL');
    await expect(client.linkSourceToWork({ workKey: 'w-1', namespace: 'douban', externalId: '1', coverUrl: 'data:text/html,x' })).rejects.toThrow('Invalid cover URL');
  });

  it('denies privileged API operations to content-script senders and allows trusted LINK_SOURCE_TO_WORK', async () => {
    const { adapter, store } = storage();
    await store.saveSettings({ apiKey: 'tp_live_trusted_key' });
    let listener: Parameters<ExtensionBrowser['runtime']['onMessage']['addListener']>[0];
    const api: ExtensionBrowser = {
      storage: { local: adapter },
      runtime: { getURL: () => 'chrome-extension://test/', sendMessage: vi.fn(async () => ({})), onMessage: { addListener: callback => { listener = callback; } } },
      tabs: { query: vi.fn(async () => []), sendMessage: vi.fn(async () => ({})) },
    };
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ ok: true, status: 'linked', workId: 'w-frieren' }), { status: 200 }));
    installBackground(api, fetcher as typeof fetch);
    const response = await new Promise(resolve => listener({ type: 'QUICK_MARK', input: {} }, { url: steam.url, tab: { id: 1 } }, resolve));
    expect(response).toEqual({ error: '请求未完成，请检查扩展设置与网络。' });
    const untrustedLink = await new Promise(resolve => listener({ type: 'LINK_SOURCE_TO_WORK', input: { workKey: 'w1', namespace: 'steam', externalId: '1' } }, { url: steam.url, tab: { id: 1 } }, resolve));
    expect(untrustedLink).toEqual({ error: '请求未完成，请检查扩展设置与网络。' });
    const trustedLink = await new Promise(resolve => listener({ type: 'LINK_SOURCE_TO_WORK', input: { workKey: 'frieren', namespace: 'douban', externalId: '999' } }, { url: 'chrome-extension://test/popup.html' }, resolve));
    expect(trustedLink).toEqual({ data: { ok: true, status: 'linked', workId: 'w-frieren' } });
    const rules = await new Promise(resolve => listener({ type: 'GET_SITE_RULES' }, { url: steam.url, tab: { id: 1 } }, resolve));
    expect(rules).toEqual({ data: { customSiteRules: [] } });
  });
});

describe('popup, onboarding and side drawer', () => {
  const community: SideDrawerData = {
    work: { id: 'work-1' }, averageRating: 4.5,
    impressions: [{ id: 'mark-1', author: { handle: 'alice', displayName: 'Alice' }, content: '在雨天遇见这部作品。', rating: 5 }],
    articles: [{ id: 'post-1', author: { handle: 'bob' }, title: '走进废墟的诗', originalUrl: 'https://blog.example/essay', summary: '来自独立博客' }],
  };
  async function popup(page = steam, extra: Partial<Parameters<typeof renderPopup>[1]> = {}) {
    const root = document.createElement('div'); document.body.append(root);
    return renderPopup(root, { detection: await detectPage(page), settings: defaultSettings, community, ...extra });
  }

  it.each([
    [steam, 'Steam', 'steam:632470'],
    [douban, '豆瓣', 'douban:100'],
    [{ url: 'https://bgm.tv/subject/400602', html: '<h1>动画</h1>' }, 'Bangumi', 'bangumi:400602'],
    [{ url: 'https://vndb.org/v26931', html: '<h1>视觉小说</h1>' }, 'VNDB', 'vndb:v26931'],
  ])('displays the human source and unified source reference for %s', async (page, source, reference) => {
    const ui = await popup(page as typeof steam);
    const badges = [...ui.shadowRoot.querySelectorAll('.badge')].map(badge => badge.textContent).join('');
    expect(badges).toContain(source);
    expect(badges).toContain(reference);
    const [namespace, workId] = (reference as string).split(':');
    expect(ui.getQuickMarkInput()).toMatchObject({ namespace, workId });
  });

  it('shows clean API-key onboarding with /settings link when unconfigured and collapses after verification', async () => {
    const onSaveAndVerify = vi.fn(async ({ serverUrl }) => ({
      settings: { ...defaultSettings, serverUrl, hasApiKey: true },
      connection: { ok: true, serverUrl, worksCount: 12, user: { id: 'u1', handle: 'lin', displayName: 'Lin', canPublishPublicly: true } },
    }));
    const ui = await popup(steam, { settings: { ...defaultSettings, hasApiKey: false }, onSaveAndVerify });
    const panel = ui.shadowRoot.querySelector<HTMLElement>('.tp-conn-panel')!;
    expect(panel.hidden).toBe(false);
    const settingsAnchor = panel.querySelector<HTMLAnchorElement>('a.tp-inline-link')!;
    expect(settingsAnchor.href).toBe('https://touched.page/settings');
    const keyInput = panel.querySelector<HTMLInputElement>('input[name="apiKey"]')!;
    keyInput.value = 'tp_live_demo_key_123';
    panel.querySelector<HTMLButtonElement>('.conn-submit')!.click();
    await vi.waitFor(() => expect(onSaveAndVerify).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(panel.hidden).toBe(true));
    expect(keyInput.value).toBe('');
    expect(ui.shadowRoot.textContent).toContain('@lin');
  });

  it('enforces private default and hint when canPublishPublicly is false and supports standalone non-HTTP view', async () => {
    const ui = await popup(steam, {
      settings: { ...defaultSettings, defaultVisibility: 'public', hasApiKey: true },
      connection: { ok: true, serverUrl: 'https://touched.page', user: { id: 'u2', handle: 'rookie', displayName: 'Rookie', canPublishPublicly: false } },
    });
    expect(ui.getQuickMarkInput().visibility).toBe('private');
    expect(ui.shadowRoot.querySelector<HTMLElement>('.tp-priv-hint')!.hidden).toBe(false);

    const standaloneRoot = document.createElement('div'); document.body.append(standaloneRoot);
    const standalone = renderStandalonePopup(standaloneRoot, { settings: { ...defaultSettings, hasApiKey: false } });
    expect(standalone.shadowRoot.textContent).toContain('Steam');
    expect(standalone.shadowRoot.querySelector<HTMLElement>('.tp-conn-panel')!.hidden).toBe(false);
  });

  it('keeps all seven system lists mutually exclusive, including toggle-off', async () => {
    const submit = vi.fn(async () => ({}));
    const ui = await popup(steam, { submitQuickMark: submit });
    const ready = ui.shadowRoot.querySelector<HTMLButtonElement>('[data-system-list="ready"]')!;
    expect(ready.textContent).toBe('收藏');
    expect([...ui.shadowRoot.querySelectorAll<HTMLButtonElement>('[data-system-list]')].map(button => button.dataset.systemList)).toEqual(['ready', '5', '4', '3', '2', '1', 'archive']);
    expect(ready.getAttribute('aria-pressed')).toBe('true');
    expect(ui.getQuickMarkInput()).toMatchObject({ systemList: 'ready', placement: 'library', rating: undefined });
    const tiers = ui.shadowRoot.querySelectorAll<HTMLButtonElement>('[data-rating-tier]');
    expect(tiers).toHaveLength(5);
    for (const tier of tiers) {
      tier.click();
      expect(ui.getQuickMarkInput()).toMatchObject({ systemList: Number(tier.dataset.ratingTier), placement: 'library', rating: Number(tier.dataset.ratingTier) });
      expect(ready.getAttribute('aria-pressed')).toBe('false');
      expect(ui.shadowRoot.querySelectorAll('.stars [aria-pressed="true"]')).toHaveLength(1);
    }
    tiers[4].click();
    expect(ready.getAttribute('aria-pressed')).toBe('true');
    tiers[0].click();
    ready.click();
    expect(ui.getQuickMarkInput()).toMatchObject({ systemList: 'ready', rating: undefined });
    expect([...tiers].every(tier => tier.getAttribute('aria-pressed') === 'false')).toBe(true);
    const archive = ui.shadowRoot.querySelector<HTMLButtonElement>('[data-system-list="archive"]')!;
    archive.click();
    expect(ui.getQuickMarkInput()).toMatchObject({ systemList: 'archive', placement: 'inbox', rating: undefined });
    expect(archive.getAttribute('aria-pressed')).toBe('true');
    expect(ui.shadowRoot.querySelectorAll('.stars [aria-pressed="true"]')).toHaveLength(1);
    ready.click();
    ui.shadowRoot.querySelector<HTMLButtonElement>('.primary')!.click();
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ systemList: 'ready', placement: 'library', rating: undefined }));
  });

  it('submits free-form status and trimmed, unique comma-separated tags', async () => {
    const submit = vi.fn(async () => ({}));
    const ui = await popup(steam, { submitQuickMark: submit });
    const part = ui.shadowRoot.querySelector<HTMLInputElement>('input[name="partProgressText"]')!;
    const tags = ui.shadowRoot.querySelector<HTMLInputElement>('input[name="tags"]')!;
    expect(ui.getQuickMarkInput().tags).toEqual([]);
    part.value = '看到第 11 集 / 二周目通关';
    tags.value = ' 配乐封神, 叙事诡计，慢热, ,配乐封神 ';
    ui.shadowRoot.querySelector<HTMLButtonElement>('.primary')!.click();
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({
      status: part.value, statusText: part.value, partProgressText: part.value, tags: ['配乐封神', '叙事诡计', '慢热'],
    }));
    tags.value = '#Sci-Fi, Sci-Fi, ##时间循环, ###'; tags.dispatchEvent(new Event('input', { bubbles: true }));
    expect(ui.getQuickMarkInput().tags).toEqual(['Sci-Fi', '时间循环']);
    expect([...ui.shadowRoot.querySelectorAll('.tp-tag-chip')].map(el => el.textContent)).toEqual(['#Sci-Fi', '#时间循环']);
    tags.value = Array.from({ length: 55 }, (_, index) => `Tag ${index}`).join(',');
    expect(ui.getQuickMarkInput().tags).toEqual(Array.from({ length: 50 }, (_, index) => `Tag ${index}`));
  });

  it.each([steam, douban])('never offers preset status buttons or dropdowns for %s', async (page) => {
    const ui = await popup(page as typeof steam);
    expect(ui.shadowRoot.querySelectorAll('[data-status], .verbs, select[name="status"], select[name="statusText"]')).toHaveLength(0);
    const part = ui.shadowRoot.querySelector<HTMLInputElement>('input[name="partProgressText"]')!;
    expect(part.maxLength).toBe(120);
    expect(part.placeholder).toBe('如：看到第 11 集 / 第三章先搁置 / 二周目通关');
    part.value = '  第三章太慢热先搁置  ';
    expect(ui.getQuickMarkInput()).toMatchObject({ status: '第三章太慢热先搁置', statusText: '第三章太慢热先搁置', partProgressText: '第三章太慢热先搁置' });
  });

  it('renders public impressions, semantic rating, study links, original blog and work links (preferring slug)', async () => {
    const ui = await popup();
    expect(ui.shadowRoot.textContent).toContain('同好评价与随笔');
    expect(ui.shadowRoot.textContent).toContain('在雨天遇见这部作品。');
    expect(ui.shadowRoot.textContent).toContain('夯');
    const links = [...ui.shadowRoot.querySelectorAll('a')].map(anchor => anchor.href);
    expect(links).toContain('https://touched.page/@alice');
    expect(links).toContain('https://blog.example/essay');
    expect(links).toContain('https://touched.page/works/work-1');

    const slugUi = await popup(steam, { community: { ...community, work: { id: 'work-1', slug: 'disco-elysium' } } });
    expect([...slugUi.shadowRoot.querySelectorAll('a')].map(a => a.href)).toContain('https://touched.page/works/disco-elysium');
  });

  it('saves one-click status, semantic rating, note and context; copies a self-contained widget', async () => {
    const submit = vi.fn(async () => ({})); const copyText = vi.fn(async () => {});
    const ui = await popup(steam, { submitQuickMark: submit, copyText });
    const shadow = ui.shadowRoot;
    const title = shadow.querySelector<HTMLTextAreaElement>('[name=title]')!;
    title.value = '极乐迪斯科 "雨天"';
    shadow.querySelector<HTMLTextAreaElement>('textarea[name=note]')!.value = '<一场温柔的相遇>';
    shadow.querySelector<HTMLInputElement>('input[name=partProgressText]')!.value = '第二周目';
    shadow.querySelector<HTMLButtonElement>('[aria-label="夯"]')!.click();
    shadow.querySelector<HTMLButtonElement>('.primary')!.click();
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ status: '第二周目', rating: 5, note: '<一场温柔的相遇>', partProgressText: '第二周目', visibility: 'public' }));
    shadow.querySelector<HTMLButtonElement>('.copy')!.click();
    expect(copyText).toHaveBeenCalledWith(expect.stringContaining('<touched-work-card'));
    const snippet = copyText.mock.calls[0] as unknown as [string];
    const [card] = parseWorkCardSnippets(snippet[0]);
    expect(card).toMatchObject({ workTitle: '极乐迪斯科 "雨天"', category: 'game', rating: 5, status: '第二周目', note: '<一场温柔的相遇>', partContext: '第二周目', discussUrl: 'https://touched.page/works/work-1' });
    expect(snippet[0]).toContain('&lt;一场温柔的相遇&gt;');
  });

  it('lets unknown sites edit title/category, renders safe editorial SVG cover fallback, and avoids executable community HTML/URLs', async () => {
    const ui = await popup({ url: 'https://unknown.example/', html: '' }, { community: { impressions: [{ id: 'x', author: { handle: 'eve' }, content: '<img src=x onerror=alert(1)>' }], articles: [{ id: 'a', author: { handle: 'eve' }, title: 'unsafe', originalUrl: 'javascript:alert(1)' }] } });
    const select = ui.shadowRoot.querySelector('select')!; select.value = 'book'; select.dispatchEvent(new Event('change'));
    expect(ui.shadowRoot.querySelector('.verbs')).toBeNull();
    expect(ui.getQuickMarkInput().source?.extractedCategory).toBe('book');
    expect(ui.shadowRoot.querySelector('aside img')).toBeNull();
    const coverImg = ui.shadowRoot.querySelector<HTMLImageElement>('img.tp-cover')!;
    expect(coverImg).not.toBeNull();
    expect(coverImg.src.startsWith('data:image/svg+xml')).toBe(true);
    expect([...ui.shadowRoot.querySelectorAll('a')].every(anchor => !anchor.href.startsWith('javascript:'))).toBe(true);
    expect(ui.getQuickMarkInput().source?.extractedTitle).toBe('https://unknown.example/');
  });
});

describe('manifest, zero-emoji compliance, and built zip artifacts', () => {
  it('generates Chrome MV3 and Firefox sidebar variants with exact host permissions, icons, and no <all_urls>', () => {
    const expectedIcons = { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 128: 'icon/128.png' };
    const chrome = generateManifest();
    expect(chrome).toMatchObject({
      manifest_version: 3,
      icons: expectedIcons,
      permissions: ['activeTab', 'storage', 'sidePanel'],
      background: { service_worker: 'background.js' },
      action: { default_popup: 'popup.html', default_icon: expectedIcons },
      side_panel: { default_path: 'sidepanel.html' },
    });
    expect(chrome.host_permissions[0]).toBe('https://touched.page/*');
    for (const host of [
      'https://touched.page/*', 'https://dev.touched.page/*', 'http://127.0.0.1:4200/*', 'http://localhost:4200/*',
      'https://store.steampowered.com/*', 'https://bgm.tv/*', 'https://bangumi.tv/*', 'https://chii.in/*',
      'https://book.douban.com/*', 'https://movie.douban.com/*', 'https://www.douban.com/*',
      'https://vndb.org/*', 'https://erogamescape.dyndns.org/*',
    ]) {
      expect(chrome.host_permissions).toContain(host);
    }
    expect(chrome.optional_host_permissions).toContain('https://*/*');
    expect(chrome.host_permissions).not.toContain('<all_urls>');
    expect(generateManifest('firefox')).toMatchObject({
      manifest_version: 3,
      icons: expectedIcons,
      background: { scripts: ['background.js'] },
      sidebar_action: { default_panel: 'sidepanel.html' },
    });
  });

  it('contains zero system color emojis across all extension UI source files', () => {
    const srcDir = join(EXT_ROOT, 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|html|css)$/.test(entry.name) && !full.endsWith('/vendor/shared/emoji-shortcodes.ts')) files.push(full);
      }
    };
    walk(srcDir);
    expect(files.length).toBeGreaterThan(5);
    const emojiRe = /\p{Extended_Pictographic}/u;
    for (const file of files) {
      expect(emojiRe.test(readFileSync(file, 'utf8')), `Found emoji in ${file}`).toBe(false);
    }
  });

  it('produces a valid Chrome MV3 manifest and zip artifact under apps/extension/.output/', () => {
    const outDir = join(EXT_ROOT, '.output');
    const manifestPath = join(outDir, 'chrome-mv3', 'manifest.json');
    expect(existsSync(manifestPath)).toBe(true);
    const built = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      manifest_version: number;
      icons: Record<string, string>;
      host_permissions: string[];
      optional_host_permissions: string[];
      permissions: string[];
      action: { default_popup: string; default_icon: Record<string, string> };
      side_panel: { default_path: string };
    };
    const expectedIcons = { '16': 'icon/16.png', '32': 'icon/32.png', '48': 'icon/48.png', '128': 'icon/128.png' };
    expect(built.manifest_version).toBe(3);
    expect(built.icons).toEqual(expectedIcons);
    expect(built.action.default_icon).toEqual(expectedIcons);
    for (const size of [16, 32, 48, 128]) {
      const iconBytes = readFileSync(join(outDir, 'chrome-mv3', 'icon', `${size}.png`));
      expect(Array.from(iconBytes.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      expect(iconBytes.readUInt32BE(16)).toBe(size);
      expect(iconBytes.readUInt32BE(20)).toBe(size);
      expect(iconBytes[25]).toBe(6); // RGBA with transparent outer corners
      const idats: Buffer[] = [];
      for (let off = 8; off + 8 <= iconBytes.length; ) {
        const len = iconBytes.readUInt32BE(off);
        const type = iconBytes.subarray(off + 4, off + 8).toString('ascii');
        if (type === 'IDAT') idats.push(iconBytes.subarray(off + 8, off + 8 + len));
        if (type === 'IEND') break;
        off += 12 + len;
      }
      expect(inflateSync(Buffer.concat(idats))[4]).toBe(0);
    }
    expect(built.host_permissions[0]).toBe('https://touched.page/*');
    expect(built.host_permissions).toContain('https://touched.page/*');
    expect(built.host_permissions).toContain('https://dev.touched.page/*');
    expect(built.host_permissions).not.toContain('https://*.touched.page/*');
    expect(built.host_permissions).toContain('http://127.0.0.1:4200/*');
    expect(built.host_permissions).toContain('http://localhost:4200/*');
    expect(built.optional_host_permissions).toContain('https://*/*');
    expect(built.host_permissions).toContain('https://store.steampowered.com/*');
    expect(built.host_permissions).toContain('https://erogamescape.dyndns.org/*');
    expect(built.host_permissions).not.toContain('<all_urls>');
    expect(built.action.default_popup).toBe('popup.html');
    expect(built.side_panel.default_path).toBe('sidepanel.html');
    const zipFile = readdirSync(outDir).find(name => name.endsWith('-chrome.zip'));
    expect(zipFile).toBeTruthy();
    expect(statSync(join(outDir, zipFile!)).size).toBeGreaterThan(10_000);
  });
});
