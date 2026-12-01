import { getRatingSemanticLabel } from './vendor/widgets/index.js';
import type { ConnectionStatus } from './background-client';
import type { SpaceSnapshot, SpaceWorkEntry } from './space-matcher';
import type { PublicSettings } from './storage';
import type { RulePacksState } from './rule-packs-storage';
import { makeExtensionCoverDataUri } from './editorial-cover';
import { POPUP_STYLES } from './popup-styles';
import { createSvgIcon } from './popup-icons';
import type { RulePacksController } from './popup-rules-panel';
import {
  createEl,
  createSafeAnchor,
  isSafeHttpUrl,
  mountConnectionChrome,
  normalizeBaseUrl,
  type ConnectionSaveInput,
  type ConnectionSaveResult,
} from './popup-connection';

export interface StandalonePopupOptions {
  settings: PublicSettings;
  connection?: ConnectionStatus;
  space?: SpaceSnapshot;
  currentPage?: { url: string; title?: string };
  onManualCapture?: () => void;
  onSaveAndVerify?: (input: ConnectionSaveInput) => Promise<ConnectionSaveResult>;
  onVerify?: () => Promise<ConnectionStatus>;
  onThemeChange?: (theme: 'dark' | 'light') => void;
  rulePacks?: RulePacksController;
  onRulesClose?: (changed: boolean) => void;
}

const SUPPORTED_SITES = ['Steam', 'Bangumi', '豆瓣', 'VNDB', '批评空间', 'OpenGraph'] as const;

function collectSitePills(rulePacks?: RulePacksState): string[] {
  const pills: string[] = [...SUPPORTED_SITES];
  if (!rulePacks) return pills;
  const seen = new Set(pills.map(label => label.toLowerCase()));
  const disabled = new Set(rulePacks.disabledRuleIds);
  let extra = 0;
  for (const { pack } of rulePacks.packs) {
    for (const rule of pack.rules) {
      if (extra >= 6) return pills;
      if (disabled.has(rule.id)) continue;
      const key = rule.name.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      pills.push(rule.name.trim());
      extra++;
    }
  }
  return pills;
}

function getSystemListLabel(work: SpaceWorkEntry): { text: string; tierAttr?: string } {
  if (work.systemList === 'ready') return { text: '收藏', tierAttr: 'ready' };
  if (work.systemList === 'archive') return { text: '归档' };
  const tier = Number(work.systemList);
  const label = getRatingSemanticLabel(tier);
  return { text: label || '收藏', tierAttr: String(tier) };
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch (error) {
    void error;
    return rawUrl;
  }
}

