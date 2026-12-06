import { isVerifiedWorkSourceRef, type SourceRefLike } from './verified-sources.ts';

export type EquivalenceCategory = 'book' | 'screen' | 'game' | 'audio' | 'other';

export type EquivalenceGranularity =
  | 'audio:single'
  | 'audio:album'
  | 'audio:podcast'
  | 'book:comic'
  | 'book:text'
  | 'screen:movie'
  | 'screen:tv'
  | 'game:tabletop'
  | 'game:video_game'
  | 'other:performance';

export type WorkEquivalenceErrorCode =
  | 'work_media_mismatch'
  | 'work_form_mismatch'
  | 'audio_single_album_mismatch'
  | 'audio_podcast_mismatch'
  | 'book_comic_text_mismatch'
  | 'screen_movie_tv_mismatch'
  | 'game_tabletop_video_mismatch';

export const WORK_EQUIVALENCE_ERROR_CODES: readonly WorkEquivalenceErrorCode[] = Object.freeze([
  'work_media_mismatch',
  'work_form_mismatch',
  'audio_single_album_mismatch',
  'audio_podcast_mismatch',
  'book_comic_text_mismatch',
  'screen_movie_tv_mismatch',
  'game_tabletop_video_mismatch',
]);

export function isWorkEquivalenceErrorCode(code: unknown): code is WorkEquivalenceErrorCode {
  return typeof code === 'string' && (WORK_EQUIVALENCE_ERROR_CODES as readonly string[]).includes(code);
}

export interface WorkEquivalenceSourceLike extends SourceRefLike {
  extractedCategory?: string | null;
  category?: string | null;
  mediaType?: string | null;
  extractedSubtype?: string | null;
  subtype?: string | null;
}

export interface WorkEquivalenceSetInput {
  category?: string | null;
  mediaType?: string | null;
  subtype?: string | null;
  sourceRefs?: ReadonlyArray<WorkEquivalenceSourceLike> | null;
}

export interface EquivalenceSignature {
  category: EquivalenceCategory | null;
  granularity: EquivalenceGranularity | null;
}

export interface WorkEquivalenceProfile {
  category: EquivalenceCategory | null;
  granularity: EquivalenceGranularity | null;
  categories: EquivalenceCategory[];
  granularities: EquivalenceGranularity[];
  isNeutral: boolean;
}

export type WorkEquivalenceCheckResult =
  | {
      compatible: true;
      leftProfile: WorkEquivalenceProfile;
      rightProfile: WorkEquivalenceProfile;
    }
  | {
      compatible: false;
      code: WorkEquivalenceErrorCode;
      kind: 'media' | 'form';
      leftCategory: EquivalenceCategory | null;
      rightCategory: EquivalenceCategory | null;
      leftGranularity: EquivalenceGranularity | null;
      rightGranularity: EquivalenceGranularity | null;
      leftProfile: WorkEquivalenceProfile;
      rightProfile: WorkEquivalenceProfile;
    };

export class WorkEquivalenceError extends Error {
  readonly status = 409 as const;
  readonly code: WorkEquivalenceErrorCode;
  readonly kind: 'media' | 'form';
  readonly result: Extract<WorkEquivalenceCheckResult, { compatible: false }>;

  constructor(result: Extract<WorkEquivalenceCheckResult, { compatible: false }>, message?: string) {
    super(message ?? result.code);
    this.name = 'WorkEquivalenceError';
    this.code = result.code;
    this.kind = result.kind;
    this.result = result;
  }
}

const TEXT_BOOK_NAMESPACES = new Set([
  'ranobedb', 'qidian', 'fanqie', 'jjwxc', 'ciweimao', 'sfacg', 'wenku8', 'gongzicp', 'ypshuo',
  'syosetsu', 'kakuyomu', 'novelpia', 'munpia', 'ao3', 'royalroad', 'kadokawa', 'dengekibunko',
  'mfbunkoj', 'gabunko', 'fantasiabunko', 'sneakerbunko', 'gagagabunko', 'overlap', 'dashx',
  'hameln', 'alphapolis', 'novelupdates',
]);

