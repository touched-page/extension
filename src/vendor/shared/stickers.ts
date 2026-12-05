/**
 * Extensible sticker pack protocol (`touched.stickers/v1`) and OwO.json parser.
 * Zero-dependency, zero SSRF: validates external image stickers strictly as `https://` URLs
 * without proxying or fetching on the core server.
 */
import { EMOJI_SHORTCODES } from './emoji-shortcodes.ts';

export const STICKER_PROTOCOL_VERSION = 'touched.stickers/v1' as const;
export type StickerPackType = 'emoji' | 'kaomoji' | 'image';

export interface StickerItem {
  code: string;
  label: string;
  value: string;
  insertText?: string;
}

export interface StickerPack {
  id: string;
  name: string;
  type: StickerPackType;
  items: StickerItem[];
}

export interface StickerPacksPayload {
  version: typeof STICKER_PROTOCOL_VERSION;
  packs: StickerPack[];
}

const MAX_PACKS = 20;
const MAX_ITEMS_PER_PACK = 200;
const MAX_URL_LEN = 2048;
const STICKER_IMG_TAG_SRC_RE = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i;
const IMAGE_PROXY_PATH_RE = /^\/api\/(?:proxy\/image|image-proxy)(?:\/|$)/i;
const VALID_EMOJI_CODE_RE = /^[a-z0-9_+-]{1,32}$/i;

function sanitizePlainLabel(raw: unknown, fallback: string, maxLen = 40): string {
  const cleaned = String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\[\]()<>`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, maxLen);
}

function sanitizePackId(raw: unknown, fallback: string): string {
  const slug = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || fallback;
}

/**
 * Extracts and strictly validates an external `https://` sticker image URL.
 * Accepts either a plain `https://...` URL or an OwO `<img src="https://...">` snippet.
 * Rejects `http:`, `javascript:`, `data:`, credentials, control characters, and image-proxy paths.
 */
export function sanitizeStickerImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LEN + 256) return null;

  let candidate = trimmed;
  if (trimmed.includes('<')) {
    const imgMatch = STICKER_IMG_TAG_SRC_RE.exec(trimmed);
    if (!imgMatch) return null;
    candidate = (imgMatch[1] ?? imgMatch[2] ?? '').trim();
  }
  if (!candidate || candidate.length > MAX_URL_LEN) return null;
  if (/[\s\u0000-\u001f\u007f"'<>]/.test(candidate)) return null;
  if (!/^https:\/\//i.test(candidate)) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || parsed.username || parsed.password) return null;
    if (IMAGE_PROXY_PATH_RE.test(parsed.pathname)) return null;
    return parsed.href;
  } catch (error) {
    if (typeof console !== 'undefined' && process.env.VITEST !== 'true') {
      console.warn('[touched.stickers] Rejected invalid sticker image URL:', error);
    }
    return null;
  }
}

function sanitizeKaomojiValue(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\r\n\u0000-\u001f\u007f]+/g, '').trim();
  if (!cleaned || cleaned.length > 80) return null;
  if (/<\s*(?:script|iframe|img|svg|object|embed)\b|javascript:/i.test(cleaned)) return null;
  return cleaned;
}

function parseNativeItem(type: StickerPackType, raw: unknown, index: number): StickerItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (type === 'image') {
    const safeUrl = sanitizeStickerImageUrl(obj.value ?? obj.url ?? obj.src ?? obj.icon);
    if (!safeUrl) return null;
    const label = sanitizePlainLabel(obj.label ?? obj.text ?? obj.name ?? obj.code, `sticker-${index + 1}`);
    const code = sanitizePackId(obj.code ?? label, `sticker-${index + 1}`);
    return {
      code,
      label,
      value: safeUrl,
      insertText: `![sticker:${label}](${safeUrl})`,
    };
  }
  if (type === 'emoji') {
    const rawCode = String(obj.code ?? '').trim().replace(/^:|:$/g, '').toLowerCase();
    const rawValue = String(obj.value ?? obj.icon ?? '').trim();
    if (!rawCode || !VALID_EMOJI_CODE_RE.test(rawCode) || !rawValue || rawValue.length > 16) return null;
    if (/[<>]/.test(rawValue)) return null;
    const label = sanitizePlainLabel(obj.label ?? obj.text ?? rawCode, rawCode);
    return {
      code: rawCode,
      label,
      value: rawValue,
      insertText: `:${rawCode}:`,
    };
  }
  const value = sanitizeKaomojiValue(obj.value ?? obj.icon);
  if (!value) return null;
  const label = sanitizePlainLabel(obj.label ?? obj.text ?? value, value, 48);
  const code = sanitizePackId(obj.code ?? `km-${index + 1}`, `km-${index + 1}`);
  return { code, label, value, insertText: value };
}

