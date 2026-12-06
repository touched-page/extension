export type WorkCategory = 'book' | 'screen' | 'game' | 'audio' | 'other';
export type ConsumptionStatus = string;
export type WidgetTheme = 'auto' | 'light' | 'dark';
export type SystemList = 'ready' | '5' | '4' | '3' | '2' | '1' | 'archive';

export function normalizeSystemList(raw?: string | null): SystemList | undefined {
  return raw && ['ready', '5', '4', '3', '2', '1', 'archive'].includes(raw) ? raw as SystemList : undefined;
}

export function resolveLocaleKey(locale?: string): 'zh-CN' | 'zh-TW' | 'ja' | 'ko' | 'en' {
  const key = locale?.trim().replace(/_/g, '-').toLowerCase() ?? '';
  if (/^zh-(tw|hk|mo|hant)(-|$)/.test(key)) return 'zh-TW';
  if (/^ja(-|$)/.test(key)) return 'ja';
  if (/^ko(-|$)/.test(key)) return 'ko';
  if (/^en(-|$)/.test(key)) return 'en';
  return 'zh-CN';
}

export const CARD_TEXT = {
  'zh-CN': { untitled: '未命名作品', source: '来源 · ', bookplate: 'touched.page 作品卡片', discuss: '在 touched.page 查看同好评价 →', rating: '评价：' },
  'zh-TW': { untitled: '未命名作品', source: '來源 · ', bookplate: 'touched.page 作品卡片', discuss: '在 touched.page 查看同好評價 →', rating: '評價：' },
  ja: { untitled: '無題の作品', source: '出典 · ', bookplate: 'touched.page 作品カード', discuss: 'touched.page でレビューを見る →', rating: '評価：' },
  ko: { untitled: '제목 없는 작품', source: '출처 · ', bookplate: 'touched.page 작품 카드', discuss: 'touched.page에서 평가 보기 →', rating: '평가: ' },
  en: { untitled: 'Untitled work', source: 'Source · ', bookplate: 'touched.page Work Card', discuss: 'View reviews on touched.page →', rating: 'Rating: ' },
};

export interface WorkCardSource {
  label?: string;
  namespace?: string;
  url: string;
}

export interface WorkCardProps {
  workUrl?: string;
  sources?: WorkCardSource[];
  workTitle: string;
  category?: WorkCategory;
  subtype?: string;
  coverUrl?: string;
  rating?: number | string | null;
  status?: ConsumptionStatus;
  statusText?: string;
  systemList?: SystemList;
  hideUnratedBadge?: boolean;
  note?: string;
  partContext?: string;
  discussUrl?: string;
  theme?: WidgetTheme;
  locale?: string;
}

export const STATUS_VERB_MAP: Record<WorkCategory, Record<ConsumptionStatus, string>> = {
  book: {
    wish: '想读',
    doing: '在读',
    done: '读过',
    on_hold: '搁置',
    dropped: '放弃',
  },
  screen: {
    wish: '想看',
    doing: '在看',
    done: '看过',
    on_hold: '搁置',
    dropped: '放弃',
  },
  game: {
    wish: '想玩',
    doing: '在玩',
    done: '玩过',
    on_hold: '搁置',
    dropped: '放弃',
  },
  audio: {
    wish: '想听',
    doing: '在听',
    done: '听过',
    on_hold: '搁置',
    dropped: '放弃',
  },
  other: {
    wish: '想接触',
    doing: '进行中',
    done: '已接触',
    on_hold: '搁置',
    dropped: '放弃',
  },
};

export const CATEGORY_LABEL_MAP: Record<WorkCategory, string> = {
  book: '书籍',
  screen: '影视',
  game: '游戏',
  audio: '声音',
  other: '作品',
};

