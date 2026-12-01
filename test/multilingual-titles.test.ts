import { describe, expect, it, vi } from 'vitest';
import { extractFromHtmlAndUrl } from '../src/site-rules/index.js';
import { detectPage } from '../src/content-detector.js';
import { createBackgroundClient } from '../src/background-client.js';
import { createSettingsStore, type StorageAdapter } from '../src/storage.js';
import { parseSpaceSnapshot } from '../src/space-matcher.js';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, unknown>();
  return {
    async get(key: string) { return { [key]: map.get(key) }; },
    async set(items: Record<string, unknown>) { for (const [k, v] of Object.entries(items)) map.set(k, v); },
  };
}

describe('Extension multi-title extraction & payload forwarding', () => {
  it('extracts both original Japanese and localized Chinese/English titles from Bangumi', async () => {
    const html = `
      <html><head><title>ランス10 | Bangumi 番组计划</title></head><body>
        <ul id="navMenuNeue"><li><a class="focus" href="/game">游戏</a></li></ul>
        <div id="headerSubject"><h1><a href="/subject/226254" title="兰斯 10">ランス10</a></h1></div>
        <div id="bangumiInfo"><img class="cover" src="https://lain.bgm.tv/pic/cover/l/00/00/226254.jpg"></div>
        <ul id="infobox">
          <li><span class="tip">中文名: </span>兰斯 10</li>
          <li><span class="tip">别名: </span>Rance X / Rance 10</li>
          <li><span class="tip">发行日期: </span>2018-02-23</li>
        </ul>
      </body></html>
    `;
    const extracted = await extractFromHtmlAndUrl({ url: 'https://bgm.tv/subject/226254', html });
    expect(extracted.namespace).toBe('bangumi');
    expect(extracted.externalId).toBe('226254');
    expect(extracted.extractedTitle).toBe('ランス10');
    expect(extracted.localizedTitles?.['zh-CN']).toContain('兰斯 10');
    expect(extracted.localizedTitles?.en).toEqual(expect.arrayContaining(['Rance X', 'Rance 10']));

    const detected = await detectPage({ url: 'https://bgm.tv/subject/226254', html });
    expect(detected.work.localizedTitles?.['zh-CN']).toContain('兰斯 10');
    expect(detected.work.localizedTitles?.en).toContain('Rance X');
  });

  it('extracts English primary title and Japanese originalTitle from VNDB', async () => {
    const html = `
      <html><head><title>Rance X -Kessen- | vndb</title></head><body>
        <main><article class="vndetails">
          <h1>Rance X -Kessen-</h1>
          <h2 class="alttitle" lang="ja">ランス10 -決戦-</h2>
          <div class="vnimg"><img src="https://t.vndb.org/cv/00/20802.jpg"></div>
        </article></main>
      </body></html>
    `;
    const extracted = await extractFromHtmlAndUrl({ url: 'https://vndb.org/v20802', html });
    expect(extracted.extractedTitle).toBe('Rance X -Kessen-');
    expect(extracted.originalTitle).toBe('ランス10 -決戦-');
    expect(extracted.localizedTitles?.ja).toContain('ランス10 -決戦-');
  });

  it('extracts Chinese title and original/alias titles from Douban book & game pages', async () => {
    const bookHtml = `
      <html><head><title>长日将尽 (豆瓣)</title></head><body>
        <h1><span property="v:itemreviewed">长日将尽</span></h1>
        <div id="info">
          <span class="pl">作者:</span> <a href="/author/1/">石黑一雄</a><br>
          <span class="pl">原作名:</span> The Remains of the Day<br>
          <span class="pl">又名:</span> 告别有情天 / 日の名残り<br>
        </div>
      </body></html>
    `;
    const book = await extractFromHtmlAndUrl({ url: 'https://book.douban.com/subject/30156979/', html: bookHtml });
    expect(book.extractedTitle).toBe('长日将尽');
    expect(book.originalTitle).toBe('The Remains of the Day');
    expect(book.localizedTitles?.en).toContain('The Remains of the Day');
    expect(book.localizedTitles?.ja).toContain('日の名残り');

    const gameHtml = `
      <html><head><title>兰斯 10 - 游戏 - 豆瓣</title></head><body>
        <div id="content">
          <h1>兰斯 10</h1>
          <dl class="thing-attr">
            <dt>原名:</dt><dd>ランス10</dd>
            <dt>别名:</dt><dd>Rance X / 兰斯X</dd>
          </dl>
        </div>
      </body></html>
    `;
    const game = await extractFromHtmlAndUrl({ url: 'https://www.douban.com/game/30100001/', html: gameHtml });
    expect(game.extractedTitle).toBe('兰斯 10');
    expect(game.originalTitle).toBe('ランス10');
    expect(game.localizedTitles?.ja).toContain('ランス10');
    expect(game.localizedTitles?.en).toContain('Rance X');
  });

  it('forwards originalTitle & localizedTitles in POST /api/marks and POST /api/works/:workKey/sources, and parses titlesI18n in space snapshot', async () => {
    const store = createSettingsStore(createMemoryStorage());
    await store.saveSettings({ serverUrl: 'https://touched.page', apiKey: 'tp_live_1234567890abcdef1234567890abcdef' });
    const capturedBodies: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedBodies.push({
        url: String(input),
        body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      });
      return new Response(JSON.stringify({ ok: true, status: 'linked', workId: 'w1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const client = createBackgroundClient(store, fetcher as unknown as typeof fetch);
    await client.submitQuickMark({
      url: 'https://bgm.tv/subject/226254',
      namespace: 'bangumi',
      workId: '226254',
      title: 'ランス10',
      originalTitle: 'ランス10 -決戦-',
      localizedTitles: { 'zh-CN': ['兰斯 10'], en: ['Rance X'] },
      status: '',
      visibility: 'public',
      allowComments: false,
      isReconsume: false,
    });
    expect(capturedBodies[0].url).toBe('https://touched.page/api/marks');
    expect(capturedBodies[0].body.originalTitle).toBe('ランス10 -決戦-');
    expect(capturedBodies[0].body.localizedTitles).toEqual({ 'zh-CN': ['兰斯 10'], en: ['Rance X'] });

    await client.linkSourceToWork({
      workKey: 'w1',
      namespace: 'vndb',
      externalId: 'v20802',
      title: 'Rance X',
      originalTitle: 'ランス10',
      localizedTitles: { ja: ['ランス10'] },
    });
    expect(capturedBodies[1].url).toBe('https://touched.page/api/works/w1/sources');
    expect(capturedBodies[1].body.originalTitle).toBe('ランス10');
    expect(capturedBodies[1].body.localizedTitles).toEqual({ ja: ['ランス10'] });

    const snap = parseSpaceSnapshot({
      works: [
        {
          id: 'w1',
          workTitle: 'ランス10',
          titlesI18n: { ja: ['ランス10'], 'zh-CN': ['兰斯 10'], en: ['Rance X'] },
          category: 'game',
          systemList: '5',
          rating: 5,
          statusText: '',
          note: '',
          tags: [],
          visibility: 'public',
          updatedAt: '2026-11-30',
        },
      ],
    });
    expect(snap.works[0].titlesI18n).toEqual({ ja: ['ランス10'], 'zh-CN': ['兰斯 10'], en: ['Rance X'] });
  });
});
