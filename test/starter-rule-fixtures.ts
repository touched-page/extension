import type { ExtractedWorkCandidate } from '../src/site-rules/index';

export interface StarterRuleFixture {
  ruleId: string;
  url: string;
  html: string;
  expected: Partial<ExtractedWorkCandidate>;
}

const page = (body: string, head = '') => `<html><head>${head}</head><body>${body}</body></html>`;

export const v2DeclarativeOnlyFixtures: StarterRuleFixture[] = [
  {
    ruleId: 'qidian-book',
    url: 'https://book.qidian.com/info/1010868264/',
    html: page(`
      <div class="book-info">
        <h1><em>诡秘之主</em><a class="writer" href="/author/4362453">爱潜水的乌贼</a></h1>
        <p class="update-time">2018-04-01</p>
      </div>
      <div id="bookImg"><img src="//bookcover.yuewen.com/qdbimg/349573/1010868264/180"></div>
    `, '<meta property="og:novel:book_name" content="诡秘之主">'),
    expected: {
      namespace: 'qidian',
      externalId: '1010868264',
      canonicalUrl: 'https://book.qidian.com/info/1010868264/',
      extractedCategory: 'book',
      extractedSubtype: 'web_novel',
      extractedTitle: '诡秘之主',
      extractedCoverUrl: 'https://bookcover.yuewen.com/qdbimg/349573/1010868264/180',
      creatorText: '爱潜水的乌贼',
      releaseYear: 2018,
    },
  },
  {
    ruleId: 'weread-book',
    url: 'https://weread.qq.com/web/bookDetail/a57325c05c8ed3a57224187',
    html: page(`
      <div class="bookInfo_cover"><img class="wr_bookCover_img" src="https://wfqqreader-1252317822.image.myqcloud.com/cover/threebody.jpg"></div>
      <h2 class="bookInfo_right_header_title_text">三体</h2>
      <a class="bookInfo_author">刘慈欣</a>
      <div class="introDialog_content_pub_line">2008年1月 重庆出版社</div>
    `),
    expected: {
      namespace: 'weread',
      externalId: 'a57325c05c8ed3a57224187',
      canonicalUrl: 'https://weread.qq.com/web/bookDetail/a57325c05c8ed3a57224187',
      extractedCategory: 'book',
      extractedSubtype: 'book',
      extractedTitle: '三体',
      extractedCoverUrl: 'https://wfqqreader-1252317822.image.myqcloud.com/cover/threebody.jpg',
      creatorText: '刘慈欣',
      releaseYear: 2008,
    },
  },
  {
    ruleId: 'rym-release',
    url: 'https://rateyourmusic.com/release/album/radiohead/ok-computer/',
    html: page(`
      <div class="album_title">OK Computer</div>
      <img class="coverart_img" src="//e.snmc.io/i/600/s/ok-computer.jpg">
      <table class="album_info">
        <tr><th>Artist</th><td><a class="artist" itemprop="byArtist" href="/artist/radiohead">Radiohead</a></td></tr>
        <tr><th>Released</th><td>16 June 1997</td></tr>
      </table>
    `),
    expected: {
      namespace: 'rym',
      externalId: 'album/radiohead/ok-computer',
      canonicalUrl: 'https://rateyourmusic.com/release/album/radiohead/ok-computer/',
      extractedCategory: 'audio',
      extractedSubtype: 'album',
      extractedTitle: 'OK Computer',
      extractedCoverUrl: 'https://e.snmc.io/i/600/s/ok-computer.jpg',
      creatorText: 'Radiohead',
      releaseYear: 1997,
    },
  },
  {
    ruleId: 'musicbrainz-release-group',
    url: 'https://musicbrainz.org/release-group/b1392450-e666-3926-a536-22c65f834433',
    html: page(`
      <div class="rgheader">
        <h1><a href="/release-group/b1392450-e666-3926-a536-22c65f834433"><bdi>OK Computer</bdi></a></h1>
        <p class="subheader">Release group by <a href="/artist/a74b1b7f-71a5-4011-9441-d0b5e4122711"><bdi>Radiohead</bdi></a></p>
      </div>
      <div id="sidebar"><div class="cover-art"><img src="https://coverartarchive.org/release-group/b1392450-e666-3926-a536-22c65f834433/front-500.jpg"></div></div>
      <div id="content"><table class="tbl"><tbody><tr><td class="release-date">1997-05-21</td></tr></tbody></table></div>
    `),
    expected: {
      namespace: 'musicbrainz',
      externalId: 'b1392450-e666-3926-a536-22c65f834433',
      canonicalUrl: 'https://musicbrainz.org/release-group/b1392450-e666-3926-a536-22c65f834433',
      extractedCategory: 'audio',
      extractedSubtype: 'music',
      extractedTitle: 'OK Computer',
      extractedCoverUrl: 'https://coverartarchive.org/release-group/b1392450-e666-3926-a536-22c65f834433/front-500.jpg',
      creatorText: 'Radiohead',
      releaseYear: 1997,
    },
  },
];