function parseNativePacks(rawPacks: unknown[]): StickerPack[] {
  const packs: StickerPack[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < rawPacks.length && packs.length < MAX_PACKS; i += 1) {
    const entry = rawPacks[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawType = String(obj.type ?? '').trim().toLowerCase();
    const type: StickerPackType | null =
      rawType === 'emoji' ? 'emoji'
      : rawType === 'kaomoji' || rawType === 'emoticon' ? 'kaomoji'
      : rawType === 'image' ? 'image'
      : null;
    if (!type || !Array.isArray(obj.items)) continue;
    const name = sanitizePlainLabel(obj.name, `Pack ${packs.length + 1}`, 40);
    let id = sanitizePackId(obj.id ?? name, `pack-${packs.length + 1}`);
    if (seenIds.has(id)) id = `${id}-${packs.length + 1}`;
    const items: StickerItem[] = [];
    for (let j = 0; j < obj.items.length && items.length < MAX_ITEMS_PER_PACK; j += 1) {
      const item = parseNativeItem(type, obj.items[j], j);
      if (item) items.push(item);
    }
    if (items.length === 0) continue;
    seenIds.add(id);
    packs.push({ id, name, type, items });
  }
  return packs;
}

function parseOwOPacks(obj: Record<string, unknown>): StickerPack[] {
  const packs: StickerPack[] = [];
  const seenIds = new Set<string>();
  const entries = Object.entries(obj);
  for (let i = 0; i < entries.length && packs.length < MAX_PACKS; i += 1) {
    const [rawName, rawGroup] = entries[i];
    if (!rawGroup || typeof rawGroup !== 'object' || Array.isArray(rawGroup)) continue;
    const group = rawGroup as Record<string, unknown>;
    if (!Array.isArray(group.container)) continue;
    const rawType = String(group.type ?? '').trim().toLowerCase();
    const type: StickerPackType | null =
      rawType === 'image' ? 'image'
      : rawType === 'emoticon' || rawType === 'kaomoji' || rawType === 'emoji' ? 'kaomoji'
      : null;
    if (!type) continue;
    const name = sanitizePlainLabel(rawName, `Pack ${packs.length + 1}`, 40);
    let id = sanitizePackId(rawName, `owo-${packs.length + 1}`);
    if (seenIds.has(id)) id = `${id}-${packs.length + 1}`;
    const items: StickerItem[] = [];
    for (let j = 0; j < group.container.length && items.length < MAX_ITEMS_PER_PACK; j += 1) {
      const row = group.container[j];
      if (!row || typeof row !== 'object') continue;
      const rec = row as Record<string, unknown>;
      if (type === 'image') {
        const safeUrl = sanitizeStickerImageUrl(rec.icon ?? rec.value ?? rec.url);
        if (!safeUrl) continue;
        const label = sanitizePlainLabel(rec.text ?? rec.label, `sticker-${items.length + 1}`);
        items.push({
          code: sanitizePackId(label, `sticker-${items.length + 1}`),
          label,
          value: safeUrl,
          insertText: `![sticker:${label}](${safeUrl})`,
        });
      } else {
        const value = sanitizeKaomojiValue(rec.icon ?? rec.value);
        if (!value) continue;
        const label = sanitizePlainLabel(rec.text ?? rec.label ?? value, value, 48);
        items.push({
          code: `owo-${items.length + 1}`,
          label,
          value,
          insertText: value,
        });
      }
    }
    if (items.length === 0) continue;
    seenIds.add(id);
    packs.push({ id, name, type, items });
  }
  return packs;
}

/**
 * Parses either native `touched.stickers/v1` JSON or standard OwO.json payloads.
 * Returns `[]` cleanly on malformed input without throwing.
 */
export function parseStickerPacksPayload(raw: unknown): StickerPack[] {
  let data: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      data = JSON.parse(trimmed);
    } catch (error) {
      if (typeof console !== 'undefined' && process.env.VITEST !== 'true') {
        console.warn('[touched.stickers] Ignoring malformed sticker pack JSON:', error);
      }
      return [];
    }
  }
  if (!data || typeof data !== 'object') return [];
  if (Array.isArray(data)) return parseNativePacks(data);
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.packs)) return parseNativePacks(record.packs);
  return parseOwOPacks(record);
}

