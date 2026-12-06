import { parseHTML } from 'linkedom';
import { describe, expect, it, vi } from 'vitest';
import { detectPage } from '../src/content-detector';
import {
  extractFromHtmlAndUrl,
  extractWithDeclarativeRules,
  type DeclarativeSiteRule,
  type SiteRule,
} from '../src/site-rules/index.js';

describe('Spotify metadata extraction', () => {
  it('extracts Spotify track with music:musician_description, og:description, release date, and never uses music:musician URL', async () => {
    const html = `
      <html><head>
        <title>One Last Kiss - Song, Lyrics, and Music Video by Hikaru Utada | Spotify</title>
        <meta property="og:title" content="One Last Kiss"/>
        <meta property="og:type" content="music.song"/>
        <meta property="og:image" content="https://i.scdn.co/image/ab67616d0000b273onelastkiss"/>
        <meta property="og:description" content="Hikaru Utada · One Last Kiss · Song · 2021"/>
        <meta name="music:musician" content="https://open.spotify.com/artist/7lbSsjYACZHn1MSDXPxNF2"/>
        <meta name="music:musician_description" content="Hikaru Utada"/>
        <meta name="music:release_date" content="2021-03-09"/>
      </head><body></body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/track/5k3NfhEe2v4p9fK9mV1B2C?si=tracking123',
      html,
    });
    expect(result).toMatchObject({
      namespace: 'spotify',
      externalId: 'track/5k3NfhEe2v4p9fK9mV1B2C',
      canonicalUrl: 'https://open.spotify.com/track/5k3NfhEe2v4p9fK9mV1B2C',
      extractedCategory: 'audio',
      extractedSubtype: 'single',
      extractedTitle: 'One Last Kiss',
      extractedCoverUrl: 'https://i.scdn.co/image/ab67616d0000b273onelastkiss',
      creatorText: 'Hikaru Utada',
      releaseYear: 2021,
      extractionMethod: 'opengraph',
    });
  });

  it('joins multiple music:musician_description tags cleanly', async () => {
    const html = `
      <html><head>
        <title>IRIS OUT - Song by Kenshi Yonezu, Hikaru Utada | Spotify</title>
        <meta name="music:musician" content="https://open.spotify.com/artist/1"/>
        <meta name="music:musician_description" content="Kenshi Yonezu"/>
        <meta name="music:musician_description" content="Hikaru Utada"/>
        <meta name="music:release_date" content="2025-09-15"/>
      </head><body></body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/intl-ja/track/6rqhFgbbKwnb9MLmUQDhG6',
      html,
    });
    expect(result).toMatchObject({
      namespace: 'spotify',
      externalId: 'track/6rqhFgbbKwnb9MLmUQDhG6',
      canonicalUrl: 'https://open.spotify.com/track/6rqhFgbbKwnb9MLmUQDhG6',
      extractedCategory: 'audio',
      extractedSubtype: 'single',
      extractedTitle: 'IRIS OUT',
      creatorText: 'Kenshi Yonezu, Hikaru Utada',
      releaseYear: 2025,
    });
  });

  it('extracts Spotify album when music:musician_description is absent using og:description and cleans "Listen to ... - Album by ..."', async () => {
    const html = `
      <html><head>
        <meta property="og:title" content="Listen to One Last Kiss - Album by Hikaru Utada | Spotify"/>
        <meta property="og:description" content="Hikaru Utada · Album · 2007 · 8 songs"/>
        <meta name="music:musician" content="https://open.spotify.com/artist/7lbSsjYACZHn1MSDXPxNF2"/>
        <meta name="music:release_date" content="2007-01-01"/>
      </head><body></body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/album/4LH4d3cOWNNsVw41Gqt2kv?si=abc',
      html,
    });
    expect(result).toMatchObject({
      namespace: 'spotify',
      externalId: 'album/4LH4d3cOWNNsVw41Gqt2kv',
      canonicalUrl: 'https://open.spotify.com/album/4LH4d3cOWNNsVw41Gqt2kv',
      extractedCategory: 'audio',
      extractedSubtype: 'album',
      extractedTitle: 'One Last Kiss',
      creatorText: 'Hikaru Utada',
      releaseYear: 2007,
    });
  });

  it('extracts Spotify show/podcast creator and cleans podcast title suffix', async () => {
    const html = `
      <html><head>
        <title>The Joe Rogan Experience | Listen to the Podcast on Spotify</title>
        <meta property="og:title" content="The Joe Rogan Experience"/>
        <meta property="og:description" content="Podcast · Joe Rogan · Long form conversations."/>
      </head><body></body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/show/4rOoJ6Egrf8K2IrywzwOMk',
      html,
    });
    expect(result).toMatchObject({
      namespace: 'spotify',
      externalId: 'show/4rOoJ6Egrf8K2IrywzwOMk',
      canonicalUrl: 'https://open.spotify.com/show/4rOoJ6Egrf8K2IrywzwOMk',
      extractedCategory: 'audio',
      extractedSubtype: 'podcast',
      extractedTitle: 'The Joe Rogan Experience',
      creatorText: 'Joe Rogan',
    });

    const titleCleanedOnly = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/show/4rOoJ6Egrf8K2IrywzwOMk',
      html: '<title>The Joe Rogan Experience | Listen to the Podcast on Spotify</title>',
    });
    expect(titleCleanedOnly.extractedTitle).toBe('The Joe Rogan Experience');
  });

  it('extracts artist, title, and release year from Spotify __NEXT_DATA__ entity', async () => {
    const nextData = {
      props: {
        pageProps: {
          state: {
            data: {
              entity: {
                name: 'Automatic',
                artists: [{ name: '宇多田ヒカル' }],
                releaseDate: { isoString: '1998-12-09T00:00:00Z' },
              },
            },
          },
        },
      },
    };
    const html = `
      <html><head>
        <title>Spotify – Web Player</title>
        <script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script>
      </head><body></body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/track/1abcDEF234ghiJKL567mno',
      html,
    });
    expect(result).toMatchObject({
      namespace: 'spotify',
      externalId: 'track/1abcDEF234ghiJKL567mno',
      extractedCategory: 'audio',
      extractedSubtype: 'single',
      extractedTitle: 'Automatic',
      creatorText: '宇多田ヒカル',
      releaseYear: 1998,
    });

    const subtitleFallbackHtml = `
      <html><head>
        <title>First Love</title>
        <script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
          props: { pageProps: { state: { data: { entity: { subtitle: 'Hikaru Utada' } } } } },
        })}</script>
      </head><body></body></html>
    `;
    const subRes = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/album/2abcDEF234ghiJKL567mno',
      html: subtitleFallbackHtml,
    });
    expect(subRes.creatorText).toBe('Hikaru Utada');
  });

  it('returns undefined creatorText when Spotify track exposes ONLY music:musician URL and no artist text', async () => {
    const html = `
      <html><head>
        <meta property="og:title" content="One Last Kiss"/>
        <meta name="music:musician" content="https://open.spotify.com/artist/7lbSsjYACZHn1MSDXPxNF2"/>
        <meta name="music:release_date" content="2021-03-09"/>
      </head><body></body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/track/7lbSsjYACZHn1MSDXPxNF2',
      html,
    });
    expect(result.extractedTitle).toBe('One Last Kiss');
    expect(result.releaseYear).toBe(2021);
    expect(result.creatorText).toBeUndefined();
  });

  it('extracts artist from Spotify <title> and release year from og:description/description fallback', async () => {
    const html = `
      <html><head>
        <title>First Love - Album by Hikaru Utada | Spotify</title>
        <meta name="description" content="Listen to First Love on Spotify. Album · 1999 · 12 songs."/>
      </head><body></body></html>
    `;
    const result = await extractFromHtmlAndUrl({
      url: 'https://open.spotify.com/album/9xyzABC123defGHI456jkl',
      html,
    });
    expect(result).toMatchObject({
      extractedTitle: 'First Love',
      creatorText: 'Hikaru Utada',
      releaseYear: 1999,
      extractedSubtype: 'album',
    });
  });
});

