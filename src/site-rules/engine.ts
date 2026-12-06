import { parseHTML } from 'linkedom';
import { matchMirrorSourceUrl, sanitizeCreatorText } from '../vendor/shared/index.js';
import { builtinRules } from './builtin-rules';
import { extractJsonLdFromDocument, extractWithDeclarativeRules } from './declarative-engine';
import type { DeclarativeSiteRule } from './declarative-schema';
import { detectNsfwSignal } from './nsfw-detector';
import { extractSupplementalTitles } from './title-extractor';
import { SiteRuleSchema, WorkCategorySchema, type AiFallbackExtractor, type ExtractedWorkCandidate, type SiteRule, type WorkCategory } from './types';

const text = (value: string | null | undefined): string => (value ?? '').replace(/\s+/g, ' ').trim();

const SPOTIFY_TITLE_SUFFIX_RE =
  /\s*(?:[|｜]\s*Listen\s+to\s+(?:the\s+)?(?:Podcast|Album|Song|Track|Music)\s+on\s+Spotify|[|｜–—-]\s*(?:Podcast|Episode)\s+on\s+Spotify|[|｜–—-]\s*Spotify|\s+on\s+Spotify)\s*$/i;
const SPOTIFY_TYPE_BY_RE =
  /\s*[-–—]\s*(?:Album|Single|EP|Compilation|Track|Song(?:\s*(?:,\s*Lyrics\s*,?\s*and\s+Music\s+Video|\s+and\s+Lyrics))?)\s+by\s+.+$/i;
const SPOTIFY_PATH_RE = /^\/(?:intl-[a-z-]+\/)?(track|album|show|episode)\/([A-Za-z0-9]+)(?:\/|$)/i;
const SPOTIFY_PODCAST_PREFIX_RE = /^(?:Podcast|Episode|播客|单集|單集|ポッドキャスト|エピソード|팟캐스트|에피소드)$/i;
const SPOTIFY_MUSIC_TYPE_PREFIX_RE = /^(?:Song|Album|Single|EP|Compilation|Track|歌曲|专辑|專輯|曲|アルバム|곡|앨범)$/i;
const SPOTIFY_DESC_NOISE_RE = /^(?:(?:18|19|20|21)\d{2}\.?|\d+\s*(?:songs?|tracks?|episodes?|min|mins|hr|hrs|首歌曲|曲)|Spotify)$/i;

function cleanSpotifyTitle(value: string, isSpotifyHost = false): string {
  const collapsed = text(value);
  if (!collapsed) return '';
  const hasSuffix = SPOTIFY_TITLE_SUFFIX_RE.test(collapsed);
  const hasTypeBy = SPOTIFY_TYPE_BY_RE.test(collapsed);
  if (!hasSuffix && !(isSpotifyHost && hasTypeBy)) return collapsed;
  let cleaned = collapsed
    .replace(SPOTIFY_TITLE_SUFFIX_RE, '')
    .replace(SPOTIFY_TYPE_BY_RE, '')
    .trim();
  if (/^Listen\s+to\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^Listen\s+to\s+/i, '').trim();
  }
  return cleaned || collapsed;
}

const cleanTitle = (value: string): string =>
  cleanSpotifyTitle(text(value))
    .replace(/^Save \d+% on (.+?) on Steam$/i, '$1')
    .replace(/^在 Steam 上购买\s+(.+?)(?:\s+立省\s*\d+%)?$/i, '$1')
    .replace(/^Steam 上的\s*/i, '')
    .replace(/\s*(?:[（(]豆瓣[）)]|-\s*(?:游戏|电影|图书|音乐)\s*-\s*豆瓣|[-_|]\s*豆瓣|[|-]\s*Bangumi\s*番组计划|[|-]\s*vndb|[-|]\s*ErogameScape.*$|on Steam)\s*$/i, '')
    .trim();

