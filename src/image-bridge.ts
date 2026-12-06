import { CURATED_BRIDGE_CDN_HOST_PERMISSIONS } from './manifest';
import {
  decodePathCompletely,
  isSafePublicTextUrl,
  isValidDottedDomainHost,
  type FetchLocalTextResult,
} from './text-bridge';

export const ALLOWED_BRIDGE_ORIGIN = 'https://touched.page';
export const ALLOWED_BRIDGE_ORIGINS = [
  'https://touched.page',
  'https://dev.touched.page',
] as const;
const ALLOWED_BRIDGE_ORIGIN_SET = new Set<string>(ALLOWED_BRIDGE_ORIGINS);
export const BRIDGE_VERSION = 1;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_URL_LENGTH = 2048;
export const IMAGE_FETCH_TIMEOUT_MS = 10_000;

const ALLOWED_RASTER_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const CURATED_CDN_PATTERNS = CURATED_BRIDGE_CDN_HOST_PERMISSIONS
  .map(p => /^https:\/\/([^/]+)\/\*$/.exec(p)?.[1]?.toLowerCase() ?? '')
  .filter(Boolean);

export type FetchLocalImageResult = { ok: true; dataUrl: string } | { ok: false; error: string };
export interface BridgeSenderLike { url?: string; origin?: string; frameId?: number; tab?: { id?: number; url?: string }; }
export interface BridgeRuntimeLike { runtime: { sendMessage(message: unknown): Promise<unknown> }; }

/** Strict exact trusted origins only: rejects arbitrary subdomains, localhost, http, non-default ports, and credentials. */
export function isAllowedBridgeOrigin(pageUrl: string | undefined): boolean {
  if (typeof pageUrl !== 'string' || !pageUrl.trim()) return false;
  try {
    const parsed = new URL(pageUrl.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.port === '' &&
      ALLOWED_BRIDGE_ORIGIN_SET.has(parsed.origin) &&
      !parsed.username &&
      !parsed.password
    );
  } catch (error) { void error; return false; }
}

/** Requires top-level frame (frameId === 0) plus matching frame URL, origin, and tab URL. */
export function isAllowedBridgeSender(sender: BridgeSenderLike | undefined): boolean {
  if (!sender || sender.frameId !== 0) return false;
  if (!isAllowedBridgeOrigin(sender.url) || !isAllowedBridgeOrigin(sender.tab?.url)) return false;
  try {
    const frameOrigin = new URL(sender.url!).origin;
    if (frameOrigin !== new URL(sender.tab!.url!).origin) return false;
    return sender.origin === undefined || (isAllowedBridgeOrigin(sender.origin) && sender.origin === frameOrigin);
  } catch (error) { void error; return false; }
}

export function isAllowedBridgeCdnHost(hostname: string): boolean {
  if (!isValidDottedDomainHost(hostname)) return false;
  const host = hostname.trim().toLowerCase();
  return CURATED_CDN_PATTERNS.some(p => (p.startsWith('*.') ? host === p.slice(2) || host.endsWith(p.slice(1)) : host === p));
}

function isBlockedProxyTarget(hostname: string, pathname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, '');
  const normPath = decodePathCompletely(pathname).toLowerCase();
  if (/^\/api\/(?:proxy(?:\/image)?|image-proxy)(?:[\/;?]|$)/.test(normPath)) return true;
  if (host === 'touched.page' || host.endsWith('.touched.page')) {
    return /^\/api(?:[\/;?]|$)/.test(normPath) || /^\/(?:proxy(?:\/image)?|image-proxy)(?:[\/;?]|$)/.test(normPath);
  }
  return false;
}

