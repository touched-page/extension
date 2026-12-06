import { sanitizeCreatorText } from '../vendor/shared/index.js';
import { DeclarativeSiteRuleSchema, isSafeJsonLdPath, mapDeclarativeCategoryToWorkCategory, prepareSafeRegex, type DeclarativeSiteRule, type ExtractorStep } from './declarative-schema';
import { detectLocaleForExtractedTitle, extractSupplementalTitles } from './title-extractor';
import type { ExtractedWorkCandidate } from './types';

export interface DeclarativeMatchResult {
  candidate: ExtractedWorkCandidate;
  matchedRule: DeclarativeSiteRule;
  warnings: string[];
}

const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();
const own = (value: unknown, key: string): unknown => value && typeof value === 'object' &&
  Object.prototype.hasOwnProperty.call(value, key) ? (value as Record<string, unknown>)[key] : undefined;

export function hostMatchesRule(hostname: string, ruleHosts: string[]): boolean {
  const host = hostname.toLowerCase();
  return ruleHosts.some(ruleHost => {
    const domain = ruleHost.replace(/^\*\./, '').toLowerCase();
    return host === domain || host.endsWith(`.${domain}`);
  });
}

export function extractJsonLdFromDocument(document: Document): Record<string, unknown>[] {
  const items: Record<string, unknown>[] = [];
  for (const node of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const pending: unknown[] = [JSON.parse(node.textContent ?? '')];
      while (pending.length > 0) {
        const value = pending.pop();
        if (Array.isArray(value)) {
          for (let i = value.length - 1; i >= 0; i--) pending.push(value[i]);
        } else if (value && typeof value === 'object') {
          items.push(value as Record<string, unknown>);
          pending.push(own(value, 'mainEntity'), own(value, '@graph'));
        }
      }
    } catch (error) {
      void error;
      console.warn('[touched.page] Skipping invalid JSON-LD');
    }
  }
  return items;
}

export function extractJsonLdPath(items: Record<string, unknown>[], path: string): string[] {
  if (!isSafeJsonLdPath(path)) return [];
  const segments = path.split(/[.[\]]/).filter(Boolean);
  if (segments.length === 0) return [];
  const values: string[] = [];
  for (const item of items) {
    const pending: { value: unknown; index: number }[] = [{ value: item, index: 0 }];
    const visited = new WeakMap<object, Set<number>>();
    while (pending.length > 0) {
      const { value, index } = pending.pop()!;
      if (value && typeof value === 'object') {
        const indexes = visited.get(value) ?? new Set<number>();
        if (indexes.has(index)) continue;
        indexes.add(index);
        visited.set(value, indexes);
      }
      const key = segments[index];
      if (Array.isArray(value) && (key === undefined || !/^\d+$/.test(key))) {
        for (let i = value.length - 1; i >= 0; i--) pending.push({ value: own(value, String(i)), index });
      } else if (key !== undefined) {
        const child = own(value, key);
        if (child !== undefined) pending.push({ value: child, index: index + 1 });
      } else {
        const leaf = typeof value === 'string' ? value : ['name', 'url', 'contentUrl']
          .map(field => own(value, field))
          .find(field => typeof field === 'string' && field.trim());
        if (typeof leaf === 'string' && leaf.trim()) values.push(leaf.trim());
      }
    }
  }
  return values;
}

function httpUrl(value: string, base?: string): URL | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value, base);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password ? url : undefined;
  } catch (error) {
    void error;
    return undefined;
  }
}

function matchRegex(value: string, pattern: string, warn: (message: string) => void): RegExpMatchArray | null {
  try {
    const regex = prepareSafeRegex(pattern, value.length);
    if (!regex) {
      warn('Regular expression exceeded the safety limits');
      return null;
    }
    return value.match(regex);
  } catch (error) {
    void error;
    warn('Regular expression could not be evaluated');
    return null;
  }
}

function valueWithPattern(value: string, pattern: string | undefined, group: number | undefined, warn: (message: string) => void): string {
  if (!value || pattern === undefined) return clean(value);
  const match = matchRegex(value, pattern, warn);
  return clean(match?.[group ?? 1] ?? match?.[0]);
}

