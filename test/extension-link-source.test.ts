// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBackgroundClient, type ConnectionStatus, type LinkSourceToWorkResult } from '../src/background-client';
import { detectPage } from '../src/content-detector';
import { renderPopup } from '../src/popup-ui';
import { installBackground, type ExtensionBrowser } from '../src/runtime';
import { matchExistingWork, parseSpaceSnapshot, type SpaceSnapshot } from '../src/space-matcher';
import { createSettingsStore, defaultSettings, type StorageAdapter } from '../src/storage';

const EMOJI_RE = /\p{Extended_Pictographic}/u;

function createMockExtensionRuntime() {
  const values: Record<string, unknown> = {};
  const adapter: StorageAdapter = {
    get: vi.fn(async key => ({ [key]: values[key] })),
    set: vi.fn(async items => {
      Object.assign(values, items);
    }),
    setAccessLevel: vi.fn(async () => {}),
  };
  let listener: Parameters<ExtensionBrowser['runtime']['onMessage']['addListener']>[0] | undefined;
  const api: ExtensionBrowser = {
    storage: { local: adapter },
    runtime: {
      getURL: path => `chrome-extension://test-ext/${path.replace(/^\/+/, '')}`,
      sendMessage: vi.fn(async () => ({})),
      onMessage: {
        addListener: cb => {
          listener = cb;
        },
      },
    },
    tabs: {
      query: vi.fn(async () => []),
      sendMessage: vi.fn(async () => ({})),
    },
  };
  const send = (message: unknown, sender: { url?: string; tab?: { id?: number; url?: string } }) =>
    new Promise<Record<string, unknown>>(resolve => {
      listener!(message, sender, res => resolve(res as Record<string, unknown>));
    });
  return { api, store: createSettingsStore(adapter), send };
}

function buildTestSpace(): SpaceSnapshot {
  return parseSpaceSnapshot({
    works: [
      {
        id: 'w-archived',
        slug: 'fog-harbor',
        workTitle: '雾港迷踪',
        category: 'book',
        systemList: 'archive',
        statusText: '弃读',
        note: '',
        tags: ['归档测试'],
        visibility: 'private',
        allowComments: false,
        updatedAt: '2026-11-28T10:00:00Z',
      },
      {
        id: 'w-disco',
        slug: 'disco-elysium',
        workTitle: '极乐迪斯科',
        workUrl: 'https://store.steampowered.com/app/632470/',
        category: 'game',
        systemList: '5',
        rating: 5,
        statusText: '通关',
        note: '雨中的瑞瓦肖',
        tags: ['叙事诡计'],
        visibility: 'public',
        allowComments: true,
        updatedAt: '2026-11-21T10:00:00Z',
      },
      {
        id: 'w-frieren',
        slug: 'frieren',
        workTitle: '葬送的芙莉莲',
        workUrl: 'https://bgm.tv/subject/400602',
        category: 'screen',
        systemList: '5',
        rating: 5,
        statusText: '二周目重温',
        note: '在缓慢流动的时间里重新认识告别。',
        tags: ['配乐封神', '慢热治愈'],
        visibility: 'public',
        allowComments: true,
        updatedAt: '2026-11-20T10:00:00Z',
      },
    ],
    topics: [
      { id: 'topic-rain', title: '适合雨天的作品', visibility: 'public', items: [{ workId: 'w-frieren' }] },
      { id: 'topic-night', title: '深夜叙事', visibility: 'private', workIds: [] },
    ],
    sourceRefs: [
      { id: 'sr-1', workId: 'w-frieren', namespace: 'bangumi', externalId: '400602', canonicalUrl: 'https://bgm.tv/subject/400602' },
      { id: 'sr-2', workId: 'w-disco', namespace: 'steam', externalId: '632470', canonicalUrl: 'https://store.steampowered.com/app/632470/' },
    ],
  });
}

const DOUBAN_UNMATCHED_PAGE = {
  url: 'https://www.douban.com/game/34841067/',
  html: '<div id="content"><h1>极乐迪斯科</h1></div>',
};