export const SUBTYPE_LABEL_MAP: Record<string, string> = {
  // Book (pure cultural works + legacy `book` display compatibility)
  novel: '小说',
  web_novel: '网文',
  light_novel: '轻小说',
  comic: '漫画',
  nonfiction: '非虚构',
  essay: '随笔',
  artbook: '画集',
  book: '书籍',
  // Screen
  movie: '电影',
  tv: '剧集',
  anime: '动画',
  documentary: '纪录片',
  variety: '综艺',
  short: '短片',
  // Game (+ legacy `board_game` display compatibility)
  visual_novel: '视觉小说',
  rpg: '角色扮演',
  action: '动作',
  adventure: '冒险',
  strategy: '策略',
  simulation: '模拟',
  shooter: '射击',
  puzzle: '解谜',
  sandbox: '沙盒',
  roguelike: '肉鸽动作',
  platformer: '平台跳跃',
  metroidvania: '银河恶魔城',
  rhythm: '音游',
  tabletop: '桌游',
  board_game: '桌游',
  // Audio (+ legacy `music` display compatibility)
  album: '专辑',
  single: '单曲',
  ost: '原声',
  podcast: '播客',
  radio_drama: '广播剧',
  audiobook: '有声书',
  music: '音乐',
  // Other
  performance: '演出',
};

export const RATING_SEMANTIC_MAP: Record<number, string> = {
  1: '拉完了',
  2: 'NPC',
  3: '人上人',
  4: '顶级',
  5: '夯',
};

export const RATING_SEMANTIC_I18N: Record<'zh-CN' | 'zh-TW' | 'ja' | 'ko' | 'en', Record<number, string>> = {
  'zh-CN': RATING_SEMANTIC_MAP,
  'zh-TW': { 5: '夯', 4: '頂級', 3: '人上人', 2: 'NPC', 1: '拉完了' },
  ja: { 5: 'S', 4: 'A', 3: 'B', 2: 'C', 1: 'D' },
  ko: { 5: 'S', 4: 'A', 3: 'B', 2: 'C', 1: 'D' },
  en: { 5: 'S', 4: 'A', 3: 'B', 2: 'C', 1: 'D' },
};

export function getRatingSemanticLabel(raw?: number | string | null, locale: string = 'zh-CN'): string | undefined {
  const r = normalizeRating(raw);
  const key = resolveLocaleKey(locale);
  return r ? RATING_SEMANTIC_I18N[key][r] : undefined;
}

export function normalizeCategory(raw?: string | null): WorkCategory {
  if (!raw) return 'other';
  const normalized = raw.trim().toLowerCase();
  if (
    normalized === 'book' ||
    normalized === 'screen' ||
    normalized === 'game' ||
    normalized === 'audio' ||
    normalized === 'other'
  ) {
    return normalized;
  }
  return 'other';
}

export function normalizeStatus(raw?: string | null): ConsumptionStatus | undefined {
  return raw?.trim() || undefined;
}

export function normalizeRating(raw?: number | string | null): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const parsed = typeof raw === 'number' ? Math.round(raw) : Number.parseInt(String(raw).trim(), 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 5) {
    return undefined;
  }
  return parsed;
}

export function normalizeTheme(raw?: string | null): WidgetTheme {
  if (!raw) return 'auto';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'light' || normalized === 'dark' || normalized === 'auto') {
    return normalized;
  }
  return 'auto';
}

export function getStatusLabel(category: WorkCategory, status: ConsumptionStatus, locale = 'zh-CN'): string {
  if (!['wish', 'doing', 'done', 'on_hold', 'dropped'].includes(status)) return status;
  const key = resolveLocaleKey(locale);
  if (key === 'zh-CN') {
    const catMap = STATUS_VERB_MAP[category] ?? STATUS_VERB_MAP.other;
    return catMap[status] ?? STATUS_VERB_MAP.other[status] ?? status;
  }
  const labels = {
    'zh-TW': { book: ['想讀', '在讀', '讀過'], screen: ['想看', '在看', '看過'], game: ['想玩', '在玩', '玩過'], audio: ['想聽', '在聽', '聽過'], other: ['想接觸', '進行中', '已接觸'], on_hold: '擱置', dropped: '放棄' },
    ja: { book: ['読みたい', '読書中', '読了'], screen: ['見たい', '視聴中', '視聴済'], game: ['遊びたい', 'プレイ中', 'クリア'], audio: ['聴きたい', '聴取中', '聴取済'], other: ['気になる', '進行中', '完了'], on_hold: '中断', dropped: '中止' },
    ko: { book: ['읽고 싶음', '읽는 중', '읽음'], screen: ['보고 싶음', '보는 중', '봄'], game: ['하고 싶음', '하는 중', '플레이함'], audio: ['듣고 싶음', '듣는 중', '들음'], other: ['관심 있음', '진행 중', '완료'], on_hold: '보류', dropped: '하차' },
    en: { book: ['Want to Read', 'Reading', 'Read'], screen: ['Want to Watch', 'Watching', 'Watched'], game: ['Want to Play', 'Playing', 'Played'], audio: ['Want to Listen', 'Listening', 'Listened'], other: ['Interested', 'In Progress', 'Completed'], on_hold: 'On Hold', dropped: 'Dropped' },
  }[key];
  if (status === 'on_hold' || status === 'dropped') return labels[status];
  const index = ({ wish: 0, doing: 1, done: 2 } as Record<string, number>)[status];
  return (labels[category] ?? labels.other)[index] ?? status;
}