const GENERIC_BOOK_NAMESPACES = new Set([
  'goodreads', 'openlibrary', 'googlebooks', 'weread', 'books_tw', 'readmoo', 'bookwalker',
  'ridibooks', 'kakaopage', 'storygraph', 'worldcat', 'ndl', 'bnf', 'bibliotek_dk', 'bookwyrm',
]);

const VIDEO_GAME_NAMESPACES = new Set([
  'steam', 'xbox', 'gog', 'epic', 'vndb', 'erogamescape', 'egs', '2dfan', 'getchu',
  'igdb', 'taptap', 'mobygames', 'howlongtobeat', 'opencritic', 'itch',
]);

const PODCAST_NAMESPACES = new Set(['applepodcasts', 'xiaoyuzhou', 'podcast_rss']);

const AUDIO_SINGLE_SUBTYPES = new Set(['single', 'track', 'song']);
const AUDIO_ALBUM_SUBTYPES = new Set(['album', 'ost', 'ep', 'soundtrack']);
const AUDIO_PODCAST_SUBTYPES = new Set(['podcast', 'radio_drama']);

const BOOK_COMIC_SUBTYPES = new Set(['comic', 'manga', 'manhwa', 'manhua', 'graphic_novel']);
const BOOK_TEXT_SUBTYPES = new Set([
  'novel', 'web_novel', 'light_novel', 'nonfiction', 'essay', 'artbook',
  'literature', 'biography', 'poetry', 'history',
]);

const SCREEN_MOVIE_SUBTYPES = new Set(['movie', 'film']);
const SCREEN_TV_SUBTYPES = new Set(['tv', 'series', 'drama', 'tv_series']);

const GAME_TABLETOP_SUBTYPES = new Set(['tabletop', 'board_game', 'boardgame', 'trpg']);
const GAME_VIDEO_SUBTYPES = new Set([
  'video_game', 'visual_novel', 'vn', 'rpg', 'action', 'adventure', 'strategy', 'simulation',
  'shooter', 'puzzle', 'sandbox', 'roguelike', 'platformer', 'metroidvania', 'rhythm',
]);

export function normalizeEquivalenceCategory(raw?: string | null): EquivalenceCategory | null {
  const value = (raw ?? '').trim().toLowerCase();
  if (!value) return null;
  if (value === 'book') return 'book';
  if (value === 'screen' || value === 'film') return 'screen';
  if (value === 'game') return 'game';
  if (value === 'audio' || value === 'music') return 'audio';
  if (value === 'other') return 'other';
  return null;
}

function normalizeSubtype(raw?: string | null): string {
  return (raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function granularityFromSubtype(category: EquivalenceCategory | null, rawSubtype?: string | null): EquivalenceGranularity | null {
  const sub = normalizeSubtype(rawSubtype);
  if (!sub) return null;
  if (category === 'audio' || category === null) {
    if (AUDIO_SINGLE_SUBTYPES.has(sub)) return 'audio:single';
    if (AUDIO_ALBUM_SUBTYPES.has(sub)) return 'audio:album';
    if (AUDIO_PODCAST_SUBTYPES.has(sub)) return 'audio:podcast';
  }
  if (category === 'book' || category === null) {
    if (BOOK_COMIC_SUBTYPES.has(sub)) return 'book:comic';
    if (BOOK_TEXT_SUBTYPES.has(sub)) return 'book:text';
  }
  if (category === 'screen' || category === null) {
    if (SCREEN_MOVIE_SUBTYPES.has(sub)) return 'screen:movie';
    if (SCREEN_TV_SUBTYPES.has(sub)) return 'screen:tv';
  }
  if (category === 'game' || category === null) {
    if (GAME_TABLETOP_SUBTYPES.has(sub)) return 'game:tabletop';
    if (GAME_VIDEO_SUBTYPES.has(sub)) return 'game:video_game';
  }
  if (category === 'other' || category === null) {
    if (sub === 'performance') return 'other:performance';
  }
  return null;
}

function categoryFromGranularity(granularity: EquivalenceGranularity | null): EquivalenceCategory | null {
  if (!granularity) return null;
  return granularity.split(':', 1)[0] as EquivalenceCategory;
}

function parseUrlSafe(raw?: string | null): URL | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed : null;
  } catch (error) {
    void error;
    return null;
  }
}

