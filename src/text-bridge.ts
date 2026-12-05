export const MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const MAX_TEXT_URL_LENGTH = 2048;
export const TEXT_FETCH_TIMEOUT_MS = 10_000;

const DEFAULT_TEXT_ACCEPT =
  'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.9,*/*;q=0.5';

const BLOCKED_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'touched.page',
]);

const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.localdomain',
  '.home.arpa',
  '.arpa',
  '.lan',
  '.home',
  '.touched.page',
] as const;

const ALLOWED_APPLICATION_TEXT_TYPES = new Set([
  'application/json',
  'application/xml',
  'application/rss+xml',
  'application/atom+xml',
  'application/xhtml+xml',
]);

const CHARSET_ALIASES: Record<string, string> = {
  gb2312: 'gb18030',
  gbk: 'gb18030',
  cp936: 'gb18030',
  'x-gbk': 'gb18030',
  csgb2312: 'gb18030',
  gb18030: 'gb18030',
  shift_jis: 'shift_jis',
  'shift-jis': 'shift_jis',
  sjis: 'shift_jis',
  'x-sjis': 'shift_jis',
  'windows-31j': 'shift_jis',
  ms_kanji: 'shift_jis',
  'euc-jp': 'euc-jp',
  euc_jp: 'euc-jp',
  'x-euc-jp': 'euc-jp',
  big5: 'big5',
  'big5-hkscs': 'big5',
  csbig5: 'big5',
  utf8: 'utf-8',
  'utf-8': 'utf-8',
  'iso-8859-1': 'windows-1252',
  latin1: 'windows-1252',
};

export interface FetchLocalTextOptions {
  accept?: string;
  timeoutMs?: number;
}

export type FetchLocalTextResult =
  | { ok: true; status: number; finalUrl: string; contentType: string; body: string }
  | { ok: false; error: string };

export function isValidDottedDomainHost(hostname: string, rawHost?: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('.')) return false;
  if (host.startsWith('[') || host.includes(':') || (rawHost && rawHost.trim().toLowerCase() !== host)) return false;
  const labels = host.split('.');
  if (labels.some(label => !label || !/^[a-z0-9-]+$/.test(label)) || /^\d+$/.test(labels[labels.length - 1])) return false;
  return !/^(?:0x[0-9a-f]+|\d+)(?:\.(?:0x[0-9a-f]+|\d+)){0,3}$/i.test(host);
}

export function decodePathCompletely(rawPath: string): string {
  let cur = rawPath;
  for (let i = 0; i < 4; i++) {
    let next: string;
    try {
      next = decodeURIComponent(cur);
    } catch (error) {
      void error;
      next = cur.replace(/%([0-9a-fA-F]{2})/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
    }
    if (next === cur) break;
    cur = next;
  }
  const segments: string[] = [];
  for (const part of cur.replace(/\\/g, '/').split('/')) {
    if (part === '..') segments.pop();
    else if (part && part !== '.') segments.push(part);
  }
  return `/${segments.join('/')}`;
}

function isBlockedTextHostOrProxy(hostname: string, pathname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (BLOCKED_HOSTS.has(host) || BLOCKED_HOST_SUFFIXES.some(suffix => host.endsWith(suffix))) return true;
  const normPath = decodePathCompletely(pathname).toLowerCase();
  return /(?:^|\/)api\/(?:proxy|image-proxy)(?:[\/;?]|$)/.test(normPath);
}

export function isSafePublicTextUrl(rawUrl: string | undefined): boolean {
  if (typeof rawUrl !== 'string' || /[\u0000-\u001f\u007f]/u.test(rawUrl)) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_TEXT_URL_LENGTH || /\s/u.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.port !== '' || parsed.username || parsed.password) return false;
    if (parsed.href.length > MAX_TEXT_URL_LENGTH) return false;
    const rawAuth = /^https:\/\/([^/?#\\]+)/i.exec(trimmed)?.[1];
    const rawHost = rawAuth && !rawAuth.startsWith('[') ? rawAuth.split(':')[0] : rawAuth;
    if (!isValidDottedDomainHost(parsed.hostname, rawHost)) return false;
    return !isBlockedTextHostOrProxy(parsed.hostname, parsed.pathname);
  } catch (error) {
    void error;
    return false;
  }
}

export function isAllowedTextContentType(contentType: string | null): boolean {
  if (typeof contentType !== 'string' || !contentType.trim()) return false;
  const essence = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!essence || /\s/.test(essence) || !essence.includes('/')) return false;
  if (essence.startsWith('text/')) return true;
  if (ALLOWED_APPLICATION_TEXT_TYPES.has(essence)) return true;
  return essence.startsWith('application/') && (essence.endsWith('+json') || essence.endsWith('+xml'));
}

