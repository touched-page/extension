const KANA_RE = /[\u3040-\u30ff\uff66-\uff9f]/;
const HANGUL_RE = /[\uac00-\ud7af]/;
const HAN_RE = /[\u4e00-\u9fff]/;
const STRICT_JA_NS = new Set(['erogamescape', 'dlsite', 'amazon_jp', 'getchu', 'fanza']);
const MAX_TITLE_CHARS = 300;
const MAX_PER_LOCALE = 8;

const cleanSpaces = (value?: string | null): string => {
  const collapsed = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  const chars = Array.from(collapsed);
  return chars.length > MAX_TITLE_CHARS ? chars.slice(0, MAX_TITLE_CHARS).join('').trim() : collapsed;
};

export function detectLocaleForExtractedTitle(title: string, namespace: string, explicitLang?: string | null): string {
  const lang = (explicitLang ?? '').trim().toLowerCase().replace(/_/g, '-');
  if (lang === 'zh-tw' || lang === 'zh-hant' || lang === 'zh-hk') return 'zh-TW';
  if (lang === 'zh-cn' || lang === 'zh-hans' || lang === 'zh') return 'zh-CN';
  if (lang === 'ja' || lang.startsWith('ja-')) return 'ja';
  if (lang === 'ko' || lang.startsWith('ko-')) return 'ko';
  if (lang === 'en' || lang.startsWith('en-')) return 'en';
  if (KANA_RE.test(title)) return 'ja';
  if (HANGUL_RE.test(title)) return 'ko';
  if (HAN_RE.test(title)) {
    return STRICT_JA_NS.has(namespace.toLowerCase()) ? 'ja' : 'zh-CN';
  }
  return 'en';
}