export function isSafeRemoteImageUrl(rawUrl: string | undefined): boolean {
  if (typeof rawUrl !== 'string' || rawUrl.length > MAX_IMAGE_URL_LENGTH) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_URL_LENGTH) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.port !== '' || parsed.username || parsed.password || parsed.href.length > MAX_IMAGE_URL_LENGTH) return false;
    const rawAuth = /^https:\/\/([^/?#\\]+)/i.exec(trimmed)?.[1];
    const rawHost = rawAuth && !rawAuth.startsWith('[') ? rawAuth.split(':')[0] : rawAuth;
    if (!isValidDottedDomainHost(parsed.hostname, rawHost)) return false;
    return isAllowedBridgeCdnHost(parsed.hostname) && !isBlockedProxyTarget(parsed.hostname, parsed.pathname);
  } catch (error) { void error; return false; }
}

export function sniffRasterImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) return 'image/gif';
  return null;
}

function parseDeclaredImageMime(contentType: string | null): string | null | 'invalid' {
  if (contentType === null) return null;
  const media = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  const normalized = media === 'image/jpg' ? 'image/jpeg' : media;
  return ALLOWED_RASTER_MIMES.has(normalized) ? normalized : 'invalid';
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x2000) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + 0x2000, bytes.length)));
  }
  return btoa(binary);
}

async function readBytesWithLimit(response: Response): Promise<Uint8Array | null> {
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.byteLength) continue;
      total += value.byteLength;
      if (total > MAX_IMAGE_BYTES) { await reader.cancel().catch((err) => { void err; }); return null; }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    for (let offset = 0, i = 0; i < chunks.length; offset += chunks[i].byteLength, i++) merged.set(chunks[i], offset);
    return merged;
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  return bytes.byteLength > MAX_IMAGE_BYTES ? null : bytes;
}

export async function fetchLocalImageDataUrl(url: string, fetcher: typeof fetch = fetch): Promise<FetchLocalImageResult> {
  if (!isSafeRemoteImageUrl(url)) return { ok: false, error: 'Invalid or blocked image URL' };
  const target = new URL(url.trim()).href;
  const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS) : undefined;
  let response: Response;
  try {
    response = await fetcher(target, { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', ...(signal ? { signal } : {}) });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    return { ok: false, error: name === 'TimeoutError' || name === 'AbortError' ? 'Image fetch timed out' : 'Image fetch failed or blocked redirect' };
  }
  const cancelFail = async (msg: string): Promise<FetchLocalImageResult> => {
    await response.body?.cancel?.().catch((err) => { void err; });
    return { ok: false, error: msg };
  };
  if (response.type === 'opaqueredirect' || response.status < 200 || response.status >= 300 || !response.ok) {
    return cancelFail(`Image request failed (${response.status || 'redirect'})`);
  }
  if (response.url && !isSafeRemoteImageUrl(response.url)) return cancelFail('Blocked unsafe response URL');
  const declaredMime = parseDeclaredImageMime(response.headers.get('content-type'));
  if (declaredMime === 'invalid') return cancelFail('Unsupported or non-image Content-Type');
  const declared = Number(response.headers.get('content-length')?.trim());
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) return cancelFail('Image exceeds 10 MB limit');
  let bytes: Uint8Array | null;
  try { bytes = await readBytesWithLimit(response); } catch (error) { void error; return { ok: false, error: 'Image read failed' }; }
  if (!bytes) return { ok: false, error: 'Image exceeds 10 MB limit' };
  const mime = sniffRasterImageMime(bytes);
  if (!mime) return { ok: false, error: 'Unsupported or invalid image payload' };
  if (declaredMime && declaredMime !== mime) return { ok: false, error: 'Image MIME type mismatch' };
  return { ok: true, dataUrl: `data:${mime};base64,${uint8ArrayToBase64(bytes)}` };
}

