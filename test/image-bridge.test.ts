// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import contentEntrypoint from '../src/entrypoints/content';
import {
  ALLOWED_BRIDGE_ORIGIN,
  ALLOWED_BRIDGE_ORIGINS,
  fetchLocalImageDataUrl,
  installPageImageBridge,
  isAllowedBridgeCdnHost,
  isAllowedBridgeOrigin,
  isAllowedBridgeSender,
  isSafeRemoteImageUrl,
  MAX_IMAGE_BYTES,
  sniffRasterImageMime,
} from '../src/image-bridge';
import { generateManifest } from '../src/manifest';
import { installBackground, type ExtensionBrowser, type MessageSender } from '../src/runtime';
import type { StorageAdapter } from '../src/storage';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const WEBP_BYTES = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x12, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
const GIF89_BYTES = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00]);
const GIF87_BYTES = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x37, 0x61, 0x01, 0x00]);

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
    tabs: {
      query: vi.fn(async () => []),
      sendMessage: vi.fn(async () => ({})),
    },
  };
  const send = (message: unknown, sender: MessageSender) =>
    new Promise<Record<string, unknown>>(resolve => {
      listener!(message, sender, res => resolve(res as Record<string, unknown>));
    });
  return { adapter, api, send };
}

afterEach(() => {
  vi.restoreAllMocks();
  (window as unknown as { happyDOM?: { setURL(url: string): void } }).happyDOM?.setURL('about:blank');
});

