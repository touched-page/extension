import { describe, expect, it, vi } from 'vitest';
import { createBackgroundClient } from '../src/background-client.js';
import { detectPage } from '../src/content-detector.js';
import { detectNsfwSignal, extractFromHtmlAndUrl, isAdultSiteNamespace } from '../src/site-rules/index.js';
import { createSettingsStore } from '../src/storage.js';

const steamUrl = 'https://store.steampowered.com/app/632470/Disco_Elysium/';
const disco = `<html><head><title>Disco Elysium</title></head><body>
  <a class="app_tag">Mature</a><a class="app_tag">RPG</a>
  <div id="agegate"><div class="mature_content_notice">Strong language, violence, drug use and sexual themes.</div></div>
  <script>const app = {"adult_only":false,"content_descriptorids":[1,2,13,30]};</script>
</body></html>`;

describe('explicit adult-only detection', () => {
  it.each(['erogamescape', 'dlsite', 'fanza', 'getchu'])('accepts the %s namespace', namespace => {
    expect(isAdultSiteNamespace(namespace)).toBe(true);
    expect(detectNsfwSignal({ namespace })).toBe(true);
  });

  it.each(['erogamescape.dyndns.org', 'erogamescape.org', 'dlsite.com', 'dmm.co.jp', 'fanza.co.jp', 'getchu.com'])(
    'accepts the %s hostname and its subdomains, not a lookalike', host => {
      expect(detectNsfwSignal({ url: `https://www.${host}/work` })).toBe(true);
      expect(detectNsfwSignal({ url: `https://${host}.example.net/work` })).toBe(false);
    },
  );

  it('treats adult mirror URLs (koko.kyara.top/game.php) as NSFW via declarative mirror registry', () => {
    expect(detectNsfwSignal({ url: 'https://koko.kyara.top/game.php?game=13255' })).toBe(true);
    expect(detectNsfwSignal({ url: 'https://koko.kyara.top/brand.php?brand=1' })).toBe(false);
  });

  it.each([
    '<div class="adult_only"></div>',
    '<div id="store_item_adult_only"></div>',
    '<div data-adult-only></div>',
    '<div>Adults Only Sexual Content</div>',
    '<div>Adult Only Sexual Content</div>',
    '<div>仅限成人</div>',
    '<script>const data = {"content_descriptorids":[1,3,4]};</script>',
    '<script>const data = {"content_descriptorid":3};</script>',
    '<a class="app_tag"> Hentai </a>',
    '<a class="app_tag">NSFW</a>',
    '<a class="app_tag">Adult Only</a>',
    '<a class="app_tag">成人内容</a>',
    '<main id="agegate"><div class="mature_content_notice">Contains explicit sexual activity.</div></main>',
  ])('recognizes Steam marker %s', html => {
    expect(detectNsfwSignal({ namespace: 'steam', html })).toBe(true);
  });

  it('does not mark Disco Elysium or a general mature notice as adult-only', () => {
    expect(detectNsfwSignal({ url: steamUrl, html: disco })).toBe(false);
    expect(detectNsfwSignal({ url: steamUrl, html: '<div data-adult-only="false"></div>' })).toBe(false);
    expect(detectNsfwSignal({ url: steamUrl, html: '<p>Hentai and NSFW are not game tags here.</p>' })).toBe(false);
  });

  it.each([
    '<table><tr><td class="minage">18+</td></tr></table>',
    '<span class="badge">18+</span>',
    '<span class="minage">18</span>',
    '<script>const data = {"minage":18};</script>',
    '<a href="//erogamescape.dyndns.org/~ap2/ero/toukei_kaiseki/game.php?game=1">External link</a>',
    '<p>Sexual content</p>',
    '<div class="sex_content"></div>',
    '<span>Eroge</span>',
    '<span>成人向</span>',
    '<span>R-18</span>',
  ])('recognizes VNDB marker %s', html => {
    expect(detectNsfwSignal({ url: 'https://vndb.org/v1', html })).toBe(true);
  });

  it('does not mark an all-ages VNDB release', () => {
    expect(detectNsfwSignal({ namespace: 'vndb', html: '<span class="minage">All ages</span><p>No sexual content</p>' })).toBe(false);
  });

  it.each(['R18', 'R-18', '18禁', '里番', '裏番', '黄油', '黃油', '成人', 'エロゲ', '拔作', '抜作'])(
    'recognizes the Bangumi tag %s', tag => {
      expect(detectNsfwSignal({ url: 'https://chii.in/subject/1', html: `<a href="/anime/tag/${tag}">${tag}</a>` })).toBe(true);
    },
  );

  it('recognizes Bangumi JSON and keyword meta, but not ordinary anime or tag substrings', () => {
    const url = 'https://bangumi.tv/subject/1';
    expect(detectNsfwSignal({ url, html: '<script>{"nsfw":true}</script>' })).toBe(true);
    expect(detectNsfwSignal({ url, html: '<meta name="keywords" content="动画, 里番">' })).toBe(true);
    expect(detectNsfwSignal({ url, html: '<script>{"nsfw":false}</script><a class="tag">成人礼</a><p>里番</p>' })).toBe(false);
  });

  it('reads structured flags from metadata and ignores unsupported sources', () => {
    expect(detectNsfwSignal({ namespace: 'steam', rawMetadata: { content_descriptorids: [2, 3] } })).toBe(true);
    expect(detectNsfwSignal({ namespace: 'bangumi', rawMetadata: { nsfw: true } })).toBe(true);
    expect(detectNsfwSignal({ url: 'not a URL', html: '<script>{"nsfw":true}</script>' })).toBe(false);
  });

  it('preserves the boolean through extraction and sanitized page detection', async () => {
    const adult = { url: steamUrl, html: disco.replace('class="app_tag">Mature', 'class="app_tag">Hentai') };
    const safe = { url: steamUrl, html: disco };
    expect((await extractFromHtmlAndUrl(adult)).isNsfw).toBe(true);
    expect((await extractFromHtmlAndUrl(safe)).isNsfw).toBe(false);
    expect((await detectPage(adult)).work.isNsfw).toBe(true);
    expect((await detectPage(safe)).work.isNsfw).toBe(false);
  });

  it('forwards the flag in mark, resolve, and link POST payloads', async () => {
    const values: Record<string, unknown> = {};
    const store = createSettingsStore({
      async get(key) { return { [key]: values[key] }; },
      async set(items) { Object.assign(values, items); },
    });
    await store.saveSettings({ serverUrl: 'https://touched.page', apiKey: 'tp_live_1234567890abcdef1234567890abcdef' });
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => Response.json({ ok: true }));
    const client = createBackgroundClient(store, fetcher);
    const { work: source } = await detectPage({ url: steamUrl, html: '<div data-adult-only></div>' });
    await client.submitQuickMark({ url: steamUrl, source, status: '', visibility: 'private', allowComments: false, isReconsume: false });
    await client.resolveWork({ url: steamUrl, isNsfw: false });
    await client.linkSourceToWork({ workKey: 'w1', namespace: 'steam', externalId: '632470', isNsfw: true });
    const posts = fetcher.mock.calls.map(([url, init]) => [url, init?.method, JSON.parse(String(init?.body))]);
    expect(posts).toEqual([
      ['https://touched.page/api/marks', 'POST', expect.objectContaining({ isNsfw: true, source: expect.objectContaining({ isNsfw: true }) })],
      ['https://touched.page/api/works/resolve', 'POST', expect.objectContaining({ isNsfw: false })],
      ['https://touched.page/api/works/w1/sources', 'POST', expect.objectContaining({ isNsfw: true })],
    ]);
  });
});