export const v2DirectRuleFixtures: StarterRuleFixture[] = [
  {
    ruleId: 'tmdb-movie',
    url: 'https://www.themoviedb.org/movie/496243-parasite',
    html: page(`
      <section class="header">
        <div class="title"><h2><a href="/movie/496243-parasite">Parasite</a><span class="release_date">(2019)</span></h2></div>
        <div class="poster"><img class="poster" src="https://image.tmdb.org/t/p/w500/parasite.jpg"></div>
        <ol class="people"><li class="profile"><p><a href="/person/21684">Bong Joon Ho</a></p><p class="character">Director</p></li></ol>
      </section>
      <section class="facts"><p><strong>Original Title</strong> 기생충</p></section>
    `),
    expected: {
      namespace: 'tmdb',
      externalId: 'movie/496243',
      canonicalUrl: 'https://www.themoviedb.org/movie/496243',
      extractedCategory: 'screen',
      extractedSubtype: 'movie',
      extractedTitle: 'Parasite',
      originalTitle: '기생충',
      localizedTitles: { ko: ['기생충'] },
      extractedCoverUrl: 'https://image.tmdb.org/t/p/w500/parasite.jpg',
      creatorText: 'Bong Joon Ho',
      releaseYear: 2019,
    },
  },
  {
    ruleId: 'tmdb-tv',
    url: 'https://www.themoviedb.org/tv/1396-breaking-bad',
    html: page(`
      <section class="header">
        <div class="title"><h2><a href="/tv/1396-breaking-bad">Breaking Bad</a><span class="release_date">(2008)</span></h2></div>
        <div class="poster"><img class="poster" src="https://image.tmdb.org/t/p/w500/breaking-bad.jpg"></div>
        <ol class="people"><li class="profile"><p><a href="/person/66633">Vince Gilligan</a></p><p class="character">Creator</p></li></ol>
      </section>
      <section class="facts"><p><strong>Original Name</strong> 绝命毒师</p></section>
    `),
    expected: {
      namespace: 'tmdb',
      externalId: 'tv/1396',
      canonicalUrl: 'https://www.themoviedb.org/tv/1396',
      extractedCategory: 'screen',
      extractedSubtype: 'tv',
      extractedTitle: 'Breaking Bad',
      originalTitle: '绝命毒师',
      localizedTitles: { 'zh-CN': ['绝命毒师'] },
      extractedCoverUrl: 'https://image.tmdb.org/t/p/w500/breaking-bad.jpg',
      creatorText: 'Vince Gilligan',
      releaseYear: 2008,
    },
  },
  {
    ruleId: 'bilibili-bangumi',
    url: 'https://www.bilibili.com/bangumi/media/md28229899',
    html: page(`
      <div class="media-info-wrp">
        <div class="media-preview-wrapper"><img src="//i0.hdslb.com/bfs/bangumi/image/frieren.png"></div>
        <span class="media-info-title-t">葬送的芙莉莲</span>
        <div class="media-info-subtitle">葬送のフリーレン</div>
        <div class="media-info-time">2023年9月29日开播</div>
        <div class="media-info-staff">MADHOUSE</div>
      </div>
    `),
    expected: {
      namespace: 'bilibili',
      externalId: 'md28229899',
      canonicalUrl: 'https://www.bilibili.com/bangumi/media/md28229899',
      extractedCategory: 'screen',
      extractedSubtype: 'anime',
      extractedTitle: '葬送的芙莉莲',
      originalTitle: '葬送のフリーレン',
      localizedTitles: { ja: ['葬送のフリーレン'] },
      extractedCoverUrl: 'https://i0.hdslb.com/bfs/bangumi/image/frieren.png',
      creatorText: 'MADHOUSE',
      releaseYear: 2023,
    },
  },
];