function select(document: Document, expression?: string): string {
  if (!expression) return '';
  // Comma-separated selectors are ordered fallbacks rather than document-order matches.
  for (const selector of expression.split(',')) {
    const match = selector.trim().match(/^(.*)@([\w:-]+)$/);
    try {
      const node = document.querySelector(match ? match[1] : selector.trim());
      const value = text(match ? node?.getAttribute(match[2]) : node?.textContent);
      if (value) return value;
    } catch (error) { console.warn('[touched.page] Fallback:', error); }
  }
  return '';
}

function absolute(value: string, base: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, base);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined;
  } catch (error) {
    void error;
    return undefined;
  }
}

function normalized(value: string): string {
  const url = new URL(value);
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}

function category(value: string): WorkCategory {
  if (/book|novel|comic|manga/i.test(value)) return 'book';
  if (/game|videogame/i.test(value)) return 'game';
  if (/movie|video|tvseries|tvepisode|screen|anime/i.test(value)) return 'screen';
  if (/music|audio|album|podcast/i.test(value)) return 'audio';
  return 'other';
}

function stringValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return stringValue(value[0]);
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return stringValue(object.url ?? object.name ?? object.contentUrl);
  }
  return '';
}

function year(value: string): number | undefined {
  const match = value.match(/\b(?:18|19|20|21)\d{2}\b/);
  return match ? Number(match[0]) : undefined;
}

function joinSanitizedCreators(values: unknown[]): string | undefined {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const val of values) {
    const cleaned = sanitizeCreatorText(val, 200);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(cleaned);
  }
  return unique.length > 0 ? sanitizeCreatorText(unique.join(', '), 200) : undefined;
}

function creatorFromJsonLd(value: unknown): string | undefined {
  if (typeof value === 'string') return sanitizeCreatorText(value, 200);
  if (Array.isArray(value)) return joinSanitizedCreators(value.map((item) => creatorFromJsonLd(item)));
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return creatorFromJsonLd(obj.name ?? obj.alternateName);
  }
  return undefined;
}

interface SpotifyPageMatch {
  externalId: string;
  canonicalUrl: string;
  extractedSubtype: 'single' | 'album' | 'podcast';
}

function matchSpotifyUrl(rawUrl: string): SpotifyPageMatch | undefined {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.toLowerCase() !== 'open.spotify.com') return undefined;
    const match = parsed.pathname.match(SPOTIFY_PATH_RE);
    if (!match) return undefined;
    const kind = match[1].toLowerCase() as 'track' | 'album' | 'show' | 'episode';
    const id = match[2];
    return {
      externalId: `${kind}/${id}`,
      canonicalUrl: `https://open.spotify.com/${kind}/${id}`,
      extractedSubtype: kind === 'track' ? 'single' : kind === 'album' ? 'album' : 'podcast',
    };
  } catch (error) {
    console.warn('[touched.page] Invalid URL during Spotify match:', error);
    return undefined;
  }
}

interface SpotifyNextData {
  title?: string;
  creatorText?: string;
  releaseYear?: number;
  coverUrl?: string;
}

