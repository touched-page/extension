import {
  DeclarativeRuleBadgeSchema,
  STARTER_RULE_PACK,
  type DeclarativeRuleBadge,
} from './site-rules/index.js';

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

const BUILTIN_RULE_BADGES: Record<string, DeclarativeRuleBadge> = {
  steam: { label: 'ST', bg: '#132E53', fg: '#FFFFFF', icon: 'steam' },
  douban: { label: 'DB', bg: '#00B51D', fg: '#FFFFFF', icon: 'douban' },
  bangumi: { label: 'BG', bg: '#F09199', fg: '#FFFFFF', icon: 'bangumi' },
  vndb: { label: 'VN', bg: '#142841', fg: '#FFFFFF', icon: 'vndb' },
  erogamescape: { label: 'ES', bg: '#D97706', fg: '#FFFFFF', icon: 'game' },
  imdb: { label: 'IM', bg: '#F5C518', fg: '#111827', icon: 'film' },
  dlsite: { label: 'DL', bg: '#052A83', fg: '#FFFFFF', icon: 'dlsite' },
  fanza: { label: 'FZ', bg: '#B91C1C', fg: '#FFFFFF', icon: 'fanza' },
  spotify: { label: 'SP', bg: '#14833B', fg: '#FFFFFF', icon: 'spotify' },
  netease: { label: 'NCM', bg: '#C20C0C', fg: '#FFFFFF', icon: 'netease' },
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
    const parsed = DeclarativeRuleBadgeSchema.safeParse(explicitBadge);
    if (parsed.success) return parsed.data;
  }
  const key = (namespace || '').trim().toLowerCase();
  return BUILTIN_RULE_BADGES[key] ?? STARTER_BADGE_BY_NAMESPACE[key];
}

export function createRuleBadgeNode(
  doc: Document,
  badge: unknown,
  options: { size?: 'sm' | 'md'; title?: string } = {},
): HTMLSpanElement | null {
  const parsed = DeclarativeRuleBadgeSchema.safeParse(badge);
  if (!parsed.success) return null;
  const { label, bg, fg, icon } = parsed.data;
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
