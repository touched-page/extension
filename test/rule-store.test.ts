// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectPage } from '../src/content-detector';
import { renderPopup } from '../src/popup-ui';
import { createRulePacksStore, RulePackError } from '../src/rule-packs-storage';
import {
  DEFAULT_RULE_STORE_REGISTRY_URL,
  fetchRuleStoreCatalog,
  isOfficialRepository,
  parseRuleStoreRegistry,
  parseRuleStoreRegistryDetailed,
} from '../src/rule-store';
import { installBackground, type ExtensionBrowser } from '../src/runtime';
import { STARTER_RULE_PACK, validateRulePackJson } from '../src/site-rules/index.js';
import { defaultSettings, type StorageAdapter } from '../src/storage';

const EXT_ROOT = existsSync(resolve(process.cwd(), 'apps/extension/src'))
  ? resolve(process.cwd(), 'apps/extension')
  : process.cwd();

function memoryAdapter(): StorageAdapter {
  const values: Record<string, unknown> = {};
  return {
    get: vi.fn(async key => ({ [key]: values[key] })),
    set: vi.fn(async items => { Object.assign(values, items); }),
    setAccessLevel: vi.fn(async () => {}),
  };
}

function makeRegistryFixture() {
  return {
    schema_version: 1,
    packs: [
      {
        id: 'community-anime-extra',
        name: 'Community Anime Pack',
        description: 'Community maintained anime & light novel rules.',
        author: 'alice',
        repository: 'https://github.com/alice/touched-anime-rules/',
        packUrl: 'https://raw.githubusercontent.com/alice/touched-anime-rules/main/rules.json',
        sites: ['AniList', 'Kitsu'],
        categories: ['video', 'book'],
        tags: ['anime', 'community'],
        license: 'Apache-2.0',
        version: '0.9.0',
      },
      {
        id: STARTER_RULE_PACK.id,
        name: STARTER_RULE_PACK.name,
        description: STARTER_RULE_PACK.description,
        author: 'touched-page',
        repository: 'https://github.com/touched-page/extension',
        packUrl: 'https://raw.githubusercontent.com/touched-page/extension/main/rules/starter.json',
        sites: ['Letterboxd', 'MyAnimeList', 'Goodreads', 'TMDB'],
        categories: ['game', 'book', 'video', 'music'],
        tags: ['official', 'starter'],
        license: 'AGPL-3.0-only',
        version: STARTER_RULE_PACK.version,
      },
    ],
  };
}

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('extension rule store parser & catalog', () => {
  it('parses registry.json and pins official touched-page org packs first', () => {
    const packs = parseRuleStoreRegistry(makeRegistryFixture());
    expect(packs).toHaveLength(2);
    expect(packs[0].id).toBe(STARTER_RULE_PACK.id);
    expect(packs[0].isOfficial).toBe(true);
    expect(packs[1].id).toBe('community-anime-extra');
    expect(packs[1].isOfficial).toBe(false);
    expect(packs[1].repository).toBe('https://github.com/alice/touched-anime-rules');
    expect(isOfficialRepository('https://github.com/touched-page/extension')).toBe(true);
    expect(isOfficialRepository('https://github.com/other/extension')).toBe(false);
  });

  it('rejects invalid packs and malformed root schemas cleanly', () => {
    expect(() => parseRuleStoreRegistry({ schema_version: 2, packs: [] })).toThrow(RulePackError);
    expect(() => parseRuleStoreRegistry('not-an-object')).toThrow(RulePackError);

    const fixture = makeRegistryFixture();
    const detailed = parseRuleStoreRegistryDetailed({
      schema_version: 1,
      packs: [
        fixture.packs[1],
        { ...fixture.packs[1] }, // duplicate id
        { ...fixture.packs[0], id: 'bad/id', packUrl: 'https://example.com/a.json' },
        { ...fixture.packs[0], id: 'bad-repo', repository: 'https://gitlab.com/alice/repo' },
        { ...fixture.packs[0], id: 'insecure-url', packUrl: 'http://evil.example/rules.json' },
        { ...fixture.packs[0], id: 'bad-category', categories: ['podcast'] },
        { ...fixture.packs[0], id: 'empty-sites', sites: [] },
      ],
    });
    expect(detailed.packs).toHaveLength(1);
    expect(detailed.packs[0].id).toBe(STARTER_RULE_PACK.id);
    expect(detailed.rejected).toHaveLength(6);
  });

  it('falls back to server starter.json when GitHub registry is unreachable', async () => {
    const fallbackUrl = 'https://touched.page/api/extension/rules/starter.json';
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target === DEFAULT_RULE_STORE_REGISTRY_URL) throw new TypeError('Network unreachable');
      if (target === fallbackUrl) return new Response(JSON.stringify(STARTER_RULE_PACK), { status: 200 });
      return new Response('not found', { status: 404 });
    });

    const catalog = await fetchRuleStoreCatalog({ fallbackStarterUrl: fallbackUrl, fetcher: fetcher as typeof fetch });
    expect(catalog.source).toBe('fallback');
    expect(catalog.packs).toHaveLength(1);
    expect(catalog.packs[0]).toMatchObject({
      id: STARTER_RULE_PACK.id,
      version: STARTER_RULE_PACK.version,
      packUrl: fallbackUrl,
      isOfficial: true,
    });
  });

  it('throws a clear RulePackError when both registry and fallback fail', async () => {
    const fetcher = vi.fn(async () => new Response('down', { status: 503 }));
    await expect(
      fetchRuleStoreCatalog({
        fallbackStarterUrl: 'https://touched.page/api/extension/rules/starter.json',
        fetcher: fetcher as typeof fetch,
      }),
    ).rejects.toThrow(RulePackError);
  });

  it('keeps static rules/starter.json byte-synchronized with STARTER_RULE_PACK (v1.3.0, 20 rules with badges)', () => {
    const starterPath = join(EXT_ROOT, 'rules', 'starter.json');
    expect(existsSync(starterPath)).toBe(true);
    const raw = readFileSync(starterPath, 'utf8');
    expect(raw).toBe(`${JSON.stringify(STARTER_RULE_PACK, null, 2)}\n`);
    const validated = validateRulePackJson(raw);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.pack.version).toBe('1.3.0');
      expect(validated.pack.rules).toHaveLength(20);
      expect(validated.pack.rules.every(r => Boolean(r.badge))).toBe(true);
      expect(validated.pack).toEqual(STARTER_RULE_PACK);
    }
  });
});

