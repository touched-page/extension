import { describe, expect, it } from 'vitest';
import { extractFromHtmlAndUrl, parseSourceShorthand, STARTER_RULE_PACK } from '../src/site-rules/index';

const page = (body: string, head = '') => `<html><head>${head}</head><body>${body}</body></html>`;

describe('NeoDB starter declarative site rules & shorthand', () => {
  it('extracts NeoDB book, movie, tv/season, game, album, and podcast pages cleanly', async () => {
    const book = await extractFromHtmlAndUrl({
      url: 'https://neodb.social/book/7OGqnJkxiQZImAxD9aAgMr',
      html: page(
        '<div id="item-title"><h1>三体 <small></small></h1></div><div id="item-cover"><img src="/m/item/bangumi/2024/12/22/3body.jpg"></div><div id="item-metadata"><div>author: Liu Cixin</div><div>publication date: 2008-01</div></div>',
        '<meta property="og:title" content="三体"><meta property="og:image" content="https://neodb.social/m/item/bangumi/2024/12/22/3body.jpg"><meta property="og:book:author" content="Liu Cixin">',
      ),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(book).toMatchObject({
      namespace: 'neodb',
      externalId: 'book/7OGqnJkxiQZImAxD9aAgMr',
      canonicalUrl: 'https://neodb.social/book/7OGqnJkxiQZImAxD9aAgMr',
      extractedTitle: '三体',
      extractedCategory: 'book',
      extractedSubtype: 'book',
      creatorText: 'Liu Cixin',
      releaseYear: 2008,
      extractedCoverUrl: 'https://neodb.social/m/item/bangumi/2024/12/22/3body.jpg',
      matchedRuleBadge: { label: 'NDB', bg: '#083B66', fg: '#FFFFFF', icon: 'globe' },
    });

    const movie = await extractFromHtmlAndUrl({
      url: 'https://neodb.social/movie/0OsXZTIt1UOOveQi3UXBil',
      html: page(
        '<div id="item-title"><h1>Inception <small>(2010)</small></h1></div><div id="item-metadata"><div>director: Christopher Nolan</div></div>',
        '<meta property="og:title" content="Inception"><meta property="og:image" content="https://neodb.social/m/item/doubanmovie/inc.jpg">',
      ),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(movie).toMatchObject({
      namespace: 'neodb',
      externalId: 'movie/0OsXZTIt1UOOveQi3UXBil',
      extractedCategory: 'screen',
      extractedSubtype: 'movie',
      creatorText: 'Christopher Nolan',
      releaseYear: 2010,
    });

    const tvSeason = await extractFromHtmlAndUrl({
      url: 'https://neodb.social/tv/season/1mXAyR60koQYq5kCM31SjN',
      html: page(
        '<div id="item-title"><h1>Breaking Bad Season 1 <small>(2008)</small></h1></div><div id="item-metadata"><div>director: Vince Gilligan</div></div>',
        '<meta property="og:title" content="Breaking Bad Season 1"><meta property="og:image" content="https://neodb.social/m/movie/2022/11/bb.jpeg">',
      ),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(tvSeason).toMatchObject({
      namespace: 'neodb',
      externalId: 'tv/season/1mXAyR60koQYq5kCM31SjN',
      canonicalUrl: 'https://neodb.social/tv/season/1mXAyR60koQYq5kCM31SjN',
      extractedCategory: 'screen',
      extractedSubtype: 'tv',
      creatorText: 'Vince Gilligan',
      releaseYear: 2008,
    });

    const game = await extractFromHtmlAndUrl({
      url: 'https://neodb.social/game/5pvs201VxbkldH4LOEtDVt',
      html: page(
        '<div id="item-title"><h1>Hollow Knight <small>(2017)</small></h1></div><div id="item-metadata"><div>developer: Team Cherry</div></div>',
        '<meta property="og:title" content="Hollow Knight"><meta property="og:image" content="https://neodb.social/m/item/doubangame/hk.jpg">',
      ),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(game).toMatchObject({
      namespace: 'neodb',
      externalId: 'game/5pvs201VxbkldH4LOEtDVt',
      extractedCategory: 'game',
      creatorText: 'Team Cherry',
      releaseYear: 2017,
    });

    const album = await extractFromHtmlAndUrl({
      url: 'https://neodb.social/album/1kuiN0moh7A5noue6TJjoM',
      html: page(
        '<div id="item-title"><h1>In Rainbows <small></small></h1></div><div id="item-metadata"><div>artist: Radiohead</div><div>release date: 2007-10-10</div></div>',
        '<meta property="og:title" content="In Rainbows"><meta property="og:image" content="https://neodb.social/m/album/inrainbows.jpg">',
      ),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(album).toMatchObject({
      namespace: 'neodb',
      externalId: 'album/1kuiN0moh7A5noue6TJjoM',
      extractedCategory: 'audio',
      extractedSubtype: 'album',
      creatorText: 'Radiohead',
      releaseYear: 2007,
    });

    const podcast = await extractFromHtmlAndUrl({
      url: 'https://neodb.social/podcast/6b4pji77bWy6GXSNlRySag',
      html: page(
        '<div id="item-title"><h1>Lex Fridman Podcast <small></small></h1></div><div id="item-metadata"><div>host: Lex Fridman</div></div>',
        '<meta property="og:title" content="Lex Fridman Podcast"><meta property="og:image" content="https://neodb.social/m/item/rss/lex.png">',
      ),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(podcast).toMatchObject({
      namespace: 'neodb',
      externalId: 'podcast/6b4pji77bWy6GXSNlRySag',
      extractedCategory: 'audio',
      extractedSubtype: 'podcast',
      creatorText: 'Lex Fridman',
    });
  });

  it('parses neodb shorthand identifiers across media categories while preserving Base62 case', () => {
    expect(parseSourceShorthand('neodb:book/7OGqnJkxiQZImAxD9aAgMr')).toEqual({
      namespace: 'neodb',
      externalId: 'book/7OGqnJkxiQZImAxD9aAgMr',
      canonicalUrl: 'https://neodb.social/book/7OGqnJkxiQZImAxD9aAgMr',
      category: 'book',
    });
    expect(parseSourceShorthand('neodb:tv/season/1mXAyR60koQYq5kCM31SjN')).toEqual({
      namespace: 'neodb',
      externalId: 'tv/season/1mXAyR60koQYq5kCM31SjN',
      canonicalUrl: 'https://neodb.social/tv/season/1mXAyR60koQYq5kCM31SjN',
      category: 'screen',
      subtype: 'tv',
    });
    expect(parseSourceShorthand('neodb:performance/4QIrOuQMrHHQEffriXYhFy')).toEqual({
      namespace: 'neodb',
      externalId: 'performance/4QIrOuQMrHHQEffriXYhFy',
      canonicalUrl: 'https://neodb.social/performance/4QIrOuQMrHHQEffriXYhFy',
      category: 'other',
      subtype: 'performance',
    });
  });
});
