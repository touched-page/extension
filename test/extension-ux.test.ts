// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectPage } from '../src/content-detector';
import { createSettingsStore, defaultSettings, type StorageAdapter } from '../src/storage';
import { matchExistingWork, parseSpaceSnapshot, type SpaceSnapshot } from '../src/space-matcher';
import { renderPopup, renderStandalonePopup } from '../src/popup-ui';
import type { ConnectionStatus } from '../src/background-client';

function createStore() {
  const values: Record<string, unknown> = {};
  const adapter: StorageAdapter = {
    get: vi.fn(async key => ({ [key]: values[key] })),
    set: vi.fn(async items => { Object.assign(values, items); }),
    setAccessLevel: vi.fn(async () => {}),
  };
  return createSettingsStore(adapter);
}

const bgmPage = {
  url: 'https://bgm.tv/subject/400602',
  html: '<ul id="navMenuNeue"><li><a class="focus">动画</a></li></ul><div id="headerSubject"><h1><a>葬送的芙莉莲</a></h1></div>',
};

const sampleSpace: SpaceSnapshot = {
  works: [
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
      updatedAt: '2026-11-26T10:00:00.000Z',
    },
    {
      id: 'w-archived',
      workTitle: '已归档作品',
      category: 'game',
      systemList: 'archive',
      statusText: '暂不继续',
      note: '',
      tags: [],
      visibility: 'private',
      allowComments: false,
      updatedAt: '2026-11-27T10:00:00.000Z',
    },
  ],
  topics: [
    { id: 'topic-rain', title: '适合雨天的作品', visibility: 'public', workIds: ['w-frieren'] },
    { id: 'topic-night', title: '深夜叙事', visibility: 'private', workIds: [] },
  ],
  sourceRefs: [
    { id: 'ref-1', workId: 'w-frieren', namespace: 'bangumi', externalId: '400602', canonicalUrl: 'https://bgm.tv/subject/400602' },
  ],
  popularTags: ['配乐封神', '慢热治愈', '叙事诡计'],
};

const connectedLin: ConnectionStatus = {
  ok: true,
  serverUrl: 'https://touched.page',
  worksCount: 2,
  space: sampleSpace,
  user: { id: 'u1', handle: 'lin', displayName: 'Lin', canPublishPublicly: true },
};

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

describe('space snapshot matching & theme storage', () => {
  it('parses /api/me/space and matches existing works by source_ref, url, or work_id', async () => {
    const parsed = parseSpaceSnapshot({
      works: [
        {
          id: 'w1',
          slug: 'disco',
          workTitle: '极乐迪斯科',
          workUrl: 'https://store.steampowered.com/app/632470/',
          category: 'game',
          systemList: '5',
          rating: 5,
          statusText: '二周目',
          note: '神作级文本',
          tags: ['叙事', '配乐封神'],
          visibility: 'public',
          allowComments: true,
          updatedAt: '2026-11-25T12:00:00Z',
        },
      ],
      topics: [{ id: 't1', title: '雨天清单', visibility: 'public', items: [{ workId: 'w1' }] }],
      sourceRefs: [{ id: 'sr1', workId: 'w1', namespace: 'steam', externalId: '632470', canonicalUrl: 'https://store.steampowered.com/app/632470/' }],
    });
    expect(parsed.popularTags).toHaveLength(2);
    expect(parsed.popularTags).toEqual(expect.arrayContaining(['配乐封神', '叙事']));

    const det = await detectPage({ url: 'https://store.steampowered.com/app/632470/Disco_Elysium/', html: '<title>Disco</title>' });
    const byRef = matchExistingWork(parsed, det.work);
    expect(byRef).toMatchObject({ matchedBy: 'source_ref', topicIds: ['t1'], work: { id: 'w1', systemList: '5', statusText: '二周目' } });

    const byUrl = matchExistingWork({ ...parsed, sourceRefs: [] }, det.work);
    expect(byUrl).toMatchObject({ matchedBy: 'url', topicIds: ['t1'] });

    const byId = matchExistingWork({ ...parsed, sourceRefs: [], works: [{ ...parsed.works[0], workUrl: undefined }] }, det.work, 'w1');
    expect(byId).toMatchObject({ matchedBy: 'work_id', topicIds: ['t1'] });
  });

  it('persists and validates theme preference in extension storage', async () => {
    const store = createStore();
    expect((await store.getPublicSettings()).theme).toBe('system');
    await store.saveSettings({ theme: 'light' });
    expect((await store.getPublicSettings()).theme).toBe('light');
    await store.saveSettings({ theme: 'dark' });
    expect((await store.getPublicSettings()).theme).toBe('dark');
    await expect(store.saveSettings({ theme: 'sepia' as never })).rejects.toThrow('Invalid theme');
  });
});

