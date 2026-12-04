import { parseHTML } from 'linkedom';
import {
  ADULT_SOURCE_NAMESPACES,
  isAdultSourceHost,
  isAdultSourceNamespace,
  matchMirrorSourceUrl,
} from '../vendor/shared/index.js';

export const ADULT_SITE_NAMESPACES = ADULT_SOURCE_NAMESPACES;

export function isAdultSiteNamespace(ns?: string | null): boolean {
  return isAdultSourceNamespace(ns);
}

function hostname(url?: string, base?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url, base);
    return /^https?:$/.test(parsed.protocol) ? parsed.hostname.replace(/\.$/, '') : '';
  } catch (error) {
    // A malformed URL provides no hostname signal.
    if (!(error instanceof TypeError)) throw error;
    return '';
  }
}

const onHost = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);
const steamAdult = /\badults?\s+only\s+sexual\s+content\b|仅限成人|僅限成人/i;
const steamTag = /^(?:hentai|nsfw|adult\s+only|成人内容|成人內容)$/i;
const steamNotice = /\b(?:explicit\s+sexual(?:\s+(?:content|activity|acts?|material))?|graphic\s+sexual\s+(?:content|activity|acts?|material)|adults?[-\s]+only)\b|露骨(?:的)?性(?:内容|內容)|仅限成人|僅限成人/i;
const vndbMarkers = /\bsexual\s+content\b|\beroge\b|成人向|\br[-\s]?18\b/i;
const bangumiTag = /^(?:r-?18|18禁|里番|裏番|黄油|黃油|成人|エロゲ|拔作|抜作)$/i;
const enabled = (value: unknown) => value === true || value === 1 || /^(?:true|1)$/i.test(String(value));
const descriptorThree = (value: unknown) => (Array.isArray(value) ? value : [value]).some(id => id === 3 || id === '3');
const isTag = (value: string, pattern: RegExp) => value.split(/[,，、;；|]/).some(tag => pattern.test(tag.trim()));
const label = (node: Element) => (node.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Only inspect explicit signals on supported sources, not general age ratings or work descriptions. */
export function detectNsfwSignal(input: { namespace?: string; url?: string; html?: string; rawMetadata?: Record<string, unknown> }): boolean {
  const { url, rawMetadata: meta = {} } = input;
  const mirror = url ? matchMirrorSourceUrl(url) : null;
  const ns = input.namespace?.trim().toLowerCase() || mirror?.namespace;
  const host = hostname(mirror?.canonicalUrl ?? url);
  if (mirror?.isAdultNamespace || isAdultSiteNamespace(ns) || isAdultSourceHost(host)) return true;

  const steam = ns === 'steam' || onHost(host, 'store.steampowered.com');
  const vndb = ns === 'vndb' || onHost(host, 'vndb.org');
  const bangumi = ns === 'bangumi' || ['bgm.tv', 'bangumi.tv', 'chii.in'].some(domain => onHost(host, domain));
  if (!steam && !vndb && !bangumi) return false;
  const html = (input.html ?? '').replace(/<!--[\s\S]*?-->/g, '');

  if (steam) {
    if (enabled(meta.adult_only) || enabled(meta.store_item_adult_only) || enabled(meta['data-adult-only'])
      || descriptorThree(meta.content_descriptorids) || descriptorThree(meta.content_descriptorid)
      || steamAdult.test(html)
      || /["']?\b(?:store_item_)?adult_only["']?\s*[:=]\s*(?:true|1)\b/i.test(html)
      || /\bcontent_descriptorid[-_]3\b/i.test(html)
      || [...html.matchAll(/\bcontent_descriptorids?\b["']?\s*[:=]\s*(?:\[([^\]]{0,512})\]|["']?(3)["']?(?![\w.]))/gi)]
          .some(([, list, single]) => single === '3' || (list ?? '').split(',').some(id => /^\s*["']?3["']?\s*$/.test(id)))) return true;
    const { document } = parseHTML(html);
    if ([...document.querySelectorAll('[data-adult-only], [content_descriptorid], [data-content-descriptorid]')].some(node => {
      const flag = node.getAttribute('data-adult-only');
      return flag === '' || enabled(flag?.trim())
        || descriptorThree(node.getAttribute('content_descriptorid') ?? node.getAttribute('data-content-descriptorid'));
    })) return true;
    if (document.querySelector('.adult_only, #adult_only, .store_item_adult_only, #store_item_adult_only')) return true;
    if ([...document.querySelectorAll('a.app_tag, a[href*="/tags/"]')].some(node => steamTag.test(label(node)))) return true;
    return /agegate/i.test(`${url ?? ''} ${html}`)
      && [...document.querySelectorAll('.mature_content_notice, #mature_content_notice')].some(node => steamNotice.test(label(node)));
  }

  if (vndb) {
    if (String(meta.minage) === '18' || enabled(meta.sex_content)
      || /\bminage\b["']?\s*[:=]\s*["']?18["']?(?![\d.])|\bsex_content\b(?!["']?\s*[:=]\s*(?:false|0)\b)/i.test(html)) return true;
    const { document } = parseHTML(html);
    if ([...document.querySelectorAll('a[href]')].some(node => {
      const domain = hostname(node.getAttribute('href') ?? '', 'https://vndb.org');
      return ['erogamescape.dyndns.org', 'erogamescape.org'].some(adult => onHost(domain, adult));
    })) return true;
    const ageLabels = 'td, th, [class*="age"], [id*="age"], [class*="badge"], [data-minage], [minage], [itemprop="minage"]';
    return [...document.querySelectorAll(ageLabels)].some(node => {
      const value = node.getAttribute('data-minage') ?? node.getAttribute('minage') ?? node.getAttribute('content');
      const text = label(node);
      return value === '18' || /^(?:(?:age|minage|minimum age)\s*:?\s*)?18\s*\+$/i.test(text)
        || (/minage/i.test(`${node.className} ${node.id} ${node.getAttribute('itemprop')}`) && text === '18');
    }) || vndbMarkers.test(html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>|<[^>]*>/gi, ' ')
      .replace(/\b(?:no|without)\s+sexual\s+content\b|\bsexual\s+content\s*:\s*(?:none|no)\b/gi, ''));
  }

  if (meta.nsfw === true || /"nsfw"\s*:\s*true\b/i.test(html)) return true;
  const { document } = parseHTML(html);
  const tags = 'a[rel~="tag"], a[href*="/tag/"], .tag, .tags a, .tags span, .tagList a, .tagList span, #subject_tags a, #subject_tags span, [itemprop="keywords"]';
  return [...document.querySelectorAll(tags)].some(node => isTag(label(node), bangumiTag))
    || [...document.querySelectorAll('meta[name="keywords"], meta[name="tags"], meta[property="article:tag"], meta[property="og:tag"], meta[itemprop="keywords"]')]
      .some(node => isTag(node.getAttribute('content') ?? '', bangumiTag));
}
