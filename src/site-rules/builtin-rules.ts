import { SiteRuleSchema, type SiteRule, type WorkCategory } from './types';

function rule(id: string, namespace: string, urlPattern: string, externalId: string,
  canonicalUrlTemplate: string, defaultCategory: WorkCategory,
  extra: Partial<SiteRule['extract']> = {}, preserveQueryParams?: string[]): SiteRule {
  return SiteRuleSchema.parse({ id, name: id, namespace, urlPattern, preserveQueryParams,
    extract: { externalId, canonicalUrlTemplate, defaultCategory,
      titleSelector: 'h1, title', coverSelector: 'meta[property="og:image"]@content', ...extra } });
}

export const builtinRules: SiteRule[] = [
  rule('douban-subject', 'douban', '^https?://(book|movie|music)\\.douban\\.com/subject/([0-9]+)(?:/|[?#]|$)', '$2', 'https://$1.douban.com/subject/$2/', 'book', {
    categoryByCaptureGroup: { '$1': { book: 'book', movie: 'screen', music: 'audio' } },
    titleSelector: 'h1 span[property="v:itemreviewed"], h1 span, h1, title',
    coverSelector: '#mainpic img@src, meta[property="og:image"]@content',
    yearSelector: '.year, #info',
    creatorSelector: '#info a[rel="v:directedBy"], #info .attrs, #info a[href*="/author/"], #info span a',
  }),
  rule('douban-mobile-subject', 'douban', '^https?://(?:(?:www|m)\\.)?douban\\.com/(book|movie|music)/subject/([0-9]+)(?:/|[?#]|$)', '$2', 'https://$1.douban.com/subject/$2/', 'book', {
    categoryByCaptureGroup: { '$1': { book: 'book', movie: 'screen', music: 'audio' } },
    titleSelector: 'h1 span[property="v:itemreviewed"], h1 span, h1, .sub-title, title',
    coverSelector: '#mainpic img@src, .sub-cover img@src, meta[property="og:image"]@content',
    yearSelector: '.year, #info',
    creatorSelector: '#info a[rel="v:directedBy"], #info .attrs, #info a[href*="/author/"], #info span a',
  }),
  rule('douban-game', 'douban', '^https?://(?:(?:www|m)\\.)?douban\\.com/game/([0-9]+)(?:/|[?#]|$)', '$1', 'https://www.douban.com/game/$1/', 'game', {
    titleSelector: '#content h1, h1, title',
    coverSelector: '#mainpic img@src, .item-subject-info .pic img@src, .pic img@src, meta[property="og:image"]@content',
    yearSelector: '.thing-attr, .game-attr, #info',
    creatorSelector: '.thing-attr dd a, .game-attr dd a, #info .attrs',
  }),
  rule('douban-generic-subject', 'douban', '^https?://(?:(?:www|m)\\.)?douban\\.com/subject/([0-9]+)(?:/|[?#]|$)', '$1', 'https://www.douban.com/subject/$1/', 'other', {
    titleSelector: 'h1 span[property="v:itemreviewed"], h1 span, h1, .sub-title, title',
    coverSelector: '#mainpic img@src, .sub-cover img@src, meta[property="og:image"]@content',
    yearSelector: '.year, #info',
    creatorSelector: '#info a[rel="v:directedBy"], #info .attrs, #info a[href*="/author/"], #info span a',
  }),
  rule('bangumi-subject', 'bangumi', '^https?://(?:bgm\\.tv|bangumi\\.tv|chii\\.in)/subject/([0-9]+)(?:/|[?#]|$)', '$1', 'https://bgm.tv/subject/$1', 'screen', {
    titleSelector: '#headerSubject h1 a, h1, title',
    coverSelector: '#bangumiInfo img.cover@src, #bangumiInfo img@src, #bangumiInfo a.cover@href, meta[property="og:image"]@content',
    yearSelector: '#infobox',
    creatorSelector: '#infobox a[href*="/person/"]',
    categoryBySelector: {
      selector: '#navMenuNeue a.focus, #navMenuNeue li.focus a',
      mapping: {
        '书籍': 'book', book: 'book',
        '游戏': 'game', game: 'game',
        '音乐': 'audio', music: 'audio',
        '动画': 'screen', anime: 'screen',
        '三次元': 'screen', real: 'screen',
      },
    },
  }),
  rule('bangumi-episode', 'bangumi', '^https?://(?:bgm\\.tv|bangumi\\.tv|chii\\.in)/ep/([0-9]+)(?:/|[?#]|$)', 'ep$1', 'https://bgm.tv/ep/$1', 'screen', {
    defaultSubtype: 'episode', partContextSelector: '.epDesc, #headerSubject h1, h1',
  }),
  rule('steam', 'steam', '^https?://store\\.steampowered\\.com/(?:agecheck/)?app/([0-9]+)(?:/|[?#]|$)', '$1', 'https://store.steampowered.com/app/$1/', 'game', {
    titleSelector: '#appHubAppName, .apphub_AppName, h1, title',
    coverSelector: '.game_header_image_full@src, meta[property="og:image"]@content',
    yearSelector: '.release_date .date',
    creatorSelector: '#developers_list, .dev_row .summary a',
  }),
  rule('vndb', 'vndb', '^https?://(?:www\\.)?vndb\\.org/v([0-9]+)(?:/|[?#]|$)', 'v$1', 'https://vndb.org/v$1', 'game', {
    defaultSubtype: 'visual_novel',
    titleSelector: 'main article h1, .vndetails h1, h1, title',
    originalTitleSelector: '.vndetails h2.alttitle, main article h2.alttitle, h2.alttitle',
    coverSelector: '.vnimg img@src, meta[property="og:image"]@content',
    yearSelector: '.releases td.tc1, .vndetails',
    creatorSelector: '.vndetails td a[href^="/p"]',
  }),
  rule('erogamescape', 'erogamescape', '^https?://(?:erogamescape\\.dyndns\\.org|erogamescape\\.org)/~ap2/ero/toukei_kaiseki/game\\.php\\?(?:[^#]*&)?game=([0-9]+)(?:&|#|$)', '$1', 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=$1', 'game', {
    defaultSubtype: 'visual_novel',
    titleSelector: '#soft-title span.bold, #soft-title, h1, title',
    coverSelector: '#image img@src, #main_image img@src, .game_image img@src, meta[property="og:image"]@content',
    yearSelector: '#sellday td a, #sellday td, #sellday',
    creatorSelector: '#brand td a, #brand a, #brand',
  }, ['game']),
  rule('bilibili-play', 'bilibili', '^https?://www\\.bilibili\\.com/bangumi/play/(ep|ss)([0-9]+)(?:/|[?#]|$)', '$1$2', 'https://www.bilibili.com/bangumi/play/$1$2', 'screen', {
    defaultSubtype: 'anime', partContextSelector: '.ep-title, .episode-title',
  }),
  rule('bilibili-media', 'bilibili', '^https?://www\\.bilibili\\.com/bangumi/media/md([0-9]+)(?:/|[?#]|$)', 'md$1', 'https://www.bilibili.com/bangumi/media/md$1', 'screen', { defaultSubtype: 'anime' }),
  rule('imdb', 'imdb', '^https?://(?:(?:www|m)\\.)?imdb\\.com/title/(tt[0-9]+)(?:/|[?#]|$)', '$1', 'https://www.imdb.com/title/$1/', 'screen', {
    originalTitleSelector: '[data-testid="hero-title-block__original-title"]',
  }),
  rule('tmdb', 'tmdb', '^https?://(?:www\\.)?themoviedb\\.org/(movie|tv)/([0-9]+)(?:[-/]|[?#]|$)', '$1/$2', 'https://www.themoviedb.org/$1/$2', 'screen'),
  rule('goodreads', 'goodreads', '^https?://www\\.goodreads\\.com/book/show/([0-9]+)(?:[.\\-/]|[?#]|$)', '$1', 'https://www.goodreads.com/book/show/$1', 'book', { titleSelector: 'h1[data-testid="bookTitle"], h1, title' }),
];
export const BUILTIN_RULES = builtinRules;