const DEFAULT_EMOJI_KEYS: readonly string[] = [
  'smile', 'grin', 'joy', 'rofl', 'sweat_smile', 'wink', 'blush', 'heart_eyes',
  'star_struck', 'thinking', 'saluting_face', 'melting_face', 'partying_face', 'sunglasses', 'smirk', 'flushed',
  'pleading_face', 'holding_back_tears', 'cry', 'sob', 'angry', 'scream', 'exploding_head', 'clown_face',
  'thumbsup', 'thumbsdown', 'clap', 'pray', 'ok_hand', 'wave', 'shrug', 'facepalm',
  'eyes', 'fire', 'sparkles', 'star', 'heart', 'broken_heart', '100', 'tada',
  'rocket', 'bulb', 'crown', 'trophy', 'check', 'x', 'warning', 'zzz',
  'book', 'movie_camera', 'video_game', 'musical_note', 'headphones', 'coffee', 'ramen', 'popcorn',
  'dog', 'cat', 'ghost', 'skull', 'cherry_blossom', 'rainbow', 'zap', 'gem',
];

const DEFAULT_KAOMOJI_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  ['(・∀・)', '卖萌'],
  ['(´・ω・`)', '委屈'],
  ['ヽ(✿ﾟ▽ﾟ)ノ', '开心'],
  ['(╯°□°）╯︵ ┻━┻', '掀桌'],
  ['(つд⊂)', '捂脸'],
  ['(=・ω・=)', '猫猫'],
  ['Σ(っ °Д °;)っ', '震惊'],
  ['(￣▽￣)"', '无奈'],
  ['(´；ω；`)', '泪目'],
  ['ヾ(≧▽≦*)o', '激动'],
  ['(°∀°)ﾉ', '打招呼'],
  ['_(┐「ε:)_', '躺平'],
  ['(๑•̀ㅂ•́)و✧', '加油'],
  ['(ง •̀_•́)ง', '干劲'],
  ['╮(╯▽╰)╭', '摊手'],
  ['(⊙_⊙)?', '疑惑'],
  ['( ´_ゝ`)', '冷漠'],
  ['(｀・ω・´)', '认真'],
  ['(*^▽^*)', '微笑'],
  ['┬─┬ノ( º _ ºノ)', '摆好桌子'],
];

export const DEFAULT_STICKER_PACKS: readonly StickerPack[] = Object.freeze([
  Object.freeze({
    id: 'emoji',
    name: '表情',
    type: 'emoji' as const,
    items: Object.freeze(
      DEFAULT_EMOJI_KEYS.filter(key => Object.prototype.hasOwnProperty.call(EMOJI_SHORTCODES, key)).map(code =>
        Object.freeze({
          code,
          label: `:${code}:`,
          value: EMOJI_SHORTCODES[code],
          insertText: `:${code}:`,
        }),
      ),
    ) as StickerItem[],
  }),
  Object.freeze({
    id: 'kaomoji',
    name: '颜文字',
    type: 'kaomoji' as const,
    items: Object.freeze(
      DEFAULT_KAOMOJI_ENTRIES.map(([value, label], idx) =>
        Object.freeze({
          code: `kaomoji-${idx + 1}`,
          label,
          value,
          insertText: value,
        }),
      ),
    ) as StickerItem[],
  }),
]);

export function buildStickerPacksResponse(extraRaw?: string): StickerPacksPayload {
  const merged = new Map<string, StickerPack>();
  for (const pack of DEFAULT_STICKER_PACKS) {
    merged.set(pack.id, { ...pack, items: pack.items.map(item => ({ ...item })) });
  }
  if (extraRaw && extraRaw.trim()) {
    const extraPacks = parseStickerPacksPayload(extraRaw);
    for (const pack of extraPacks) {
      merged.set(pack.id, pack);
    }
  }
  return {
    version: STICKER_PROTOCOL_VERSION,
    packs: Array.from(merged.values()),
  };
}
