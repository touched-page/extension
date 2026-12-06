import type { WorkCategory } from './types';

export interface ParsedSourceShorthand {
  namespace: string;
  externalId: string;
  canonicalUrl: string;
  category?: WorkCategory;
  subtype?: string;
}

const KNOWN_PATTERNS: Array<{
  pattern: RegExp;
  parse: (match: RegExpMatchArray) => ParsedSourceShorthand;
}> = [
  {
    pattern: /^steam:([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'steam',
      externalId: m[1],
      canonicalUrl: `https://store.steampowered.com/app/${m[1]}/`,
      category: 'game',
    }),
  },
  {
    pattern: /^(?:bangumi|bgm):ep([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'bangumi',
      externalId: `ep${m[1]}`,
      canonicalUrl: `https://bgm.tv/ep/${m[1]}`,
      category: 'screen',
      subtype: 'episode',
    }),
  },
  {
    pattern: /^(?:bangumi|bgm):([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'bangumi',
      externalId: m[1],
      canonicalUrl: `https://bgm.tv/subject/${m[1]}`,
      category: 'screen',
    }),
  },
  {
    pattern: /^(?:douban_game|douban:game)[:/]([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'douban',
      externalId: m[1],
      canonicalUrl: `https://www.douban.com/game/${m[1]}/`,
      category: 'game',
    }),
  },
  {
    pattern: /^douban[_:](book|movie|music)[:/]([0-9]+)$/i,
    parse: (m) => {
      const kind = m[1].toLowerCase() as 'book' | 'movie' | 'music';
      const category: WorkCategory = kind === 'book' ? 'book' : kind === 'movie' ? 'screen' : 'audio';
      return {
        namespace: 'douban',
        externalId: m[2],
        canonicalUrl: `https://${kind}.douban.com/subject/${m[2]}/`,
        category,
      };
    },
  },
  {
    pattern: /^douban:([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'douban',
      externalId: m[1],
      canonicalUrl: `https://www.douban.com/subject/${m[1]}/`,
    }),
  },
  {
    pattern: /^vndb:v?([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'vndb',
      externalId: `v${m[1]}`,
      canonicalUrl: `https://vndb.org/v${m[1]}`,
      category: 'game',
      subtype: 'visual_novel',
    }),
  },
  {
    pattern: /^(?:erogamescape|egs):([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'erogamescape',
      externalId: m[1],
      canonicalUrl: `https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=${m[1]}`,
      category: 'game',
      subtype: 'visual_novel',
    }),
  },
  {
    pattern: /^imdb:(tt[0-9]+)$/i,
    parse: (m) => ({
      namespace: 'imdb',
      externalId: m[1].toLowerCase(),
      canonicalUrl: `https://www.imdb.com/title/${m[1].toLowerCase()}/`,
      category: 'screen',
    }),
  },
  {
    pattern: /^tmdb:(movie|tv)[/:]([0-9]+)$/i,
    parse: (m) => {
      const kind = m[1].toLowerCase();
      return {
        namespace: 'tmdb',
        externalId: `${kind}/${m[2]}`,
        canonicalUrl: `https://www.themoviedb.org/${kind}/${m[2]}`,
        category: 'screen',
      };
    },
  },
  {
    pattern: /^goodreads:([0-9]+)$/i,
    parse: (m) => ({
      namespace: 'goodreads',
      externalId: m[1],
      canonicalUrl: `https://www.goodreads.com/book/show/${m[1]}`,
      category: 'book',
    }),
  },
  {
    pattern: /^bilibili:(ep|ss|md)([0-9]+)$/i,
    parse: (m) => {
      const prefix = m[1].toLowerCase();
      const id = `${prefix}${m[2]}`;
      return {
        namespace: 'bilibili',
        externalId: id,
        canonicalUrl:
          prefix === 'md'
            ? `https://www.bilibili.com/bangumi/media/${id}`
            : `https://www.bilibili.com/bangumi/play/${id}`,
        category: 'screen',
        subtype: 'anime',
      };
    },
  },
  {
    pattern: /^neodb:(book|movie|tv\/season|tv|game|album|podcast|performance\/production|performance)[/:]([A-Za-z0-9_-]{8,64})$/i,
    parse: (m) => {
      const kind = m[1].toLowerCase();
      const id = `${kind}/${m[2]}`;
      const category: WorkCategory = kind === 'book' ? 'book'
        : kind === 'game' ? 'game'
          : (kind === 'album' || kind === 'podcast') ? 'audio'
            : kind.startsWith('performance') ? 'other' : 'screen';
      const subtype = kind === 'movie' ? 'movie'
        : kind.startsWith('tv') ? 'tv'
          : kind === 'album' ? 'album'
            : kind === 'podcast' ? 'podcast'
              : kind.startsWith('performance') ? 'performance' : undefined;
      return {
        namespace: 'neodb',
        externalId: id,
        canonicalUrl: `https://neodb.social/${id}`,
        category,
        ...(subtype ? { subtype } : {}),
      };
    },
  },
  {
    pattern: /^xbox:([A-Za-z0-9]{12})$/i,
    parse: (m) => {
      const id = m[1].toUpperCase();
      return {
        namespace: 'xbox',
        externalId: id,
        canonicalUrl: `https://www.xbox.com/games/store/_/${id}`,
        category: 'game',
      };
    },
  },
];

function safeDecodeAlias(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed.includes('%')) return trimmed;
  try {
    return decodeURIComponent(trimmed).trim();
  } catch (error) {
    console.warn('[touched.page] Malformed percent-encoding in source alias:', error);
    return trimmed;
  }
}

/** Parse known namespace:externalId shorthands (e.g. steam:632470, douban_game:34841067, vndb:v2002). */
export function parseSourceShorthand(raw: string): ParsedSourceShorthand | undefined {
  const value = safeDecodeAlias(raw);
  if (!value || /^https?:\/\//i.test(value)) return undefined;
  for (const entry of KNOWN_PATTERNS) {
    const match = value.match(entry.pattern);
    if (match) return entry.parse(match);
  }
  return undefined;
}

/**
 * Parse either a known shorthand or any generic `<namespace>:<externalId>` alias for lookup routing.
 * Excludes full URLs (`http://`, `https://`) and empty segments.
 */
export function parseSourceAlias(raw: string): { namespace: string; externalId: string } | undefined {
  const known = parseSourceShorthand(raw);
  if (known) return { namespace: known.namespace, externalId: known.externalId };
  const value = safeDecodeAlias(raw);
  if (!value || /^https?:\/\//i.test(value)) return undefined;
  const idx = value.indexOf(':');
  if (idx <= 0 || idx === value.length - 1) return undefined;
  const namespace = value.slice(0, idx).trim().toLowerCase();
  const externalId = value.slice(idx + 1).trim();
  if (!/^[a-z][a-z0-9._-]{0,59}$/.test(namespace)) return undefined;
  if (!externalId || externalId.startsWith('//') || externalId.length > 200) return undefined;
  return { namespace, externalId };
}
