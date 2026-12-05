import { describe, expect, it } from 'vitest';
import { extractFromHtmlAndUrl, parseSourceShorthand, STARTER_RULE_PACK } from '../src/site-rules/index';

const page = (body: string, head = '') => `<html><head>${head}</head><body>${body}</body></html>`;

describe('Xbox starter declarative site rule & shorthand', () => {
  it('extracts Xbox Store pages across locales and normalizes BigId to uppercase', async () => {
    const enPage = await extractFromHtmlAndUrl({
      url: 'https://www.xbox.com/en-US/games/store/halo-infinite/9PP5G1F0C2B6',
      html: page(
        '<h1>Halo Infinite</h1><img src="https://store-images.s-microsoft.com/image/apps.3823.poster">',
        '<title>Get Halo Infinite | XBOX</title><script type="application/ld+json">{"@context":"https://schema.org","@type":"VideoGame","name":"Halo Infinite","author":{"name":"343 Industries"},"datePublished":"2021-11-15"}</script>',
      ),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(enPage).toMatchObject({
      namespace: 'xbox',
      externalId: '9PP5G1F0C2B6',
      canonicalUrl: 'https://www.xbox.com/games/store/_/9PP5G1F0C2B6',
      extractedTitle: 'Halo Infinite',
      extractedCategory: 'game',
      creatorText: '343 Industries',
      releaseYear: 2021,
      extractedCoverUrl: 'https://store-images.s-microsoft.com/image/apps.3823.poster',
      matchedRuleBadge: { label: 'XB', bg: '#107C10', fg: '#FFFFFF', icon: 'game' },
    });

    const zhLower = await extractFromHtmlAndUrl({
      url: 'https://www.xbox.com/zh-CN/games/store/hollow-knight/9mw9469v91lm',
      html: page('<h1>Hollow Knight: 虚空之心版</h1>', '<title>购买 Hollow Knight: 虚空之心版 | XBOX</title>'),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(zhLower).toMatchObject({
      namespace: 'xbox',
      externalId: '9MW9469V91LM',
      canonicalUrl: 'https://www.xbox.com/games/store/_/9MW9469V91LM',
      extractedTitle: 'Hollow Knight: 虚空之心版',
      extractedCategory: 'game',
    });

    const neutral = await extractFromHtmlAndUrl({
      url: 'https://www.xbox.com/games/store/_/c2kdnlt2h7dm',
      html: page('<h1>Gears 5</h1>'),
      declarativeRules: STARTER_RULE_PACK.rules,
    });
    expect(neutral).toMatchObject({
      namespace: 'xbox',
      externalId: 'C2KDNLT2H7DM',
      canonicalUrl: 'https://www.xbox.com/games/store/_/C2KDNLT2H7DM',
      extractedTitle: 'Gears 5',
      extractedCategory: 'game',
    });
  });

  it('parses xbox:<BigId> shorthand into canonical Xbox Store URL', () => {
    expect(parseSourceShorthand('xbox:9pp5g1f0c2b6')).toEqual({
      namespace: 'xbox',
      externalId: '9PP5G1F0C2B6',
      canonicalUrl: 'https://www.xbox.com/games/store/_/9PP5G1F0C2B6',
      category: 'game',
    });
    expect(parseSourceShorthand('xbox:short')).toBeUndefined();
  });
});