function extractSpotifyNextData(document: Document): SpotifyNextData | undefined {
  const raw = document.querySelector('script#__NEXT_DATA__')?.textContent?.trim();
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const props = parsed?.props as Record<string, unknown> | undefined;
    const pageProps = props?.pageProps as Record<string, unknown> | undefined;
    const state = pageProps?.state as Record<string, unknown> | undefined;
    const data = state?.data as Record<string, unknown> | undefined;
    const entity = data?.entity as Record<string, unknown> | undefined;
    if (!entity || typeof entity !== 'object') return undefined;
    const rawTitle = typeof entity.title === 'string'
      ? entity.title
      : typeof entity.name === 'string'
        ? entity.name
        : undefined;
    const artists = Array.isArray(entity.artists)
      ? joinSanitizedCreators(
          entity.artists.map((a) => (a && typeof a === 'object' ? (a as Record<string, unknown>).name : a)),
        )
      : undefined;
    const subtitle = typeof entity.subtitle === 'string' ? sanitizeCreatorText(entity.subtitle, 200) : undefined;
    const releaseObj = entity.releaseDate as Record<string, unknown> | string | undefined;
    const releaseRaw = typeof releaseObj === 'string'
      ? releaseObj
      : releaseObj && typeof releaseObj === 'object' && typeof releaseObj.isoString === 'string'
        ? releaseObj.isoString
        : '';
    const coverObj = entity.coverArt as Record<string, unknown> | undefined;
    const coverSources = Array.isArray(coverObj?.sources) ? coverObj.sources : [];
    const firstCover = coverSources.find(
      (s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && typeof (s as Record<string, unknown>).url === 'string'),
    );
    const coverUrl = typeof firstCover?.url === 'string' ? firstCover.url : undefined;
    return {
      ...(rawTitle ? { title: cleanTitle(rawTitle) } : {}),
      ...(artists || subtitle ? { creatorText: artists || subtitle } : {}),
      ...(year(releaseRaw) ? { releaseYear: year(releaseRaw) } : {}),
      ...(coverUrl ? { coverUrl } : {}),
    };
  } catch (error) {
    console.warn('[touched.page] Skipping invalid Spotify __NEXT_DATA__:', error);
    return undefined;
  }
}

function extractSpotifyArtistFromDescription(desc: string, extractedTitle: string): string | undefined {
  const collapsed = text(desc);
  if (!collapsed) return undefined;
  const cleaned = collapsed.replace(/^Listen\s+to\s+.+?\s+on\s+Spotify\.\s*/i, '').trim();
  const parts = cleaned.split(/\s*·\s*/).map((p) => text(p)).filter(Boolean);
  if (parts.length >= 2) {
    let candidate: string | undefined;
    if (SPOTIFY_PODCAST_PREFIX_RE.test(parts[0])) {
      candidate = parts[1];
    } else if (SPOTIFY_MUSIC_TYPE_PREFIX_RE.test(parts[0])) {
      if (parts.length === 3 && /^(?:18|19|20|21)\d{2}\.?$/.test(parts[2]) && parts[1].toLowerCase() !== extractedTitle.toLowerCase()) {
        candidate = parts[1];
      }
    } else {
      candidate = parts[0];
    }
    if (candidate && !SPOTIFY_DESC_NOISE_RE.test(candidate)) {
      return sanitizeCreatorText(candidate, 200);
    }
  }
  const epMatch = collapsed.match(/^Listen\s+to\s+this\s+episode\s+from\s+(.+?)\s+on\s+Spotify(?:\.|$)/i);
  return epMatch ? sanitizeCreatorText(epMatch[1], 200) : undefined;
}

function extractSpotifyArtistFromTitle(rawTitle: string): string | undefined {
  const withoutBranding = text(rawTitle).replace(SPOTIFY_TITLE_SUFFIX_RE, '').trim();
  if (!withoutBranding) return undefined;
  const match = withoutBranding.match(
    /\s[-–—]\s*(?:Album|Single|EP|Compilation|Track|Song(?:\s*(?:,\s*Lyrics\s*,?\s*and\s+Music\s+Video|\s+and\s+Lyrics))?)\s+by\s+(.+)$/i,
  );
  return match ? sanitizeCreatorText(match[1], 200) : undefined;
}

function extractSpotifyYearFromDescription(desc: string): number | undefined {
  const cleaned = text(desc);
  if (!cleaned) return undefined;
  const parts = cleaned.split(/\s*·\s*/).map((p) => text(p).replace(/\.+$/, ''));
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^(?:18|19|20|21)\d{2}$/.test(parts[i])) return Number(parts[i]);
  }
  return year(cleaned);
}

export const extractJsonLd = extractJsonLdFromDocument;