describe('origin and sender validation', () => {
  it('allows exact https://touched.page and https://dev.touched.page origins and rejects other subdomains, localhost, http, and invalid URLs', () => {
    expect(ALLOWED_BRIDGE_ORIGINS).toEqual(['https://touched.page', 'https://dev.touched.page']);
    for (const ok of [
      'https://touched.page',
      'https://touched.page/@lin/poster',
      'https://touched.page:443/@lin/poster',
      'https://dev.touched.page',
      'https://dev.touched.page/@lin/poster',
      'https://dev.touched.page:443/@lin/poster',
    ]) {
      expect(isAllowedBridgeOrigin(ok), `Expected ${ok} to be allowed`).toBe(true);
    }

    for (const bad of [
      undefined, '', 'null',
      'https://staging.touched.page/@lin/poster', 'https://evil.touched.page/@lin/poster', 'https://sub.touched.page',
      'https://a.dev.touched.page/@lin/poster', 'http://touched.page/@lin/poster', 'http://dev.touched.page/@lin/poster',
      'http://localhost:4200/@lin/poster', 'https://localhost:4200/@lin/poster', 'http://127.0.0.1:4200/@lin/poster',
      'https://touched.page:8443/@lin/poster', 'https://dev.touched.page:8443/@lin/poster',
      'https://user:pass@touched.page/@lin/poster', 'https://user:pass@dev.touched.page/@lin/poster',
      'https://evil.example/@lin/poster', 'https://touched.page.evil.example', 'https://dev.touched.page.evil.example',
      'file:///etc/passwd', 'chrome-extension://abcdef/popup.html',
    ]) {
      expect(isAllowedBridgeOrigin(bad), `Expected ${String(bad)} to be rejected`).toBe(false);
    }
  });

  it('requires top-level frameId === 0 plus matching frame URL, origin, and tab URL', () => {
    expect(isAllowedBridgeSender({ url: 'https://touched.page/@lin/poster', origin: 'https://touched.page', frameId: 0, tab: { id: 1, url: 'https://touched.page/@lin/poster' } })).toBe(true);
    expect(isAllowedBridgeSender({ url: 'https://touched.page/@lin/poster', frameId: 0, tab: { id: 1, url: 'https://touched.page/other' } })).toBe(true);
    expect(isAllowedBridgeSender({ url: 'https://dev.touched.page/@lin/poster', origin: 'https://dev.touched.page', frameId: 0, tab: { id: 2, url: 'https://dev.touched.page/@lin/poster' } })).toBe(true);

    for (const bad of [
      undefined,
      { url: 'https://touched.page/@lin/poster', origin: 'https://touched.page', frameId: 1, tab: { id: 1, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://touched.page/@lin/poster', origin: 'https://touched.page', tab: { id: 1, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://evil.example/iframe', origin: 'https://evil.example', frameId: 0, tab: { id: 1, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://touched.page/@lin/poster', origin: 'https://evil.example', frameId: 0, tab: { id: 1, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://touched.page/@lin/poster', origin: 'null', frameId: 0, tab: { id: 1, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://touched.page/@lin/poster', origin: 'https://touched.page', frameId: 0, tab: { id: 1, url: 'https://evil.example' } },
      { url: 'https://dev.touched.page/@lin/poster', origin: 'https://dev.touched.page', frameId: 0, tab: { id: 1, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://staging.touched.page/@lin/poster', origin: 'https://staging.touched.page', frameId: 0, tab: { id: 1, url: 'https://staging.touched.page/@lin/poster' } },
      { url: 'https://evil.touched.page/@lin/poster', origin: 'https://evil.touched.page', frameId: 0, tab: { id: 1, url: 'https://evil.touched.page/@lin/poster' } },
      { url: 'http://dev.touched.page/@lin/poster', origin: 'http://dev.touched.page', frameId: 0, tab: { id: 1, url: 'http://dev.touched.page/@lin/poster' } },
    ] satisfies (MessageSender | undefined)[]) {
      expect(isAllowedBridgeSender(bad)).toBe(false);
    }
  });
});

describe('image URL policy, curated CDN gate, MIME checks, and local fetch', () => {
  it('allows only curated cover CDN HTTPS hostnames on standard port and blocks IP literals, capture sites, and tricks', async () => {
    for (const allowed of [
      'https://t.vndb.org/cv/12.jpg',
      'https://t.vndb.org:443/cv/12.jpg',
      'https://pics.dmm.co.jp/mono/game/abc.jpg',
      'https://img.dlsite.jp/modpub/images2/work/RJ123.jpg',
      'https://img.dlsite.com/a.webp',
      'https://www.getchu.com/brandnew/123/c123package.jpg',
      'https://img.2dfan.com/uploads/cover.jpg',
      'https://img.2dfan.org/uploads/cover.png',
    ]) {
      expect(isSafeRemoteImageUrl(allowed), `Expected curated CDN allowed: ${allowed}`).toBe(true);
    }
    expect(isAllowedBridgeCdnHost('t.vndb.org')).toBe(true);
    expect(isAllowedBridgeCdnHost('vndb.org')).toBe(false);

    const fetcher = vi.fn();
    const blockedUrls = [
      'http://t.vndb.org/cv/12.jpg', 'https://t.vndb.org:8443/cv/12.jpg', 'https://t.vndb.org:444/cv/12.jpg',
      'https://t.vndb.org./cv/12.jpg', 'file:///etc/passwd', 'data:image/png;base64,iVBORw0KGgo=',
      'javascript:alert(1)', 'https://user:pass@t.vndb.org/cv/12.jpg', `https://t.vndb.org/${'a'.repeat(2040)}.jpg`,
      'https://localhost/a.png', 'https://intranet/a.png', 'https://sub.localhost/a.png',
      'https://printer.local/a.png', 'https://metadata.internal/a.png', 'https://8.8.8.8/a.png',
      'https://1.1.1.1/a.png', 'https://[2001:4860:4860::8888]/a.png', 'https://127.0.0.1/a.png',
      'https://10.0.0.1/a.png', 'https://192.168.1.1/a.png', 'https://169.254.169.254/latest',
      'https://172.16.0.1/a.png', 'https://100.64.0.1/a.png', 'https://[::1]/a.png',
      'https://[::ffff:127.0.0.1]/a.png', 'https://0x7f000001/a.png', 'https://2130706433/a.png',
      'https://0177.0.0.1/a.png', 'https://0x08080808/a.png', 'https://vndb.org/cv/12.jpg',
      'https://bgm.tv/pic/12.jpg', 'https://myanimelist.net/images/12.jpg',
      'https://rebind-attacker.example/cover.png', 'https://touched.page/cover.png',
      'https://touched.page/api/proxy/image?url=https%3A%2F%2Ft.vndb.org%2Fa.jpg',
      'https://touched.page/api/image-proxy?url=https%3A%2F%2Ft.vndb.org%2Fa.jpg',
      'https://touched.page/api%2Fproxy%2Fimage?url=https%3A%2F%2Ft.vndb.org%2Fa.jpg',
      'https://touched.page/api/%2570%2572%256f%2578%2579/image?url=x',
      'https://touched.page/foo/%2e%2e/api/proxy/image?url=x',
      'https://touched.page/api\\proxy\\image?url=x', 'https://other.example/api/proxy/image?url=x',
    ];
    for (const url of blockedUrls) {
      expect(isSafeRemoteImageUrl(url), `URL should be blocked: ${url}`).toBe(false);
      const res = await fetchLocalImageDataUrl(url, fetcher as typeof fetch);
      expect(res.ok).toBe(false);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rejects redirects (redirect: error), oversized payloads, SVG/HTML/JSON, and disguised MIME payloads', async () => {
    const redirectFetcher = vi.fn(async () => {
      throw new TypeError('Redirect blocked');
    });
    const redirRes = await fetchLocalImageDataUrl('https://t.vndb.org/cv/redirect.jpg', redirectFetcher as typeof fetch);
    expect(redirRes.ok).toBe(false);
    expect(redirectFetcher).toHaveBeenCalledWith(
      'https://t.vndb.org/cv/redirect.jpg',
      expect.objectContaining({ redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' }),
    );

    const status302Res = await fetchLocalImageDataUrl(
      'https://t.vndb.org/cv/302.jpg',
      vi.fn(async () => new Response(null, { status: 302 })) as typeof fetch,
    );
    expect(status302Res.ok).toBe(false);

    const opaqueRes = await fetchLocalImageDataUrl(
      'https://t.vndb.org/cv/opaque.jpg',
      vi.fn(async () => ({ type: 'opaqueredirect', status: 0, ok: false, headers: new Headers(), body: null }) as unknown as Response) as typeof fetch,
    );
    expect(opaqueRes.ok).toBe(false);

    const unsafeResponseUrlRes = await fetchLocalImageDataUrl(
      'https://t.vndb.org/cv/hop.jpg',
      vi.fn(async () => ({
        type: 'basic', status: 200, ok: true, url: 'https://touched.page/api/proxy/image?url=x',
        headers: new Headers(), body: null, arrayBuffer: async () => PNG_BYTES.buffer,
      }) as unknown as Response) as typeof fetch,
    );
    expect(unsafeResponseUrlRes.ok).toBe(false);

    const timeoutRes = await fetchLocalImageDataUrl(
      'https://t.vndb.org/cv/slow.jpg',
      vi.fn(async () => { const err = new Error('timeout'); err.name = 'TimeoutError'; throw err; }) as typeof fetch,
    );
    expect(timeoutRes).toEqual({ ok: false, error: 'Image fetch timed out' });

    const brokenStreamRes = await fetchLocalImageDataUrl(
      'https://t.vndb.org/cv/broken.png',
      vi.fn(async () => ({
        type: 'basic', status: 200, ok: true, url: '', headers: new Headers(),
        body: { getReader: () => ({ read: async () => { throw new Error('ECONNRESET'); }, cancel: async () => {} }) },
      }) as unknown as Response) as typeof fetch,
    );
    expect(brokenStreamRes).toEqual({ ok: false, error: 'Image read failed' });

    const headerOversizeRes = await fetchLocalImageDataUrl(
      'https://t.vndb.org/cv/big-header.png',
      vi.fn(async () => new Response(PNG_BYTES, { status: 200, headers: { 'Content-Length': String(MAX_IMAGE_BYTES + 1) } })) as typeof fetch,
    );
    expect(headerOversizeRes.ok).toBe(false);

    const bodyOversizeRes = await fetchLocalImageDataUrl(
      'https://t.vndb.org/cv/big-body.png',
      vi.fn(async () => {
        const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
        big.set(PNG_BYTES, 0);
        return new Response(big, { status: 200 });
      }) as typeof fetch,
    );
    expect(bodyOversizeRes.ok).toBe(false);

    const encoder = new TextEncoder();
    for (const badBody of [
      new Uint8Array(0),
      encoder.encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      encoder.encode('<!doctype html><html><body>hi</body></html>'),
      encoder.encode('{"error":"not an image"}'),
    ]) {
      expect(sniffRasterImageMime(badBody)).toBeNull();
      const res = await fetchLocalImageDataUrl(
        'https://t.vndb.org/cv/disguised.png',
        vi.fn(async () => new Response(badBody, { status: 200, headers: { 'Content-Type': 'image/png' } })) as typeof fetch,
      );
      expect(res.ok).toBe(false);
    }

    // Explicit non-image/SVG/text Content-Type rejected even with PNG magic bytes, plus MIME mismatch rejection
    for (const [contentType, payload] of [
      ['text/html; charset=utf-8', PNG_BYTES],
      ['text/plain', PNG_BYTES],
      ['image/svg+xml', PNG_BYTES],
      ['application/json', PNG_BYTES],
      ['application/octet-stream', PNG_BYTES],
      ['', PNG_BYTES],
      ['image/png', JPEG_BYTES],
      ['image/jpeg', PNG_BYTES],
      ['image/webp', GIF89_BYTES],
    ] as const) {
      const res = await fetchLocalImageDataUrl(
        'https://t.vndb.org/cv/mismatch.png',
        vi.fn(async () => new Response(payload, { status: 200, headers: { 'Content-Type': contentType } })) as typeof fetch,
      );
      expect(res.ok, `Expected rejection for Content-Type="${contentType}"`).toBe(false);
    }
  });

  it.each([
    ['image/png', 'image/png; charset=binary', PNG_BYTES],
    ['image/jpeg', 'image/jpg', JPEG_BYTES],
    ['image/webp', 'image/webp', WEBP_BYTES],
    ['image/gif', 'image/gif', GIF89_BYTES],
    ['image/gif', null, GIF87_BYTES],
  ])('fetches valid %s (declared %s) with credentials omit + no-referrer + redirect error', async (mime, declared, bytes) => {
    const headers: Record<string, string> = declared ? { 'Content-Type': declared } : {};
    const fetcher = vi.fn(async () => new Response(bytes, { status: 200, headers }));
    const res = await fetchLocalImageDataUrl('https://t.vndb.org/cv/12.img', fetcher as typeof fetch);
    expect(res).toEqual({
      ok: true,
      dataUrl: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,
    });
    expect(fetcher).toHaveBeenCalledWith(
      'https://t.vndb.org/cv/12.img',
      expect.objectContaining({
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
      }),
    );
  });
});

describe('background runtime FETCH_LOCAL_IMAGE and manifest permissions', () => {
  it('serves FETCH_LOCAL_IMAGE for exact https://touched.page top-frame sender without touching apiKey', async () => {
    const { adapter, api, send } = createMockRuntime({ apiKey: 'tp_live_never_touch', serverUrl: 'https://touched.page' });
    const fetcher = vi.fn(async () => new Response(PNG_BYTES, { status: 200 }));
    installBackground(api, fetcher as typeof fetch);

    const trustedSender: MessageSender = {
      url: 'https://touched.page/@lin/poster',
      origin: 'https://touched.page',
      frameId: 0,
      tab: { id: 7, url: 'https://touched.page/@lin/poster' },
    };
    const checkRes = await send({ type: 'CHECK_IMAGE_BRIDGE_ORIGIN' }, trustedSender);
    expect(checkRes).toEqual({ data: { allowed: true } });

    const imgRes = await send({ type: 'FETCH_LOCAL_IMAGE', url: 'https://pics.dmm.co.jp/mono/game/cover.jpg' }, trustedSender);
    expect(imgRes).toEqual({
      data: {
        ok: true,
        dataUrl: `data:image/png;base64,${Buffer.from(PNG_BYTES).toString('base64')}`,
      },
    });
    expect(adapter.get).not.toHaveBeenCalled();

    const proxyAttempt = await send(
      { type: 'FETCH_LOCAL_IMAGE', url: 'https://touched.page/api/proxy/image?url=https://t.vndb.org/a.jpg' },
      trustedSender,
    );
    expect(proxyAttempt).toEqual({ data: { ok: false, error: 'Invalid or blocked image URL' } });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('rejects optional-granted capture hosts and revoked curated CDN hosts via permissions gate without fetching', async () => {
    const { api, send } = createMockRuntime();
    const contains = vi.fn(async ({ origins }: { origins: string[] }) => origins[0] === 'https://myanimelist.net/*');
    api.permissions = { contains, request: vi.fn(async () => false) };
    const fetcher = vi.fn();
    installBackground(api, fetcher as typeof fetch);

    const trustedSender: MessageSender = {
      url: 'https://touched.page/@lin/poster',
      origin: 'https://touched.page',
      frameId: 0,
      tab: { id: 7, url: 'https://touched.page/@lin/poster' },
    };

    // Even when optional capture permission is granted for myanimelist.net, bridge rejects it
    const captureHostRes = await send({ type: 'FETCH_LOCAL_IMAGE', url: 'https://myanimelist.net/images/anime/1.jpg' }, trustedSender);
    expect(captureHostRes).toEqual({ data: { ok: false, error: 'Invalid or blocked image URL' } });
    expect(contains).not.toHaveBeenCalled();

    // Curated CDN revoked/not-granted by browser permission returns failure before fetching
    const ungrantedCdnRes = await send({ type: 'FETCH_LOCAL_IMAGE', url: 'https://t.vndb.org/cv/12.jpg' }, trustedSender);
    expect(ungrantedCdnRes).toEqual({ data: { ok: false, error: 'Host permission not granted for image CDN' } });
    expect(contains).toHaveBeenCalledWith({ origins: ['https://t.vndb.org/*'] });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rejects untrusted, iframe, subdomain, and mismatched senders without calling fetch', async () => {
    const { api, send } = createMockRuntime({ apiKey: 'tp_live_secret' });
    const fetcher = vi.fn();
    installBackground(api, fetcher as typeof fetch);

    const badSenders: MessageSender[] = [
      { url: 'https://evil.example/x', origin: 'https://evil.example', frameId: 0, tab: { id: 1, url: 'https://evil.example/x' } },
      { url: 'https://staging.touched.page/@lin/poster', origin: 'https://staging.touched.page', frameId: 0, tab: { id: 2, url: 'https://staging.touched.page/@lin/poster' } },
      { url: 'http://localhost:4200/@lin/poster', origin: 'http://localhost:4200', frameId: 0, tab: { id: 3, url: 'http://localhost:4200/@lin/poster' } },
      { url: 'https://touched.page/@lin/poster', origin: 'https://touched.page', frameId: 1, tab: { id: 4, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://evil.example/frame', origin: 'https://evil.example', frameId: 0, tab: { id: 5, url: 'https://touched.page/@lin/poster' } },
      { url: 'https://touched.page/@lin/poster', origin: 'https://touched.page', tab: { id: 6, url: 'https://touched.page/@lin/poster' } },
    ];
    for (const sender of badSenders) {
      const checkRes = await send({ type: 'CHECK_IMAGE_BRIDGE_ORIGIN' }, sender);
      expect(checkRes).toEqual({ data: { allowed: false } });
      const fetchRes = await send({ type: 'FETCH_LOCAL_IMAGE', url: 'https://t.vndb.org/cv/12.jpg' }, sender);
      expect(fetchRes).toEqual({ error: '请求未完成，请检查扩展设置与网络。' });
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('includes curated cover CDN hosts in manifest without broad mandatory permissions', () => {
    const m = generateManifest('chrome');
    expect(m.host_permissions[0]).toBe('https://touched.page/*');
    expect(m.host_permissions).toContain('https://dev.touched.page/*');
    expect(m.host_permissions).not.toContain('https://*.touched.page/*');
    expect(m.host_permissions).not.toContain('http://dev.touched.page/*');
    expect(m.optional_host_permissions).toContain('https://*/*');
    for (const host of [
      'https://t.vndb.org/*',
      'https://pics.dmm.co.jp/*',
      'https://img.dlsite.jp/*',
      'https://*.dlsite.com/*',
      'https://*.getchu.com/*',
      'https://*.2dfan.com/*',
      'https://*.2dfan.org/*',
    ]) {
      expect(m.host_permissions).toContain(host);
    }
    expect(m.host_permissions).not.toContain('https://*/*');
    expect(m.host_permissions).not.toContain('<all_urls>');
  });
});

describe('content script window.postMessage image bridge', () => {
  it('posts bridge-ready, answers ping and fetch-image strictly to https://touched.page without mutating window', async () => {
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL('https://touched.page/@lin/poster');
    const beforeKeys = Object.keys(window);
    const beforeHtml = document.documentElement.outerHTML;
    const postSpy = vi.spyOn(window, 'postMessage');
    const sendMessage = vi.fn(async (msg: unknown) => {
      if ((msg as { type?: string }).type === 'FETCH_LOCAL_IMAGE') {
        return { data: { ok: true, dataUrl: 'data:image/png;base64,iVBOR' } };
      }
      return {};
    });

    const destroy = installPageImageBridge({ runtime: { sendMessage } }, window);
    try {
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:bridge-ready', version: 1 },
        ALLOWED_BRIDGE_ORIGIN,
      );
      postSpy.mockClear();

      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        origin: ALLOWED_BRIDGE_ORIGIN,
        data: { source: 'touched-page', type: 'touched:bridge-ping', requestId: 'ping-1' },
      }));
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:bridge-pong', requestId: 'ping-1', version: 1 },
        ALLOWED_BRIDGE_ORIGIN,
      );
      postSpy.mockClear();

      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        origin: ALLOWED_BRIDGE_ORIGIN,
        data: { source: 'touched-page', type: 'touched:fetch-image', requestId: 'img-1', url: 'https://t.vndb.org/cv/12.jpg' },
      }));
      await vi.waitFor(() =>
        expect(postSpy).toHaveBeenCalledWith(
          { source: 'touched-extension', type: 'touched:fetch-image-result', requestId: 'img-1', ok: true, dataUrl: 'data:image/png;base64,iVBOR' },
          ALLOWED_BRIDGE_ORIGIN,
        ),
      );
      expect(sendMessage).toHaveBeenCalledWith({ type: 'FETCH_LOCAL_IMAGE', url: 'https://t.vndb.org/cv/12.jpg' });
      expect(postSpy.mock.calls.every(call => String(call[1]) === ALLOWED_BRIDGE_ORIGIN)).toBe(true);

      // Unsafe proxy URL rejected locally without calling sendMessage
      postSpy.mockClear();
      sendMessage.mockClear();
      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        origin: ALLOWED_BRIDGE_ORIGIN,
        data: { source: 'touched-page', type: 'touched:fetch-image', requestId: 'img-proxy', url: 'https://touched.page/api/proxy/image?url=x' },
      }));
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:fetch-image-result', requestId: 'img-proxy', ok: false, error: 'Invalid or blocked image URL' },
        ALLOWED_BRIDGE_ORIGIN,
      );
      expect(sendMessage).not.toHaveBeenCalled();

      // Ignores wrong event.origin, wrong event.source, and malformed payloads
      postSpy.mockClear();
      for (const badEvent of [
        new MessageEvent('message', { source: window, origin: 'https://evil.example', data: { source: 'touched-page', type: 'touched:bridge-ping', requestId: 'x1' } }),
        new MessageEvent('message', { origin: ALLOWED_BRIDGE_ORIGIN, data: { source: 'touched-page', type: 'touched:bridge-ping', requestId: 'x2' } }),
        new MessageEvent('message', { source: window, origin: ALLOWED_BRIDGE_ORIGIN, data: { source: 'other', type: 'touched:bridge-ping', requestId: 'x3' } }),
        new MessageEvent('message', { source: window, origin: ALLOWED_BRIDGE_ORIGIN, data: { source: 'touched-page', type: 'touched:bridge-ping', requestId: '' } }),
        new MessageEvent('message', { source: window, origin: ALLOWED_BRIDGE_ORIGIN, data: { source: 'touched-page', type: 'touched:fetch-image', requestId: 'x4' } }),
      ]) {
        window.dispatchEvent(badEvent);
      }
      expect(postSpy).not.toHaveBeenCalled();
      expect(sendMessage).not.toHaveBeenCalled();
      expect(Object.keys(window)).toEqual(beforeKeys);
      expect(document.documentElement.outerHTML).toBe(beforeHtml);
    } finally {
      destroy();
    }
  });

  it('refuses to activate in iframes or on untrusted/subdomain/localhost origins, and wires cleanly via content.ts', () => {
    const postSpy = vi.spyOn(window, 'postMessage');
    const sendMessage = vi.fn(async () => ({}));

    for (const url of ['https://evil.example/', 'https://staging.touched.page/@lin/poster', 'https://evil.touched.page/@lin/poster', 'http://dev.touched.page/@lin/poster', 'http://localhost:4200/@lin/poster']) {
      (window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL(url);
      const destroy = installPageImageBridge({ runtime: { sendMessage } }, window);
      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        origin: new URL(url).origin,
        data: { source: 'touched-page', type: 'touched:bridge-ping', requestId: 'nope' },
      }));
      destroy();
    }
    expect(postSpy).not.toHaveBeenCalled();
    expect(sendMessage).not.toHaveBeenCalled();

    // Exact https://dev.touched.page activates bridge scoped strictly to https://dev.touched.page
    (window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL('https://dev.touched.page/@lin/poster');
    const devDestroy = installPageImageBridge({ runtime: { sendMessage } }, window);
    try {
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:bridge-ready', version: 1 },
        'https://dev.touched.page',
      );
      postSpy.mockClear();
      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        origin: 'https://touched.page',
        data: { source: 'touched-page', type: 'touched:bridge-ping', requestId: 'cross-origin-ignored' },
      }));
      expect(postSpy).not.toHaveBeenCalled();
      window.dispatchEvent(new MessageEvent('message', {
        source: window,
        origin: 'https://dev.touched.page',
        data: { source: 'touched-page', type: 'touched:bridge-ping', requestId: 'dev-ping-1' },
      }));
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:bridge-pong', requestId: 'dev-ping-1', version: 1 },
        'https://dev.touched.page',
      );
    } finally {
      devDestroy();
      postSpy.mockClear();
    }

    // Non-top frame check
    (window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL('https://touched.page/@lin/poster');
    const fakeIframeWindow = { ...window, top: {}, self: window, location: window.location } as unknown as Window;
    const iframeDestroy = installPageImageBridge({ runtime: { sendMessage } }, fakeIframeWindow);
    iframeDestroy();
    expect(postSpy).not.toHaveBeenCalled();

    // Content entrypoint wires runtime listener + bridge cleanly
    const prevChrome = (globalThis as Record<string, unknown>).chrome;
    const addListener = vi.fn();
    (globalThis as Record<string, unknown>).chrome = {
      runtime: { sendMessage, onMessage: { addListener }, getURL: () => 'chrome-extension://test/' },
      storage: { local: { get: vi.fn(), set: vi.fn() } },
      tabs: { query: vi.fn(), sendMessage: vi.fn() },
    };
    try {
      contentEntrypoint.main();
      expect(addListener).toHaveBeenCalledOnce();
      expect(postSpy).toHaveBeenCalledWith(
        { source: 'touched-extension', type: 'touched:bridge-ready', version: 1 },
        ALLOWED_BRIDGE_ORIGIN,
      );
    } finally {
      if (prevChrome === undefined) delete (globalThis as Record<string, unknown>).chrome;
      else (globalThis as Record<string, unknown>).chrome = prevChrome;
    }
  });
});