function resolveStructuralSignature(
  ns: string,
  extId: string,
  url: URL | null,
  sub: string,
  extractedCat: EquivalenceCategory | null,
): EquivalenceSignature | null {
  const host = url ? url.hostname.toLowerCase().replace(/\.$/, '') : '';
  const path = url ? url.pathname.toLowerCase() : '';
  const hash = url ? url.hash.toLowerCase() : '';
  const extLower = extId.toLowerCase();

  // Audio structural sources
  if (ns === 'spotify' || host === 'open.spotify.com') {
    if (extLower.startsWith('track/') || /\/track\//.test(path)) return { category: 'audio', granularity: 'audio:single' };
    if (extLower.startsWith('album/') || /\/album\//.test(path)) return { category: 'audio', granularity: 'audio:album' };
    if (extLower.startsWith('show/') || extLower.startsWith('episode/') || /\/(?:show|episode)\//.test(path)) {
      return { category: 'audio', granularity: 'audio:podcast' };
    }
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }
  if (ns === 'musicbrainz' || host === 'musicbrainz.org' || host === 'www.musicbrainz.org') {
    if (extLower.startsWith('recording/') || /\/recording\//.test(path)) return { category: 'audio', granularity: 'audio:single' };
    if (extLower.startsWith('release-group/') || extLower.startsWith('release/') || /\/release(?:-group)?\//.test(path) || /^[0-9a-f-]{36}$/i.test(extId)) {
      return { category: 'audio', granularity: 'audio:album' };
    }
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }
  if (ns === 'netease' || host === 'music.163.com') {
    if (extLower.startsWith('song/') || /^\/song\b/.test(path) || /#\/song\b/.test(hash)) return { category: 'audio', granularity: 'audio:single' };
    if (extLower.startsWith('album/') || /^\/album\b/.test(path) || /#\/album\b/.test(hash)) return { category: 'audio', granularity: 'audio:album' };
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }
  if (ns === 'applemusic' || host === 'music.apple.com' || host === 'itunes.apple.com') {
    const trackParam = url?.searchParams.get('i') ?? '';
    if (extLower.startsWith('song/') || /\/song\//.test(path) || /^\d+$/.test(trackParam) || AUDIO_SINGLE_SUBTYPES.has(sub)) {
      return { category: 'audio', granularity: 'audio:single' };
    }
    if (extLower.startsWith('album/') || /\/album\//.test(path) || /^\d+$/.test(extId)) {
      return { category: 'audio', granularity: 'audio:album' };
    }
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }
  if (ns === 'bandcamp' || host.endsWith('.bandcamp.com')) {
    if (/\/track\//.test(extLower) || /^\/track\//.test(path)) return { category: 'audio', granularity: 'audio:single' };
    if (/\/album\//.test(extLower) || /^\/album\//.test(path)) return { category: 'audio', granularity: 'audio:album' };
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }
  if (ns === 'rym' || host === 'rateyourmusic.com' || host === 'www.rateyourmusic.com') {
    if (extLower.startsWith('single/') || /\/release\/single\//.test(path)) return { category: 'audio', granularity: 'audio:single' };
    if (/^(?:album|ep|comp|mixtape)\//.test(extLower) || /\/release\/(?:album|ep|comp|mixtape)\//.test(path)) {
      return { category: 'audio', granularity: 'audio:album' };
    }
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }
  if (ns === 'discogs' || host === 'discogs.com' || host === 'www.discogs.com') {
    return { category: 'audio', granularity: 'audio:album' };
  }
  if (PODCAST_NAMESPACES.has(ns) || host === 'podcasts.apple.com' || host === 'xiaoyuzhoufm.com' || host === 'www.xiaoyuzhoufm.com') {
    return { category: 'audio', granularity: 'audio:podcast' };
  }
  if (ns === 'youtubemusic' || host === 'music.youtube.com') {
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }

  // NeoDB multi-type structural paths
  if (ns === 'neodb' || host === 'neodb.social' || host === 'www.neodb.social') {
    const token = extLower || path.replace(/^\/+/, '');
    if (token.startsWith('album/')) return { category: 'audio', granularity: 'audio:album' };
    if (token.startsWith('podcast/')) return { category: 'audio', granularity: 'audio:podcast' };
    if (token.startsWith('movie/')) return { category: 'screen', granularity: 'screen:movie' };
    if (token.startsWith('tv/')) return { category: 'screen', granularity: 'screen:tv' };
    if (token.startsWith('performance/')) return { category: 'other', granularity: 'other:performance' };
    if (token.startsWith('book/')) return { category: 'book', granularity: granularityFromSubtype('book', sub) };
    if (token.startsWith('game/')) return { category: 'game', granularity: granularityFromSubtype('game', sub) };
  }

  // Book structural sources
  if (ns === 'mangaupdates' || host === 'mangaupdates.com' || host === 'www.mangaupdates.com') {
    return { category: 'book', granularity: BOOK_TEXT_SUBTYPES.has(sub) ? 'book:text' : 'book:comic' };
  }
  if (ns === 'anilist' || ns === 'mal' || host === 'anilist.co' || host === 'www.anilist.co' || host === 'myanimelist.net' || host === 'www.myanimelist.net') {
    if (extLower.startsWith('manga/') || path.startsWith('/manga/')) {
      return { category: 'book', granularity: BOOK_TEXT_SUBTYPES.has(sub) ? 'book:text' : 'book:comic' };
    }
    if (extLower.startsWith('anime/') || path.startsWith('/anime/')) {
      return { category: 'screen', granularity: granularityFromSubtype('screen', sub) };
    }
  }
  if (ns === 'naverseries' || host === 'series.naver.com' || host === 'm.series.naver.com') {
    if (path.startsWith('/comic/') || BOOK_COMIC_SUBTYPES.has(sub)) return { category: 'book', granularity: 'book:comic' };
    if (path.startsWith('/novel/') || BOOK_TEXT_SUBTYPES.has(sub)) return { category: 'book', granularity: 'book:text' };
    return { category: 'book', granularity: null };
  }
  if (TEXT_BOOK_NAMESPACES.has(ns)) return { category: 'book', granularity: 'book:text' };
  if (GENERIC_BOOK_NAMESPACES.has(ns)) return { category: 'book', granularity: granularityFromSubtype('book', sub) };

  // Screen structural sources
  if (ns === 'tmdb' || host === 'themoviedb.org' || host === 'www.themoviedb.org') {
    if (extLower.startsWith('movie/') || path.startsWith('/movie/')) return { category: 'screen', granularity: 'screen:movie' };
    if (extLower.startsWith('tv/') || path.startsWith('/tv/')) return { category: 'screen', granularity: 'screen:tv' };
    return { category: 'screen', granularity: granularityFromSubtype('screen', sub) };
  }
  if (ns === 'letterboxd' || host === 'letterboxd.com' || host === 'www.letterboxd.com') {
    return { category: 'screen', granularity: 'screen:movie' };
  }
  if (ns === 'thetvdb' || host === 'thetvdb.com' || host === 'www.thetvdb.com') {
    if (extLower.startsWith('movies/') || path.startsWith('/movies/')) return { category: 'screen', granularity: 'screen:movie' };
    if (extLower.startsWith('series/') || path.startsWith('/series/')) return { category: 'screen', granularity: 'screen:tv' };
    return { category: 'screen', granularity: granularityFromSubtype('screen', sub) };
  }
  if (ns === 'bilibili') return { category: 'screen', granularity: granularityFromSubtype('screen', sub) };
  if (ns === 'imdb' || host === 'imdb.com' || host === 'www.imdb.com' || host === 'm.imdb.com') {
    if (extractedCat === 'game') return { category: 'game', granularity: 'game:video_game' };
    return { category: 'screen', granularity: granularityFromSubtype('screen', sub) };
  }
  if (ns === 'metacritic' || host === 'metacritic.com' || host === 'www.metacritic.com') {
    if (extLower.startsWith('game/') || path.startsWith('/game/')) return { category: 'game', granularity: 'game:video_game' };
    if (extLower.startsWith('movie/') || path.startsWith('/movie/')) return { category: 'screen', granularity: 'screen:movie' };
    if (extLower.startsWith('tv/') || path.startsWith('/tv/')) return { category: 'screen', granularity: 'screen:tv' };
  }

  // Game structural sources
  if (ns === 'bgg' || host === 'boardgamegeek.com' || host === 'www.boardgamegeek.com') {
    return { category: 'game', granularity: 'game:tabletop' };
  }
  if (VIDEO_GAME_NAMESPACES.has(ns)) return { category: 'game', granularity: 'game:video_game' };

  // Douban & Bangumi scoped paths
  if (ns === 'douban_game' || ((ns === 'douban' || host.endsWith('douban.com')) && /^\/game\//.test(path))) {
    return { category: 'game', granularity: granularityFromSubtype('game', sub) ?? 'game:video_game' };
  }
  if (ns === 'douban_book' || host === 'book.douban.com' || /^\/book\/subject\//.test(path)) {
    return { category: 'book', granularity: granularityFromSubtype('book', sub) };
  }
  if (ns === 'douban_movie' || host === 'movie.douban.com' || /^\/movie\/subject\//.test(path)) {
    return { category: 'screen', granularity: granularityFromSubtype('screen', sub) };
  }
  if (ns === 'douban_music' || host === 'music.douban.com' || /^\/music\/subject\//.test(path)) {
    return { category: 'audio', granularity: granularityFromSubtype('audio', sub) };
  }
  if ((ns === 'bangumi' || ns === 'bgm') && (extLower.startsWith('ep') || /^\/ep\//.test(path))) {
    return { category: 'screen', granularity: null };
  }

  return null;
}

export function resolveSourceEquivalenceSignature(source: WorkEquivalenceSourceLike): EquivalenceSignature {
  const ns = (source.namespace ?? '').trim().toLowerCase();
  const extId = (source.externalId ?? '').trim();
  const url = parseUrlSafe(source.canonicalUrl) ?? parseUrlSafe(source.url) ?? parseUrlSafe(source.rawUrl);
  const sub = normalizeSubtype(source.extractedSubtype ?? source.subtype);
  const extractedCat = normalizeEquivalenceCategory(source.extractedCategory ?? source.category ?? source.mediaType);

  const structural = resolveStructuralSignature(ns, extId, url, sub, extractedCat);
  if (structural) return structural;

  const inferredGran = granularityFromSubtype(extractedCat === 'other' ? null : extractedCat, sub);
  if (inferredGran) {
    return { category: categoryFromGranularity(inferredGran), granularity: inferredGran };
  }
  if (extractedCat === 'other') {
    return sub ? { category: 'other', granularity: null } : { category: null, granularity: null };
  }
  return { category: extractedCat, granularity: null };
}

function resolveWorkLevelSignature(work: Pick<WorkEquivalenceSetInput, 'category' | 'mediaType' | 'subtype'>): EquivalenceSignature {
  const cat = normalizeEquivalenceCategory(work.category ?? work.mediaType);
  const sub = normalizeSubtype(work.subtype);
  const gran = granularityFromSubtype(cat === 'other' ? null : cat, sub);
  if (gran) return { category: categoryFromGranularity(gran), granularity: gran };
  if (cat === 'other') {
    return sub ? { category: 'other', granularity: null } : { category: null, granularity: null };
  }
  return { category: cat, granularity: null };
}

export function resolveWorkSetEquivalenceProfile(input: WorkEquivalenceSetInput): WorkEquivalenceProfile {
  const allRefs = (input.sourceRefs ?? []).filter(ref => !ref.isPendingConsensus);
  const verifiedRefs = allRefs.filter(ref => isVerifiedWorkSourceRef(ref));
  const refsToInspect = verifiedRefs.length > 0 ? verifiedRefs : allRefs;

  const categories = new Set<EquivalenceCategory>();
  const granularities = new Set<EquivalenceGranularity>();
  for (const ref of refsToInspect) {
    const sig = resolveSourceEquivalenceSignature(ref);
    if (sig.category) categories.add(sig.category);
    if (sig.granularity) granularities.add(sig.granularity);
  }

  const workSig = resolveWorkLevelSignature(input);
  if (categories.size === 0 && workSig.category) {
    categories.add(workSig.category);
  }
  if (granularities.size === 0 && workSig.granularity) {
    const granCat = categoryFromGranularity(workSig.granularity);
    if (categories.size === 0 || (granCat && categories.has(granCat))) {
      granularities.add(workSig.granularity);
    }
  }

  const categoryList = [...categories];
  const granularityList = [...granularities];
  const category = categoryList.length === 1 ? categoryList[0] : (categoryList[0] ?? null);
  const granularity = granularityList.length === 1 ? granularityList[0] : (granularityList[0] ?? null);
  return {
    category,
    granularity,
    categories: categoryList,
    granularities: granularityList,
    isNeutral: categoryList.length === 0 && granularityList.length === 0,
  };
}

function resolveFormMismatchCode(
  category: EquivalenceCategory,
  leftGran: EquivalenceGranularity,
  rightGran: EquivalenceGranularity,
): WorkEquivalenceErrorCode {
  if (category === 'audio') {
    if (leftGran === 'audio:podcast' || rightGran === 'audio:podcast') return 'audio_podcast_mismatch';
    return 'audio_single_album_mismatch';
  }
  if (category === 'book') return 'book_comic_text_mismatch';
  if (category === 'screen') return 'screen_movie_tv_mismatch';
  if (category === 'game') return 'game_tabletop_video_mismatch';
  return 'work_form_mismatch';
}

export function checkWorkEquivalenceCompatibility(
  left: WorkEquivalenceSetInput,
  right: WorkEquivalenceSetInput,
): WorkEquivalenceCheckResult {
  const leftProfile = resolveWorkSetEquivalenceProfile(left);
  const rightProfile = resolveWorkSetEquivalenceProfile(right);
  if (leftProfile.isNeutral || rightProfile.isNeutral) {
    return { compatible: true, leftProfile, rightProfile };
  }

  for (const lCat of leftProfile.categories) {
    for (const rCat of rightProfile.categories) {
      if (lCat !== rCat) {
        return {
          compatible: false,
          code: 'work_media_mismatch',
          kind: 'media',
          leftCategory: lCat,
          rightCategory: rCat,
          leftGranularity: leftProfile.granularity,
          rightGranularity: rightProfile.granularity,
          leftProfile,
          rightProfile,
        };
      }
    }
  }

  for (const lGran of leftProfile.granularities) {
    for (const rGran of rightProfile.granularities) {
      if (lGran !== rGran) {
        const cat = categoryFromGranularity(lGran) ?? leftProfile.category ?? 'other';
        return {
          compatible: false,
          code: resolveFormMismatchCode(cat, lGran, rGran),
          kind: 'form',
          leftCategory: leftProfile.category,
          rightCategory: rightProfile.category,
          leftGranularity: lGran,
          rightGranularity: rGran,
          leftProfile,
          rightProfile,
        };
      }
    }
  }

  return { compatible: true, leftProfile, rightProfile };
}

export function areWorkSetsEquivalenceCompatible(
  left: WorkEquivalenceSetInput,
  right: WorkEquivalenceSetInput,
): boolean {
  return checkWorkEquivalenceCompatibility(left, right).compatible;
}

export function assertWorkEquivalenceCompatible(
  left: WorkEquivalenceSetInput,
  right: WorkEquivalenceSetInput,
  formatMessage?: (code: WorkEquivalenceErrorCode) => string,
): void {
  const result = checkWorkEquivalenceCompatibility(left, right);
  if (!result.compatible) {
    throw new WorkEquivalenceError(result, formatMessage ? formatMessage(result.code) : undefined);
  }
}
