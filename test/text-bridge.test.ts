// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALLOWED_BRIDGE_ORIGIN, installPageImageBridge } from '../src/image-bridge';
import { installBackground, type ExtensionBrowser, type MessageSender } from '../src/runtime';
import type { StorageAdapter } from '../src/storage';
import {
  fetchLocalPublicText,
  isAllowedTextContentType,
  isSafePublicTextUrl,
  MAX_TEXT_BYTES,
  TEXT_FETCH_TIMEOUT_MS,
} from '../src/text-bridge';

function createMockRuntime(initialSettings?: Record<string, unknown>) {
  const values: Record<string, unknown> = initialSettings ? { 'touched.settings': initialSettings } : {};
  const adapter: StorageAdapter = {
    get: vi.fn(async key => ({ [key]: values[key] })),
    set: vi.fn(async items => { Object.assign(values, items); }),
    setAccessLevel: vi.fn(async () => {}),
  };
  let listener: Parameters<ExtensionBrowser['runtime']['onMessage']['addListener']>[0] | undefined;
  const api: ExtensionBrowser = {
    storage: { local: adapter },
    runtime: {
      getURL: path => `chrome-extension://test-ext/${path.replace(/^\/+/, '')}`,
      sendMessage: vi.fn(async () => ({})),
      onMessage: { addListener: cb => { listener = cb; } },
    },
    tabs: { query: vi.fn(async () => []), sendMessage: vi.fn(async () => ({})) },
  };
  const send = (message: unknown, sender: MessageSender) =>
    new Promise<Record<string, unknown>>(resolve => { listener!(message, sender, res => resolve(res as Record<string, unknown>)); });
  return { adapter, api, send };
}

afterEach(() => {
  vi.restoreAllMocks();
  (window as unknown as { happyDOM?: { setURL(url: string): void } }).happyDOM?.setURL('about:blank');
});

