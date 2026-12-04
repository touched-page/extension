import {
  matchVerifiedSourceByNamespace,
  validateRuleBadge,
  type DeclarativeRuleBadge,
} from './vendor/shared/index.js';
import { STARTER_RULE_PACK } from './site-rules/index.js';

export const SOURCE_DISPLAY_LABELS: Record<string, string> = {
  steam: 'Steam',
  douban: '豆瓣',
  bangumi: 'Bangumi',
  erogamescape: '批评空间',
  vndb: 'VNDB',
  bilibili: '哔哩哔哩',
  imdb: 'IMDb',
  tmdb: 'TMDB',
  goodreads: 'Goodreads',
  letterboxd: 'Letterboxd',
  mal: 'MyAnimeList',
  howlongtobeat: 'HowLongToBeat',
  taptap: 'TapTap',
  igdb: 'IGDB',
  qidian: '起点中文网',
  weread: '微信读书',
  rym: 'RateYourMusic',
  musicbrainz: 'MusicBrainz',
  dlsite: 'DLsite',
  fanza: 'FANZA',
  spotify: 'Spotify',
  netease: '网易云音乐',
};

const STARTER_BADGE_BY_NAMESPACE: Record<string, DeclarativeRuleBadge> = {};
for (const rule of STARTER_RULE_PACK.rules) {
  if (rule.badge && !STARTER_BADGE_BY_NAMESPACE[rule.namespace.toLowerCase()]) {
    STARTER_BADGE_BY_NAMESPACE[rule.namespace.toLowerCase()] = rule.badge;
  }
}

export function resolvePopupRuleBadge(
  namespace: string,
  explicitBadge?: unknown,
): DeclarativeRuleBadge | undefined {
  if (explicitBadge !== undefined) {
    const parsed = validateRuleBadge(explicitBadge);
    if (parsed.ok) return parsed.badge;
  }
  const key = (namespace || '').trim().toLowerCase();
  return STARTER_BADGE_BY_NAMESPACE[key] ?? matchVerifiedSourceByNamespace(key)?.badge;
}

export function createRuleBadgeNode(
  doc: Document,
  badge: unknown,
  options: { size?: 'sm' | 'md'; title?: string } = {},
): HTMLSpanElement | null {
  const parsed = validateRuleBadge(badge);
  if (!parsed.ok) return null;
  const { label, bg, fg, icon } = parsed.badge;
  const node = doc.createElement('span');
  node.className = 'tp-rule-badge';
  node.dataset.ruleBadge = 'true';
  node.dataset.badgeLabel = label;
  node.dataset.badgeLen = String(label.length);
  node.dataset.badgeSize = options.size ?? 'sm';
  if (icon) node.dataset.badgeIcon = icon;
  node.style.backgroundColor = bg;
  node.style.color = fg;
  node.textContent = label;
  if (options.title) node.title = options.title;
  node.setAttribute('aria-hidden', 'true');
  return node;
}