function sanitizeAcceptHeader(rawAccept?: string): string {
  if (typeof rawAccept !== 'string') return DEFAULT_TEXT_ACCEPT;
  const trimmed = rawAccept.trim();
  if (!trimmed || trimmed.length > 160 || !/^[\x20-\x7e]+$/.test(trimmed)) {
    return DEFAULT_TEXT_ACCEPT;
  }
  return trimmed;
}

function clampTimeoutMs(rawTimeout?: number): number {
  if (typeof rawTimeout !== 'number' || !Number.isFinite(rawTimeout)) {
    return TEXT_FETCH_TIMEOUT_MS;
  }
  return Math.min(TEXT_FETCH_TIMEOUT_MS, Math.max(1000, Math.round(rawTimeout)));
}

function normalizeCharset(raw?: string): string {
  const clean = (raw ?? '').trim().toLowerCase().replace(/^["']|["']$/g, '');
  return CHARSET_ALIASES[clean] ?? (clean || 'utf-8');
}

function decodeTextBytes(bytes: Uint8Array, contentType: string): string {
  const headerCharset = /(?:^|;)\s*charset\s*=\s*["']?([a-z0-9._-]+)["']?/i.exec(contentType)?.[1];
  let detectedCharset = headerCharset;
  if (!detectedCharset) {
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      detectedCharset = 'utf-8';
    } else {
      const head = new TextDecoder('latin1', { fatal: false }).decode(bytes.subarray(0, 4096));
      detectedCharset =
        /<meta\b[^>]*\bcharset\s*=\s*["']?\s*([a-z0-9._-]+)/i.exec(head)?.[1] ||
        /<meta\b[^>]*\bcontent\s*=\s*["'][^"']*\bcharset\s*=\s*([a-z0-9._-]+)/i.exec(head)?.[1] ||
        /^\s*<\?xml\b[^>]*\bencoding\s*=\s*["']([a-z0-9._-]+)["']/i.exec(head)?.[1];
    }
  }
  const charset = normalizeCharset(detectedCharset);
  try {
    return new TextDecoder(charset, { fatal: false }).decode(bytes);
  } catch (error) {
    void error;
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

async function readTextBytesWithLimit(response: Response): Promise<Uint8Array | null> {
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value?.byteLength) continue;
        total += value.byteLength;
        if (total > MAX_TEXT_BYTES) {
          await reader.cancel().catch(err => {
            void err;
          });
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock?.();
    }
    const merged = new Uint8Array(total);
    for (let offset = 0, i = 0; i < chunks.length; offset += chunks[i].byteLength, i++) {
      merged.set(chunks[i], offset);
    }
    return merged;
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  return bytes.byteLength > MAX_TEXT_BYTES ? null : bytes;
}

export async function fetchLocalPublicText(
  url: string,
  opts: FetchLocalTextOptions = {},
  fetcher: typeof fetch = fetch,
): Promise<FetchLocalTextResult> {
  if (!isSafePublicTextUrl(url)) return { ok: false, error: 'Invalid or blocked URL' };
  const target = new URL(url.trim()).href;
  const timeoutMs = clampTimeoutMs(opts.timeoutMs);
  const acceptHeader = sanitizeAcceptHeader(opts.accept);
  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs)
      : undefined;

  let response: Response;
  try {
    response = await fetcher(target, {
      method: 'GET',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      redirect: 'follow',
      headers: { Accept: acceptHeader },
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    return {
      ok: false,
      error: name === 'TimeoutError' || name === 'AbortError' ? 'Text fetch timed out' : 'Text fetch failed',
    };
  }

  const cancelFail = async (msg: string): Promise<FetchLocalTextResult> => {
    await response.body?.cancel?.().catch(err => {
      void err;
    });
    return { ok: false, error: msg };
  };

  if (response.type === 'opaqueredirect' || response.status <= 0 || (response.status >= 300 && response.status < 400)) {
    return cancelFail(`Text request failed (${response.status || 'redirect'})`);
  }
  if (response.url && !isSafePublicTextUrl(response.url)) {
    return cancelFail('Blocked unsafe response URL');
  }
  const rawContentType = response.headers.get('content-type');
  if (!isAllowedTextContentType(rawContentType)) {
    return cancelFail('Unsupported or non-text Content-Type');
  }
  const declaredRaw = response.headers.get('content-length')?.trim();
  if (declaredRaw) {
    const declared = Number(declaredRaw);
    if (Number.isFinite(declared) && declared > MAX_TEXT_BYTES) {
      return cancelFail('Response exceeds 2 MB limit');
    }
  }

  let bytes: Uint8Array | null;
  try {
    bytes = await readTextBytesWithLimit(response);
  } catch (error) {
    void error;
    return { ok: false, error: 'Text read failed' };
  }
  if (!bytes) return { ok: false, error: 'Response exceeds 2 MB limit' };

  const contentType = rawContentType!.trim();
  return {
    ok: true,
    status: response.status,
    finalUrl: response.url || target,
    contentType,
    body: decodeTextBytes(bytes, contentType),
  };
}