const BGM_MATCHED_PAGE = {
  url: 'https://bgm.tv/subject/400602',
  html: '<div id="headerSubject"><h1><a>葬送的芙莉莲</a></h1></div>',
};

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('@touched/extension — background LINK_SOURCE_TO_WORK messaging', () => {
  it.each(['linked', 'merged', 'proposed'] as const)(
    'dispatches POST /api/works/:workKey/sources with scoped Bearer key for trusted senders (%s)',
    async status => {
      const { api, store, send } = createMockExtensionRuntime();
      await store.saveSettings({ apiKey: 'tp_live_link_secret_001' });

      const fetcher = vi.fn(async () =>
        new Response(
          JSON.stringify({
            ok: true,
            status,
            workId: 'w-frieren',
            canonicalKey: 'frieren',
            ...(status === 'proposed' ? { proposalId: 'prop-12' } : {}),
          }),
          { status: 200 },
        ),
      );
      installBackground(api, fetcher as typeof fetch);

      const res = await send(
        {
          type: 'LINK_SOURCE_TO_WORK',
          input: {
            workKey: 'frieren',
            url: DOUBAN_UNMATCHED_PAGE.url,
            canonicalUrl: DOUBAN_UNMATCHED_PAGE.url,
            namespace: 'douban',
            externalId: '34841067',
            title: '葬送的芙莉莲',
            category: 'screen',
          },
        },
        { url: 'chrome-extension://test-ext/popup.html' },
      );

      expect(res).toEqual({
        data: {
          ok: true,
          status,
          workId: 'w-frieren',
          canonicalKey: 'frieren',
          ...(status === 'proposed' ? { proposalId: 'prop-12' } : {}),
        },
      });
      expect(fetcher).toHaveBeenCalledOnce();
      const [reqUrl, reqInit] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
      expect(reqUrl).toBe('https://touched.page/api/works/frieren/sources');
      expect(reqInit).toMatchObject({
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tp_live_link_secret_001',
        },
      });
    },
  );

  it('rejects untrusted content-script senders without performing network requests', async () => {
    const { api, store, send } = createMockExtensionRuntime();
    await store.saveSettings({ apiKey: 'tp_live_trusted_only' });
    const fetcher = vi.fn();
    installBackground(api, fetcher as typeof fetch);

    const fromPage = await send(
      {
        type: 'LINK_SOURCE_TO_WORK',
        input: { workKey: 'frieren', namespace: 'douban', externalId: '34841067' },
      },
      { url: DOUBAN_UNMATCHED_PAGE.url, tab: { id: 9, url: DOUBAN_UNMATCHED_PAGE.url } },
    );
    expect(fromPage).toEqual({ error: '请求未完成，请检查扩展设置与网络。' });

    const fromContentTab = await send(
      {
        type: 'LINK_SOURCE_TO_WORK',
        input: { workKey: 'frieren', namespace: 'douban', externalId: '34841067' },
      },
      { url: 'chrome-extension://test-ext/popup.html', tab: { id: 9, url: DOUBAN_UNMATCHED_PAGE.url } },
    );
    expect(fromContentTab).toEqual({ error: '请求未完成，请检查扩展设置与网络。' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('returns friendly MISSING_KEY error without hitting the network when API key is missing', async () => {
    const { api, store, send } = createMockExtensionRuntime();
    const fetcher = vi.fn();
    installBackground(api, fetcher as typeof fetch);

    const res = await send(
      {
        type: 'LINK_SOURCE_TO_WORK',
        input: { workKey: 'frieren', namespace: 'douban', externalId: '34841067' },
      },
      { url: 'chrome-extension://test-ext/sidepanel.html' },
    );
    expect(res).toEqual({ error: '请先在连接设置中填写 API Key。', errorCode: 'MISSING_KEY' });

    const client = createBackgroundClient(store, fetcher as typeof fetch);
    await expect(
      client.linkSourceToWork({ workKey: 'frieren', namespace: 'douban', externalId: '34841067' }),
    ).rejects.toMatchObject({ code: 'MISSING_KEY' });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('@touched/extension — popup & sidepanel link-existing UI', () => {
  const connectedUser = (space: SpaceSnapshot): ConnectionStatus => ({
    ok: true,
    serverUrl: 'https://touched.page',
    worksCount: space.works.length,
    space,
    user: { id: 'u-lin', handle: 'lin', displayName: '林深', canPublishPublicly: true },
  });

  it('shows collapsed trigger for connected users on unmatched pages and hides it when disconnected or already matched', async () => {
    const space = buildTestSpace();
    const unmatched = await detectPage(DOUBAN_UNMATCHED_PAGE);
    expect(matchExistingWork(space, unmatched.work)).toBeUndefined();
    const onLink = vi.fn(async (): Promise<LinkSourceToWorkResult> => ({
      ok: true,
      status: 'linked',
      workId: 'w-frieren',
    }));

    const root1 = document.createElement('div');
    document.body.append(root1);
    const connectedUi = renderPopup(root1, {
      detection: unmatched,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedUser(space),
      space,
      onLinkSourceToWork: onLink,
    });
    const sr1 = connectedUi.shadowRoot;
    const trigger1 = sr1.querySelector<HTMLButtonElement>('[data-link-existing-trigger]')!;
    expect(trigger1).not.toBeNull();
    expect(trigger1.closest<HTMLElement>('.tp-link-panel')?.hidden).toBe(false);
    expect(trigger1.textContent).toContain('关联到库中已有作品');
    expect(trigger1.getAttribute('aria-expanded')).toBe('false');
    expect(sr1.querySelector<HTMLElement>('.tp-link-picker')?.hidden).toBe(true);
    expect(EMOJI_RE.test(sr1.innerHTML)).toBe(false);
    connectedUi.destroy();

    const root2 = document.createElement('div');
    document.body.append(root2);
    const disconnectedUi = renderPopup(root2, {
      detection: unmatched,
      settings: { ...defaultSettings, hasApiKey: false },
      space,
      onLinkSourceToWork: onLink,
    });
    expect(disconnectedUi.shadowRoot.querySelector<HTMLElement>('.tp-link-panel')?.hidden).toBe(true);
    disconnectedUi.destroy();

    const matchedDet = await detectPage(BGM_MATCHED_PAGE);
    const matched = matchExistingWork(space, matchedDet.work);
    expect(matched?.work.id).toBe('w-frieren');
    const root3 = document.createElement('div');
    document.body.append(root3);
    const matchedUi = renderPopup(root3, {
      detection: matchedDet,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedUser(space),
      space,
      existingMatch: matched,
      onLinkSourceToWork: onLink,
    });
    expect(matchedUi.shadowRoot.querySelector<HTMLElement>('.tp-link-panel')?.hidden).toBe(true);
    matchedUi.destroy();
  });

  it('filters by title/tag/slug with active works before archived, renders empty state, and closes on Escape', async () => {
    expect((window as unknown as { happyDOM?: unknown }).happyDOM).toBeDefined();
    const space = buildTestSpace();
    const unmatched = await detectPage(DOUBAN_UNMATCHED_PAGE);
    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection: unmatched,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedUser(space),
      space,
      onLinkSourceToWork: vi.fn(async () => ({ ok: true as const, status: 'linked' as const, workId: 'w-frieren' })),
    });
    const sr = ui.shadowRoot;
    const trigger = sr.querySelector<HTMLButtonElement>('[data-link-existing-trigger]')!;
    const search = sr.querySelector<HTMLInputElement>('[data-link-search]')!;
    const picker = sr.querySelector<HTMLElement>('.tp-link-picker')!;

    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(picker.hidden).toBe(false);

    const orderedIds = Array.from(sr.querySelectorAll<HTMLElement>('.tp-link-row')).map(el => el.dataset.linkWorkId);
    expect(orderedIds).toEqual(['w-disco', 'w-frieren', 'w-archived']);

    search.value = '芙莉莲';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(Array.from(sr.querySelectorAll<HTMLElement>('.tp-link-row')).map(el => el.dataset.linkWorkId)).toEqual(['w-frieren']);

    search.value = '叙事诡计';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(Array.from(sr.querySelectorAll<HTMLElement>('.tp-link-row')).map(el => el.dataset.linkWorkId)).toEqual(['w-disco']);

    search.value = 'fog-harbor';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(Array.from(sr.querySelectorAll<HTMLElement>('.tp-link-row')).map(el => el.dataset.linkWorkId)).toEqual(['w-archived']);

    search.value = '完全不存在的作品';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(sr.querySelectorAll('.tp-link-row')).toHaveLength(0);
    expect(sr.querySelector('.tp-link-empty')?.textContent).toContain('未找到匹配的库中作品');

    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
    expect(search.value).toBe('');
    expect(picker.hidden).toBe(false);

    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(picker.hidden).toBe(true);
    ui.destroy();
  });

  it.each(['linked', 'merged'] as const)(
    'binds via 1-click (%s), refreshes space via onVerify, updates hero, prefills all 4 layers, and hides trigger',
    async status => {
      const space = buildTestSpace();
      const refreshedSpace: SpaceSnapshot = {
        ...space,
        sourceRefs: [
          ...space.sourceRefs,
          {
            id: 'sr-douban-34841067',
            workId: 'w-frieren',
            namespace: 'douban',
            externalId: '34841067',
            canonicalUrl: DOUBAN_UNMATCHED_PAGE.url,
          },
        ],
      };
      const unmatched = await detectPage(DOUBAN_UNMATCHED_PAGE);
      const onVerify = vi.fn(async () => connectedUser(refreshedSpace));
      const onLinkSourceToWork = vi.fn(async (): Promise<LinkSourceToWorkResult> => ({
        ok: true,
        status,
        workId: 'w-frieren',
        canonicalKey: 'frieren',
      }));

      const root = document.createElement('div');
      document.body.append(root);
      const ui = renderPopup(root, {
        detection: unmatched,
        settings: { ...defaultSettings, hasApiKey: true },
        connection: connectedUser(space),
        space,
        onVerify,
        onLinkSourceToWork,
      });
      const sr = ui.shadowRoot;

      sr.querySelector<HTMLButtonElement>('[data-link-existing-trigger]')!.click();
      sr.querySelector<HTMLButtonElement>('[data-link-bind="frieren"]')!.click();

      await vi.waitFor(() => expect(onLinkSourceToWork).toHaveBeenCalledOnce());
      await vi.waitFor(() => expect(onVerify).toHaveBeenCalledOnce());
      await vi.waitFor(() => expect(sr.querySelector('.tp-saved-badge')?.textContent).toBe('已在库中 · 夯'));

      expect(sr.querySelector<HTMLElement>('.tp-saved-badge')?.hidden).toBe(false);
      expect(sr.querySelector<HTMLButtonElement>('[data-rating-tier="5"]')?.getAttribute('aria-pressed')).toBe('true');
      expect(sr.querySelector<HTMLInputElement>('input[name="partProgressText"]')?.value).toBe('二周目重温');
      expect(sr.querySelector<HTMLInputElement>('input[name="tags"]')?.value).toBe('配乐封神, 慢热治愈');
      expect(sr.querySelector<HTMLButtonElement>('[data-topic-id="topic-rain"]')?.getAttribute('aria-pressed')).toBe('true');
      expect(sr.querySelector<HTMLTextAreaElement>('textarea[name="note"]')?.value).toBe('在缓慢流动的时间里重新认识告别。');
      expect(sr.querySelector<HTMLElement>('.tp-link-panel')?.hidden).toBe(true);
      expect(sr.querySelector<HTMLElement>('.tp-feedback')?.dataset.tone).toBe('success');
      ui.destroy();
    },
  );

  it('collapses picker and shows non-error info notice on proposed response', async () => {
    const space = buildTestSpace();
    const unmatched = await detectPage(DOUBAN_UNMATCHED_PAGE);
    const onVerify = vi.fn(async () => connectedUser(space));
    const onLinkSourceToWork = vi.fn(async (): Promise<LinkSourceToWorkResult> => ({
      ok: true,
      status: 'proposed',
      workId: 'w-frieren',
      proposalId: 'prop-99',
      message: '该来源已有其他用户的记录，已提交合并提案。',
    }));

    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection: unmatched,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedUser(space),
      space,
      onVerify,
      onLinkSourceToWork,
    });
    const sr = ui.shadowRoot;
    const trigger = sr.querySelector<HTMLButtonElement>('[data-link-existing-trigger]')!;

    trigger.click();
    sr.querySelector<HTMLButtonElement>('[data-link-bind="frieren"]')!.click();

    await vi.waitFor(() => expect(onLinkSourceToWork).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('false'));

    const notice = sr.querySelector<HTMLElement>('.tp-link-notice[data-tone="info"]')!;
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toContain('已提交合并提案');
    expect(sr.querySelector<HTMLElement>('.tp-feedback')?.dataset.tone).toBe('info');
    expect(sr.querySelectorAll('[data-tone="error"]')).toHaveLength(0);
    expect(onVerify).not.toHaveBeenCalled();
    expect(sr.querySelector<HTMLElement>('.tp-saved-badge')?.hidden).toBe(true);
    ui.destroy();
  });
});
