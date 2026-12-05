import { normalizeKnownHdCoverUrl } from './media-policy.ts';

export const VERIFIED_IMAGE_HOSTS: readonly string[] = Object.freeze([
  // Steam
  '*.steamstatic.com',
  'steamcdn-a.akamaihd.net',
  // Bangumi
  'lain.bgm.tv',
  'bgm.tv',
  '*.bgm.tv',
  '*.chii.in',
  // TMDB
  'image.tmdb.org',
  // VNDB
  't.vndb.org',
  '*.vndb.org',
  // Apple Music / iTunes
  '*.mzstatic.com',
  // Google Books
  'books.google.com',
  'books.google.com.sg',
  'books.google.co.jp',
  'books.google.co.uk',
  'books.google.com.tw',
  'books.google.com.hk',
  '*.googleusercontent.com',
  '*.gstatic.com',
  // Amazon / IMDb / Goodreads
  'm.media-amazon.com',
  '*.media-amazon.com',
  '*.ssl-images-amazon.com',
  '*.gr-assets.com',
  // Douban
  '*.doubanio.com',
  // Bilibili
  '*.hdslb.com',
  // IGDB / Twitch
  'images.igdb.com',
  // MAL / AniList
  'cdn.myanimelist.net',
  's4.anilist.co',
  // Letterboxd
  'a.ltrbxd.com',
  '*.ltrbxd.com',
  // Spotify / MusicBrainz / Cover Art Archive / RYM
  'i.scdn.co',
  '*.spotifycdn.com',
  'coverartarchive.org',
  '*.archive.org',
  'e.snmc.io',
  // Qidian / WeRead / TapTap
  '*.qpic.cn',
  '*.qidian.com',
  '*.weread.qq.com',
  '*.taptap.com',
  '*.tapimg.com',
  // Adult verified catalog CDNs (still never proxied when NSFW)
  '*.dlsite.jp',
  '*.dlsite.com',
  'img.dlsite.jp',
  'pics.dmm.co.jp',
  '*.dmm.co.jp',
  '*.getchu.com',
  // RanobeDB / OpenLibrary / MangaUpdates
  'images.ranobedb.org',
  '*.ranobedb.org',
  'covers.openlibrary.org',
  'cdn.mangaupdates.com',
  '*.mangaupdates.com',
  // GOG / Itch / Epic / HLTB / BGG / MobyGames / Metacritic / OpenCritic
  '*.gog-statics.com',
  'images.gog.com',
  '*.itch.zone',
  '*.epicgames.com',
  'howlongtobeat.com',
  '*.geekdo-images.com',
  '*.mobygames.com',
  '*.metacritic.com',
  '*.opencritic.com',
  // Wikimedia / Wikipedia / Moegirl / TheTVDB
  'upload.wikimedia.org',
  'commons.wikimedia.org',
  '*.moegirl.org.cn',
  '*.moegirl.org',
  'artworks.thetvdb.com',
  'thetvdb.com',
  // Audio / Video / Podcasts
  'i.ytimg.com',
  '*.bcbits.com',
  '*.discogs.com',
  '*.xyzcdn.net',
  '*.music.126.net',
  // BookWalker & JP Bunko / Publishers / NDL / Kakuyomu / AlphaPolis
  '*.bookwalker.jp',
  '*.bookwalker.com.tw',
  'cdn.kdkw.jp',
  '*.kadokawa.co.jp',
  'dengekibunko.jp',
  'www.dengekibunko.jp',
  'mfbunkoj.jp',
  'www.mfbunkoj.jp',
  'ga.sbcr.jp',
  'fantasiabunko.jp',
  'www.fantasiabunko.jp',
  'sneakerbunko.jp',
  'www.sneakerbunko.jp',
  'gagagabunko.jp',
  'www.gagagabunko.jp',
  'over-lap.co.jp',
  'www.over-lap.co.jp',
  'dash.shueisha.co.jp',
  'www.shogakukan.co.jp',
  'ndlsearch.ndl.go.jp',
  'cover.openbd.jp',
  '*.kakuyomu.jp',
  '*.alphapolis.co.jp',
  // CN Books
  'bookcover.yuewen.com',
  '*.yuewen.com',
  '*.myqcloud.com',
  '*.byteimg.com',
  '*.pstatp.com',
  '*.snssdk.com',
  '*.fqnovelpic.com',
  '*.novelpic.com',
  '*.jjwxc.net',
  '*.jjwxc.com',
  '*.ciweimao.com',
  '*.kuangxiangit.com',
  '*.sfacg.com',
  '*.wenku8.com',
  '*.wenku8.net',
  '*.gongzicp.com',
  'resourcecp-cdn.oss-cn-beijing.aliyuncs.com',
  '*.book.com.tw',
  '*.readmoo.com',
  '*.ypshuo.com',
  // KR Books
  'images.novelpia.com',
  'image.novelpia.com',
  'novelpia.com',
  '*.novelpia.com',
  '*.munpia.com',
  '*.kakaocdn.net',
  '*.kakaoentcdn.com',
  '*.pstatic.net',
  '*.ridicdn.net',
  '*.novelupdates.com',
  // Global Books
  '*.thestorygraph.com',
  '*.royalroadcdn.com',
  'bookwyrm.social',
  'coverart.oclc.org',
  'catalogue.bnf.fr',
  'bibliotek.dk',
  // Galgame
  '2dfan.com',
  '*.2dfan.com',
  '*.2dfan.org',
  'erogamescape.dyndns.org',
  'erogamescape.org',
  // NeoDB
  'neodb.social',
  '*.neodb.social',
  // Xbox / Microsoft Store
  'store-images.s-microsoft.com',
  'store-images.microsoft.com',
  'images-eds-ssl.xboxlive.com',
  'images-eds.xboxlive.com',
  '*.xboxlive.com',
]);