export function installPageImageBridge(api: BridgeRuntimeLike, win: Window = window): () => void {
  if (typeof win === 'undefined' || win.top !== win || win.self !== win) return () => {};
  const pageOrigin = win.location?.origin;
  if (!isAllowedBridgeOrigin(win.location?.href) || !pageOrigin || !ALLOWED_BRIDGE_ORIGIN_SET.has(pageOrigin)) return () => {};
  const post = (payload: Record<string, unknown>) => win.postMessage({ source: 'touched-extension', ...payload }, pageOrigin);
  post({ type: 'touched:bridge-ready', version: BRIDGE_VERSION });

  const onMessage = (event: MessageEvent) => {
    if (win.top !== win || win.self !== win || event.source !== win) return;
    if (event.origin !== pageOrigin || win.location.origin !== pageOrigin || !isAllowedBridgeOrigin(win.location.href)) return;
    const msg = event.data as Record<string, unknown> | null | undefined;
    if (!msg || typeof msg !== 'object' || msg.source !== 'touched-page') return;
    const requestId = msg.requestId;
    if (typeof requestId !== 'string' || !requestId || requestId.length > 128) return;
    if (msg.type === 'touched:bridge-ping') return void post({ type: 'touched:bridge-pong', requestId, version: BRIDGE_VERSION });
    if (msg.type === 'touched:fetch-text') {
      if (typeof msg.url !== 'string') return;
      if (!isSafePublicTextUrl(msg.url)) {
        return void post({ type: 'touched:fetch-text-result', requestId, ok: false, error: 'Invalid or blocked URL' });
      }
      const forward: Record<string, unknown> = { type: 'FETCH_LOCAL_TEXT', url: msg.url };
      if (typeof msg.accept === 'string') forward.accept = msg.accept;
      if (typeof msg.timeoutMs === 'number' && Number.isFinite(msg.timeoutMs)) forward.timeoutMs = msg.timeoutMs;
      void api.runtime.sendMessage(forward).then(
        res => {
          const envelope = res as { data?: FetchLocalTextResult; error?: string } | undefined;
          const payload = envelope?.data;
          if (
            payload &&
            typeof payload === 'object' &&
            payload.ok === true &&
            typeof payload.status === 'number' &&
            typeof payload.finalUrl === 'string' &&
            typeof payload.contentType === 'string' &&
            typeof payload.body === 'string'
          ) {
            post({
              type: 'touched:fetch-text-result',
              requestId,
              ok: true,
              status: payload.status,
              finalUrl: payload.finalUrl,
              contentType: payload.contentType,
              body: payload.body,
            });
          } else {
            const error =
              (payload && !payload.ok && typeof payload.error === 'string' && payload.error) ||
              envelope?.error ||
              'Text fetch failed';
            post({ type: 'touched:fetch-text-result', requestId, ok: false, error });
          }
        },
        error => {
          void error;
          post({ type: 'touched:fetch-text-result', requestId, ok: false, error: 'Extension bridge unavailable' });
        },
      );
      return;
    }
    if (msg.type !== 'touched:fetch-image' || typeof msg.url !== 'string') return;
    if (!isSafeRemoteImageUrl(msg.url)) return void post({ type: 'touched:fetch-image-result', requestId, ok: false, error: 'Invalid or blocked image URL' });
    void api.runtime.sendMessage({ type: 'FETCH_LOCAL_IMAGE', url: msg.url }).then(
      res => {
        const envelope = res as { data?: FetchLocalImageResult; error?: string } | undefined;
        const payload = envelope?.data;
        if (payload && typeof payload === 'object' && payload.ok === true && typeof payload.dataUrl === 'string') {
          post({ type: 'touched:fetch-image-result', requestId, ok: true, dataUrl: payload.dataUrl });
        } else {
          const error = (payload && !payload.ok && typeof payload.error === 'string' && payload.error) || envelope?.error || 'Image fetch failed';
          post({ type: 'touched:fetch-image-result', requestId, ok: false, error });
        }
      },
      error => { void error; post({ type: 'touched:fetch-image-result', requestId, ok: false, error: 'Extension bridge unavailable' }); },
    );
  };
  win.addEventListener('message', onMessage);
  return () => win.removeEventListener('message', onMessage);
}
