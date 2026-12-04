import { parseHTML } from 'linkedom';
import { matchMirrorSourceUrl } from '../vendor/shared/index.js';
import { builtinRules } from './builtin-rules';
import { extractJsonLdFromDocument, extractWithDeclarativeRules } from './declarative-engine';
import type { DeclarativeSiteRule } from './declarative-schema';
import { detectNsfwSignal } from './nsfw-detector';
import { extractSupplementalTitles } from './title-extractor';
import { SiteRuleSchema, WorkCategorySchema, type AiFallbackExtractor, type ExtractedWorkCandidate, type SiteRule, type WorkCategory } from './types';

const text = (value: string | null | undefined): string => (value ?? '').replace(/\s+/g, ' ').trim();
const cleanTitle = (value: string): string =>
  text(value)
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

export const extractJsonLd = extractJsonLdFromDocument;

function metadata(document: Document, url: string, data: Record<string, unknown>[]): ExtractedWorkCandidate {
  const meta = (key: string): string => select(document, `meta[property="${key}"]@content, meta[name="${key}"]@content`);
  const work = data.find((item) => category(stringValue(item['@type'])) !== 'other')
    ?? data.find((item) => typeof item.name === 'string') ?? {};
  const canonicalUrl = normalized(absolute(select(document, 'link[rel="canonical"]@href'), url) ?? url);
  const type = meta('og:type');
  const extractedCategory = category(type) !== 'other' ? category(type) : category(stringValue(work['@type']));
  const extractedTitle = cleanTitle(meta('og:title') || stringValue(work.name) || select(document, 'title'));
  const namespace = new URL(canonicalUrl).hostname;
  const supplemental = extractSupplementalTitles({
    document,
    namespace,
    extractedTitle,
    jsonLdItems: data,
  });
  return {
    namespace,
    externalId: canonicalUrl,
    rawUrl: url,
    canonicalUrl,
    extractedTitle,
    ...(supplemental.originalTitle ? { originalTitle: supplemental.originalTitle } : {}),
    ...(supplemental.localizedTitles ? { localizedTitles: supplemental.localizedTitles } : {}),
    extractedCoverUrl: absolute(meta('og:image') || stringValue(work.image), canonicalUrl),
    extractedCategory,
    releaseYear: year(stringValue(work.datePublished)),
    creatorText: stringValue(work.author ?? work.creator ?? work.director) || undefined,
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
    creatorText: select(document, extract.creatorSelector) || fallback.creatorText,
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
        creatorText: inferred.creatorText ?? candidate.creatorText,
        partContext: inferred.partContext ?? candidate.partContext,
        extractionMethod: 'ai_fallback',
        rawMetadata: { ...candidate.rawMetadata, ai: inferred.rawMetadata ?? {} },
      };
    }
  }
  const isNsfw = detectNsfwSignal({ namespace: candidate.namespace, url: effectiveUrl, html, rawMetadata: candidate.rawMetadata });
  return { ...candidate, isNsfw };
}