function metadata(document: Document, url: string, data: Record<string, unknown>[]): ExtractedWorkCandidate {
  const meta = (key: string): string => select(document, `meta[property="${key}"]@content, meta[name="${key}"]@content`);
  const work = data.find((item) => category(stringValue(item['@type'])) !== 'other')
    ?? data.find((item) => typeof item.name === 'string') ?? {};
  const rawCanonical = normalized(absolute(select(document, 'link[rel="canonical"]@href'), url) ?? url);
  const spotify = matchSpotifyUrl(url) ?? matchSpotifyUrl(rawCanonical);
  const canonicalUrl = spotify ? spotify.canonicalUrl : rawCanonical;
  const type = meta('og:type');
  const extractedCategory = spotify
    ? 'audio'
    : (category(type) !== 'other' ? category(type) : category(stringValue(work['@type'])));
  const rawOgTitle = meta('og:title');
  const rawDocTitle = select(document, 'title');
  const spotifyNextData = spotify ? extractSpotifyNextData(document) : undefined;
  let extractedTitle = cleanSpotifyTitle(
    cleanTitle(rawOgTitle || stringValue(work.name) || rawDocTitle),
    Boolean(spotify),
  );
  if (spotify && (!extractedTitle || /^Spotify(?:\s*[–-]\s*Web\s+Player.*)?$/i.test(extractedTitle))) {
    if (spotifyNextData?.title) extractedTitle = cleanSpotifyTitle(spotifyNextData.title, true);
  }
  const namespace = spotify ? 'spotify' : new URL(canonicalUrl).hostname;
  const externalId = spotify ? spotify.externalId : canonicalUrl;
  const ogDescription = meta('og:description');
  const metaDescription = meta('description');
  const musicianDescriptions = joinSanitizedCreators(
    [...document.querySelectorAll('meta[name="music:musician_description"], meta[property="music:musician_description"]')]
      .map((node) => node.getAttribute('content')),
  );
  const jsonLdCreator =
    creatorFromJsonLd(work.author)
    ?? creatorFromJsonLd(work.creator)
    ?? creatorFromJsonLd(work.director)
    ?? creatorFromJsonLd(work.byArtist);
  const creatorText = spotify
    ? musicianDescriptions
      ?? spotifyNextData?.creatorText
      ?? jsonLdCreator
      ?? extractSpotifyArtistFromDescription(ogDescription, extractedTitle)
      ?? extractSpotifyArtistFromDescription(metaDescription, extractedTitle)
      ?? extractSpotifyArtistFromTitle(rawDocTitle)
      ?? extractSpotifyArtistFromTitle(rawOgTitle)
      ?? sanitizeCreatorText(meta('author'), 200)
    : jsonLdCreator
      ?? musicianDescriptions
      ?? sanitizeCreatorText(meta('author'), 200);
  const releaseYear = year(stringValue(work.datePublished))
    ?? year(meta('music:release_date'))
    ?? (spotify
      ? extractSpotifyYearFromDescription(ogDescription)
        ?? extractSpotifyYearFromDescription(metaDescription)
        ?? spotifyNextData?.releaseYear
      : undefined);
  const supplemental = extractSupplementalTitles({
    document,
    namespace,
    extractedTitle,
    jsonLdItems: data,
  });
  return {
    namespace,
    externalId,
    rawUrl: url,
    canonicalUrl,
    extractedTitle,
    ...(supplemental.originalTitle ? { originalTitle: supplemental.originalTitle } : {}),
    ...(supplemental.localizedTitles ? { localizedTitles: supplemental.localizedTitles } : {}),
    extractedCoverUrl: absolute(meta('og:image') || stringValue(work.image) || spotifyNextData?.coverUrl || '', canonicalUrl),
    extractedCategory,
    ...(spotify ? { extractedSubtype: spotify.extractedSubtype } : {}),
    releaseYear,
    creatorText: sanitizeCreatorText(creatorText, 200),
    extractionMethod: 'opengraph',
    rawMetadata: { openGraphType: type, jsonLd: data },
  };
}