function extractId(rule: DeclarativeSiteRule, pathMatch: RegExpMatchArray, url: URL, document: Document, warn: (message: string) => void): string {
  const { from, pattern, group, param, selector, attr } = rule.externalId;
  if (from === 'path') return pattern ? valueWithPattern(url.pathname, pattern, group, warn) : clean(pathMatch[group ?? 1] ?? pathMatch[0]);
  if (from === 'query') return valueWithPattern(url.searchParams.get(param!) ?? '', pattern, group, warn);
  let css = selector!;
  if (from === 'meta' && !css.includes('[') && !css.startsWith('meta')) {
    const escaped = css.replace(/["\\\n\r\f]/g, c => `\\${c.charCodeAt(0).toString(16)} `);
    css = `meta[property="${escaped}"], meta[name="${escaped}"]`;
  }
  try {
    const node = document.querySelector(css);
    const name = attr ?? (from === 'meta' ? 'content' : undefined);
    return valueWithPattern((name ? node?.getAttribute(name) : node?.textContent)?.trim() ?? '', pattern, group, warn);
  } catch (error) {
    void error;
    warn('Invalid external ID selector');
    return '';
  }
}

export function extractWithDeclarativeRules({ url, document, rules, fallback, jsonLdItems, warnings = [] }: {
  url: string;
  document: Document;
  rules: DeclarativeSiteRule[];
  fallback: ExtractedWorkCandidate;
  jsonLdItems?: Record<string, unknown>[];
  warnings?: string[];
}): DeclarativeMatchResult | undefined {
  const urlObj = httpUrl(url);
  if (!urlObj) return undefined;
  const items = jsonLdItems ?? extractJsonLdFromDocument(document);
  for (const [index, input] of rules.entries()) {
    const parsed = DeclarativeSiteRuleSchema.safeParse(input);
    if (!parsed.success) {
      warnings.push(`Invalid declarative rule at position ${index + 1}`);
      continue;
    }
    const rule = parsed.data;
    if (!hostMatchesRule(urlObj.hostname, rule.hosts)) continue;
    const warn = (message: string) => {
      const warning = `${rule.id}: ${message}`;
      if (!warnings.includes(warning)) warnings.push(warning);
    };
    const pathMatch = matchRegex(urlObj.pathname, rule.pathPattern, warn);
    if (!pathMatch) continue;
    const rawExternalId = extractId(rule, pathMatch, urlObj, document, warn);
    const externalId = rule.namespace === 'xbox' ? rawExternalId.toUpperCase() : rawExternalId;
    if (!externalId) {
      warn('External ID could not be extracted');
      continue;
    }
    const canonical = rule.canonicalUrlTemplate?.replace(/\{id\}|\{host\}|\$[1-9]/g, token =>
      token === '{id}' ? externalId : token === '{host}' ? urlObj.hostname : pathMatch[Number(token[1])] ?? (token === '$1' ? externalId : ''));
    const canonicalObj = canonical && httpUrl(canonical);
    if (canonical !== undefined && !canonicalObj) warn('Invalid canonical URL');
    if (canonicalObj) canonicalObj.hash = '';
    const canonicalUrl = canonicalObj ? canonicalObj.href : fallback.canonicalUrl;

    function* values(field: string, steps: ExtractorStep[] = []): Generator<string> {
      for (const step of steps) {
        const apply = (value: string | null) => valueWithPattern(value?.trim() ?? '', step.regex, step.group, message => warn(`${field}: ${message}`));
        if (step.selector) {
          try {
            for (const node of document.querySelectorAll(step.selector)) {
              const value = apply(step.attr ? node.getAttribute(step.attr) : node.textContent);
              if (value) yield value;
            }
          } catch (error) {
            void error;
            warn(`${field}: invalid selector`);
          }
        }
        if (step.jsonLdPath) {
          for (const raw of extractJsonLdPath(items, step.jsonLdPath)) {
            const value = apply(raw);
            if (value) yield value;
          }
        }
      }
    }
    function first<T>(field: string, steps: ExtractorStep[] | undefined, convert: (value: string) => T | undefined): T | undefined {
      for (const text of values(field, steps)) {
        const value = convert(text);
        if (value !== undefined) return value;
      }
      return undefined;
    }

    const { extract } = rule;
    const same = (value: string) => value;
    const extractedTitle = first('title', extract.title, same) ?? fallback.extractedTitle;
    const supplemental = extractSupplementalTitles({ document, namespace: rule.namespace, extractedTitle, jsonLdItems: items });
    const originalTitle = first('originalTitle', extract.originalTitle, same) ?? supplemental.originalTitle ?? fallback.originalTitle;
    const localizedTitles: Record<string, string[]> = {};
    function addTitle(raw: string, locale = detectLocaleForExtractedTitle(raw, rule.namespace)) {
      const title = Array.from(clean(raw)).slice(0, 300).join('').trim();
      if (!title || /^https?:\/\//i.test(title)) return;
      const titles = localizedTitles[locale] ?? (localizedTitles[locale] = []);
      if (titles.length < 8 && !titles.some(value => value.toLowerCase() === title.toLowerCase())) titles.push(title);
    }
    for (const title of values('localizedTitles', extract.localizedTitles)) addTitle(title);
    if (originalTitle && originalTitle.toLowerCase() !== extractedTitle.toLowerCase()) addTitle(originalTitle);
    for (const titleMap of [supplemental.localizedTitles, fallback.localizedTitles]) {
      for (const [locale, titles] of Object.entries(titleMap ?? {})) for (const title of titles) addTitle(title, locale);
    }

    const candidate: ExtractedWorkCandidate = {
      ...fallback,
      namespace: rule.namespace, externalId, canonicalUrl, extractedTitle,
      originalTitle: originalTitle?.toLowerCase() === extractedTitle.toLowerCase() ? undefined : originalTitle,
      localizedTitles: Object.keys(localizedTitles).length ? localizedTitles : undefined,
      extractedCategory: mapDeclarativeCategoryToWorkCategory(rule.category),
      extractedSubtype: first('subtype', extract.subtype, value => value.slice(0, 60)) ?? rule.subtype,
      extractedCoverUrl: first('cover', extract.cover, value => httpUrl(value, canonicalUrl)?.href) ?? fallback.extractedCoverUrl,
      creatorText: first('creator', extract.creator, value => sanitizeCreatorText(value, 200))
        ?? sanitizeCreatorText(fallback.creatorText, 200),
      releaseYear: first('releaseYear', extract.releaseYear, value => {
        const match = /\b(?:18|19|20|21)\d{2}\b/.exec(value);
        return match ? Number(match[0]) : undefined;
      }) ?? fallback.releaseYear,
      ...(rule.badge ? { matchedRuleBadge: rule.badge } : {}),
      extractionMethod: 'site_rule',
      rawMetadata: {
        ...fallback.rawMetadata,
        ruleId: rule.id,
        declarativeRuleId: rule.id,
        declarativeRuleName: rule.name,
        ...(rule.badge ? { declarativeRuleBadge: rule.badge } : {}),
        warnings,
      },
    };
    return { candidate, matchedRule: rule, warnings };
  }
  return undefined;
}