/** Render a helpful Mini-Hub for non-HTTP tabs and generic non-work webpages. */
export function renderStandalonePopup(root: HTMLElement, options: StandalonePopupOptions) {
  const doc = root.ownerDocument;
  const shadow = root.shadowRoot ?? root.attachShadow({ mode: 'open' });
  shadow.replaceChildren();

  let activeSettings: PublicSettings = { ...options.settings };
  let activeConnection: ConnectionStatus | undefined = options.connection;
  let activeSpace: SpaceSnapshot | undefined = options.space ?? options.connection?.space;

  const main = createEl(doc, 'main', 'tp-shell');
  shadow.append(createEl(doc, 'style', undefined, POPUP_STYLES), main);
  const hubBody = createEl(doc, 'section', 'tp-hub');

  function renderHubContent() {
    hubBody.replaceChildren();
    const base = normalizeBaseUrl(activeConnection?.serverUrl || activeSettings.serverUrl);
    const user = activeConnection?.ok ? activeConnection.user : undefined;

    // 1. Optional Current Webpage Manual Capture Strip
    if (options.currentPage && options.onManualCapture && isSafeHttpUrl(options.currentPage.url)) {
      const pageTitle = options.currentPage.title?.trim() || getHostname(options.currentPage.url);
      const captureBtn = Object.assign(createEl(doc, 'button', 'tp-hub-capture-btn', '收录当前网页'), {
        type: 'button',
        onclick: () => options.onManualCapture?.(),
      });
      captureBtn.dataset.manualCapture = 'true';
      hubBody.append(
        createEl(
          doc,
          'div',
          'tp-hub-capture',
          undefined,
          createEl(
            doc,
            'div',
            'tp-hub-page',
            undefined,
            createEl(doc, 'span', 'tp-hub-page-title', pageTitle),
            createEl(doc, 'span', 'tp-hub-page-host', getHostname(options.currentPage.url)),
          ),
          captureBtn,
        ),
      );
    }

    // 2. Quick-Links Grid (connected) OR Calm Onboarding Prompt (disconnected)
    if (user) {
      const handleEnc = encodeURIComponent(user.handle);
      const nav = createEl(doc, 'nav', 'tp-hub-nav');
      nav.setAttribute('aria-label', '快捷入口');

      const libLink = createSafeAnchor(doc, '', `${base}/@${handleEnc}?tab=library`, 'tp-hub-link');
      libLink?.append(createSvgIcon(doc, 'library', 14), doc.createTextNode('个人库'));
      const discoverLink = createSafeAnchor(doc, '', base, 'tp-hub-link');
      discoverLink?.append(createSvgIcon(doc, 'compass', 14), doc.createTextNode('发现'));
      const blogLink = createSafeAnchor(doc, '', `${base}/@${handleEnc}?tab=blog`, 'tp-hub-link');
      blogLink?.append(createSvgIcon(doc, 'bookOpen', 14), doc.createTextNode('随笔'));
      nav.append(...[libLink, discoverLink, blogLink].filter((node): node is HTMLAnchorElement => Boolean(node)));
      hubBody.append(nav);

      // 3. Recent Works List (up to 4 non-archived)
      const recentWorks = (activeSpace?.works ?? []).filter(w => w.systemList !== 'archive').slice(0, 4);
      if (recentWorks.length > 0) {
        const list = createEl(doc, 'div', 'tp-recent-list');
        for (const item of recentWorks) {
          const href = `${base}/@${handleEnc}?tab=library&work=${encodeURIComponent(item.id)}`;
          const fallbackCover = makeExtensionCoverDataUri(item.workTitle || '未命名', item.category, item.category);
          const cover = Object.assign(createEl(doc, 'img', 'tp-recent-cover'), {
            src: isSafeHttpUrl(item.coverUrl) ? item.coverUrl : fallbackCover,
            alt: '',
            referrerPolicy: 'no-referrer',
          });
          cover.onerror = () => {
            if (cover.dataset.fallbackApplied === '1') return;
            cover.dataset.fallbackApplied = '1';
            cover.src = fallbackCover;
          };

          const tierInfo = getSystemListLabel(item);
          const tierPill = createEl(doc, 'span', 'tp-tier-pill', tierInfo.text);
          if (tierInfo.tierAttr) tierPill.dataset.tier = tierInfo.tierAttr;

          const meta = createEl(
            doc,
            'div',
            'tp-recent-meta',
            undefined,
            tierPill,
            ...(item.statusText.trim() ? [createEl(doc, 'span', 'tp-recent-status', item.statusText.trim())] : []),
          );
          const row =
            createSafeAnchor(doc, '', href, 'tp-recent-row') ?? createEl(doc, 'div', 'tp-recent-row');
          row.append(
            cover,
            createEl(
              doc,
              'div',
              'tp-recent-body',
              undefined,
              createEl(doc, 'span', 'tp-recent-title', item.workTitle || '未命名作品'),
              meta,
            ),
          );
          list.append(row);
        }

        const totalActive = (activeSpace?.works ?? []).filter(w => w.systemList !== 'archive').length;
        const head = createEl(
          doc,
          'div',
          'tp-hub-section-head',
          undefined,
          createEl(doc, 'h2', 'tp-hub-heading', undefined, createSvgIcon(doc, 'clock', 13), doc.createTextNode('最近收录')),
          createEl(doc, 'span', 'muted', `${totalActive} 部`),
        );
        hubBody.append(createEl(doc, 'div', 'tp-group', undefined, head, list));
      } else {
        hubBody.append(
          createEl(
            doc,
            'div',
            'tp-standalone',
            undefined,
            createEl(doc, 'h1', undefined, '打开作品页即可一键采集'),
            createEl(doc, 'p', undefined, '在支持的作品详情页点击扩展图标，即可收录并整理你的四层个人库。'),
          ),
        );
      }
    } else {
      const openLink = createSafeAnchor(doc, '打开 touched.page', base, 'tp-standalone-link');
      openLink?.append(createSvgIcon(doc, 'external', 13));
      hubBody.append(
        createEl(
          doc,
          'div',
          'tp-standalone',
          undefined,
          createEl(doc, 'div', 'tp-standalone-icon', undefined, createSvgIcon(doc, 'compass', 22)),
          createEl(doc, 'h1', undefined, '打开作品页即可一键采集'),
          createEl(doc, 'p', undefined, '连接你的个人空间后，可在作品页一键收录、排榜整理并查看同好评价。'),
          ...(openLink ? [openLink] : []),
        ),
      );
    }

    // 4. Quiet Supported Sites Chips
    const sitePills = collectSitePills(options.rulePacks?.initialState);
    const sitesStrip = createEl(
      doc,
      'div',
      'tp-sites-strip',
      undefined,
      ...sitePills.map(site => createEl(doc, 'span', 'tp-site-pill', site)),
    );
    sitesStrip.setAttribute('aria-label', '支持站点');
    hubBody.append(sitesStrip);
  }

  const chrome = mountConnectionChrome(doc, main, {
    settings: activeSettings,
    connection: activeConnection,
    rulePacks: options.rulePacks,
    onRulesClose: changed => {
      if (changed) renderHubContent();
      options.onRulesClose?.(changed);
    },
    onSaveAndVerify: options.onSaveAndVerify,
    onVerify: options.onVerify,
    onThemeChange: options.onThemeChange,
    onStateChange: state => {
      activeSettings = state.settings;
      activeConnection = state.connection;
      if (state.connection.space) activeSpace = state.connection.space;
      renderHubContent();
    },
  });

  main.append(hubBody);
  renderHubContent();

  return {
    shadowRoot: shadow,
    updateSpace(nextSpace?: SpaceSnapshot, nextConnection?: ConnectionStatus) {
      if (nextSpace) activeSpace = nextSpace;
      if (nextConnection) {
        activeConnection = nextConnection;
        chrome.updateConnection(nextConnection);
      }
      renderHubContent();
    },
    destroy: () => shadow.replaceChildren(),
  };
}
