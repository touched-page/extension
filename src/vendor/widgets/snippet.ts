import {
  TouchedWorkCardElement,
  type WorkCardProps,
  type WorkCardSource,
  escapeHtml,
  sanitizeUrl,
  parseWorkCardSourcesAttr,
  getRatingSemanticLabel,
  normalizeCategory,
  normalizeRating,
  normalizeStatus,
  normalizeSystemList,
  normalizeTheme,
} from './work-card.js';

export const WORK_CARD_TAG = 'touched-work-card';
export const DEFAULT_PLATFORM_ORIGIN = 'https://touched.page';
export const WIDGET_SCRIPT_TAG = '<script async src="https://touched.page/widgets.js"></script>';

export function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;');
}

export function unescapeHtmlAttribute(value: string): string {
  return value
    .replace(/&#39;/g, "'")
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

/**
 * Generates a clean, self-contained `<touched-work-card ...></touched-work-card>` HTML snippet
 * suitable for pasting directly into Markdown / Astro / Hugo / Hexo blog posts.
 */
export function generateWorkCardHtml(props: WorkCardProps, options?: { includeScript?: boolean; scriptSrc?: string; origin?: string }): string {
  const baseOrigin = (options?.origin || (typeof process !== 'undefined' && process.env?.WEB_ORIGIN) || DEFAULT_PLATFORM_ORIGIN).replace(/\/+$/, '');
  const attrs: Array<[string, string]> = [];

  if (props.workUrl && props.workUrl.trim()) {
    attrs.push(['work-url', props.workUrl.trim()]);
  }

  const dedupedSources: WorkCardSource[] = [];
  if (props.sources && props.sources.length > 0) {
    const seenUrls = new Set<string>();
    for (const s of props.sources) {
      const safeUrl = sanitizeUrl(s?.url);
      if (!safeUrl) continue;
      const key = safeUrl.replace(/\/+$/, '');
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);
      const namespace = s.namespace?.trim();
      const label = s.label?.trim();
      dedupedSources.push({
        ...(namespace ? { namespace } : {}),
        ...(label ? { label } : {}),
        url: safeUrl,
      });
    }
    if (dedupedSources.length > 0) {
      attrs.push(['work-sources', JSON.stringify(dedupedSources)]);
    }
  }

  attrs.push(['work-title', props.workTitle ?? '']);

  if (props.category) {
    attrs.push(['category', normalizeCategory(props.category)]);
  }

  if (props.subtype && props.subtype.trim()) {
    attrs.push(['subtype', props.subtype.trim()]);
  }

  if (props.coverUrl && props.coverUrl.trim()) {
    attrs.push(['cover-url', props.coverUrl.trim()]);
  }

  const rating = normalizeRating(props.rating);
  if (rating !== undefined) {
    attrs.push(['rating', String(rating)]);
  }

  const status = normalizeStatus(props.status);
  const statusText = normalizeStatus(props.statusText || props.partContext);
  if (statusText?.trim()) attrs.push(['status-text', statusText.trim()]);
  if (props.systemList) attrs.push(['system-list', props.systemList]);
  if (props.hideUnratedBadge) attrs.push(['hide-unrated-badge', 'true']);
  if (status) {
    attrs.push(['status', status]);
  }

  if (props.note !== undefined && props.note !== '') {
    attrs.push(['note', props.note]);
  }

  if (props.partContext && props.partContext.trim()) {
    attrs.push(['part-context', props.partContext.trim()]);
  }

  if (props.discussUrl && props.discussUrl.trim()) {
    attrs.push(['discuss-url', props.discussUrl.trim()]);
  }

  if (props.theme && props.theme !== 'auto') {
    attrs.push(['theme', normalizeTheme(props.theme)]);
  }

  const formattedAttrs = attrs
    .map(([name, val]) => `  ${name}="${escapeHtmlAttribute(val)}"`)
    .join('\n');

  const title = props.workTitle ?? '';
  const safeWorkUrl = sanitizeUrl(props.workUrl) || dedupedSources[0]?.url;
  const titleHtml = safeWorkUrl
    ? `<a href="${escapeHtml(safeWorkUrl)}" target="_blank" rel="noopener noreferrer">《${escapeHtml(title)}》</a>`
    : `<span>《${escapeHtml(title)}》</span>`;
  const semanticRating = props.systemList ? normalizeRating(props.systemList) : rating;
  const label = getRatingSemanticLabel(semanticRating) ||
    (props.hideUnratedBadge ? '' : props.systemList === 'archive' ? '归档' : props.systemList === 'ready' ? '收藏' : '');
  const fallback = [titleHtml, ...[label, statusText, props.note]
    .filter((value): value is string => Boolean(value?.trim()))
    .map(escapeHtml)].join(' · ');

  const script = options?.includeScript
    ? `\n<script async src="${escapeHtmlAttribute(options.scriptSrc || `${baseOrigin}/widgets.js`)}"></script>`
    : '';
  return `<${WORK_CARD_TAG}\n${formattedAttrs}\n><span class="touched-work-card-fallback">${fallback}</span></${WORK_CARD_TAG}>${script}`;
}

/**
 * Extracts `<touched-work-card>` definitions from HTML or Markdown content.
 */
export function parseWorkCardSnippets(content: string): WorkCardProps[] {
  const results: WorkCardProps[] = [];
  const tagRegex = /<touched-work-card\b([^>]*)>[\s\S]*?<\/touched-work-card\s*>/gi;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(content)) !== null) {
    const attrBlock = match[1] ?? '';
    const attrMap: Record<string, string> = {};
    const attrRegex = /([a-z-]+)\s*=\s*"([^"]*)"/gi;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRegex.exec(attrBlock)) !== null) {
      const key = attrMatch[1]?.toLowerCase();
      const rawVal = attrMatch[2] ?? '';
      if (key) {
        attrMap[key] = unescapeHtmlAttribute(rawVal);
      }
    }

    const sources = parseWorkCardSourcesAttr(attrMap['work-sources']);
    results.push({
      workUrl: attrMap['work-url'],
      ...(sources.length > 0 ? { sources } : {}),
      workTitle: attrMap['work-title'] ?? '',
      category: attrMap['category'] ? normalizeCategory(attrMap['category']) : undefined,
      subtype: attrMap['subtype'],
      coverUrl: attrMap['cover-url'],
      rating: normalizeRating(attrMap['rating']),
      status: normalizeStatus(attrMap['status']),
      statusText: attrMap['status-text'] || attrMap['part-context'],
      systemList: normalizeSystemList(attrMap['system-list']),
      note: attrMap['note'],
      partContext: attrMap['part-context'],
      discussUrl: attrMap['discuss-url'],
      theme: attrMap['theme'] ? normalizeTheme(attrMap['theme']) : undefined,
    });
  }

  return results;
}

/**
 * Idempotently registers the inline work card.
 */
export function registerTouchedWidgets(registry?: CustomElementRegistry): void {
  const targetRegistry =
    registry ?? (typeof customElements !== 'undefined' ? customElements : undefined);
  if (!targetRegistry) return;

  if (!targetRegistry.get(WORK_CARD_TAG)) {
    targetRegistry.define(WORK_CARD_TAG, TouchedWorkCardElement);
  }
}
