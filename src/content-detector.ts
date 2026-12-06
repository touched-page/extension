import { sanitizeCreatorText, validateRuleBadge, type DeclarativeRuleBadge } from './vendor/shared/index.js';
import {
  extractFromHtmlAndUrl,
  type DeclarativeSiteRule,
  type ExtractedWorkCandidate,
  type SiteRule,
} from './site-rules/index.js';

export interface PageDetectionResult {
  type: 'PAGE_DETECTED';
  work: Omit<ExtractedWorkCandidate, 'rawMetadata' | 'matchedRuleBadge'> & {
    matchedRuleBadge?: DeclarativeRuleBadge;
  };
}
export interface PageTestResult {
  detection: PageDetectionResult;
  matchKind: 'builtin' | 'declarative' | 'opengraph';
  matchedRuleId?: string;
  matchedRuleName?: string;
  matchedRuleBadge?: DeclarativeRuleBadge;
  warnings: string[];
}

interface DetectionInput { url: string; html: string; customRules?: SiteRule[]; declarativeRules?: DeclarativeSiteRule[] }
const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 4000);
function sanitizeLocalizedTitles(raw?: Record<string, string[]>): Record<string, string[]> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, string[]> = {};
  for (const [locale, values] of Object.entries(raw)) {
    const key = clean(locale).trim().slice(0, 16);
    if (!key || !Array.isArray(values)) continue;
    const cleaned = values
      .filter((v): v is string => typeof v === 'string')
      .map(v => clean(v).trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 8);
    if (cleaned.length > 0) out[key] = cleaned;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
function sanitizeRuleBadge(raw: unknown): DeclarativeRuleBadge | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const parsed = validateRuleBadge(raw);
  return parsed.ok ? parsed.badge : undefined;
}
function sanitizeDetection(candidate: ExtractedWorkCandidate): PageDetectionResult {
  const originalTitle = candidate.originalTitle ? clean(candidate.originalTitle).trim().slice(0, 300) || undefined : undefined;
  const localizedTitles = sanitizeLocalizedTitles(candidate.localizedTitles);
  const matchedRuleBadge = sanitizeRuleBadge(candidate.matchedRuleBadge);
  const creatorText = candidate.creatorText
    ? sanitizeCreatorText(clean(candidate.creatorText), 200)
    : undefined;
  // Explicit allowlist: no arbitrary metadata/HTML or settings may cross this boundary.
  const work: PageDetectionResult['work'] = {
    namespace: clean(candidate.namespace), externalId: clean(candidate.externalId),
    rawUrl: candidate.rawUrl, canonicalUrl: candidate.canonicalUrl,
    extractedTitle: clean(candidate.extractedTitle),
    ...(originalTitle ? { originalTitle } : {}),
    ...(localizedTitles ? { localizedTitles } : {}),
    extractedCategory: candidate.extractedCategory,
    extractedCoverUrl: candidate.extractedCoverUrl, extractedSubtype: candidate.extractedSubtype,
    partContext: candidate.partContext && clean(candidate.partContext),
    creatorText, releaseYear: candidate.releaseYear,
    ...(typeof candidate.isNsfw === 'boolean' ? { isNsfw: candidate.isNsfw } : {}),
    ...(matchedRuleBadge ? { matchedRuleBadge } : {}),
    extractionMethod: candidate.extractionMethod,
  };
  return { type: 'PAGE_DETECTED', work };
}

/** Pure detector: no storage, credentials, window messaging or host DOM writes. */
export async function detectPage(input: DetectionInput): Promise<PageDetectionResult> {
  const { url, html, customRules, declarativeRules } = input;
  return sanitizeDetection(await extractFromHtmlAndUrl({ url, html, customRules, declarativeRules }));
}

export async function testPageDetection(input: DetectionInput): Promise<PageTestResult> {
  const { url, html, customRules, declarativeRules } = input;
  const candidate = await extractFromHtmlAndUrl({ url, html, customRules, declarativeRules });
  const { ruleId, ruleName, declarativeRuleId, declarativeRuleName, warnings } = candidate.rawMetadata;
  const declarative = typeof declarativeRuleId === 'string';
  const id = declarative ? declarativeRuleId : ruleId;
  const name = declarative ? declarativeRuleName : ruleName;
  const detection = sanitizeDetection(candidate);
  return {
    detection,
    matchKind: declarative ? 'declarative' : typeof ruleId === 'string' ? 'builtin' : 'opengraph',
    ...(typeof id === 'string' ? { matchedRuleId: clean(id) } : {}),
    ...(typeof name === 'string' ? { matchedRuleName: clean(name) } : {}),
    ...(detection.work.matchedRuleBadge ? { matchedRuleBadge: detection.work.matchedRuleBadge } : {}),
    warnings: Array.isArray(warnings) ? warnings.filter((warning): warning is string => typeof warning === 'string').map(clean) : [],
  };
}

export interface ContentMessenger { sendMessage(message: unknown): Promise<unknown> }
async function getDetectionInput(document: Document, runtime: ContentMessenger): Promise<DetectionInput> {
  const response = await runtime.sendMessage({ type: 'GET_SITE_RULES' }) as {
    customSiteRules?: SiteRule[];
    declarativeRules?: DeclarativeSiteRule[];
  } | undefined;
  return {
    url: document.URL,
    html: document.documentElement.outerHTML,
    customRules: response?.customSiteRules,
    declarativeRules: response?.declarativeRules,
  };
}

export async function detectActiveDocument(document: Document, runtime: ContentMessenger): Promise<PageDetectionResult> {
  const result = await detectPage(await getDetectionInput(document, runtime));
  await runtime.sendMessage(result);
  return result;
}

export async function testActiveDocument(document: Document, runtime: ContentMessenger): Promise<PageTestResult> {
  return testPageDetection(await getDetectionInput(document, runtime));
}
