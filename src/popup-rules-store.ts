import type { RulePacksState } from './rule-packs-storage';
import type { RuleStoreCatalog, RuleStorePack } from './rule-store';
import { createSvgIcon } from './popup-icons';

const STORE_CATEGORY_LABELS: Record<string, string> = {
  game: '游戏',
  book: '书籍',
  video: '影视',
  music: '声音',
  other: '其他',
};

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  if (children.length) node.append(...children);
  return node;
}

export type StoreInstallState = 'install' | 'update' | 'installed';

export function resolveStoreInstallState(storePack: RuleStorePack, installed: RulePacksState): StoreInstallState {
  const found = installed.packs.find(entry => entry.pack.id === storePack.id);
  if (!found) return 'install';
  if (storePack.version && found.pack.version !== storePack.version) return 'update';
  return 'installed';
}

export interface RenderRuleStoreOptions {
  doc: Document;
  container: HTMLElement;
  catalog: RuleStoreCatalog | null;
  loading: boolean;
  error?: string;
  busy: boolean;
  installingId?: string;
  installedState: RulePacksState;
  canInstall: boolean;
  onRetry: () => void;
  onInstall: (pack: RuleStorePack, action: 'install' | 'update') => void;
}

export function renderRuleStoreBody(opts: RenderRuleStoreOptions): void {
  const { doc, container, catalog, loading, error, busy, installingId, installedState, canInstall } = opts;

  if (loading && !catalog) {
    container.replaceChildren(el(doc, 'p', 'tp-store-state', '正在加载社区规则商店…'));
    return;
  }

  if (error && !catalog) {
    const retryBtn = Object.assign(el(doc, 'button', 'tp-store-btn', '重试'), { type: 'button', disabled: busy });
    retryBtn.dataset.storeRetry = 'true';
    retryBtn.onclick = () => opts.onRetry();
    container.replaceChildren(
      el(doc, 'div', 'tp-store-error-row', undefined, el(doc, 'p', 'tp-store-state', error), retryBtn),
    );
    return;
  }

  if (!catalog || catalog.packs.length === 0) {
    container.replaceChildren(el(doc, 'p', 'tp-store-state', '暂无可展示的社区规则包。'));
    return;
  }

  const fragment = doc.createDocumentFragment();
  for (const pack of catalog.packs) {
    const installState = resolveStoreInstallState(pack, installedState);
    const isPending = installingId === pack.id;

    const metaHead = el(doc, 'div', 'tp-store-item-title', undefined, el(doc, 'span', 'tp-store-name', pack.name));
    if (pack.version) {
      metaHead.append(el(doc, 'span', 'tp-rules-pill tp-rules-ver', `v${pack.version}`));
    }
    if (pack.isOfficial) {
      const officialPill = el(doc, 'span', 'tp-rules-pill', '官方');
      officialPill.dataset.origin = 'official';
      metaHead.append(officialPill);
    }

    const actionBtn = Object.assign(el(doc, 'button', 'tp-store-btn'), { type: 'button' });
    actionBtn.dataset.storePackId = pack.id;
    actionBtn.dataset.storeAction = installState;
    if (installState === 'installed') {
      actionBtn.dataset.state = 'installed';
      actionBtn.disabled = true;
      actionBtn.append(createSvgIcon(doc, 'check', 12), doc.createTextNode('已安装'));
    } else if (installState === 'update') {
      actionBtn.dataset.state = 'update';
      actionBtn.disabled = busy || !canInstall;
      actionBtn.append(
        createSvgIcon(doc, 'refresh', 12),
        doc.createTextNode(isPending ? '更新中…' : '更新'),
      );
      actionBtn.onclick = () => opts.onInstall(pack, 'update');
    } else {
      actionBtn.dataset.state = 'install';
      actionBtn.disabled = busy || !canInstall;
      actionBtn.append(
        createSvgIcon(doc, 'download', 12),
        doc.createTextNode(isPending ? '安装中…' : '安装'),
      );
      actionBtn.onclick = () => opts.onInstall(pack, 'install');
    }

    const actions = el(doc, 'div', 'tp-store-item-actions');
    if (pack.repository.startsWith('https://github.com/')) {
      const repoLink = Object.assign(
        el(doc, 'a', 'tp-icon-btn tp-store-repo-link', undefined, createSvgIcon(doc, 'external', 12), el(doc, 'span', 'sr-only', `查看 ${pack.name} 仓库`)),
        { href: pack.repository, target: '_blank', rel: 'noopener noreferrer', title: '查看规则仓库' },
      );
      actions.append(repoLink);
    }
    actions.append(actionBtn);

    const previewSites = pack.sites.slice(0, 4).join(' · ');
    const moreCount = pack.sites.length - 4;
    const sitesSummary = moreCount > 0 ? `${previewSites} +${moreCount}` : previewSites;
    const catSummary = pack.categories.map(cat => STORE_CATEGORY_LABELS[cat] ?? cat).join(' / ');
    const subline = `${pack.author} · ${catSummary} · ${pack.license}`;

    const item = el(
      doc,
      'article',
      'tp-store-item',
      undefined,
      el(doc, 'div', 'tp-store-item-head', undefined, metaHead, actions),
      el(doc, 'p', 'tp-store-desc', pack.description),
      el(doc, 'p', 'tp-store-sites', sitesSummary),
      el(doc, 'p', 'tp-store-meta', subline),
    );
    item.dataset.storePack = pack.id;
    if (pack.isOfficial) item.dataset.official = 'true';
    fragment.append(item);
  }

  container.replaceChildren(fragment);
}