function interpolate(template: string, match: RegExpMatchArray): string {
  return template.replace(/\$(\d+)/g, (_, index: string) => match[Number(index)] ?? '');
}

function applyRule(rule: SiteRule, match: RegExpMatchArray, document: Document, fallback: ExtractedWorkCandidate): ExtractedWorkCandidate | undefined {
  const extract = rule.extract;
  const externalId = /\$\d+/.test(extract.externalId)
    ? interpolate(extract.externalId, match) : select(document, extract.externalId);
  if (!externalId) return undefined;
  const canonical = absolute(interpolate(extract.canonicalUrlTemplate, match), fallback.rawUrl);
  if (!canonical) return undefined;
  const canonicalUrl = new URL(canonical);
  const original = new URL(fallback.rawUrl);
  for (const key of rule.preserveQueryParams ?? []) {
    if (original.searchParams.has(key)) canonicalUrl.searchParams.set(key, original.searchParams.get(key)!);
  }
  canonicalUrl.hash = '';
  let extractedCategory = extract.defaultCategory;
  for (const [group, mapping] of Object.entries(extract.categoryByCaptureGroup ?? {})) {
    extractedCategory = mapping[interpolate(group.startsWith('$') ? group : `$${group}`, match)] ?? extractedCategory;
  }
  if (extract.categoryBySelector) {
    const matchedLabel = select(document, extract.categoryBySelector.selector);
    if (matchedLabel) {
      for (const [needle, mapped] of Object.entries(extract.categoryBySelector.mapping)) {
        if (matchedLabel.toLowerCase().includes(needle.toLowerCase())) {
          extractedCategory = mapped;
          break;
        }
      }
    }
  }
  const extractedTitle = cleanTitle(select(document, extract.titleSelector)) || fallback.extractedTitle;
  const jsonLdItems = Array.isArray(fallback.rawMetadata.jsonLd)
    ? (fallback.rawMetadata.jsonLd as Record<string, unknown>[])
    : [];
  const supplemental = extractSupplementalTitles({
    document,
    namespace: rule.namespace,
    extractedTitle,
    originalTitleSelector: extract.originalTitleSelector,
    jsonLdItems,
  });
  return {
    ...fallback,
    namespace: rule.namespace, externalId, canonicalUrl: canonicalUrl.href,
    extractedTitle,
    originalTitle: supplemental.originalTitle ?? fallback.originalTitle,
    localizedTitles: supplemental.localizedTitles ?? fallback.localizedTitles,
    extractedCoverUrl: absolute(select(document, extract.coverSelector), canonicalUrl.href) ?? fallback.extractedCoverUrl,
    extractedCategory,
    extractedSubtype: extract.defaultSubtype,
    releaseYear: year(select(document, extract.yearSelector)) ?? fallback.releaseYear,
    creatorText: sanitizeCreatorText(select(document, extract.creatorSelector), 200)
      ?? sanitizeCreatorText(fallback.creatorText, 200),
    partContext: select(document, extract.partContextSelector) || undefined,
    extractionMethod: 'site_rule',
    rawMetadata: { ...fallback.rawMetadata, ruleId: rule.id, ruleName: rule.name, captures: [...match] },
  };
}

