import type { LinkSourceToWorkInput, LinkSourceToWorkResult } from './background-client';
import type { PageDetectionResult } from './content-detector';
import { makeExtensionCoverDataUri } from './editorial-cover';
import { createEl, isSafeHttpUrl } from './popup-connection';
import { describeSystemList } from './popup-drawer';
import { createSvgIcon } from './popup-icons';
import {
  matchExistingWork,
  systemListToSelection,
  type ExistingWorkMatch,
  type SpaceSnapshot,
  type SpaceWorkEntry,
} from './space-matcher';

const DEFAULT_PROPOSED_MESSAGE =
  '该来源已有其他用户的记录，已提交合并提案等待审核，未改动他人记录。';
const DEFAULT_VISIBLE_LIMIT = 12;

export interface LinkExistingPanelOptions {
  work: PageDetectionResult['work'];
  getCleanTitle: () => string;
  getSpace: () => SpaceSnapshot | undefined;
  isConnected: () => boolean;
  isSaved: () => boolean;
  onLink?: (input: LinkSourceToWorkInput) => Promise<LinkSourceToWorkResult>;
  onLinked: (result: LinkSourceToWorkResult, targetWork: SpaceWorkEntry) => Promise<void> | void;
  onFeedback: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

export function resolveLinkedMatch(
  space: SpaceSnapshot | undefined,
  work: PageDetectionResult['work'],
  workId: string,
  fallbackWork: SpaceWorkEntry,
): ExistingWorkMatch {
  const direct = matchExistingWork(space, work, workId);
  if (direct) return direct;
  const entry = space?.works.find(item => item.id === workId || item.id === fallbackWork.id) ?? fallbackWork;
  const topicIds = (space?.topics ?? []).filter(topic => topic.workIds.includes(entry.id)).map(topic => topic.id);
  return { work: entry, topicIds, matchedBy: 'work_id' };
}

function entryHaystack(entry: SpaceWorkEntry): string {
  const aliases = Object.values(entry.titlesI18n ?? {}).flat().join(' ');
  return `${entry.workTitle} ${aliases} ${entry.tags.join(' ')} ${entry.statusText} ${entry.slug ?? ''}`.toLowerCase();
}

export function createLinkExistingPanel(doc: Document, opts: LinkExistingPanelOptions) {
  let expanded = false;
  let busyKey: string | undefined;
  let proposedMessage: string | undefined;

  const countChip = createEl(doc, 'span', 'tp-link-count', '0 部');
  const triggerMain = createEl(
    doc, 'span', 'tp-link-trigger-main', undefined,
    createSvgIcon(doc, 'link', 13),
    doc.createTextNode('关联到库中已有作品'),
  );
  const trigger = Object.assign(
    createEl(doc, 'button', 'tp-link-trigger', undefined, triggerMain, countChip),
    { type: 'button' },
  );
  trigger.setAttribute('aria-expanded', 'false');
  trigger.dataset.linkExistingTrigger = 'true';

  const searchIcon = createEl(doc, 'span', 'tp-link-search-icon', undefined, createSvgIcon(doc, 'search', 13));
  const searchInput = Object.assign(createEl(doc, 'input', 'tp-link-search-input'), {
    type: 'search',
    placeholder: '搜索库中已有作品…',
    autocomplete: 'off',
  });
  searchInput.setAttribute('aria-label', '筛选库中已有作品');
  searchInput.dataset.linkSearch = 'true';
  const searchWrap = createEl(doc, 'div', 'tp-link-search-wrap', undefined, searchIcon, searchInput);

  const resultsList = createEl(doc, 'div', 'tp-link-results');
  const picker = Object.assign(createEl(doc, 'div', 'tp-link-picker', undefined, searchWrap, resultsList), {
    hidden: true,
  });

  const notice = Object.assign(createEl(doc, 'p', 'tp-link-notice'), { hidden: true });
  notice.dataset.tone = 'info';
  notice.setAttribute('role', 'status');

  const element = Object.assign(createEl(doc, 'section', 'tp-link-panel', undefined, trigger, picker, notice), {
    hidden: true,
  });
  element.setAttribute('aria-label', '关联到库中已有作品');

  function syncNotice() {
    notice.replaceChildren();
    if (!proposedMessage) {
      notice.hidden = true;
      return;
    }
    notice.dataset.tone = 'info';
    notice.append(createSvgIcon(doc, 'alert', 14), createEl(doc, 'span', undefined, proposedMessage));
    notice.hidden = false;
  }

  function setExpanded(next: boolean) {
    expanded = next;
    trigger.setAttribute('aria-expanded', String(expanded));
    picker.hidden = !expanded;
    if (expanded) renderRows();
  }

  async function handleBind(entry: SpaceWorkEntry) {
    if (!opts.onLink || busyKey) return;
    const workKey = entry.slug || entry.id;
    busyKey = workKey;
    searchInput.disabled = true;
    renderRows();
    const input: LinkSourceToWorkInput = {
      workKey,
      url: opts.work.rawUrl,
      ...(isSafeHttpUrl(opts.work.canonicalUrl) ? { canonicalUrl: opts.work.canonicalUrl } : {}),
      namespace: opts.work.namespace,
      externalId: opts.work.externalId,
      title: opts.getCleanTitle() || opts.work.extractedTitle,
      ...(opts.work.originalTitle ? { originalTitle: opts.work.originalTitle } : {}),
      ...(opts.work.localizedTitles ? { localizedTitles: opts.work.localizedTitles } : {}),
      ...(isSafeHttpUrl(opts.work.extractedCoverUrl) ? { coverUrl: opts.work.extractedCoverUrl } : {}),
      ...(opts.work.extractedCategory ? { category: opts.work.extractedCategory } : {}),
      ...(opts.work.extractedSubtype ? { subtype: opts.work.extractedSubtype } : {}),
      ...(opts.work.creatorText ? { creatorText: opts.work.creatorText } : {}),
      ...(opts.work.releaseYear != null ? { releaseYear: opts.work.releaseYear } : {}),
      ...(typeof opts.work.isNsfw === 'boolean' ? { isNsfw: opts.work.isNsfw } : {}),
    };
    try {
      const result = await opts.onLink(input);
      if (result.status === 'proposed') {
        const msg = result.message?.trim() || DEFAULT_PROPOSED_MESSAGE;
        proposedMessage = msg;
        setExpanded(false);
        syncNotice();
        opts.onFeedback(msg, 'info');
      } else if (
        result.status === 'linked' ||
        result.status === 'already_linked' ||
        result.status === 'merged'
      ) {
        proposedMessage = undefined;
        setExpanded(false);
        syncNotice();
        await opts.onLinked(result, entry);
        opts.onFeedback(`已关联至《${entry.workTitle}》并同步库中记录。`, 'success');
      }
    } catch (error) {
      console.warn('[touched.page] link source to work failed', error instanceof Error ? error.name : 'unknown');
      const msg = error instanceof Error && error.message.trim() ? error.message : '关联失败，请检查网络或权限后重试。';
      opts.onFeedback(msg, 'error');
    } finally {
      busyKey = undefined;
      searchInput.disabled = false;
      sync();
    }
  }

  function renderRows() {
    resultsList.replaceChildren();
    const works = opts.getSpace()?.works ?? [];
    const ordered = [...works].sort(
      (a, b) => Number(a.systemList === 'archive') - Number(b.systemList === 'archive'),
    );
    const query = searchInput.value.trim().toLowerCase();
    const filtered = query ? ordered.filter(entry => entryHaystack(entry).includes(query)) : ordered;
    countChip.textContent = query ? `${filtered.length} / ${works.length} 部` : `${works.length} 部`;
    const visible = query ? filtered : filtered.slice(0, DEFAULT_VISIBLE_LIMIT);

    if (visible.length === 0) {
      resultsList.append(createEl(doc, 'p', 'tp-link-empty', '未找到匹配的库中作品'));
      return;
    }

    for (const entry of visible) {
      const workKey = entry.slug || entry.id;
      const fallbackSrc = makeExtensionCoverDataUri(entry.workTitle || '未命名作品', undefined, entry.category);
      let usedFallback = !isSafeHttpUrl(entry.coverUrl);
      const cover = Object.assign(createEl(doc, 'img', 'tp-link-cover'), {
        alt: '',
        referrerPolicy: 'no-referrer',
        loading: 'lazy',
        src: usedFallback ? fallbackSrc : entry.coverUrl!,
      });
      cover.onerror = () => {
        if (!usedFallback) {
          usedFallback = true;
          cover.src = fallbackSrc;
        }
      };

      const titleEl = createEl(doc, 'span', 'tp-link-title', entry.workTitle || '未命名作品');
      titleEl.title = entry.workTitle || '未命名作品';

      const selection = systemListToSelection(entry.systemList);
      const listInfo = describeSystemList(selection);
      const tierPill = createEl(doc, 'span', 'tp-tier-pill tp-link-tier', listInfo.label);
      if (listInfo.tier) tierPill.dataset.tier = listInfo.tier;
      else if (selection === 'ready') tierPill.dataset.tier = 'ready';

      const subRow = createEl(
        doc, 'div', 'tp-link-sub', undefined,
        tierPill,
        ...(entry.statusText.trim() ? [createEl(doc, 'span', 'tp-link-status', entry.statusText.trim())] : []),
      );

      const isThisBusy = busyKey === workKey;
      const bindBtn = Object.assign(
        createEl(doc, 'button', 'tp-link-bind-btn', isThisBusy ? '关联中…' : '关联'),
        {
          type: 'button',
          disabled: Boolean(busyKey),
          onclick: () => { void handleBind(entry); },
        },
      );
      bindBtn.dataset.linkBind = workKey;
      bindBtn.setAttribute('aria-label', `关联到《${entry.workTitle || '未命名作品'}》`);

      const row = createEl(
        doc, 'div', 'tp-link-row', undefined,
        cover,
        createEl(doc, 'div', 'tp-link-meta', undefined, titleEl, subRow),
        bindBtn,
      );
      row.dataset.linkWorkId = entry.id;
      resultsList.append(row);
    }

    if (!query && ordered.length > DEFAULT_VISIBLE_LIMIT) {
      resultsList.append(
        createEl(doc, 'p', 'tp-link-more-hint', `已显示前 ${DEFAULT_VISIBLE_LIMIT} 部，可输入关键词筛选全部 ${ordered.length} 部`),
      );
    }
  }

  trigger.onclick = () => {
    setExpanded(!expanded);
    if (expanded) searchInput.focus();
  };
  searchInput.addEventListener('input', event => {
    event.stopPropagation();
    if (expanded) renderRows();
  });
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (searchInput.value) {
        searchInput.value = '';
        renderRows();
      } else {
        setExpanded(false);
        trigger.focus();
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
    }
  });

  function sync() {
    const works = opts.getSpace()?.works ?? [];
    const shouldHide = !opts.isConnected() || opts.isSaved() || !opts.onLink || works.length === 0;
    const query = searchInput.value.trim().toLowerCase();
    if (!query) countChip.textContent = `${works.length} 部`;
    element.hidden = shouldHide;
    if (shouldHide) {
      if (expanded) setExpanded(false);
      return;
    }
    syncNotice();
    if (expanded) renderRows();
  }

  function reset() {
    proposedMessage = undefined;
    busyKey = undefined;
    searchInput.value = '';
    searchInput.disabled = false;
    setExpanded(false);
    syncNotice();
    sync();
  }

  return { element, sync, reset };
}