const SUBTYPE_I18N: Record<'zh-CN' | 'zh-TW' | 'ja' | 'ko' | 'en', Record<string, string>> = {
  'zh-CN': SUBTYPE_LABEL_MAP,
  'zh-TW': {
    novel: '小說',
    web_novel: '網文',
    light_novel: '輕小說',
    comic: '漫畫',
    nonfiction: '非虛構',
    essay: '隨筆',
    artbook: '畫集',
    book: '書籍',
    movie: '電影',
    tv: '劇集',
    anime: '動畫',
    documentary: '紀錄片',
    variety: '綜藝',
    short: '短片',
    visual_novel: '視覺小說',
    rpg: '角色扮演',
    action: '動作',
    adventure: '冒險',
    strategy: '策略',
    simulation: '模擬',
    shooter: '射擊',
    puzzle: '解謎',
    sandbox: '沙盒',
    roguelike: '肉鴿動作',
    platformer: '平台跳躍',
    metroidvania: '銀河惡魔城',
    rhythm: '音遊',
    tabletop: '桌遊',
    board_game: '桌遊',
    album: '專輯',
    single: '單曲',
    ost: '原聲',
    podcast: '播客',
    radio_drama: '廣播劇',
    audiobook: '有聲書',
    music: '音樂',
    performance: '演出',
  },
  ja: {
    novel: '小説',
    web_novel: 'Web小説',
    light_novel: 'ライトノベル',
    comic: '漫画',
    nonfiction: 'ノンフィクション',
    essay: 'エッセイ',
    artbook: '画集',
    book: '書籍',
    movie: '映画',
    tv: 'ドラマ',
    anime: 'アニメ',
    documentary: 'ドキュメンタリー',
    variety: 'バラエティ',
    short: '短編',
    visual_novel: 'ノベルゲーム',
    rpg: 'RPG',
    action: 'アクション',
    adventure: 'アドベンチャー',
    strategy: 'ストラテジー',
    simulation: 'シミュレーション',
    shooter: 'シューティング',
    puzzle: 'パズル',
    sandbox: 'サンドボックス',
    roguelike: 'ローグライク',
    platformer: 'プラットフォーマー',
    metroidvania: 'メトロイドヴァニア',
    rhythm: '音ゲー',
    tabletop: 'ボードゲーム',
    board_game: 'ボードゲーム',
    album: 'アルバム',
    single: 'シングル',
    ost: 'OST',
    podcast: 'ポッドキャスト',
    radio_drama: 'ラジオドラマ',
    audiobook: 'オーディオブック',
    music: '音楽',
    performance: '舞台・公演',
  },
  ko: {
    novel: '소설',
    web_novel: '웹소설',
    light_novel: '라이트노벨',
    comic: '만화',
    nonfiction: '논픽션',
    essay: '에세이',
    artbook: '화보집',
    book: '도서',
    movie: '영화',
    tv: '드라마',
    anime: '애니메이션',
    documentary: '다큐멘터리',
    variety: '예능',
    short: '단편',
    visual_novel: '비주얼노벨',
    rpg: 'RPG',
    action: '액션',
    adventure: '어드벤처',
    strategy: '전략',
    simulation: '시뮬레이션',
    shooter: '슈팅',
    puzzle: '퍼즐',
    sandbox: '샌드박스',
    roguelike: '로그라이크',
    platformer: '플랫포머',
    metroidvania: '메트로배니아',
    rhythm: '리듬',
    tabletop: '보드게임',
    board_game: '보드게임',
    album: '앨범',
    single: '싱글',
    ost: 'OST',
    podcast: '팟캐스트',
    radio_drama: '오디오드라마',
    audiobook: '오디오북',
    music: '음악',
    performance: '공연',
  },
  en: {
    novel: 'Novel',
    web_novel: 'Web Novel',
    light_novel: 'Light Novel',
    comic: 'Comic',
    nonfiction: 'Nonfiction',
    essay: 'Essay',
    artbook: 'Artbook',
    book: 'Book',
    movie: 'Movie',
    tv: 'TV',
    anime: 'Anime',
    documentary: 'Documentary',
    variety: 'Variety',
    short: 'Short',
    visual_novel: 'Visual Novel',
    rpg: 'RPG',
    action: 'Action',
    adventure: 'Adventure',
    strategy: 'Strategy',
    simulation: 'Simulation',
    shooter: 'Shooter',
    puzzle: 'Puzzle',
    sandbox: 'Sandbox',
    roguelike: 'Roguelike',
    platformer: 'Platformer',
    metroidvania: 'Metroidvania',
    rhythm: 'Rhythm',
    tabletop: 'Tabletop',
    board_game: 'Tabletop',
    album: 'Album',
    single: 'Single',
    ost: 'OST',
    podcast: 'Podcast',
    radio_drama: 'Radio Drama',
    audiobook: 'Audiobook',
    music: 'Music',
    performance: 'Performance',
  },
};