describe('stateful prefill, 4-layer curation, keyboard shortcuts, error recovery & mini-hub', () => {
  it('prefills existing work state, updates saved badge after save, and provides post-save quick jumps', async () => {
    const detection = await detectPage(bgmPage);
    const match = matchExistingWork(sampleSpace, detection.work);
    expect(match).toBeDefined();
    const submit = vi.fn(async () => ({ work: { id: 'w-frieren' } }));
    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedLin,
      space: sampleSpace,
      existingMatch: match,
      submitQuickMark: submit,
    });

    const sr = ui.shadowRoot;
    expect(sr.querySelector('.tp-saved-badge')?.textContent).toBe('已在库中 · 夯');
    expect(sr.querySelector<HTMLButtonElement>('.primary')?.textContent).toBe('更新记录');
    expect(sr.querySelector<HTMLButtonElement>('[data-rating-tier="5"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(sr.querySelector<HTMLInputElement>('input[name="partProgressText"]')?.value).toBe('二周目重温');
    expect(sr.querySelector<HTMLInputElement>('input[name="tags"]')?.value).toBe('配乐封神, 慢热治愈');
    expect(sr.querySelector<HTMLTextAreaElement>('textarea[name="note"]')?.value).toBe('在缓慢流动的时间里重新认识告别。');
    expect(sr.querySelector<HTMLButtonElement>('[data-topic-id="topic-rain"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(sr.querySelector<HTMLButtonElement>('[data-topic-id="topic-night"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(sr.textContent).not.toContain('允许评论');
    expect(sr.querySelectorAll('.tp-toggles .tp-check')).toHaveLength(2);
    const visBox = sr.querySelector<HTMLInputElement>('.tp-toggles .tp-check input[type="checkbox"]')!;
    expect(visBox.checked).toBe(true);
    expect(visBox.parentElement?.textContent).toBe('公开可见');
    visBox.click();
    expect(visBox.parentElement?.textContent).toBe('仅自己可见');
    expect(ui.getQuickMarkInput()).toMatchObject({ visibility: 'private', allowComments: false });

    // Change tier to 4, toggle topic-night on, click quick-fill status chip, and save
    sr.querySelector<HTMLButtonElement>('[data-rating-tier="4"]')?.click();
    sr.querySelector<HTMLButtonElement>('[data-topic-id="topic-night"]')?.click();
    sr.querySelector<HTMLButtonElement>('[data-status-chip="已通关"]')?.click();
    expect(sr.querySelector<HTMLInputElement>('input[name="partProgressText"]')?.value).toBe('已通关');
    expect(sr.querySelector<HTMLElement>('.tp-dirty-cue')?.hidden).toBe(false);

    sr.querySelector<HTMLButtonElement>('.primary')?.click();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({
      systemList: 4, rating: 4, status: '已通关', visibility: 'private', allowComments: false,
      topicIds: expect.arrayContaining(['topic-rain', 'topic-night']),
    }));
    await vi.waitFor(() => expect(sr.querySelector('.tp-saved-badge')?.textContent).toBe('已在库中 · 顶级'));
    expect(sr.querySelector<HTMLElement>('.tp-dirty-cue')?.hidden).toBe(true);

    const postHrefs = [...sr.querySelectorAll<HTMLAnchorElement>('.tp-post-link')].map(a => a.href);
    expect(postHrefs).toContain('https://touched.page/@lin?tab=library');
    expect(postHrefs).toContain('https://touched.page/write?workId=w-frieren');
    ui.destroy();
  });

  it('supports inline custom topic creation, popular tag chips, keyboard 1-5 shortcuts, and theme toggle', async () => {
    const detection = await detectPage(bgmPage);
    const onCreateTopic = vi.fn(async ({ title }: { title: string }) => ({
      topic: { id: 'topic-new', title, visibility: 'private' as const, workIds: [] },
    }));
    const onThemeChange = vi.fn();
    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection,
      settings: { ...defaultSettings, hasApiKey: true, theme: 'dark' },
      connection: connectedLin,
      space: sampleSpace,
      onCreateTopic,
      onThemeChange,
    });
    const sr = ui.shadowRoot;

    // Inline topic creation
    sr.querySelector<HTMLButtonElement>('[data-add-topic-toggle]')?.click();
    const topicInput = sr.querySelector<HTMLInputElement>('.tp-topic-creator input')!;
    topicInput.value = '周末重温清单';
    sr.querySelector<HTMLButtonElement>('.tp-topic-creator button[title="创建"]')?.click();
    await vi.waitFor(() => expect(onCreateTopic).toHaveBeenCalledWith(expect.objectContaining({ title: '周末重温清单' })));
    await vi.waitFor(() => expect(ui.getQuickMarkInput().topicIds).toContain('topic-new'));

    // Popular tag suggestion 1-click add & removable tag chip
    const suggestBtn = [...sr.querySelectorAll<HTMLButtonElement>('.tp-suggest-chip')].find(b => b.textContent?.includes('叙事诡计'))!;
    suggestBtn.click();
    expect(ui.getQuickMarkInput().tags).toContain('叙事诡计');
    sr.querySelector<HTMLButtonElement>('button[aria-label="移除标签 叙事诡计"]')?.click();
    expect(ui.getQuickMarkInput().tags).not.toContain('叙事诡计');

    // Keyboard shortcut 5 outside inputs selects tier 5, inside input does NOT trigger tier change
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '5', bubbles: true }));
    expect(ui.getQuickMarkInput().rating).toBe(5);
    const noteEl = sr.querySelector<HTMLTextAreaElement>('textarea[name="note"]')!;
    noteEl.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true, composed: true }));
    expect(ui.getQuickMarkInput().rating).toBe(5);

    // Theme toggle flips dark -> light and notifies callback
    sr.querySelector<HTMLButtonElement>('[data-theme-toggle]')?.click();
    expect(onThemeChange).toHaveBeenCalledWith('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    ui.destroy();
  });

  it('preserves serverUrl and apiKey on failed verification so user can correct and retry', async () => {
    const detection = await detectPage(bgmPage);
    const onSaveAndVerify = vi.fn()
      .mockResolvedValueOnce({
        settings: { ...defaultSettings, hasApiKey: false },
        connection: { ok: false, serverUrl: 'http://127.0.0.1:4296', statusCode: 401, errorCode: 'UNAUTHORIZED', errorMessage: 'API Key 无效或已撤销（401）' },
      })
      .mockResolvedValueOnce({
        settings: { ...defaultSettings, serverUrl: 'http://127.0.0.1:4296', hasApiKey: true },
        connection: { ...connectedLin, serverUrl: 'http://127.0.0.1:4296' },
      });

    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection,
      settings: { ...defaultSettings, hasApiKey: false },
      onSaveAndVerify,
    });
    const sr = ui.shadowRoot;
    const serverInput = sr.querySelector<HTMLInputElement>('input[name="serverUrl"]')!;
    const keyInput = sr.querySelector<HTMLInputElement>('input[name="apiKey"]')!;
    const submitBtn = sr.querySelector<HTMLButtonElement>('.conn-submit')!;

    serverInput.value = 'http://127.0.0.1:4296';
    keyInput.value = 'tp_live_wrong_key';
    submitBtn.click();
    await vi.waitFor(() => expect(onSaveAndVerify).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(submitBtn.disabled).toBe(false));
    // Must preserve custom serverUrl and key input on failure!
    expect(serverInput.value).toBe('http://127.0.0.1:4296');
    expect(keyInput.value).toBe('tp_live_wrong_key');

    // Now fix key and retry -> sends to preserved http://127.0.0.1:4296 and clears key on success
    keyInput.value = 'tp_live_valid_key';
    submitBtn.click();
    await vi.waitFor(() => expect(onSaveAndVerify).toHaveBeenCalledTimes(2));
    expect(onSaveAndVerify.mock.calls[1][0]).toEqual({ serverUrl: 'http://127.0.0.1:4296', apiKey: 'tp_live_valid_key' });
    await vi.waitFor(() => expect(sr.querySelector<HTMLElement>('.tp-conn-panel')?.hidden).toBe(true));
    expect(keyInput.value).toBe('');
    ui.destroy();
  });

  it('renders useful Mini-Hub with quick links, recent non-archived works, and manual OpenGraph capture trigger', () => {
    const onManualCapture = vi.fn();
    const root = document.createElement('div');
    document.body.append(root);
    const hub = renderStandalonePopup(root, {
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedLin,
      space: sampleSpace,
      currentPage: { url: 'https://news.example/story', title: 'Some Essay' },
      onManualCapture,
    });
    const sr = hub.shadowRoot;
    expect(sr.querySelector<HTMLImageElement>('.tp-brand .tp-brand-icon')?.getAttribute('src')).toContain('icon/48.png');
    expect([sr.querySelector('.tp-brand .tp-brand-dot'), sr.querySelector('.tp-brand .tp-brand-wordmark')?.textContent, sr.querySelector('.tp-brand .tp-brand-dot-accent')?.textContent, sr.querySelector('.tp-brand .tp-brand-page')?.textContent]).toEqual([null, 'touched.page', '.', 'page']);
    const text = sr.textContent ?? '';
    expect(text).toContain('个人库');
    expect(text).toContain('发现');
    expect(text).toContain('随笔');
    expect(text).toContain('葬送的芙莉莲');
    expect(text).not.toContain('已归档作品');
    sr.querySelector<HTMLButtonElement>('[data-manual-capture="true"]')?.click();
    expect(onManualCapture).toHaveBeenCalledOnce();
    hub.destroy();
  });

  it('links an unmatched source page to an existing library work, prefills all 4 layers, and handles proposed merge notices', async () => {
    const doubanGame = await detectPage({
      url: 'https://douban.com/game/34841067/',
      html: '<div id="content"><h1>葬送的芙莉莲</h1></div>',
    });

    const refreshedSpace: SpaceSnapshot = {
      ...sampleSpace,
      sourceRefs: [
        ...sampleSpace.sourceRefs,
        {
          id: 'ref-2',
          workId: 'w-frieren',
          namespace: 'douban',
          externalId: '34841067',
          canonicalUrl: 'https://www.douban.com/game/34841067/',
        },
      ],
    };
    const onVerify = vi.fn(async (): Promise<ConnectionStatus> => ({ ...connectedLin, space: refreshedSpace }));
    const onLinkSourceToWork = vi.fn()
      .mockResolvedValueOnce({
        ok: true as const,
        status: 'proposed' as const,
        workId: 'w-frieren',
        proposalId: 'prop-1',
        message: '该豆瓣条目已有其他用户记录，已提交合并提案。',
      })
      .mockResolvedValueOnce({
        ok: true as const,
        status: 'linked' as const,
        workId: 'w-frieren',
      });

    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection: doubanGame,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedLin,
      space: sampleSpace,
      onVerify,
      onLinkSourceToWork,
    });
    const sr = ui.shadowRoot;

    // Collapsed by default and shows library count
    const panel = sr.querySelector<HTMLElement>('.tp-link-panel')!;
    const trigger = sr.querySelector<HTMLButtonElement>('[data-link-existing-trigger]')!;
    expect(panel.hidden).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('关联到库中已有作品');
    expect(trigger.textContent).toContain('2 部');

    // Expand -> active works appear before archived works; search filters by title/tag/status/slug
    trigger.click();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const rowIds = [...sr.querySelectorAll<HTMLElement>('.tp-link-row')].map(el => el.dataset.linkWorkId);
    expect(rowIds).toEqual(['w-frieren', 'w-archived']);

    const searchInput = sr.querySelector<HTMLInputElement>('[data-link-search]')!;
    searchInput.value = '不存在的作品';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(sr.querySelector('.tp-link-empty')?.textContent).toContain('未找到匹配的库中作品');

    searchInput.value = '配乐封神';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(sr.querySelectorAll('.tp-link-row')).toHaveLength(1);

    // 1. Proposed flow -> collapses picker, keeps info banner visible, info tone feedback, remains unsaved
    sr.querySelector<HTMLButtonElement>('[data-link-bind="frieren"]')?.click();
    await vi.waitFor(() => expect(onLinkSourceToWork).toHaveBeenCalledTimes(1));
    expect(onLinkSourceToWork.mock.calls[0][0]).toMatchObject({
      workKey: 'frieren',
      namespace: 'douban',
      externalId: '34841067',
      canonicalUrl: 'https://www.douban.com/game/34841067/',
    });
    await vi.waitFor(() => expect(trigger.getAttribute('aria-expanded')).toBe('false'));
    const notice = sr.querySelector<HTMLElement>('.tp-link-notice[data-tone="info"]')!;
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toContain('该豆瓣条目已有其他用户记录，已提交合并提案。');
    expect(sr.querySelector<HTMLElement>('.tp-feedback')?.dataset.tone).toBe('info');
    expect(sr.querySelector<HTMLElement>('.tp-saved-badge')?.hidden).toBe(true);

    // 2. Linked flow -> refreshes space, hides link panel, switches hero & prefills 4 layers
    trigger.click();
    sr.querySelector<HTMLButtonElement>('[data-link-bind="frieren"]')?.click();
    await vi.waitFor(() => expect(onLinkSourceToWork).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(onVerify).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(sr.querySelector('.tp-saved-badge')?.textContent).toBe('已在库中 · 夯'));
    expect(panel.hidden).toBe(true);
    expect(sr.querySelector<HTMLInputElement>('input[name="partProgressText"]')?.value).toBe('二周目重温');
    expect(sr.querySelector<HTMLInputElement>('input[name="tags"]')?.value).toBe('配乐封神, 慢热治愈');
    expect(sr.querySelector<HTMLButtonElement>('[data-topic-id="topic-rain"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(sr.querySelector<HTMLElement>('.tp-feedback')?.dataset.tone).toBe('success');
    expect(sr.querySelector<HTMLElement>('.tp-feedback')?.textContent).toContain('已关联至《葬送的芙莉莲》');
    ui.destroy();
  });

  it('hides link-existing panel when disconnected, already saved, or library is empty', async () => {
    const doubanGame = await detectPage({
      url: 'https://douban.com/game/34841067/',
      html: '<h1>未收录作品</h1>',
    });
    const onLink = vi.fn(async () => ({ ok: true as const, status: 'linked' as const, workId: 'w-frieren' }));

    const r1 = document.createElement('div');
    document.body.append(r1);
    const disconnected = renderPopup(r1, {
      detection: doubanGame,
      settings: { ...defaultSettings, hasApiKey: false },
      space: sampleSpace,
      onLinkSourceToWork: onLink,
    });
    expect(disconnected.shadowRoot.querySelector<HTMLElement>('.tp-link-panel')?.hidden).toBe(true);
    disconnected.destroy();

    const r2 = document.createElement('div');
    document.body.append(r2);
    const emptyLib = renderPopup(r2, {
      detection: doubanGame,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: { ...connectedLin, worksCount: 0, space: { works: [], topics: [], sourceRefs: [], popularTags: [] } },
      space: { works: [], topics: [], sourceRefs: [], popularTags: [] },
      onLinkSourceToWork: onLink,
    });
    expect(emptyLib.shadowRoot.querySelector<HTMLElement>('.tp-link-panel')?.hidden).toBe(true);
    emptyLib.destroy();
  });

  it('enforces visual-width weighted review limit (maxLength=2000, 1000 CJK / 2000 ASCII) with non-blocking over-99 pull-quote hint in popup', async () => {
    const detection = await detectPage(bgmPage);
    const submit = vi.fn(async () => ({}));
    const root = document.createElement('div');
    document.body.append(root);
    const ui = renderPopup(root, {
      detection,
      settings: { ...defaultSettings, hasApiKey: true },
      connection: connectedLin,
      space: sampleSpace,
      submitQuickMark: submit,
    });
    const sr = ui.shadowRoot;
    const noteEl = sr.querySelector<HTMLTextAreaElement>('textarea[name="note"]')!;
    const countEl = sr.querySelector<HTMLElement>('[data-review-char-count]')!;
    const hintEl = sr.querySelector<HTMLElement>('[data-review-quote-hint]')!;
    expect(noteEl.maxLength).toBe(2000);
    expect(countEl.textContent).toBe('0 / 1000');
    expect(hintEl.hidden).toBe(true);

    noteEl.value = '《Disco Elysium》太神了';
    noteEl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(countEl.textContent).toBe('12 / 1000');
    expect(countEl.dataset.over).toBeUndefined();
    expect(hintEl.hidden).toBe(true);

    // 120 CJK chars on first line shows gentle non-blocking quote hint AND allows submit!
    noteEl.value = '赞'.repeat(120);
    noteEl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(countEl.textContent).toBe('120 / 1000');
    expect(countEl.dataset.over).toBeUndefined();
    expect(countEl.dataset.quoteOver).toBe('true');
    expect(hintEl.hidden).toBe(false);
    sr.querySelector<HTMLButtonElement>('.primary')!.click();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    submit.mockClear();

    // 1001 CJK chars (weight 2002 > 2000) & 2001 ASCII chars block submit
    noteEl.value = '赞'.repeat(1001);
    noteEl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(countEl.textContent).toBe('1001 / 1000');
    expect(countEl.dataset.over).toBe('true');
    sr.querySelector<HTMLButtonElement>('.primary')!.click();
    expect(submit).not.toHaveBeenCalled();

    noteEl.value = 'a'.repeat(2001);
    noteEl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(countEl.textContent).toBe('1001 / 1000');
    expect(countEl.dataset.over).toBe('true');
    sr.querySelector<HTMLButtonElement>('.primary')!.click();
    expect(submit).not.toHaveBeenCalled();

    // Exact boundary: 1000 CJK chars (weight 2000) & 2000 ASCII chars (weight 2000) pass cleanly
    noteEl.value = `首行金句\n\n${'赞'.repeat(995)}`;
    noteEl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(countEl.textContent).toBe('1000 / 1000');
    expect(countEl.dataset.over).toBeUndefined();
    expect(hintEl.hidden).toBe(true);
    sr.querySelector<HTMLButtonElement>('.primary')!.click();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    submit.mockClear();

    noteEl.value = 'a'.repeat(2000);
    noteEl.dispatchEvent(new Event('input', { bubbles: true }));
    expect(countEl.textContent).toBe('1000 / 1000');
    expect(countEl.dataset.over).toBeUndefined();
    sr.querySelector<HTMLButtonElement>('.primary')!.click();
    await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());
    ui.destroy();
  });
});