describe('extension rule store runtime & UI flow', () => {
  it('handles FETCH_RULE_STORE only from trusted extension pages with server fallback', async () => {
    const local = memoryAdapter();
    let listener: ((msg: any, sender: any, respond: (res: unknown) => void) => boolean | void) | undefined;
    const api: ExtensionBrowser = {
      runtime: {
        getURL: path => `chrome-extension://ext-id/${path}`,
        sendMessage: vi.fn(async () => ({})),
        onMessage: { addListener: fn => { listener = fn; } },
      },
      storage: { local },
      tabs: { query: vi.fn(async () => []), sendMessage: vi.fn(async () => ({})) },
    };

    const fetcher = vi.fn(async (url: string | URL | Request) => {
      if (String(url) === DEFAULT_RULE_STORE_REGISTRY_URL) {
        return new Response(JSON.stringify(makeRegistryFixture()), { status: 200 });
      }
      return new Response('missing', { status: 404 });
    });

    installBackground(api, fetcher as typeof fetch);
    const send = (message: unknown, senderUrl: string) =>
      new Promise<any>(resolve => { listener!(message, { url: senderUrl }, resolve); });

    const trustedRes = await send({ type: 'FETCH_RULE_STORE' }, 'chrome-extension://ext-id/popup.html');
    expect(trustedRes.error).toBeUndefined();
    expect(trustedRes.data.source).toBe('registry');
    expect(trustedRes.data.packs[0].id).toBe(STARTER_RULE_PACK.id);

    const untrustedRes = await send({ type: 'FETCH_RULE_STORE' }, 'https://evil.example/page');
    expect(untrustedRes.error).toBeTruthy();
    expect(untrustedRes.data).toBeUndefined();
  });

  it('renders store packs with official pinned first and transitions 安装 -> 已安装 / 更新', async () => {
    const store = createRulePacksStore(memoryAdapter());
    const registry = makeRegistryFixture();
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      if (String(url) === DEFAULT_RULE_STORE_REGISTRY_URL) {
        return new Response(JSON.stringify(registry), { status: 200 });
      }
      return new Response(JSON.stringify(STARTER_RULE_PACK), { status: 200 });
    });

    const detection = await detectPage({
      url: 'https://letterboxd.com/film/parasite-2019/',
      html: '<h1 class="headline-1"><span class="name">Parasite</span></h1>',
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection,
      settings: { ...defaultSettings, hasApiKey: true },
      rulePacks: {
        loadState: () => store.getState(),
        loadStore: () => fetchRuleStoreCatalog({ fetcher: fetcher as typeof fetch }),
        installStorePack: pack => store.fetchAndInstallPack(pack.packUrl, fetcher as typeof fetch, { isOfficial: pack.isOfficial }),
        removePack: id => store.removePack(id),
      },
    });

    const panel = ui.shadowRoot.querySelector<HTMLElement>('.tp-rules-panel')!;
    ui.shadowRoot.querySelector<HTMLButtonElement>('[data-rules-toggle="true"]')!.click();

    await vi.waitFor(() => expect(panel.querySelectorAll('[data-store-pack]').length).toBe(2));
    const cards = [...panel.querySelectorAll<HTMLElement>('[data-store-pack]')];
    expect(cards[0].dataset.storePack).toBe(STARTER_RULE_PACK.id);
    expect(cards[0].dataset.official).toBe('true');

    const installBtn = panel.querySelector<HTMLButtonElement>(`[data-store-pack-id="${STARTER_RULE_PACK.id}"]`)!;
    expect(installBtn.dataset.storeAction).toBe('install');
    expect(installBtn.textContent).toContain('安装');
    installBtn.click();

    await vi.waitFor(() => {
      const nextBtn = panel.querySelector<HTMLButtonElement>(`[data-store-pack-id="${STARTER_RULE_PACK.id}"]`)!;
      expect(nextBtn.dataset.storeAction).toBe('installed');
      expect(nextBtn.disabled).toBe(true);
    });

    // Simulate older installed version to verify "更新" state
    await store.installOrUpdatePack({ ...STARTER_RULE_PACK, version: '1.0.0' }, { isOfficial: true });
    panel.querySelector<HTMLButtonElement>('[data-refresh-store="true"]')!.click();
    const state = await store.getState();
    expect(state.packs[0].pack.version).toBe('1.0.0');

    // Re-open triggers loadState and updates button to 更新
    panel.querySelector<HTMLButtonElement>('.tp-rules-close')!.click();
    ui.shadowRoot.querySelector<HTMLButtonElement>('[data-rules-toggle="true"]')!.click();
    await vi.waitFor(() => {
      const updateBtn = panel.querySelector<HTMLButtonElement>(`[data-store-pack-id="${STARTER_RULE_PACK.id}"]`)!;
      expect(updateBtn.dataset.storeAction).toBe('update');
      expect(updateBtn.textContent).toContain('更新');
    });
  });
});
