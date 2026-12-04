import { describe, expect, it, vi } from 'vitest';
import {
  builtinRules,
  extractFromHtmlAndUrl,
  parseSourceAlias,
  parseSourceShorthand,
  parseWorkCards,
  SiteRuleSchema,
  type SiteRule,
} from '../src/site-rules/index.js';

const html = '<html><head><title>Fallback title</title><meta property="og:image" content="/cover.jpg"></head><body><h1>A Work (豆瓣)</h1><div id="mainpic"><img src="/poster.jpg"></div><span class="year">(1994)</span></body></html>';

describe('declarative site rules', () => {
  it('validates every built-in rule and rejects invalid regex/category', () => {
    for (const rule of builtinRules) expect(SiteRuleSchema.safeParse(rule).success).toBe(true);
    expect(SiteRuleSchema.safeParse({ ...builtinRules[0], urlPattern: '[' }).success).toBe(false);
    expect(SiteRuleSchema.safeParse({ ...builtinRules[0], extract: { ...builtinRules[0].extract, defaultCategory: 'movie' } }).success).toBe(false);
  });

  it.each([
    ['https://book.douban.com/subject/100/?utm_source=test', 'douban', '100', 'book', 'https://book.douban.com/subject/100/'],
    ['https://movie.douban.com/subject/101/', 'douban', '101', 'screen', 'https://movie.douban.com/subject/101/'],
    ['https://music.douban.com/subject/102/', 'douban', '102', 'audio', 'https://music.douban.com/subject/102/'],
    ['https://m.douban.com/book/subject/100/?from=share', 'douban', '100', 'book', 'https://book.douban.com/subject/100/'],
    ['https://m.douban.com/movie/subject/101/', 'douban', '101', 'screen', 'https://movie.douban.com/subject/101/'],
    ['https://douban.com/book/subject/6082808/', 'douban', '6082808', 'book', 'https://book.douban.com/subject/6082808/'],
    ['https://douban.com/movie/subject/1291557/', 'douban', '1291557', 'screen', 'https://movie.douban.com/subject/1291557/'],
    ['https://douban.com/music/subject/1401853/', 'douban', '1401853', 'audio', 'https://music.douban.com/subject/1401853/'],
    ['https://www.douban.com/book/subject/6082808/?from=home', 'douban', '6082808', 'book', 'https://book.douban.com/subject/6082808/'],
    ['https://www.douban.com/game/103/', 'douban', '103', 'game', 'https://www.douban.com/game/103/'],
    ['https://m.douban.com/game/103/', 'douban', '103', 'game', 'https://www.douban.com/game/103/'],
    ['https://douban.com/game/34841067/', 'douban', '34841067', 'game', 'https://www.douban.com/game/34841067/'],
    ['https://www.douban.com/subject/100/', 'douban', '100', 'other', 'https://www.douban.com/subject/100/'],
    ['https://m.douban.com/subject/100/', 'douban', '100', 'other', 'https://www.douban.com/subject/100/'],
    ['https://bgm.tv/subject/104', 'bangumi', '104', 'screen', 'https://bgm.tv/subject/104'],
    ['https://bangumi.tv/subject/104', 'bangumi', '104', 'screen', 'https://bgm.tv/subject/104'],
    ['https://chii.in/subject/104', 'bangumi', '104', 'screen', 'https://bgm.tv/subject/104'],
    ['https://chii.in/ep/105', 'bangumi', 'ep105', 'screen', 'https://bgm.tv/ep/105'],
    ['https://store.steampowered.com/app/632470/Disco_Elysium/?l=english', 'steam', '632470', 'game', 'https://store.steampowered.com/app/632470/'],
    ['https://store.steampowered.com/agecheck/app/632470/', 'steam', '632470', 'game', 'https://store.steampowered.com/app/632470/'],
    ['https://vndb.org/v17', 'vndb', 'v17', 'game', 'https://vndb.org/v17'],
    ['https://www.vndb.org/v2002/chars#main', 'vndb', 'v2002', 'game', 'https://vndb.org/v2002'],
    ['https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=1234&utm_source=test', 'erogamescape', '1234', 'game', 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=1234'],
    ['https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?foo=1&game=1234#review', 'erogamescape', '1234', 'game', 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=1234'],
    ['http://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13119', 'erogamescape', '13119', 'game', 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13119'],
    ['https://www.bilibili.com/bangumi/play/ep100', 'bilibili', 'ep100', 'screen', 'https://www.bilibili.com/bangumi/play/ep100'],
    ['https://www.bilibili.com/bangumi/play/ss100', 'bilibili', 'ss100', 'screen', 'https://www.bilibili.com/bangumi/play/ss100'],
    ['https://www.bilibili.com/bangumi/media/md100', 'bilibili', 'md100', 'screen', 'https://www.bilibili.com/bangumi/media/md100'],
    ['https://www.imdb.com/title/tt0111161/?ref_=test', 'imdb', 'tt0111161', 'screen', 'https://www.imdb.com/title/tt0111161/'],
    ['https://m.imdb.com/title/tt0111161/', 'imdb', 'tt0111161', 'screen', 'https://www.imdb.com/title/tt0111161/'],
    ['https://www.themoviedb.org/movie/278-the-shawshank-redemption', 'tmdb', 'movie/278', 'screen', 'https://www.themoviedb.org/movie/278'],
    ['https://www.themoviedb.org/tv/278', 'tmdb', 'tv/278', 'screen', 'https://www.themoviedb.org/tv/278'],
    ['https://www.goodreads.com/book/show/1234.The_Book', 'goodreads', '1234', 'book', 'https://www.goodreads.com/book/show/1234'],
  ])('extracts %s', async (url, namespace, externalId, extractedCategory, canonicalUrl) => {
    expect(await extractFromHtmlAndUrl({ url, html })).toMatchObject({
      namespace,
      externalId,
      extractedCategory,
      canonicalUrl,
      rawUrl: url,
      extractedTitle: 'A Work',
      extractionMethod: 'site_rule',
    });
  });

  it('hardens Steam realistic DOM extraction & title cleanup', async () => {
    const steamHtml = `
      <html><head>
        <title>Save 75% on Disco Elysium - The Final Cut on Steam</title>
        <meta property="og:image" content="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/632470/capsule.jpg">
      </head><body>
        <div id="appHubAppName" class="apphub_AppName">Disco Elysium - The Final Cut</div>
        <img class="game_header_image_full" src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/632470/header.jpg">
        <div class="release_date"><div class="date">15 Oct, 2019</div></div>
        <div id="developers_list"><a href="/dev/zaum">ZA/UM</a></div>
      </body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://store.steampowered.com/app/632470/Disco_Elysium__The_Final_Cut/?l=schinese',
      html: steamHtml,
    });
    expect(result).toMatchObject({
      namespace: 'steam',
      externalId: '632470',
      canonicalUrl: 'https://store.steampowered.com/app/632470/',
      extractedTitle: 'Disco Elysium - The Final Cut',
      extractedCoverUrl: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/632470/header.jpg',
      extractedCategory: 'game',
      creatorText: 'ZA/UM',
      releaseYear: 2019,
      extractionMethod: 'site_rule',
    });

    const titleFallback = await extractFromHtmlAndUrl({
      url: 'https://store.steampowered.com/agecheck/app/632470/',
      html: '<title>在 Steam 上购买 极乐迪斯科 立省 75%</title>',
    });
    expect(titleFallback).toMatchObject({
      namespace: 'steam',
      externalId: '632470',
      canonicalUrl: 'https://store.steampowered.com/app/632470/',
      extractedTitle: '极乐迪斯科',
    });
  });

  it('hardens Bangumi across bgm.tv, bangumi.tv, chii.in with category, cover, creator & year', async () => {
    const bgmAnimeHtml = `
      <html><head><title>葬送的芙莉莲 | Bangumi 番组计划</title></head><body>
        <ul id="navMenuNeue"><li><a class="focus" href="/anime">动画</a></li></ul>
        <div id="headerSubject"><h1><a href="/subject/400602">葬送的芙莉莲</a> <small class="grey">TV</small></h1></div>
        <div id="bangumiInfo"><img class="cover" src="//lain.bgm.tv/pic/cover/c/frieren.jpg"></div>
        <ul id="infobox">
          <li><span class="tip">放送开始: </span>2023年9月29日</li>
          <li><span class="tip">导演: </span><a href="/person/32656">斋藤圭一郎</a></li>
        </ul>
      </body></html>
    `;
    for (const host of ['https://bgm.tv', 'https://bangumi.tv', 'https://chii.in']) {
      const res = await extractFromHtmlAndUrl({ url: `${host}/subject/400602`, html: bgmAnimeHtml });
      expect(res).toMatchObject({
        namespace: 'bangumi',
        externalId: '400602',
        canonicalUrl: 'https://bgm.tv/subject/400602',
        extractedTitle: '葬送的芙莉莲',
        extractedCoverUrl: 'https://lain.bgm.tv/pic/cover/c/frieren.jpg',
        extractedCategory: 'screen',
        creatorText: '斋藤圭一郎',
        releaseYear: 2023,
      });
    }

    const bgmBook = await extractFromHtmlAndUrl({
      url: 'https://chii.in/subject/302400',
      html: '<title>三体 | Bangumi 番组计划</title><ul id="navMenuNeue"><li><a class="focus" href="/book">书籍</a></li></ul>',
    });
    expect(bgmBook).toMatchObject({
      namespace: 'bangumi',
      externalId: '302400',
      canonicalUrl: 'https://bgm.tv/subject/302400',
      extractedTitle: '三体',
      extractedCategory: 'book',
    });

    const bgmGame = await extractFromHtmlAndUrl({
      url: 'https://bangumi.tv/subject/22229',
      html: '<title>WHITE ALBUM2 | Bangumi 番组计划</title><ul id="navMenuNeue"><li><a class="focus" href="/game">游戏</a></li></ul>',
    });
    expect(bgmGame.extractedCategory).toBe('game');
  });

  it('hardens Douban Book, Movie, and Game DOM extraction', async () => {
    const bookHtml = `
      <html><head><title>长日将尽 (豆瓣)</title></head><body>
        <h1><span property="v:itemreviewed">长日将尽</span></h1>
        <div id="mainpic"><img src="https://img9.doubanio.com/view/subject/l/public/s29799055.jpg"></div>
        <div id="info">
          <span><span class="pl">作者</span>: <a href="/author/4500501/">石黑一雄</a></span><br>
          <span class="pl">出版年:</span> 2018-5<br>
        </div>
      </body></html>
    `;
    const book = await extractFromHtmlAndUrl({ url: 'https://book.douban.com/subject/30156979/', html: bookHtml });
    expect(book).toMatchObject({
      namespace: 'douban',
      externalId: '30156979',
      canonicalUrl: 'https://book.douban.com/subject/30156979/',
      extractedTitle: '长日将尽',
      extractedCoverUrl: 'https://img9.doubanio.com/view/subject/l/public/s29799055.jpg',
      extractedCategory: 'book',
      creatorText: '石黑一雄',
      releaseYear: 2018,
    });

    const movieHtml = html.replace('</body>', '<div id="info"><a rel="v:directedBy">Director</a></div></body>');
    const movie = await extractFromHtmlAndUrl({ url: 'https://movie.douban.com/subject/1/', html: movieHtml });
    expect(movie).toMatchObject({
      namespace: 'douban',
      externalId: '1',
      extractedCategory: 'screen',
      extractedCoverUrl: 'https://movie.douban.com/poster.jpg',
      releaseYear: 1994,
      creatorText: 'Director',
    });

    const gameHtml = `
      <html><head><title>极乐迪斯科 - 游戏 - 豆瓣</title></head><body>
        <div id="content">
          <div class="item-subject-info"><div class="pic"><img src="https://img1.doubanio.com/lpic/s33492284.jpg"></div></div>
          <h1>极乐迪斯科</h1>
          <dl class="thing-attr"><dt>开发商:</dt><dd><a href="/game/dev/zaum">ZA/UM</a></dd><dt>发行日期:</dt><dd>2019-10-15</dd></dl>
        </div>
      </body></html>
    `;
    const game = await extractFromHtmlAndUrl({ url: 'https://www.douban.com/game/34841067/?from=subject', html: gameHtml });
    expect(game).toMatchObject({
      namespace: 'douban',
      externalId: '34841067',
      canonicalUrl: 'https://www.douban.com/game/34841067/',
      extractedTitle: '极乐迪斯科',
      extractedCoverUrl: 'https://img1.doubanio.com/lpic/s33492284.jpg',
      extractedCategory: 'game',
      creatorText: 'ZA/UM',
      releaseYear: 2019,
    });
  });

  it('hardens VNDB and Erogamescape extraction while preserving exact ID and query semantics', async () => {
    const vndbHtml = `
      <html><head><title>WHITE ALBUM2 | vndb</title></head><body>
        <main><article class="vndetails">
          <h1>WHITE ALBUM2</h1>
          <div class="vnimg"><img src="https://t.vndb.org/cv/02/2002.jpg"></div>
          <table><tr><td>Developers</td><td><a href="/p19">Leaf</a></td></tr></table>
        </article></main>
        <div class="releases"><table><tr><td class="tc1">2010-03-26</td></tr></table></div>
      </body></html>
    `;
    const vn = await extractFromHtmlAndUrl({ url: 'https://vndb.org/v2002', html: vndbHtml });
    expect(vn).toMatchObject({
      namespace: 'vndb',
      externalId: 'v2002',
      canonicalUrl: 'https://vndb.org/v2002',
      extractedTitle: 'WHITE ALBUM2',
      extractedCoverUrl: 'https://t.vndb.org/cv/02/2002.jpg',
      extractedCategory: 'game',
      extractedSubtype: 'visual_novel',
      creatorText: 'Leaf',
      releaseYear: 2010,
    });

    const egsHtml = `
      <html><head><title>WHITE ALBUM2 -introductory chapter- - ErogameScape -エロゲー批評空間-</title></head><body>
        <div id="soft-title"><span class="bold">WHITE ALBUM2 -introductory chapter-</span> <a href="#">(18禁)</a></div>
        <div id="main_image"><img src="/~ap2/ero/images/13119.jpg"></div>
        <table>
          <tr id="brand"><th>ブランド</th><td><a href="brand.php?brand=1">Leaf</a></td></tr>
          <tr id="sellday"><th>発売日</th><td><a href="#">2010-03-26</a></td></tr>
        </table>
      </body></html>
    `;
    const egs = await extractFromHtmlAndUrl({
      url: 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?utm_source=x&game=13119#pov',
      html: egsHtml,
    });
    expect(egs).toMatchObject({
      namespace: 'erogamescape',
      externalId: '13119',
      canonicalUrl: 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13119',
      extractedTitle: 'WHITE ALBUM2 -introductory chapter-',
      extractedCoverUrl: 'https://erogamescape.dyndns.org/~ap2/ero/images/13119.jpg',
      extractedCategory: 'game',
      extractedSubtype: 'visual_novel',
      creatorText: 'Leaf',
      releaseYear: 2010,
    });
    // Query param semantics must remain intact (never strip ?game=13119)
    expect(new URL(egs.canonicalUrl).searchParams.get('game')).toBe('13119');
    expect(new URL(egs.canonicalUrl).searchParams.get('utm_source')).toBeNull();

    const mirrorUrl = 'https://koko.kyara.top/game.php?game=13255';
    const egsMirror = await extractFromHtmlAndUrl({ url: mirrorUrl, html: egsHtml });
    expect(egsMirror).toMatchObject({
      namespace: 'erogamescape',
      externalId: '13255',
      rawUrl: 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13255',
      canonicalUrl: 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13255',
      extractedTitle: 'WHITE ALBUM2 -introductory chapter-',
      extractedCategory: 'game',
      extractedSubtype: 'visual_novel',
      creatorText: 'Leaf',
      releaseYear: 2010,
      isNsfw: true,
      extractionMethod: 'site_rule',
    });
    expect(egsMirror.rawMetadata.mirrorSourceUrl).toBe(mirrorUrl);
  });

  it('extracts episode context for bangumi episodes', async () => {
    const episode = await extractFromHtmlAndUrl({ url: 'https://bgm.tv/ep/1', html: '<h1>Episode 11</h1><div class="epDesc">11. Finale</div>' });
    expect(episode).toMatchObject({ externalId: 'ep1', partContext: '11. Finale', extractedSubtype: 'episode' });
  });

  it('cleans Steam titles and respects custom rules before built-ins', async () => {
    const url = 'https://store.steampowered.com/app/1/';
    expect((await extractFromHtmlAndUrl({ url, html: '<div class="apphub_AppName">My Game on Steam</div>' })).extractedTitle).toBe('My Game');
    const custom: SiteRule = { ...builtinRules.find((rule) => rule.id === 'steam')!, id: 'custom', namespace: 'my-steam', extract: { ...builtinRules[0].extract, externalId: '#identifier@data-id', canonicalUrlTemplate: 'https://example.com/item', titleSelector: '#name', defaultCategory: 'audio' } };
    expect(await extractFromHtmlAndUrl({ url, html: '<b id="identifier" data-id="CaseID"></b><b id="name">Custom</b>', customRules: [custom] })).toMatchObject({ namespace: 'my-steam', externalId: 'CaseID', extractedTitle: 'Custom', extractedCategory: 'audio' });
  });

  it('does not match spoofed hosts or invalid numeric ID suffixes', async () => {
    for (const url of [
      'https://www.imdb.com.evil.test/title/tt123/',
      'https://book.douban.com/subject/123abc',
      'https://vndb.org/v17abc',
      'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13119abc',
      'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/brand.php?brand=1',
    ]) {
      expect((await extractFromHtmlAndUrl({ url, html })).extractionMethod).toBe('opengraph');
    }
  });

  it('cleans hyphenated Bangumi, Douban mobile, and VNDB title suffixes cleanly', async () => {
    const bgmHyphen = await extractFromHtmlAndUrl({
      url: 'https://bgm.tv/subject/400602/characters',
      html: '<title>葬送的芙莉莲 - Bangumi 番组计划</title>',
    });
    expect(bgmHyphen).toMatchObject({ namespace: 'bangumi', externalId: '400602', extractedTitle: '葬送的芙莉莲' });

    const doubanMob = await extractFromHtmlAndUrl({
      url: 'https://m.douban.com/music/subject/1401853/',
      html: '<title>范特西_豆瓣</title>',
    });
    expect(doubanMob).toMatchObject({ namespace: 'douban', externalId: '1401853', extractedCategory: 'audio', extractedTitle: '范特西' });

    const vndbHyphen = await extractFromHtmlAndUrl({
      url: 'https://vndb.org/v2002',
      html: '<title>WHITE ALBUM2 - VNDB</title>',
    });
    expect(vndbHyphen).toMatchObject({ namespace: 'vndb', externalId: 'v2002', extractedTitle: 'WHITE ALBUM2' });
  });
});

describe('metadata and AI fallback', () => {
  it.each([['game', 'game'], ['book', 'book']])('extracts unknown %s sites using OpenGraph', async (type, expected) => {
    const ai = vi.fn();
    const result = await extractFromHtmlAndUrl({ url: 'https://indie.test/work?utm_source=rss#top', html: `<title>Fallback</title><meta property="og:title" content="Indie &amp; Friends"><meta property="og:type" content="${type}"><meta property="og:image" content="/art.png"><link rel="canonical" href="/real?edition=2">`, aiExtractor: ai });
    expect(result).toMatchObject({ extractedTitle: 'Indie & Friends', extractedCategory: expected, extractedCoverUrl: 'https://indie.test/art.png', canonicalUrl: 'https://indie.test/real?edition=2', extractionMethod: 'opengraph' });
    expect(ai).not.toHaveBeenCalled();
  });

  it('uses JSON-LD graphs and ignores malformed scripts', async () => {
    const result = await extractFromHtmlAndUrl({ url: 'https://indie.test/book', html: '<script type="application/ld+json">invalid</script><script type="application/ld+json">{"@graph":[{"@type":"WebSite","name":"Site"},{"@type":"Book","name":"Novel","image":{"url":"/book.jpg"},"author":{"name":"Author"},"datePublished":"2001-02-03"}]}</script>' });
    expect(result).toMatchObject({ extractedTitle: 'Novel', extractedCategory: 'book', releaseYear: 2001, creatorText: 'Author', extractedCoverUrl: 'https://indie.test/book.jpg' });
  });

  it('calls AI with a bounded DOM summary and preserves deterministic identities', async () => {
    const ai = vi.fn(async () => ({ extractedTitle: 'Hidden Game', extractedCategory: 'game' as const, externalId: 'wrong', canonicalUrl: 'https://wrong.test/' }));
    const result = await extractFromHtmlAndUrl({ url: 'https://indie.test/minimal', html: `<main><h1>Hidden</h1><p>${'A game. '.repeat(10000)}</p></main><script>secret script</script>`, aiExtractor: ai });
    expect(ai).toHaveBeenCalledOnce();
    const input = ai.mock.calls[0] as unknown as [{ summary: string }];
    expect(input[0].summary.length).toBeLessThan(10000);
    expect(input[0].summary).toContain('Hidden');
    expect(input[0].summary).not.toContain('secret script');
    expect(result).toMatchObject({ extractedTitle: 'Hidden Game', extractedCategory: 'game', extractionMethod: 'ai_fallback', canonicalUrl: 'https://indie.test/minimal', externalId: 'https://indie.test/minimal' });
  });

  it('retains an other-category candidate if no AI answer is available', async () => {
    expect(await extractFromHtmlAndUrl({ url: 'https://unknown.test/', html: '<title>Unknown</title>', aiExtractor: () => null })).toMatchObject({ extractedTitle: 'Unknown', extractedCategory: 'other', extractionMethod: 'opengraph' });
  });

  it('rejects non-web URLs and unsafe image URLs', async () => {
    await expect(extractFromHtmlAndUrl({ url: 'javascript:alert(1)', html })).rejects.toThrow();
    expect((await extractFromHtmlAndUrl({ url: 'https://indie.test/', html: '<meta property="og:image" content="javascript:alert(1)">' })).extractedCoverUrl).toBeUndefined();
  });
});

describe('RSS work cards', () => {
  const card = '<touched-work-card work-url="https://vndb.org/v1" work-title="A &amp; B" category="game" rating="5" status="done" note="Loved &quot;it&quot;" discuss-url="https://touched.page/works/1" work-id="1"></touched-work-card>';
  it.each([card, `# My review\n\n${card}\n\nGood story.`])('parses HTML and Markdown attributes without losing values', (content) => {
    expect(parseWorkCards(content)).toEqual([{ 'work-url': 'https://vndb.org/v1', 'work-title': 'A & B', category: 'game', rating: '5', status: 'done', note: 'Loved "it"', 'discuss-url': 'https://touched.page/works/1', 'work-id': '1' }]);
  });
  it('extracts multiple partial cards, empty attributes, and ignores ordinary links', () => {
    expect(parseWorkCards('<a work-id="bad">link</a><touched-work-card work-id="a" note=""></touched-work-card><touched-work-card work-id="b"></touched-work-card>')).toEqual([{ 'work-id': 'a', note: '' }, { 'work-id': 'b' }]);
    expect(parseWorkCards('No cards')).toEqual([]);
  });
});

describe('source shorthand and alias normalization', () => {
  it.each([
    ['steam:632470', { namespace: 'steam', externalId: '632470', canonicalUrl: 'https://store.steampowered.com/app/632470/', category: 'game' }],
    ['bangumi:400602', { namespace: 'bangumi', externalId: '400602', canonicalUrl: 'https://bgm.tv/subject/400602', category: 'screen' }],
    ['bgm:ep105', { namespace: 'bangumi', externalId: 'ep105', canonicalUrl: 'https://bgm.tv/ep/105', category: 'screen', subtype: 'episode' }],
    ['douban:34841067', { namespace: 'douban', externalId: '34841067', canonicalUrl: 'https://www.douban.com/subject/34841067/' }],
    ['douban_game:34841067', { namespace: 'douban', externalId: '34841067', canonicalUrl: 'https://www.douban.com/game/34841067/', category: 'game' }],
    ['douban:game/34841067', { namespace: 'douban', externalId: '34841067', canonicalUrl: 'https://www.douban.com/game/34841067/', category: 'game' }],
    ['vndb:v2002', { namespace: 'vndb', externalId: 'v2002', canonicalUrl: 'https://vndb.org/v2002', category: 'game', subtype: 'visual_novel' }],
    ['vndb:2002', { namespace: 'vndb', externalId: 'v2002', canonicalUrl: 'https://vndb.org/v2002', category: 'game', subtype: 'visual_novel' }],
    ['erogamescape:13119', { namespace: 'erogamescape', externalId: '13119', canonicalUrl: 'https://erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=13119', category: 'game', subtype: 'visual_novel' }],
    ['steam%3A632470', { namespace: 'steam', externalId: '632470', canonicalUrl: 'https://store.steampowered.com/app/632470/', category: 'game' }],
  ])('parses shorthand %s', (raw, expected) => {
    expect(parseSourceShorthand(raw)).toEqual(expected);
  });

  it('returns undefined for invalid shorthands', () => {
    for (const invalid of [
      '',
      '   ',
      'https://store.steampowered.com/app/632470/',
      'steam:abc',
      'douban:',
      ':123',
      'unknown:123',
      'vndb:v',
      'imdb:12345',
    ]) {
      expect(parseSourceShorthand(invalid)).toBeUndefined();
    }
  });

  it('normalizes known and custom source aliases while rejecting URLs and malformed inputs', () => {
    expect(parseSourceAlias('bgm:ep105')).toEqual({ namespace: 'bangumi', externalId: 'ep105' });
    expect(parseSourceAlias('douban_game:34841067')).toEqual({ namespace: 'douban', externalId: '34841067' });
    expect(parseSourceAlias('douban:game/34841067')).toEqual({ namespace: 'douban', externalId: '34841067' });
    expect(parseSourceAlias('vndb:2002')).toEqual({ namespace: 'vndb', externalId: 'v2002' });
    expect(parseSourceAlias('steam%3A632470')).toEqual({ namespace: 'steam', externalId: '632470' });
    expect(parseSourceAlias('custom-site:abc-123')).toEqual({ namespace: 'custom-site', externalId: 'abc-123' });

    for (const invalid of [
      '',
      'https://store.steampowered.com/app/632470/',
      'http://example.com/1',
      'custom://123',
      'no-colon',
      ':123',
      'steam:',
      '1bad:123',
    ]) {
      expect(parseSourceAlias(invalid)).toBeUndefined();
    }
  });
});