/** Pure HTML parsing: no page scripts, network access, or Node-only APIs. */
export async function extractFromHtmlAndUrl({ url, html, customRules = [], declarativeRules, aiExtractor }: {
  url: string; html: string; customRules?: SiteRule[]; declarativeRules?: DeclarativeSiteRule[]; aiExtractor?: AiFallbackExtractor;
}): Promise<ExtractedWorkCandidate> {
  if (!absolute(url, url)) throw new Error('Expected an absolute HTTP(S) URL');
  const mirrorMatch = matchMirrorSourceUrl(url);
  const effectiveUrl = mirrorMatch ? mirrorMatch.canonicalUrl : url;
  const { document } = parseHTML(html);
  const jsonLdItems = extractJsonLd(document);
  let candidate = metadata(document, effectiveUrl, jsonLdItems);
  if (mirrorMatch) {
    candidate = {
      ...candidate,
      namespace: mirrorMatch.namespace,
      externalId: mirrorMatch.externalId,
      rawUrl: mirrorMatch.canonicalUrl,
      canonicalUrl: mirrorMatch.canonicalUrl,
      ...(mirrorMatch.mediaTypeHint ? { extractedCategory: mirrorMatch.mediaTypeHint === 'film' ? 'screen' : mirrorMatch.mediaTypeHint } : {}),
      ...(mirrorMatch.subtypeHint ? { extractedSubtype: mirrorMatch.subtypeHint } : {}),
      rawMetadata: { ...candidate.rawMetadata, mirrorSourceUrl: url },
    };
  }
  let matchedBuiltin = false;
  for (const input of [...customRules, ...builtinRules]) {
    const parsed = SiteRuleSchema.safeParse(input);
    if (!parsed.success) continue;
    const match = effectiveUrl.match(new RegExp(parsed.data.urlPattern));
    if (!match) continue;
    const extracted = applyRule(parsed.data, match, document, candidate);
    if (extracted) {
      candidate = extracted;
      matchedBuiltin = true;
      break;
    }
  }
  if (!matchedBuiltin && declarativeRules?.length) {
    const warnings: string[] = [];
    const extracted = extractWithDeclarativeRules({ url: effectiveUrl, document, rules: declarativeRules, fallback: candidate, jsonLdItems, warnings });
    if (extracted) candidate = extracted.candidate;
    else if (warnings.length) candidate = { ...candidate, rawMetadata: { ...candidate.rawMetadata, warnings } };
  }
  if (aiExtractor && (!candidate.extractedTitle || candidate.extractedCategory === 'other')) {
    const summary = JSON.stringify({
      title: select(document, 'title').slice(0, 500),
      meta: [...document.querySelectorAll('meta')].slice(0, 20).map((node) => ({
        name: text(node.getAttribute('property') || node.getAttribute('name')).slice(0, 100),
        content: text(node.getAttribute('content')).slice(0, 300),
      })),
      headings: [...document.querySelectorAll('main h1, main h2, h1, h2')].slice(0, 8).map((node) => text(node.textContent).slice(0, 200)),
      paragraph: select(document, 'main p, article p, p').slice(0, 1000),
    });
    const inferred = await aiExtractor({ url: effectiveUrl, summary, candidate });
    if (inferred) {
      // AI may enrich descriptive fields, never overwrite a deterministic source identity.
      candidate = {
        ...candidate,
        extractedTitle: cleanTitle(inferred.extractedTitle || candidate.extractedTitle),
        extractedCategory: WorkCategorySchema.safeParse(inferred.extractedCategory).success
          ? inferred.extractedCategory! : candidate.extractedCategory,
        extractedCoverUrl: absolute(inferred.extractedCoverUrl ?? '', candidate.canonicalUrl) ?? candidate.extractedCoverUrl,
        extractedSubtype: inferred.extractedSubtype ?? candidate.extractedSubtype,
        releaseYear: inferred.releaseYear ?? candidate.releaseYear,
        creatorText: sanitizeCreatorText(inferred.creatorText, 200) ?? sanitizeCreatorText(candidate.creatorText, 200),
        partContext: inferred.partContext ?? candidate.partContext,
        extractionMethod: 'ai_fallback',
        rawMetadata: { ...candidate.rawMetadata, ai: inferred.rawMetadata ?? {} },
      };
    }
  }
  const isNsfw = detectNsfwSignal({ namespace: candidate.namespace, url: effectiveUrl, html, rawMetadata: candidate.rawMetadata });
  return { ...candidate, creatorText: sanitizeCreatorText(candidate.creatorText, 200), isNsfw };
}