export function getSubtypeLabel(subtype?: string | null, locale = 'zh-CN'): string {
  if (!subtype || !subtype.trim()) return '';
  const key = resolveLocaleKey(locale);
  const cleanSubtype = subtype.trim().toLowerCase();
  const dict = SUBTYPE_I18N[key];
  return (Object.hasOwn(dict, cleanSubtype) ? dict[cleanSubtype] : undefined) ?? subtype.trim();
}

export function getCategoryBadgeLabel(category: WorkCategory, subtype?: string | null, locale = 'zh-CN'): string {
  const key = resolveLocaleKey(locale);
  const categories = {
    'zh-CN': CATEGORY_LABEL_MAP,
    'zh-TW': { book: '書籍', screen: '影視', game: '遊戲', audio: '聲音', other: '作品' },
    ja: { book: '書籍', screen: '映像', game: 'ゲーム', audio: '音楽', other: '作品' },
    ko: { book: '도서', screen: '영상', game: '게임', audio: '오디오', other: '작품' },
    en: { book: 'Book', screen: 'Screen', game: 'Game', audio: 'Audio', other: 'Work' },
  }[key];
  const baseLabel = categories[category] ?? categories.other;
  const subtypeLabel = getSubtypeLabel(subtype, locale);
  if (!subtypeLabel) return baseLabel;
  if (subtypeLabel === baseLabel) return baseLabel;
  return `${baseLabel} · ${subtypeLabel}`;
}

