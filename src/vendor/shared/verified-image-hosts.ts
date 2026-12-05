import { matchesHostPattern } from './verified-sources.ts';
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
]);

function isIpOrLocalHostname(host: string): boolean {
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true;
  if (host.startsWith('[') || host.includes(':')) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true;
  if (/^(?:\d+|0x[0-9a-f]+)$/i.test(host)) return true;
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
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || !host.includes('.') || isIpOrLocalHostname(host)) return false;
  return VERIFIED_IMAGE_HOSTS.some(pattern => matchesHostPattern(host, pattern));
}

export function sanitizeGlobalCoverUrl(rawUrl?: string | null): string | undefined {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return undefined;
  const normalized = normalizeKnownHdCoverUrl(trimmed);
  return isVerifiedImageHostUrl(normalized) ? normalized : undefined;
}