describe('isSafePublicTextUrl SSRF and origin policy', () => {
  it('allows valid public HTTPS URLs across catalogs, feeds, and self-hosted nodes', () => {
    for (const url of [
      'https://store.steampowered.com/app/2358720/', 'https://store.steampowered.com:443/app/2358720/',
      'https://book.douban.com/subject/1234567/', 'https://www.qidian.com/book/123456/',
      'https://weread.qq.com/web/bookDetail/abc', 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=1',
      'https://2dfan.com/subjects/1', 'https://www.dlsite.com/maniax/work/=/product_id/RJ123456.html',
      'https://www.dmm.co.jp/mono/pcgame/-/detail/=/cid=123/', 'https://www.getchu.com/soft.phtml?id=123',
      'https://openlibrary.org/works/OL123W.json', 'https://www.gog.com/en/game/hollow_knight',
      'https://musicbrainz.org/ws/2/release/123?fmt=json', 'https://api.jikan.moe/v4/anime/1',
      'https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=ABC', 'https://feeds.example.com/podcast.xml',
      'https://mynode.example.org/@alice/touched.json', 'https://myhome.com/blog/feed.xml',
    ]) {
      expect(isSafePublicTextUrl(url), `Expected allowed URL: ${url}`).toBe(true);
    }
  });

  it('rejects http, IP literals, private/local hosts, touched.page, proxy paths, credentials, bad ports, and >2048 chars', async () => {
    const fetcher = vi.fn();
    const blockedUrls: (string | undefined)[] = [
      undefined, '', '   ', 'https://example.com/foo bar', 'https://example.com/\nfoo',
      'https://example.com/\tfoo', 'https://example.com/\0foo', 'http://store.steampowered.com/app/2358720/',
      'file:///etc/passwd', 'ftp://example.com/file.txt', 'data:text/html,<h1>hi</h1>',
      'javascript:alert(1)', 'chrome-extension://abcdef/popup.html',
      'https://user:pass@example.com/feed.xml', 'https://user@example.com/feed.xml', 'https://@example.com/feed.xml',
      'https://example.com:8443/feed.xml', 'https://example.com:444/feed.xml',
      'https://example.com:80/feed.xml', 'https://example.com:0/feed.xml',
      'https://example.com./feed.xml', 'https://.example.com/feed.xml', 'https://a..b.com/feed.xml',
      `https://example.com/${'a'.repeat(2040)}`,
      'https://localhost/feed.xml', 'https://localhost.localdomain/feed.xml', 'https://sub.localhost/feed.xml',
      'https://intranet/feed.xml', 'https://metadata/computeMetadata/v1/', 'https://metadata.google.internal/computeMetadata/v1/',
      'https://printer.local/status', 'https://secret.internal/api', 'https://app.localdomain/api',
      'https://router.home.arpa/', 'https://1.0.0.127.in-addr.arpa/', 'https://nas.lan/', 'https://server.home/',
      'https://127.0.0.1/admin', 'https://10.0.0.1/admin', 'https://172.16.0.1/admin', 'https://192.168.1.1/admin',
      'https://100.64.0.1/admin', 'https://169.254.169.254/latest/meta-data/', 'https://0.0.0.0/',
      'https://8.8.8.8/dns-query', 'https://1.1.1.1/dns-query', 'https://2130706433/', 'https://0x7f000001/',
      'https://0177.0.0.1/', 'https://0x7f.0.0.1/', 'https://127.1/', 'https://[::1]/',
      'https://[::ffff:127.0.0.1]/', 'https://[2001:4860:4860::8888]/',
      'https://touched.page/', 'https://touched.page/@lin', 'https://touched.page/api/me',
      'https://sub.touched.page/feed.xml', 'https://staging.touched.page/api/proxy/image?url=x',
      'https://other.example/api/proxy?url=https://example.com', 'https://other.example/api/proxy/image?url=https://example.com',
      'https://other.example/api/image-proxy?url=https://example.com', 'https://other.example/api%2Fproxy%2Fimage?url=x',
      'https://other.example/api/%2570%2572%256f%2578%2579/image?url=x', 'https://other.example/foo/%2e%2e/api/proxy/image?url=x',
      'https://other.example/api\\proxy\\image?url=x', 'https://other.example/sub/api/image-proxy?url=x',
    ];
    for (const url of blockedUrls) {
      expect(isSafePublicTextUrl(url), `URL should be blocked: ${String(url)}`).toBe(false);
      if (typeof url === 'string') {
        const res = await fetchLocalPublicText(url, {}, fetcher as typeof fetch);
        expect(res.ok).toBe(false);
      }
    }
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('isAllowedTextContentType MIME policy', () => {
  it('accepts text/*, JSON, XML, RSS, Atom, XHTML, and +json/+xml types, rejecting binary/media types', () => {
    for (const okType of [
      'text/html', 'text/html; charset=utf-8', 'TEXT/HTML; charset=Shift_JIS', 'text/plain', 'text/xml; charset=utf-8',
      'application/json', 'application/json; charset=utf-8', 'application/ld+json', 'application/problem+json',
      'application/xml', 'application/rss+xml', 'application/atom+xml', 'application/xhtml+xml', 'application/activity+xml',
    ]) {
      expect(isAllowedTextContentType(okType), `Expected accepted MIME: ${okType}`).toBe(true);
    }
    for (const badType of [
      null, '', '   ', '; charset=utf-8', 'image/png', 'image/jpeg', 'image/svg+xml',
      'application/octet-stream', 'application/pdf', 'audio/mpeg', 'video/mp4', 'text', 'text/html bad',
    ]) {
      expect(isAllowedTextContentType(badType), `Expected rejected MIME: ${String(badType)}`).toBe(false);
    }
  });
});

describe('fetchLocalPublicText security, size caps, timeouts, and charset decoding', () => {
  it('fetches with credentials omit, no-referrer, no-store, follow, sanitized Accept, and clamped timeoutMs', async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const fetcher = vi.fn(async () => new Response('<html><title>OK</title></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }));

    const res = await fetchLocalPublicText('https://store.steampowered.com/app/2358720/', { accept: 'application/json', timeoutMs: 250 }, fetcher as typeof fetch);
    expect(res).toEqual({
      ok: true, status: 200, finalUrl: 'https://store.steampowered.com/app/2358720/',
      contentType: 'text/html; charset=utf-8', body: '<html><title>OK</title></html>',
    });
    expect(timeoutSpy).toHaveBeenCalledWith(1000);
    expect(fetcher).toHaveBeenCalledWith(
      'https://store.steampowered.com/app/2358720/',
      expect.objectContaining({
        method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer',
        cache: 'no-store', redirect: 'follow', headers: { Accept: 'application/json' },
      }),
    );

    timeoutSpy.mockClear();
    await fetchLocalPublicText('https://openlibrary.org/works/OL123W.json', { accept: 'text/html\r\nX-Evil: 1', timeoutMs: 60_000 }, fetcher as typeof fetch);
    expect(timeoutSpy).toHaveBeenCalledWith(TEXT_FETCH_TIMEOUT_MS);
    expect(fetcher).toHaveBeenLastCalledWith(
      'https://openlibrary.org/works/OL123W.json',
      expect.objectContaining({ headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.9,*/*;q=0.5' } }),
    );
  });

  it('rejects timeouts, opaqueredirect, unsafe final response.url, disallowed MIMEs, and >2 MB payloads', async () => {
    const timeoutRes = await fetchLocalPublicText(
      'https://book.douban.com/subject/1/', {},
      vi.fn(async () => { const err = new Error('timed out'); err.name = 'TimeoutError'; throw err; }) as typeof fetch,
    );
    expect(timeoutRes).toEqual({ ok: false, error: 'Text fetch timed out' });

    const cancelOpaque = vi.fn(async () => {});
    const opaqueRes = await fetchLocalPublicText(
      'https://book.douban.com/subject/2/', {},
      vi.fn(async () => ({
        type: 'opaqueredirect', status: 0, ok: false, headers: new Headers(), body: { cancel: cancelOpaque },
      }) as unknown as Response) as typeof fetch,
    );
    expect(opaqueRes.ok).toBe(false);
    expect(cancelOpaque).toHaveBeenCalledOnce();

    const cancelUnsafeUrl = vi.fn(async () => {});
    const unsafeUrlRes = await fetchLocalPublicText(
      'https://book.douban.com/subject/3/', {},
      vi.fn(async () => ({
        type: 'basic', status: 200, ok: true, url: 'https://127.0.0.1/internal',
        headers: new Headers({ 'Content-Type': 'text/html' }), body: { cancel: cancelUnsafeUrl },
      }) as unknown as Response) as typeof fetch,
    );
    expect(unsafeUrlRes).toEqual({ ok: false, error: 'Blocked unsafe response URL' });
    expect(cancelUnsafeUrl).toHaveBeenCalledOnce();

    for (const badMime of [null, 'image/png', 'application/octet-stream', 'application/pdf']) {
      const cancelMime = vi.fn(async () => {});
      const headers = badMime ? new Headers({ 'Content-Type': badMime }) : new Headers();
      const res = await fetchLocalPublicText(
        'https://example.org/file', {},
        vi.fn(async () => ({
          type: 'basic', status: 200, ok: true, url: 'https://example.org/file',
          headers, body: { cancel: cancelMime },
        }) as unknown as Response) as typeof fetch,
      );
      expect(res).toEqual({ ok: false, error: 'Unsupported or non-text Content-Type' });
      expect(cancelMime).toHaveBeenCalledOnce();
    }

    const headerOversizeRes = await fetchLocalPublicText(
      'https://example.org/huge.html', {},
      vi.fn(async () => new Response('hi', {
        status: 200, headers: { 'Content-Type': 'text/html', 'Content-Length': String(MAX_TEXT_BYTES + 1) },
      })) as typeof fetch,
    );
    expect(headerOversizeRes).toEqual({ ok: false, error: 'Response exceeds 2 MB limit' });

    const cancelStream = vi.fn(async () => {});
    const releaseLock = vi.fn();
    let reads = 0;
    const streamOversizeRes = await fetchLocalPublicText(
      'https://example.org/stream-huge.txt', {},
      vi.fn(async () => ({
        type: 'basic', status: 200, ok: true, url: 'https://example.org/stream-huge.txt',
        headers: new Headers({ 'Content-Type': 'text/plain' }),
        body: {
          getReader: () => ({
            read: async () => (++reads === 1
              ? { done: false, value: new Uint8Array(MAX_TEXT_BYTES) }
              : { done: false, value: new Uint8Array(1) }),
            cancel: cancelStream,
            releaseLock,
          }),
        },
      }) as unknown as Response) as typeof fetch,
    );
    expect(streamOversizeRes).toEqual({ ok: false, error: 'Response exceeds 2 MB limit' });
    expect(cancelStream).toHaveBeenCalledOnce();
    expect(releaseLock).toHaveBeenCalledOnce();

    const exactLimitRes = await fetchLocalPublicText(
      'https://example.org/exact-limit.txt', {},
      vi.fn(async () => new Response(new Uint8Array(MAX_TEXT_BYTES).fill(0x61), {
        status: 200, headers: { 'Content-Type': 'text/plain' },
      })) as typeof fetch,
    );
    expect(exactLimitRes.ok).toBe(true);
    if (exactLimitRes.ok) expect(exactLimitRes.body.length).toBe(MAX_TEXT_BYTES);
  });

  it('decodes UTF-8, Shift-JIS, EUC-JP, GB18030/GBK, and Big5 from headers or HTML meta tags, with UTF-8 fallback', async () => {
    const sjisRes = await fetchLocalPublicText(
      'https://www.getchu.com/soft.phtml?id=1', {},
      vi.fn(async () => new Response(new Uint8Array([0x93, 0xfa, 0x96, 0x7b, 0x8c, 0xea]), {
        status: 200, headers: { 'Content-Type': 'text/html; charset=Shift_JIS' },
      })) as typeof fetch,
    );
    expect(sjisRes).toEqual({
      ok: true, status: 200, finalUrl: 'https://www.getchu.com/soft.phtml?id=1',
      contentType: 'text/html; charset=Shift_JIS', body: '日本語',
    });

    const eucPrefix = new TextEncoder().encode('<html><head><meta http-equiv="Content-Type" content="text/html; charset=EUC-JP"><title>');
    const eucWord = new Uint8Array([0xc6, 0xfc, 0xcb, 0xdc, 0xb8, 0xec]);
    const eucSuffix = new TextEncoder().encode('</title></head></html>');
    const eucPayload = new Uint8Array(eucPrefix.length + eucWord.length + eucSuffix.length);
    eucPayload.set(eucPrefix, 0);
    eucPayload.set(eucWord, eucPrefix.length);
    eucPayload.set(eucSuffix, eucPrefix.length + eucWord.length);
    const eucRes = await fetchLocalPublicText(
      'https://erogamescape.dyndns.org/game.php?game=1', {},
      vi.fn(async () => new Response(eucPayload, { status: 200, headers: { 'Content-Type': 'text/html' } })) as typeof fetch,
    );
    expect(eucRes.ok).toBe(true);
    if (eucRes.ok) expect(eucRes.body).toContain('<title>日本語</title>');

    const gbkPrefix = new TextEncoder().encode('<meta charset="gb2312">');
    const gbkWord = new Uint8Array([0xd6, 0xd0, 0xce, 0xc4, 0xb6, 0xb9, 0xb0, 0xea]);
    const gbkPayload = new Uint8Array(gbkPrefix.length + gbkWord.length);
    gbkPayload.set(gbkPrefix, 0);
    gbkPayload.set(gbkWord, gbkPrefix.length);
    const gbkRes = await fetchLocalPublicText(
      'https://example.cn/book.html', {},
      vi.fn(async () => new Response(gbkPayload, { status: 200, headers: { 'Content-Type': 'text/html' } })) as typeof fetch,
    );
    expect(gbkRes.ok).toBe(true);
    if (gbkRes.ok) expect(gbkRes.body).toContain('中文豆瓣');

    const big5Res = await fetchLocalPublicText(
      'https://books.example.tw/item/1', {},
      vi.fn(async () => new Response(new Uint8Array([0xa4, 0xa4, 0xa4, 0xe5]), {
        status: 200, headers: { 'Content-Type': 'text/html; charset=big5' },
      })) as typeof fetch,
    );
    expect(big5Res).toEqual({
      ok: true, status: 200, finalUrl: 'https://books.example.tw/item/1',
      contentType: 'text/html; charset=big5', body: '中文',
    });

    const fallbackRes = await fetchLocalPublicText(
      'https://example.org/page.html', {},
      vi.fn(async () => new Response('你好世界', {
        status: 200, headers: { 'Content-Type': 'text/html; charset=x-unknown-charset' },
      })) as typeof fetch,
    );
    expect(fallbackRes.ok).toBe(true);
    if (fallbackRes.ok) expect(fallbackRes.body).toBe('你好世界');
  });

  it('preserves non-redirect HTTP status codes (e.g. 404), rejects 3xx redirects, and handles stream errors', async () => {
    const notFoundRes = await fetchLocalPublicText(
      'https://example.org/missing.html', {},
      vi.fn(async () => new Response('<html>Not Found</html>', {
        status: 404, headers: { 'Content-Type': 'text/html' },
      })) as typeof fetch,
    );
    expect(notFoundRes).toEqual({
      ok: true, status: 404, finalUrl: 'https://example.org/missing.html',
      contentType: 'text/html', body: '<html>Not Found</html>',
    });

    const redirect302Res = await fetchLocalPublicText(
      'https://example.org/redir', {},
      vi.fn(async () => new Response(null, { status: 302, headers: { 'Content-Type': 'text/html' } })) as typeof fetch,
    );
    expect(redirect302Res.ok).toBe(false);

    const brokenStreamRes = await fetchLocalPublicText(
      'https://example.org/broken.txt', {},
      vi.fn(async () => ({
        type: 'basic', status: 200, ok: true, url: 'https://example.org/broken.txt',
        headers: new Headers({ 'Content-Type': 'text/plain' }),
        body: { getReader: () => ({ read: async () => { throw new Error('ECONNRESET'); }, cancel: async () => {} }) },
      }) as unknown as Response) as typeof fetch,
    );
    expect(brokenStreamRes).toEqual({ ok: false, error: 'Text read failed' });
  });
});

describe('background FETCH_LOCAL_TEXT and content script touched:fetch-text roundtrip', () => {
  it('enforces exact https://touched.page top-frame sender without touching apiKey or storage', async () => {
    const { adapter, api, send } = createMockRuntime({ apiKey: 'tp_live_secret', serverUrl: 'https://touched.page' });
    const fetcher = vi.fn(async () => new Response('{"title":"Steins;Gate"}', {
      status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' },
    }));
    installBackground(api, fetcher as typeof fetch);

    const trustedSender: MessageSender = {
      url: 'https://touched.page/works/search', origin: 'https://touched.page',
      frameId: 0, tab: { id: 9, url: 'https://touched.page/works/search' },
    };
    const okRes = await send(
      { type: 'FETCH_LOCAL_TEXT', url: 'https://openlibrary.org/works/OL1W.json', accept: 'application/json', timeoutMs: 4000 },
      trustedSender,
    );
    expect(okRes).toEqual({
      data: {
        ok: true, status: 200, finalUrl: 'https://openlibrary.org/works/OL1W.json',
        contentType: 'application/json; charset=utf-8', body: '{"title":"Steins;Gate"}',
      },
    });
    expect(adapter.get).not.toHaveBeenCalled();

    const devSender: MessageSender = {
      url: 'https://dev.touched.page/works/search', origin: 'https://dev.touched.page',
      frameId: 0, tab: { id: 10, url: 'https://dev.touched.page/works/search' },
    };
    const devRes = await send(
      { type: 'FETCH_LOCAL_TEXT', url: 'https://openlibrary.org/works/OL1W.json' },
      devSender,
    );
    expect(devRes).toMatchObject({ data: { ok: true, status: 200 } });

    const blockedRes = await send(
      { type: 'FETCH_LOCAL_TEXT', url: 'https://169.254.169.254/latest/meta-data/' }, trustedSender,
    );
    expect(blockedRes).toEqual({ data: { ok: false, error: 'Invalid or blocked URL' } });
    const devDestBlocked = await send(
      { type: 'FETCH_LOCAL_TEXT', url: 'https://dev.touched.page/api/me' }, devSender,
    );
    expect(devDestBlocked).toEqual({ data: { ok: false, error: 'Invalid or blocked URL' } });
    expect(fetcher).toHaveBeenCalledTimes(2);

    const badSenders: MessageSender[] = [
      { url: 'https://evil.example/x', origin: 'https://evil.example', frameId: 0, tab: { id: 1, url: 'https://evil.example/x' } },
      { url: 'https://staging.touched.page/works/search', origin: 'https://staging.touched.page', frameId: 0, tab: { id: 2, url: 'https://staging.touched.page/works/search' } },
      { url: 'https://evil.touched.page/works/search', origin: 'https://evil.touched.page', frameId: 0, tab: { id: 2, url: 'https://evil.touched.page/works/search' } },
      { url: 'http://dev.touched.page/works/search', origin: 'http://dev.touched.page', frameId: 0, tab: { id: 2, url: 'http://dev.touched.page/works/search' } },
      { url: 'http://localhost:4200/works/search', origin: 'http://localhost:4200', frameId: 0, tab: { id: 3, url: 'http://localhost:4200/works/search' } },
      { url: 'https://touched.page/works/search', origin: 'https://touched.page', frameId: 1, tab: { id: 4, url: 'https://touched.page/works/search' } },
      { url: 'https://evil.example/frame', origin: 'https://evil.example', frameId: 0, tab: { id: 5, url: 'https://touched.page/works/search' } },
      { url: 'https://touched.page/works/search', origin: 'https://touched.page', frameId: 0, tab: { id: 6, url: 'https://evil.example' } },
    ];
    for (const sender of badSenders) {
      expect(await send({ type: 'FETCH_LOCAL_TEXT', url: 'https://openlibrary.org/works/OL1W.json' }, sender)).toEqual({
        error: '请求未完成，请检查扩展设置与网络。',
      });
    }
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(adapter.get).not.toHaveBeenCalled();
  });

  it('completes end-to-end content script touched:fetch-text -> FETCH_LOCAL_TEXT -> touched:fetch-text-result', async () => {
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL('https://touched.page/works/search');
    const { adapter, api, send } = createMockRuntime({ apiKey: 'tp_live_secret' });
    const fetcher = vi.fn(async () => new Response('<html><title>2DFan</title></html>', {
      status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }));
    installBackground(api, fetcher as typeof fetch);

    const trustedSender: MessageSender = {
      url: 'https://touched.page/works/search', origin: 'https://touched.page',
      frameId: 0, tab: { id: 12, url: 'https://touched.page/works/search' },
    };
    const sendMessageSpy = vi.fn(async (msg: unknown) => send(msg, trustedSender));
    const postSpy = vi.spyOn(window, 'postMessage');
    const destroy = installPageImageBridge({ runtime: { sendMessage: sendMessageSpy } }, window);
    try {
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:bridge-ready', version: 1 }, ALLOWED_BRIDGE_ORIGIN,
      );
      postSpy.mockClear();

      window.dispatchEvent(new MessageEvent('message', {
        source: window, origin: ALLOWED_BRIDGE_ORIGIN,
        data: {
          source: 'touched-page', type: 'touched:fetch-text', requestId: 'txt-1',
          url: 'https://2dfan.com/subjects/1', accept: 'text/html', timeoutMs: 3500,
        },
      }));
      await vi.waitFor(() =>
        expect(postSpy).toHaveBeenCalledWith(
          {
            source: 'touched-extension', type: 'touched:fetch-text-result', requestId: 'txt-1',
            ok: true, status: 200, finalUrl: 'https://2dfan.com/subjects/1',
            contentType: 'text/html; charset=utf-8', body: '<html><title>2DFan</title></html>',
          },
          ALLOWED_BRIDGE_ORIGIN,
        ),
      );
      expect(sendMessageSpy).toHaveBeenCalledWith({
        type: 'FETCH_LOCAL_TEXT', url: 'https://2dfan.com/subjects/1', accept: 'text/html', timeoutMs: 3500,
      });
      expect(adapter.get).not.toHaveBeenCalled();

      postSpy.mockClear();
      sendMessageSpy.mockClear();
      window.dispatchEvent(new MessageEvent('message', {
        source: window, origin: ALLOWED_BRIDGE_ORIGIN,
        data: { source: 'touched-page', type: 'touched:fetch-text', requestId: 'txt-blocked', url: 'https://touched.page/api/proxy/image?url=x' },
      }));
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:fetch-text-result', requestId: 'txt-blocked', ok: false, error: 'Invalid or blocked URL' },
        ALLOWED_BRIDGE_ORIGIN,
      );
      expect(sendMessageSpy).not.toHaveBeenCalled();

      postSpy.mockClear();
      sendMessageSpy.mockResolvedValueOnce({ data: { ok: false, error: 'Text fetch timed out' } });
      window.dispatchEvent(new MessageEvent('message', {
        source: window, origin: ALLOWED_BRIDGE_ORIGIN,
        data: { source: 'touched-page', type: 'touched:fetch-text', requestId: 'txt-timeout', url: 'https://2dfan.com/subjects/2' },
      }));
      await vi.waitFor(() =>
        expect(postSpy).toHaveBeenCalledWith(
          { source: 'touched-extension', type: 'touched:fetch-text-result', requestId: 'txt-timeout', ok: false, error: 'Text fetch timed out' },
          ALLOWED_BRIDGE_ORIGIN,
        ),
      );

      postSpy.mockClear();
      sendMessageSpy.mockRejectedValueOnce(new Error('Extension context invalidated'));
      window.dispatchEvent(new MessageEvent('message', {
        source: window, origin: ALLOWED_BRIDGE_ORIGIN,
        data: { source: 'touched-page', type: 'touched:fetch-text', requestId: 'txt-down', url: 'https://2dfan.com/subjects/3' },
      }));
      await vi.waitFor(() =>
        expect(postSpy).toHaveBeenCalledWith(
          { source: 'touched-extension', type: 'touched:fetch-text-result', requestId: 'txt-down', ok: false, error: 'Extension bridge unavailable' },
          ALLOWED_BRIDGE_ORIGIN,
        ),
      );

      postSpy.mockClear();
      sendMessageSpy.mockClear();
      window.dispatchEvent(new MessageEvent('message', { source: window, origin: ALLOWED_BRIDGE_ORIGIN, data: { source: 'touched-page', type: 'touched:fetch-text', requestId: 'txt-no-url' } }));
      window.dispatchEvent(new MessageEvent('message', { source: window, origin: 'https://evil.example', data: { source: 'touched-page', type: 'touched:fetch-text', requestId: 'txt-bad-origin', url: 'https://2dfan.com/subjects/1' } }));
      expect(postSpy).not.toHaveBeenCalled();
      expect(sendMessageSpy).not.toHaveBeenCalled();
    } finally {
      destroy();
    }
  });
});
