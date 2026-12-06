export const DEFAULT_SERVER_URL = 'https://touched.page';

export const CURATED_BRIDGE_CDN_HOST_PERMISSIONS = [
  'https://t.vndb.org/*',
  'https://pics.dmm.co.jp/*',
  'https://img.dlsite.jp/*',
  'https://*.dlsite.com/*',
  'https://*.getchu.com/*',
  'https://*.2dfan.com/*',
  'https://*.2dfan.org/*',
] as const;

export const SUPPORTED_SITE_HOST_PERMISSIONS = [
  'https://store.steampowered.com/*',
  'https://bgm.tv/*',
  'https://bangumi.tv/*',
  'https://chii.in/*',
  'https://book.douban.com/*',
  'https://movie.douban.com/*',
  'https://music.douban.com/*',
  'https://www.douban.com/*',
  'https://m.douban.com/*',
  'https://vndb.org/*',
  'https://www.vndb.org/*',
  'https://erogamescape.dyndns.org/*',
  'http://erogamescape.dyndns.org/*',
  'https://erogamescape.org/*',
  ...CURATED_BRIDGE_CDN_HOST_PERMISSIONS,
] as const;

export const DEFAULT_HOST_PERMISSIONS = [
  'https://touched.page/*',
  'https://dev.touched.page/*',
  'http://127.0.0.1:4200/*',
  'http://localhost:4200/*',
  ...SUPPORTED_SITE_HOST_PERMISSIONS,
] as const;

export const EXTENSION_ICONS = {
  16: 'icon/16.png',
  32: 'icon/32.png',
  48: 'icon/48.png',
  128: 'icon/128.png',
} as const;

/** Output paths are relative to the extension bundle root (also usable by WXT). */
export function generateManifest(browser: 'chrome' | 'firefox' = 'chrome') {
  return {
    manifest_version: 3,
    name: 'touched.page — 作品采集与标记',
    description: '跨平台作品一键收录、个人库整理与同好公开评价。',
    version: '0.1.0',
    icons: { ...EXTENSION_ICONS },
    permissions: browser === 'firefox' ? ['activeTab', 'storage'] : ['activeTab', 'storage', 'sidePanel'],
    optional_host_permissions: ['https://*/*', 'http://127.0.0.1/*', 'http://localhost/*'],
    host_permissions: [...DEFAULT_HOST_PERMISSIONS],
    content_scripts: [{ matches: ['http://*/*', 'https://*/*'], js: ['content.js'], run_at: 'document_idle' }],
    background: browser === 'firefox' ? { scripts: ['background.js'], type: 'module' } : { service_worker: 'background.js', type: 'module' },
    action: { default_popup: 'popup.html', default_icon: { ...EXTENSION_ICONS } },
    ...(browser === 'firefox'
      ? { sidebar_action: { default_panel: 'sidepanel.html', default_title: '同好评价与随笔' }, browser_specific_settings: { gecko: { id: 'extension@touched.page' } } }
      : { side_panel: { default_path: 'sidepanel.html' } }),
    content_security_policy: { extension_pages: "script-src 'self'; object-src 'none'" },
  };
}
export const manifest = generateManifest();