const VERIFIED_IMAGE_EXACT_HOSTS = new Set<string>();
const VERIFIED_IMAGE_WILDCARD_BASES = new Set<string>();

for (const rawPattern of VERIFIED_IMAGE_HOSTS) {
  const pattern = rawPattern.trim().toLowerCase();
  if (!pattern) continue;
  if (pattern.startsWith('*.')) {
    const base = pattern.slice(2);
    if (base) VERIFIED_IMAGE_WILDCARD_BASES.add(base);
  } else {
    VERIFIED_IMAGE_EXACT_HOSTS.add(pattern);
  }
}

let maxWildcardBaseDots = 0;
for (const base of VERIFIED_IMAGE_WILDCARD_BASES) {
  const dots = base.split('.').length - 1;
  if (dots > maxWildcardBaseDots) maxWildcardBaseDots = dots;
}

function isIpOrLocalHostname(host: string): boolean {
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true;
  if (host.startsWith('[') || host.includes(':')) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true;
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) return true;
  return false;
}

export function isVerifiedImageHost(hostname?: string | null): boolean {
  const host = (hostname ?? '').trim().toLowerCase().replace(/\.$/, '');
  if (!host || host.length > 255 || !host.includes('.') || isIpOrLocalHostname(host)) return false;
  if (VERIFIED_IMAGE_EXACT_HOSTS.has(host)) return true;
  let pos = host.length;
  for (let i = 0; i <= maxWildcardBaseDots; i++) {
    const dot = host.lastIndexOf('.', pos - 1);
    if (dot <= 0) break;
    if (VERIFIED_IMAGE_WILDCARD_BASES.has(host.slice(dot + 1))) return true;
    pos = dot;
  }
  return false;
}

export function isVerifiedImageHostUrl(rawUrl?: string | null): boolean {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch (error) {
    console.warn('[touched.page] Invalid image host URL:', error);
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  return isVerifiedImageHost(parsed.hostname);
}

export function sanitizeGlobalCoverUrl(rawUrl?: string | null): string | undefined {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return undefined;
  const normalized = normalizeKnownHdCoverUrl(trimmed);
  return isVerifiedImageHostUrl(normalized) ? normalized : undefined;
}