export function sanitizeUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^(https?:\/\/|data:image\/|\/|#)/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function hostMatchesDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

export function resolveSourcePlatformLabel(
  source: { label?: string; namespace?: string; url?: string },
  locale = 'zh-CN',
): string | undefined {
  const ns = (source.namespace || '').trim().toLowerCase();
  let host = '';
  if (source.url && source.url.trim()) {
    try {
      const parsed = new URL(source.url.trim(), 'https://touched.page');
      host = parsed.hostname.replace(/^(www|m)\./i, '').toLowerCase();
    } catch (error) {
      console.warn('[touched-work-card] Invalid source URL:', error);
    }
  }
  const key = resolveLocaleKey(locale);
  if (ns === 'erogamescape' || host.includes('erogamescape')) {
    return key === 'zh-CN' ? '批评空间' : key === 'zh-TW' ? '批評空間' : 'ErogameScape';
  }
  if (ns === 'bangumi' || hostMatchesDomain(host, 'bgm.tv') || hostMatchesDomain(host, 'bangumi.tv') || hostMatchesDomain(host, 'chii.in')) {
    return 'Bangumi';
  }
  if (ns === 'vndb' || hostMatchesDomain(host, 'vndb.org')) return 'VNDB';
  if (ns === 'steam' || hostMatchesDomain(host, 'steampowered.com') || hostMatchesDomain(host, 'steamcommunity.com')) {
    return 'Steam';
  }
  if (ns === 'douban' || hostMatchesDomain(host, 'douban.com')) {
    return key === 'zh-CN' || key === 'zh-TW' ? '豆瓣' : 'Douban';
  }
  if (ns === 'dlsite' || hostMatchesDomain(host, 'dlsite.com')) return 'DLsite';
  if (ns === 'imdb' || hostMatchesDomain(host, 'imdb.com')) return 'IMDb';
  if (ns === 'anilist' || hostMatchesDomain(host, 'anilist.co')) return 'AniList';
  if (ns === 'goodreads' || hostMatchesDomain(host, 'goodreads.com')) return 'Goodreads';
  if (ns === 'letterboxd' || hostMatchesDomain(host, 'letterboxd.com')) return 'Letterboxd';
  if (ns === 'mal' || ns === 'myanimelist' || hostMatchesDomain(host, 'myanimelist.net')) return 'MyAnimeList';
  if (ns === 'howlongtobeat' || hostMatchesDomain(host, 'howlongtobeat.com')) return 'HowLongToBeat';
  if (ns === 'taptap' || hostMatchesDomain(host, 'taptap.cn') || hostMatchesDomain(host, 'taptap.io')) return 'TapTap';
  if (ns === 'igdb' || hostMatchesDomain(host, 'igdb.com')) return 'IGDB';
  if (ns === 'qidian' || hostMatchesDomain(host, 'qidian.com')) {
    return key === 'zh-CN' ? '起点中文网' : key === 'zh-TW' ? '起點中文網' : 'Qidian';
  }
  if (ns === 'tmdb' || hostMatchesDomain(host, 'themoviedb.org')) return 'TMDB';
  if (ns === 'spotify' || hostMatchesDomain(host, 'spotify.com')) return 'Spotify';
  if (ns === 'bilibili' || hostMatchesDomain(host, 'bilibili.com')) {
    return key === 'zh-CN' ? '哔哩哔哩' : key === 'zh-TW' ? '嗶哩嗶哩' : 'Bilibili';
  }
  if (ns === 'weread' || hostMatchesDomain(host, 'weread.qq.com')) {
    return key === 'zh-CN' ? '微信读书' : key === 'zh-TW' ? '微信讀書' : 'WeRead';
  }
  if (ns === 'rym' || ns === 'rateyourmusic' || hostMatchesDomain(host, 'rateyourmusic.com')) return 'RateYourMusic';
  if (ns === 'musicbrainz' || hostMatchesDomain(host, 'musicbrainz.org')) return 'MusicBrainz';
  if (ns === 'neodb' || hostMatchesDomain(host, 'neodb.social')) return 'NeoDB';
  if (ns === 'xbox' || hostMatchesDomain(host, 'xbox.com')) return 'Xbox';
  return source.label?.trim() || host || undefined;
}

export function parseWorkCardSourcesAttr(raw?: string | null): WorkCardSource[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const sources: WorkCardSource[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const record = item as Record<string, unknown>;
      const safeUrl = typeof record.url === 'string' ? sanitizeUrl(record.url) : undefined;
      if (!safeUrl) continue;
      const namespace = typeof record.namespace === 'string' ? record.namespace.trim() : '';
      const label = typeof record.label === 'string' ? record.label.trim() : '';
      sources.push({
        ...(namespace ? { namespace } : {}),
        ...(label ? { label } : {}),
        url: safeUrl,
      });
    }
    return sources;
  } catch (error) {
    console.warn('[touched-work-card] Invalid work-sources attribute:', error);
    return [];
  }
}