function addLocalized(
  bucket: Record<string, string[]>,
  locale: string,
  rawTitle: string | null | undefined,
): void {
  const cleaned = cleanSpaces(rawTitle);
  if (!cleaned || /^https?:\/\//i.test(cleaned)) return;
  const list = bucket[locale] ?? (bucket[locale] = []);
  if (list.length >= MAX_PER_LOCALE) return;
  const lower = cleaned.toLowerCase();
  if (list.some(existing => existing.toLowerCase() === lower)) return;
  list.push(cleaned);
}

function splitAliases(raw: string): string[] {
  return raw
    .split(/\s*[/／|]\s*/)
    .map(part => cleanSpaces(part))
    .filter(Boolean);
}

function extractBangumiTitles(document: Document): { originalTitle?: string; localized: Record<string, string[]> } {
  const localized: Record<string, string[]> = {};
  let originalTitle: string | undefined;

  const headingLink = document.querySelector('#headerSubject h1 a');
  const headingTitleAttr = cleanSpaces(headingLink?.getAttribute('title'));
  if (headingTitleAttr) {
    addLocalized(localized, detectLocaleForExtractedTitle(headingTitleAttr, 'bangumi'), headingTitleAttr);
  }

  for (const li of document.querySelectorAll('#infobox li')) {
    const tipNode = li.querySelector('span.tip');
    if (!tipNode) continue;
    const tipText = cleanSpaces(tipNode.textContent).replace(/[:：]\s*$/, '');
    const fullText = cleanSpaces(li.textContent);
    const tipRaw = cleanSpaces(tipNode.textContent);
    const valueText = cleanSpaces(fullText.startsWith(tipRaw) ? fullText.slice(tipRaw.length) : fullText.replace(/^[^:：]+[:：]\s*/, ''));
    if (!valueText) continue;

    if (tipText === '中文名') {
      addLocalized(localized, 'zh-CN', valueText);
    } else if (tipText === '原名' || tipText === '日文名') {
      if (!originalTitle) originalTitle = valueText;
      addLocalized(localized, detectLocaleForExtractedTitle(valueText, 'bangumi'), valueText);
    } else if (tipText === '别名') {
      for (const alias of splitAliases(valueText)) {
        addLocalized(localized, detectLocaleForExtractedTitle(alias, 'bangumi'), alias);
      }
    }
  }
  return { originalTitle, localized };
}

function extractVndbTitles(document: Document): { originalTitle?: string; localized: Record<string, string[]> } {
  const localized: Record<string, string[]> = {};
  let originalTitle: string | undefined;

  const altHeading = document.querySelector('.vndetails h2.alttitle, main article h2.alttitle, h2.alttitle');
  const altText = cleanSpaces(altHeading?.textContent);
  if (altText) {
    originalTitle = altText;
    addLocalized(
      localized,
      detectLocaleForExtractedTitle(altText, 'vndb', altHeading?.getAttribute('lang')),
      altText,
    );
  }

  for (const row of document.querySelectorAll('.vndetails tr, table.stripe tr')) {
    const cells = row.querySelectorAll('td, th');
    if (cells.length < 2) continue;
    const label = cleanSpaces(cells[0].textContent).toLowerCase();
    if (label === 'original title' || label === 'official title') {
      const value = cleanSpaces(cells[1].textContent);
      if (value) {
        if (!originalTitle) originalTitle = value;
        addLocalized(localized, detectLocaleForExtractedTitle(value, 'vndb', cells[1].getAttribute('lang')), value);
      }
    } else if (label === 'aliases') {
      for (const alias of splitAliases(cleanSpaces(cells[1].textContent).replace(/,\s*/g, ' / '))) {
        addLocalized(localized, detectLocaleForExtractedTitle(alias, 'vndb'), alias);
      }
    }
  }
  return { originalTitle, localized };
}

function extractDoubanTitles(document: Document, primaryTitle: string): { originalTitle?: string; localized: Record<string, string[]> } {
  const localized: Record<string, string[]> = {};
  let originalTitle: string | undefined;

  // Douban movie/subject #info lines use <span class="pl">原作名:</span> VALUE<br>
  for (const span of document.querySelectorAll('#info span.pl')) {
    const label = cleanSpaces(span.textContent).replace(/[:：]\s*$/, '');
    if (!['原作名', '原名', '又名', '别名'].includes(label)) continue;
    let value = '';
    let node = span.nextSibling;
    while (node) {
      if (node.nodeType === 1 && (node as Element).tagName?.toUpperCase() === 'BR') break;
      value += node.textContent ?? '';
      node = node.nextSibling;
    }
    const cleaned = cleanSpaces(value);
    if (!cleaned) continue;
    if (label === '原作名' || label === '原名') {
      if (!originalTitle) originalTitle = cleaned;
      addLocalized(localized, detectLocaleForExtractedTitle(cleaned, 'douban'), cleaned);
    } else {
      for (const alias of splitAliases(cleaned)) {
        addLocalized(localized, detectLocaleForExtractedTitle(alias, 'douban'), alias);
      }
    }
  }

  // Douban game <dl class="thing-attr"><dt>别名:</dt><dd>...</dd></dl>
  for (const dt of document.querySelectorAll('.thing-attr dt, .game-attr dt')) {
    const label = cleanSpaces(dt.textContent).replace(/[:：]\s*$/, '');
    if (!['原名', '原作名', '别名', '又名'].includes(label)) continue;
    const dd = dt.nextElementSibling;
    const value = cleanSpaces(dd?.textContent);
    if (!value) continue;
    if (label === '原名' || label === '原作名') {
      if (!originalTitle) originalTitle = value;
      addLocalized(localized, detectLocaleForExtractedTitle(value, 'douban'), value);
    } else {
      for (const alias of splitAliases(value)) {
        addLocalized(localized, detectLocaleForExtractedTitle(alias, 'douban'), alias);
      }
    }
  }

  // Douban movie h1 sometimes concatenates "中文名 Original Title"
  const h1Match = /^([\u4e00-\u9fff][\u4e00-\u9fff0-9·：:！!？?、\s]{0,60}?)\s+([A-Za-z0-9\u3040-\u30ff\uac00-\ud7af][^\n]{1,120})$/.exec(primaryTitle);
  if (h1Match && !originalTitle) {
    const zhPart = cleanSpaces(h1Match[1]);
    const origPart = cleanSpaces(h1Match[2]);
    if (zhPart && origPart && !/^[\d\s]+$/.test(origPart)) {
      originalTitle = origPart;
      addLocalized(localized, 'zh-CN', zhPart);
      addLocalized(localized, detectLocaleForExtractedTitle(origPart, 'douban'), origPart);
    }
  }
  return { originalTitle, localized };
}

export function extractSupplementalTitles(input: {
  document: Document;
  namespace: string;
  extractedTitle: string;
  originalTitleSelector?: string;
  jsonLdItems?: Record<string, unknown>[];
}): { originalTitle?: string; localizedTitles?: Record<string, string[]> } {
  const { document, namespace, extractedTitle, originalTitleSelector, jsonLdItems = [] } = input;
  const localized: Record<string, string[]> = {};
  let originalTitle: string | undefined;

  const ns = namespace.toLowerCase();
  if (ns === 'bangumi') {
    const res = extractBangumiTitles(document);
    originalTitle = res.originalTitle;
    for (const [loc, vals] of Object.entries(res.localized)) vals.forEach(v => addLocalized(localized, loc, v));
  } else if (ns === 'vndb') {
    const res = extractVndbTitles(document);
    originalTitle = res.originalTitle;
    for (const [loc, vals] of Object.entries(res.localized)) vals.forEach(v => addLocalized(localized, loc, v));
  } else if (ns === 'douban') {
    const res = extractDoubanTitles(document, extractedTitle);
    originalTitle = res.originalTitle;
    for (const [loc, vals] of Object.entries(res.localized)) vals.forEach(v => addLocalized(localized, loc, v));
  } else if (originalTitleSelector) {
    for (const sel of originalTitleSelector.split(',')) {
      const node = document.querySelector(sel.trim());
      const raw = cleanSpaces(node?.textContent).replace(/^original\s+title\s*[:：]\s*/i, '');
      if (raw) {
        originalTitle = raw;
        addLocalized(localized, detectLocaleForExtractedTitle(raw, ns, node?.getAttribute('lang')), raw);
        break;
      }
    }
  }

  for (const item of jsonLdItems) {
    const alt = item.alternateName;
    const altList = typeof alt === 'string' ? [alt] : Array.isArray(alt) ? alt.filter((v): v is string => typeof v === 'string') : [];
    for (const value of altList) {
      const cleaned = cleanSpaces(value);
      if (!cleaned) continue;
      if (!originalTitle && cleaned.toLowerCase() !== extractedTitle.toLowerCase()) {
        originalTitle = cleaned;
      }
      addLocalized(localized, detectLocaleForExtractedTitle(cleaned, ns), cleaned);
    }
  }

  if (originalTitle && originalTitle.toLowerCase() === extractedTitle.trim().toLowerCase()) {
    originalTitle = undefined;
  }

  return {
    ...(originalTitle ? { originalTitle } : {}),
    ...(Object.keys(localized).length > 0 ? { localizedTitles: localized } : {}),
  };
}