describe('global anti-URL creator sanitization', () => {
  it.each([
    'https://open.spotify.com/artist/123',
    'http://open.spotify.com/artist/123',
    '//open.spotify.com/artist/123',
    'open.spotify.com/artist/123',
    'www.example.com/person/1',
    'unknown',
    'N/A',
  ])('strips URL-like or placeholder creator %s from JSON-LD, meta, and content detector', async (badCreator) => {
    const jsonLdHtml = `
      <html><head>
        <meta property="og:title" content="Test Work"/>
        <meta property="og:type" content="music.song"/>
        <script type="application/ld+json">${JSON.stringify({
          '@type': 'MusicRecording',
          name: 'Test Work',
          author: { '@type': 'Person', url: badCreator, name: badCreator },
        })}</script>
      </head><body></body></html>
    `;
    const extracted = await extractFromHtmlAndUrl({ url: 'https://indie.test/song', html: jsonLdHtml });
    expect(extracted.creatorText).toBeUndefined();

    const detected = await detectPage({ url: 'https://indie.test/song', html: jsonLdHtml });
    expect(detected.work.creatorText).toBeUndefined();

    const metaAuthorHtml = `<meta property="og:title" content="Test Book"><meta property="og:type" content="book"><meta name="author" content="${badCreator}">`;
    expect((await extractFromHtmlAndUrl({ url: 'https://indie.test/book', html: metaAuthorHtml })).creatorText).toBeUndefined();
  });

  it('preserves real JSON-LD author name even when author object also includes a profile url', async () => {
    const html = `
      <script type="application/ld+json">${JSON.stringify({
        '@type': 'Book',
        name: 'Harry Potter',
        author: { '@type': 'Person', name: 'J.K. Rowling', url: 'https://example.com/author/jk-rowling' },
      })}</script>
    `;
    const result = await extractFromHtmlAndUrl({ url: 'https://indie.test/hp', html });
    expect(result.creatorText).toBe('J.K. Rowling');
  });

  it.each([
    'J.K. Rowling',
    'Hikaru Utada',
    '宇多田ヒカル',
    'Dr. Dre',
    'ZA/UM',
  ])('preserves valid creator name %s across metadata, declarative rules, and detectPage', async (validCreator) => {
    const html = `<meta property="og:title" content="Work"><meta property="og:type" content="book"><meta name="author" content="${validCreator}">`;
    const extracted = await extractFromHtmlAndUrl({ url: 'https://indie.test/work', html });
    expect(extracted.creatorText).toBe(validCreator);
    const detected = await detectPage({ url: 'https://indie.test/work', html });
    expect(detected.work.creatorText).toBe(validCreator);
  });

  it('strips URL-like creator in declarative rules, builtin/custom SiteRule, and AI fallback', async () => {
    const url = 'https://works.example.com/item/42';
    const declarativeRule: DeclarativeSiteRule = {
      id: 'url-creator-test',
      name: 'URL Creator Test',
      namespace: 'example',
      hosts: ['works.example.com'],
      pathPattern: '^/item/([0-9]+)$',
      category: 'music',
      canonicalUrlTemplate: 'https://{host}/item/{id}',
      externalId: { from: 'path' },
      extract: {
        title: [{ selector: 'h1' }],
        creator: [
          { selector: '.artist-url' },
          { selector: '.artist-bare' },
          { selector: '.artist-name' },
        ],
      },
    };

    const htmlAllBad = '<h1>Song</h1><span class="artist-url">https://open.spotify.com/artist/123</span><span class="artist-bare">open.spotify.com/artist/123</span>';
    const badOnly = await extractFromHtmlAndUrl({ url, html: htmlAllBad, declarativeRules: [declarativeRule] });
    expect(badOnly.creatorText).toBeUndefined();

    // Also test extractWithDeclarativeRules directly with URL-like fallback.creatorText
    const doc = parseHTML(htmlAllBad).document;
    const fallbackCandidate = await extractFromHtmlAndUrl({ url, html: '<h1>Song</h1>' });
    const directRes = extractWithDeclarativeRules({
      url,
      document: doc,
      rules: [declarativeRule],
      fallback: { ...fallbackCandidate, creatorText: '//open.spotify.com/artist/123' },
    });
    expect(directRes?.candidate.creatorText).toBeUndefined();

    // Skips URL steps and picks up real name in subsequent step
    const htmlWithFallbackStep = `${htmlAllBad}<span class="artist-name">Hikaru Utada</span>`;
    const recovered = await extractFromHtmlAndUrl({ url, html: htmlWithFallbackStep, declarativeRules: [declarativeRule] });
    expect(recovered.creatorText).toBe('Hikaru Utada');

    // Built-in / custom SiteRule URL sanitization
    const customRule: SiteRule = {
      id: 'custom-url-creator',
      name: 'Custom',
      namespace: 'example',
      urlPattern: '^https://works\\.example\\.com/item/([0-9]+)$',
      extract: {
        externalId: '$1',
        canonicalUrlTemplate: 'https://works.example.com/item/$1',
        defaultCategory: 'audio',
        titleSelector: 'h1',
        coverSelector: 'meta[property="og:image"]@content',
        creatorSelector: '.artist-url',
      },
    };
    expect((await extractFromHtmlAndUrl({ url, html: htmlAllBad, customRules: [customRule] })).creatorText).toBeUndefined();

    // AI fallback URL sanitization
    const ai = vi.fn(async () => ({
      extractedTitle: 'AI Work',
      extractedCategory: 'audio' as const,
      creatorText: 'open.spotify.com/artist/123',
    }));
    const aiRes = await extractFromHtmlAndUrl({
      url: 'https://indie.test/unknown',
      html: '<h1>AI Work</h1>',
      aiExtractor: ai,
    });
    expect(aiRes.creatorText).toBeUndefined();
  });
});
