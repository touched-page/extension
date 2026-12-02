import { generateWorkCardHtml, type WorkCategory } from './vendor/widgets/index.js';
import type { PageDetectionResult } from './content-detector';
import type { ConnectionStatus, CreateTopicInput, LinkSourceToWorkInput, LinkSourceToWorkResult, QuickMarkInput, SideDrawerData } from './background-client';
import type { PublicSettings } from './storage';
import { matchExistingWork, systemListToSelection, type ExistingWorkMatch, type SpaceSnapshot, type SpaceTopicEntry } from './space-matcher';
import { makeExtensionCoverDataUri } from './editorial-cover';
import { POPUP_STYLES } from './popup-styles';
import { evaluateExtensionReviewNote, REVIEW_NOTE_MAX, REVIEW_NOTE_MAX_WEIGHT, STATUS_TEXT_MAX, weightedTextLength } from './limits';
import { createSvgIcon } from './popup-icons';
import { createRuleBadgeNode, resolvePopupRuleBadge, SOURCE_DISPLAY_LABELS } from './popup-badge';
import { createLinkExistingPanel, resolveLinkedMatch } from './popup-link-panel';
import { createCategoryAndListControls, createTagsControl, createTopicsControl, describeSystemList, extractWorkIdFromResponse, getCommunityCount, getDiscussUrl, parseTags, renderDrawerContent, type SystemListSelection } from './popup-drawer';
import { createEl, createSafeAnchor, isSafeHttpUrl, mountConnectionChrome, normalizeBaseUrl, type ConnectionSaveInput, type ConnectionSaveResult } from './popup-connection';
import type { RulePacksController } from './popup-rules-panel';

export { renderStandalonePopup, type StandalonePopupOptions } from './popup-hub';

export interface PopupOptions {
  detection: PageDetectionResult;
  settings: PublicSettings;
  community?: SideDrawerData;
  connection?: ConnectionStatus;
  existingMatch?: ExistingWorkMatch;
  space?: SpaceSnapshot;
  submitQuickMark?: (input: QuickMarkInput) => Promise<unknown>;
  copyText?: (html: string) => Promise<void>;
  onSaveAndVerify?: (input: ConnectionSaveInput) => Promise<ConnectionSaveResult>;
  onVerify?: () => Promise<ConnectionStatus>;
  onCreateTopic?: (input: CreateTopicInput) => Promise<{ topic: SpaceTopicEntry }>;
  onLinkSourceToWork?: (input: LinkSourceToWorkInput) => Promise<LinkSourceToWorkResult>;
  onThemeChange?: (theme: 'dark' | 'light') => void;
  rulePacks?: RulePacksController;
  onRulesClose?: (changed: boolean) => void;
}

const STATUS_SUGGESTIONS = ['正在体验', '已通关', '二周目', '暂搁'] as const;

/** Render exclusively into a popup/sidepanel document, never into the host page. */
export function renderPopup(root: HTMLElement, options: PopupOptions) {
  const doc = root.ownerDocument;
  const shadow = root.shadowRoot ?? root.attachShadow({ mode: 'open' });
  shadow.replaceChildren();

  let activeSettings: PublicSettings = { ...options.settings };
  let activeConnection: ConnectionStatus | undefined = options.connection;
  let activeCommunity: SideDrawerData | undefined = options.community;
  let activeSpace: SpaceSnapshot | undefined = options.space ?? options.connection?.space;
  let activeMatch: ExistingWorkMatch | undefined = options.existingMatch;
  let savedWorkId: string | undefined = activeMatch?.work.id ?? activeCommunity?.work?.id;
  let isSavedInLibrary = Boolean(activeMatch);
  let savedSystemList: SystemListSelection = activeMatch ? systemListToSelection(activeMatch.work.systemList) : 'ready';
  let activeTab: 'capture' | 'community' = 'capture';
  let showPostLinks = Boolean(activeMatch);
  const selectedTopicIds = new Set<string>(activeMatch?.topicIds ?? []);
  const work = options.detection.work;

  const main = createEl(doc, 'main', 'tp-shell');
  shadow.append(createEl(doc, 'style', undefined, POPUP_STYLES), main);

  const drawer = createEl(doc, 'aside', 'tp-drawer');
  drawer.setAttribute('aria-label', '同好评价与随笔');
  const privHint = Object.assign(createEl(doc, 'p', 'tp-priv-hint', '当前账号暂仅支持私密保存'), { hidden: true });
  const publicBox = Object.assign(createEl(doc, 'input'), { type: 'checkbox' });
  const visibilityText = createEl(doc, 'span', undefined, '私密');
  const syncVisibilityLabel = () => { visibilityText.textContent = publicBox.checked ? '公开' : '私密'; };

  let userTouchedVisibility = false;
  function syncPublishCapability(applyDefault: boolean) {
    const privateOnly = Boolean(activeConnection?.ok && activeConnection.user && !activeConnection.user.canPublishPublicly);
    privHint.hidden = !privateOnly;
    const accountDefault = activeConnection?.ok ? activeConnection.user?.defaultWorkVisibility : undefined;
    const resolvedDefault =
      !activeSettings.defaultVisibilityOverridden && accountDefault ? accountDefault : activeSettings.defaultVisibility;
    if (privateOnly) publicBox.checked = false;
    else if (applyDefault) publicBox.checked = resolvedDefault === 'public';
    syncVisibilityLabel();
  }

  // 1. Emby Ambient Work Hero
  const sourceLabel = SOURCE_DISPLAY_LABELS[work.namespace] ?? (work.extractionMethod === 'opengraph' ? 'OpenGraph' : work.namespace);
  const heroRuleBadge = createRuleBadgeNode(doc, resolvePopupRuleBadge(work.namespace, work.matchedRuleBadge), { size: 'sm', title: sourceLabel });
  const title = Object.assign(createEl(doc, 'textarea'), { name: 'title', rows: 1, value: work.extractedTitle, placeholder: '作品标题' });
  title.setAttribute('aria-label', '作品标题');
  const resizeTitle = () => {
    title.style.height = 'auto';
    const maxH = 62;
    const nextH = title.scrollHeight > 0 ? Math.min(title.scrollHeight, maxH) : 24;
    title.style.height = `${nextH}px`;
    title.style.overflowY = title.scrollHeight > maxH ? 'auto' : 'hidden';
  };
  title.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      title.blur();
    }
  });

  let usingFallbackCover = !isSafeHttpUrl(work.extractedCoverUrl);
  const cleanTitle = () => title.value.replace(/\s+/g, ' ').trim();
  const getFallbackCover = () => makeExtensionCoverDataUri(cleanTitle() || work.extractedTitle || work.rawUrl, sourceLabel, (category.value as WorkCategory) || work.extractedCategory);

  const heroBgImg = Object.assign(createEl(doc, 'img', 'tp-hero-bg-img'), { alt: '', referrerPolicy: 'no-referrer' });
  heroBgImg.setAttribute('aria-hidden', 'true');
  const cover = Object.assign(createEl(doc, 'img', 'tp-cover'), { alt: '', referrerPolicy: 'no-referrer' });
  const heroBg = createEl(doc, 'div', 'tp-hero-bg', undefined, heroBgImg);
  heroBg.setAttribute('aria-hidden', 'true');
  const heroScrim = createEl(doc, 'div', 'tp-hero-scrim');
  heroScrim.setAttribute('aria-hidden', 'true');

  const refText = work.extractionMethod === 'opengraph' || /^https?:\/\//i.test(work.externalId)
    ? work.namespace
    : `${work.namespace}:${work.externalId}`;
  const refBadge = createEl(doc, 'span', 'badge tp-ref', refText);
  refBadge.title = refText;
  const savedBadge = Object.assign(createEl(doc, 'span', 'tp-saved-badge'), { hidden: true });
  const heroLinkSlot = createEl(doc, 'span');
  heroLinkSlot.style.display = 'contents';
  const subInfo = [work.creatorText?.trim(), work.releaseYear].filter(Boolean).join(' · ');
  const dirtyCue = Object.assign(
    createEl(doc, 'span', 'tp-dirty-cue', undefined, createEl(doc, 'span', 'tp-dirty-dot'), doc.createTextNode('未保存更改')),
    { hidden: true },
  );

  const hero = createEl(
    doc, 'div', 'tp-hero', undefined, heroBg, heroScrim, cover,
    createEl(
      doc, 'div', 'tp-hero-meta', undefined,
      createEl(doc, 'div', 'tp-source-row', undefined, ...(heroRuleBadge ? [heroRuleBadge] : []), createEl(doc, 'span', 'badge', sourceLabel), refBadge, savedBadge, heroLinkSlot),
      title,
      createEl(doc, 'div', 'tp-hero-foot', undefined, ...(subInfo ? [createEl(doc, 'span', 'tp-meta-sub', subInfo)] : []), dirtyCue),
    ),
  );

  // 2. 2-Tab Glass Switcher (< 680px)
  const tabCapture = Object.assign(createEl(doc, 'button', 'tp-tab-btn', '收录标记'), { type: 'button' });
  tabCapture.dataset.tab = 'capture'; tabCapture.setAttribute('role', 'tab');
  const tabCount = createEl(doc, 'span', 'tp-tab-count', '0');
  const tabCommunity = Object.assign(createEl(doc, 'button', 'tp-tab-btn', undefined, doc.createTextNode('同好评价'), tabCount), { type: 'button' });
  tabCommunity.dataset.tab = 'community'; tabCommunity.setAttribute('role', 'tab');
  const tabsNav = createEl(doc, 'nav', 'tp-tabs', undefined, tabCapture, tabCommunity);
  tabsNav.setAttribute('role', 'tablist'); tabsNav.setAttribute('aria-label', '视图切换');

  // 3. Category Segmented Picker + Layer 1 (7 Mutually Exclusive System Lists)
  const catListCtrl = createCategoryAndListControls(
    doc, shadow,
    activeMatch?.work.category ?? work.extractedCategory,
    activeMatch ? systemListToSelection(activeMatch.work.systemList) : 'ready',
    () => { if (usingFallbackCover) syncCoverArtwork(); checkDirty(); },
    () => checkDirty(),
  );
  const { category } = catListCtrl;

  function syncCoverArtwork() {
    const src = !usingFallbackCover && isSafeHttpUrl(work.extractedCoverUrl) ? work.extractedCoverUrl : getFallbackCover();
    if (cover.src !== src) cover.src = src;
    if (heroBgImg.src !== src) heroBgImg.src = src;
  }
  cover.onerror = () => { if (!usingFallbackCover) { usingFallbackCover = true; syncCoverArtwork(); } };
  syncCoverArtwork();

  // 5. Layer 2 (Custom Theme Lists) + Layer 3 (Tags) + Layer 4 (Status)
  const topicsCtrl = createTopicsControl(doc, {
    selectedIds: selectedTopicIds,
    getTopics: () => activeSpace?.topics ?? [],
    canCreate: () => Boolean(activeConnection?.ok),
    onCreateTopic: options.onCreateTopic,
    onTopicAdded: topic => {
      if (activeSpace) {
        if (!activeSpace.topics.some(t => t.id === topic.id)) activeSpace = { ...activeSpace, topics: [topic, ...activeSpace.topics] };
      } else {
        activeSpace = { works: [], topics: [topic], sourceRefs: [], popularTags: [] };
      }
    },
    onChange: () => checkDirty(),
  });

  const part = Object.assign(createEl(doc, 'input'), {
    id: 'tp-status-input', name: 'partProgressText', value: activeMatch?.work.statusText ?? work.partContext ?? '',
    maxLength: STATUS_TEXT_MAX, placeholder: '如：看到第 11 集 / 第三章先搁置 / 二周目通关',
  });
  const statusSuggestRow = createEl(
    doc, 'div', 'tp-suggest-row', undefined,
    ...STATUS_SUGGESTIONS.map(label => {
      const chip = Object.assign(createEl(doc, 'button', 'tp-suggest-chip', label), {
        type: 'button',
        onclick: () => { part.value = label; part.dispatchEvent(new Event('input', { bubbles: true })); part.focus(); },
      });
      chip.dataset.statusChip = label;
      return chip;
    }),
  );

  const tagsCtrl = createTagsControl(doc, activeMatch?.work.tags ?? [], () => activeSpace?.popularTags ?? [], () => checkDirty());
  const note = Object.assign(createEl(doc, 'textarea'), {
    id: 'tp-note-input', name: 'note', value: activeMatch?.work.note ?? '', maxLength: REVIEW_NOTE_MAX_WEIGHT, placeholder: '写下你对这部作品的评价…',
  });
  const noteCount = createEl(doc, 'span', 'tp-note-count', `0 / ${REVIEW_NOTE_MAX}`);
  noteCount.dataset.reviewCharCount = String(REVIEW_NOTE_MAX);
  const noteHint = Object.assign(createEl(doc, 'p', 'tp-note-hint', '首行超 99 字将在金句位截断，全文保留在正文区'), { hidden: true });
  noteHint.dataset.reviewQuoteHint = 'true';
  const syncNoteCounter = () => {
    const m = evaluateExtensionReviewNote(note.value);
    noteCount.textContent = `${m.displayCount} / ${m.displayMax}`;
    if (m.over) noteCount.dataset.over = 'true'; else delete noteCount.dataset.over;
    if (!m.over && m.quoteOver) noteCount.dataset.quoteOver = 'true'; else delete noteCount.dataset.quoteOver;
    noteHint.hidden = m.over || !m.quoteOver;
  };
  const reconsume = Object.assign(createEl(doc, 'input'), { type: 'checkbox' });
  if (activeMatch) { publicBox.checked = activeMatch.work.visibility === 'public'; syncPublishCapability(false); } else syncPublishCapability(true);
  publicBox.addEventListener('change', () => { userTouchedVisibility = true; syncVisibilityLabel(); checkDirty(); });
  reconsume.addEventListener('change', () => checkDirty());
  const toggles = createEl(doc, 'div', 'tp-toggles', undefined,
    createEl(doc, 'label', 'tp-check', undefined, publicBox, visibilityText),
    createEl(doc, 'label', 'tp-check', undefined, reconsume, doc.createTextNode('重温')),
  );

  // 6. Payload Builder, Snippet & Sticky Footer
  const getQuickMarkInput = (): QuickMarkInput => {
    const cleanedTitle = cleanTitle() || work.rawUrl;
    const trimmedStatus = part.value.trim();
    const selectedCategory = category.value as WorkCategory;
    const includeTopics = Boolean(activeSpace || selectedTopicIds.size > 0 || activeMatch);
    const list = catListCtrl.getList();
    return {
      url: work.rawUrl,
      ...(isSafeHttpUrl(work.canonicalUrl) ? { canonicalUrl: work.canonicalUrl } : {}),
      namespace: work.namespace, workId: work.externalId, title: cleanedTitle,
      ...(work.originalTitle ? { originalTitle: work.originalTitle } : {}),
      ...(work.localizedTitles ? { localizedTitles: work.localizedTitles } : {}),
      ...(isSafeHttpUrl(work.extractedCoverUrl) ? { coverUrl: work.extractedCoverUrl } : {}),
      category: selectedCategory, mediaType: work.extractedSubtype || selectedCategory,
      ...(work.extractedSubtype ? { subtype: work.extractedSubtype } : {}),
      ...(work.creatorText ? { creatorText: work.creatorText } : {}),
      ...(work.releaseYear != null ? { releaseYear: work.releaseYear } : {}),
      ...(typeof work.isNsfw === 'boolean' ? { isNsfw: work.isNsfw } : {}),
      source: { ...work, extractedTitle: cleanedTitle, extractedCategory: selectedCategory, partContext: part.value },
      systemList: list, placement: list === 'archive' ? 'inbox' : 'library',
      rating: typeof list === 'number' ? list : undefined,
      status: trimmedStatus, statusText: trimmedStatus, partProgressText: trimmedStatus,
      note: note.value, impression: note.value, tags: parseTags(tagsCtrl.input.value),
      ...(includeTopics ? { topicIds: [...selectedTopicIds] } : {}),
      visibility: publicBox.checked ? 'public' : 'private', allowComments: false, isReconsume: reconsume.checked,
    };
  };

  const serializeState = () => JSON.stringify({
    t: cleanTitle(), c: category.value, l: catListCtrl.getList(), s: part.value.trim(),
    g: parseTags(tagsCtrl.input.value), n: note.value, tp: [...selectedTopicIds].sort(),
    v: publicBox.checked, rc: reconsume.checked,
  });
  let baseline = '';
  const markClean = () => { baseline = serializeState(); dirtyCue.hidden = true; };
  function checkDirty() {
    const dirty = Boolean(baseline) && serializeState() !== baseline;
    dirtyCue.hidden = !dirty;
    if (dirty && feedback.dataset.tone === 'success') setFeedback('');
  }

  function generateSnippet() {
    const mark = getQuickMarkInput();
    const baseUrl = normalizeBaseUrl(activeSettings.serverUrl);
    return generateWorkCardHtml({
      workUrl: work.canonicalUrl, workTitle: mark.source!.extractedTitle, category: mark.source!.extractedCategory,
      coverUrl: isSafeHttpUrl(work.extractedCoverUrl) ? work.extractedCoverUrl : undefined,
      status: mark.status, rating: mark.rating,
      systemList: String(mark.systemList) as 'ready' | 'archive' | '1' | '2' | '3' | '4' | '5',
      note: note.value, partContext: mark.partProgressText, discussUrl: getDiscussUrl(baseUrl, work, activeCommunity),
    }, { includeScript: true, origin: baseUrl });
  }

  const saveButton = Object.assign(createEl(doc, 'button', 'primary', isSavedInLibrary ? '更新记录' : '收入我的库'), { type: 'button' });
  const copyBtn = Object.assign(
    createEl(doc, 'button', 'copy tp-icon-btn', undefined, createSvgIcon(doc, 'code', 15), createEl(doc, 'span', 'sr-only', '复制博客作品卡片')),
    { type: 'button', title: '复制博客作品卡片' },
  );
  copyBtn.setAttribute('aria-label', '复制 <touched-work-card> 小卡片');
  const feedback = createEl(doc, 'p', 'tp-feedback'); feedback.setAttribute('role', 'status');
  const postLinks = createEl(doc, 'div', 'tp-post-links');
  const footerMeta = Object.assign(createEl(doc, 'div', 'tp-footer-meta', undefined, feedback, postLinks), { hidden: true });
  const syncFooterMeta = () => { footerMeta.hidden = !feedback.textContent && postLinks.childElementCount === 0; };
  const setFeedback = (text: string, tone?: 'success' | 'info' | 'error') => {
    feedback.textContent = text;
    if (tone) feedback.dataset.tone = tone; else delete feedback.dataset.tone;
    syncFooterMeta();
  };

  let pending = false;
  const isDisconnected = () => activeSettings.hasApiKey === false || activeConnection?.ok === false;
  const syncPrimaryCta = () => {
    const disconnected = isDisconnected();
    if (disconnected) saveButton.dataset.subordinate = 'true'; else delete saveButton.dataset.subordinate;
    if (!pending) saveButton.textContent = disconnected ? '连接空间后即可收录' : isSavedInLibrary ? '更新记录' : '收入我的库';
  };

  function syncHeroAndLinks() {
    const base = normalizeBaseUrl(activeConnection?.serverUrl || activeSettings.serverUrl);
    heroLinkSlot.replaceChildren();
    const workAnchor = createSafeAnchor(doc, '', getDiscussUrl(base, work, activeCommunity), 'tp-icon-btn tp-hero-link');
    if (workAnchor) {
      workAnchor.title = '前往作品页'; workAnchor.setAttribute('aria-label', '前往作品页');
      workAnchor.append(createSvgIcon(doc, 'external', 13), createEl(doc, 'span', 'sr-only', '前往作品页'));
      heroLinkSlot.append(workAnchor);
    }

    if (isSavedInLibrary) {
      const info = describeSystemList(savedSystemList);
      savedBadge.textContent = `已在库中 · ${info.label}`;
      if (info.tier) savedBadge.dataset.tier = info.tier; else delete savedBadge.dataset.tier;
      savedBadge.hidden = false;
    } else savedBadge.hidden = true;
    if (savedBadge.hidden) refBadge.dataset.wide = 'true'; else delete refBadge.dataset.wide;
    syncPrimaryCta();

    postLinks.replaceChildren();
    if (showPostLinks && activeConnection?.ok && activeConnection.user) {
      const handleEnc = encodeURIComponent(activeConnection.user.handle);
      const libJump = createSafeAnchor(doc, '打开我的库', `${base}/@${handleEnc}?tab=library`, 'tp-post-link');
      if (libJump) postLinks.append(libJump);
      const resolvedId = savedWorkId || activeMatch?.work.id || activeCommunity?.work?.id;
      if (resolvedId) {
        const writeJump = createSafeAnchor(doc, '写长评', `${base}/write?workId=${encodeURIComponent(resolvedId)}`, 'tp-post-link');
        if (writeJump) { writeJump.prepend(createSvgIcon(doc, 'pen', 11)); postLinks.append(writeJump); }
      }
    }
    syncFooterMeta();
    linkPanel.sync();
  }

  function syncTabs() {
    const count = getCommunityCount(activeCommunity);
    tabCount.textContent = String(count); tabCount.hidden = count === 0;
    tabCapture.setAttribute('aria-selected', String(activeTab === 'capture'));
    tabCommunity.setAttribute('aria-selected', String(activeTab === 'community'));
    layout.dataset.activeTab = activeTab;
  }
  tabCapture.onclick = () => { activeTab = 'capture'; syncTabs(); };
  tabCommunity.onclick = () => { activeTab = 'community'; syncTabs(); };

  async function save() {
    if (!options.submitQuickMark || pending) return;
    if (weightedTextLength(note.value) > REVIEW_NOTE_MAX_WEIGHT) {
      syncNoteCounter(); setFeedback(`评价最多 ${REVIEW_NOTE_MAX} 字（${REVIEW_NOTE_MAX_WEIGHT} 英文字符），更长的结构化长评请写一篇关联随笔。`, 'error'); note.focus(); return;
    }
    pending = true; saveButton.disabled = true; saveButton.textContent = '保存中…';
    try {
      const res = await options.submitQuickMark(getQuickMarkInput());
      const nextWorkId = extractWorkIdFromResponse(res);
      if (nextWorkId) savedWorkId = nextWorkId;
      isSavedInLibrary = true; showPostLinks = true; savedSystemList = catListCtrl.getList();
      markClean(); syncHeroAndLinks();
      setFeedback('已同步至个人作品库。', 'success');
    } catch (error) {
      console.warn('[touched.page] quick mark failed', error instanceof Error ? error.name : 'unknown');
      setFeedback(error instanceof Error && error.message.trim() ? error.message : '暂时未能保存，请检查扩展凭证或网络后重试。', 'error');
    } finally {
      pending = false; saveButton.disabled = false;
      syncPrimaryCta();
    }
  }

  saveButton.onclick = () => {
    if (isDisconnected() && options.onSaveAndVerify) { chrome.focusApiKey(); return; }
    void save();
  };
  copyBtn.onclick = async () => {
    try {
      await (options.copyText ?? (text => navigator.clipboard.writeText(text)))(generateSnippet());
      copyBtn.dataset.copied = 'true';
      setFeedback('博客作品卡片已复制。', 'success');
    } catch (error) {
      console.warn('[touched.page] copy snippet failed', error instanceof Error ? error.name : 'unknown');
      delete copyBtn.dataset.copied;
      setFeedback('复制失败，请检查剪贴板权限。', 'error');
    }
  };

  function applyMatch(nextMatch?: ExistingWorkMatch, forcePrefill = false) {
    activeMatch = nextMatch;
    if (nextMatch) {
      savedWorkId = nextMatch.work.id; isSavedInLibrary = true; showPostLinks = true;
      savedSystemList = systemListToSelection(nextMatch.work.systemList);
      if (forcePrefill || !baseline || serializeState() === baseline) {
        catListCtrl.setList(systemListToSelection(nextMatch.work.systemList), false);
        category.value = nextMatch.work.category;
        part.value = nextMatch.work.statusText;
        tagsCtrl.input.value = nextMatch.work.tags.join(', ');
        note.value = nextMatch.work.note;
        syncNoteCounter();
        selectedTopicIds.clear();
        nextMatch.topicIds.forEach(id => selectedTopicIds.add(id));
        publicBox.checked = nextMatch.work.visibility === 'public';
        syncPublishCapability(false); catListCtrl.syncCategory();
        topicsCtrl.render(); tagsCtrl.render(); markClean();
      }
    }
    syncHeroAndLinks();
  }

  const chrome = mountConnectionChrome(doc, main, {
    settings: activeSettings, connection: activeConnection,
    rulePacks: options.rulePacks, onRulesClose: options.onRulesClose,
    onSaveAndVerify: options.onSaveAndVerify, onVerify: options.onVerify, onThemeChange: options.onThemeChange,
    onStateChange: state => {
      activeSettings = state.settings; activeConnection = state.connection;
      if (state.connection.space) activeSpace = state.connection.space;
      const shouldApplyAccountDefault = !isSavedInLibrary && !userTouchedVisibility;
      syncPublishCapability(shouldApplyAccountDefault);
      if (shouldApplyAccountDefault) markClean();
      const matched = matchExistingWork(activeSpace, work, activeCommunity?.work?.id);
      if (matched) applyMatch(matched, false);
      topicsCtrl.render(); tagsCtrl.render(); syncHeroAndLinks();
      renderDrawerContent(doc, drawer, activeSettings.serverUrl, work, activeCommunity);
    },
  });

  const linkPanel = createLinkExistingPanel(doc, {
    work,
    getCleanTitle: cleanTitle,
    getSpace: () => activeSpace,
    isConnected: () => Boolean(activeConnection?.ok),
    isSaved: () => isSavedInLibrary,
    onLink: options.onLinkSourceToWork,
    onLinked: async (result, targetWork) => {
      if (options.onVerify && !isSavedInLibrary) {
        const nextConn = await options.onVerify();
        if (nextConn.ok) {
          activeConnection = nextConn;
          if (nextConn.space) activeSpace = nextConn.space;
          chrome.updateConnection(nextConn);
        }
      }
      applyMatch(resolveLinkedMatch(activeSpace, work, result.workId, targetWork), true);
    },
    onFeedback: setFeedback,
  });

  const statusLabel = Object.assign(createEl(doc, 'label', 'tp-field-label', '状态'), { htmlFor: 'tp-status-input' });
  const noteHead = createEl(doc, 'div', 'tp-field-head', undefined, Object.assign(createEl(doc, 'label', 'tp-field-label', '评价'), { htmlFor: 'tp-note-input' }), noteCount);
  const formScroll = createEl(doc, 'div', 'tp-form-scroll', undefined,
    linkPanel.element, catListCtrl.element, topicsCtrl.element,
    createEl(doc, 'div', 'tp-field', undefined, statusLabel, part, statusSuggestRow),
    tagsCtrl.element, createEl(doc, 'div', 'tp-field', undefined, noteHead, note, noteHint), toggles, privHint,
  );
  const footer = createEl(doc, 'footer', 'tp-footer', undefined, createEl(doc, 'div', 'tp-actions', undefined, saveButton, copyBtn), footerMeta);
  const form = createEl(doc, 'section', 'tp-form', undefined, formScroll, footer);
  const layout = createEl(doc, 'div', 'layout', undefined, form, drawer);
  main.append(hero, tabsNav, layout);

  const onFormInput = () => { delete copyBtn.dataset.copied; syncNoteCounter(); if (usingFallbackCover) syncCoverArtwork(); checkDirty(); };
  title.addEventListener('input', () => { resizeTitle(); onFormInput(); });
  form.addEventListener('input', onFormInput);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!main.isConnected) { doc.removeEventListener('keydown', onKeyDown); return; }
    if (main.dataset.rulesOpen === 'true') return;
    if ((event.ctrlKey || event.metaKey) && (event.key === 'Enter' || event.key.toLowerCase() === 's')) {
      event.preventDefault(); void save(); return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const el = event.composedPath()[0] instanceof HTMLElement ? (event.composedPath()[0] as HTMLElement) : null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
    if (/^[1-5]$/.test(event.key) && activeTab === 'capture') {
      const tier = Number(event.key) as 1 | 2 | 3 | 4 | 5;
      catListCtrl.setList(catListCtrl.getList() === tier ? 'ready' : tier);
    }
  };
  doc.addEventListener('keydown', onKeyDown);
  const onWinResize = () => resizeTitle();
  doc.defaultView?.addEventListener('resize', onWinResize);

  catListCtrl.syncCategory(); catListCtrl.setList(catListCtrl.getList(), false); topicsCtrl.render(); tagsCtrl.render();
  renderDrawerContent(doc, drawer, activeSettings.serverUrl, work, activeCommunity);
  syncHeroAndLinks(); syncTabs(); syncNoteCounter(); markClean();
  resizeTitle();
  doc.defaultView?.requestAnimationFrame?.(resizeTitle);

  return {
    shadowRoot: shadow, getQuickMarkInput, generateSnippet,
    updateCommunity(nextCommunity?: SideDrawerData) {
      activeCommunity = nextCommunity;
      if (!savedWorkId && nextCommunity?.work?.id) savedWorkId = nextCommunity.work.id;
      renderDrawerContent(doc, drawer, activeSettings.serverUrl, work, activeCommunity);
      syncHeroAndLinks(); syncTabs();
    },
    updateSpace(nextSpace?: SpaceSnapshot, nextConnection?: ConnectionStatus) {
      if (nextSpace) activeSpace = nextSpace;
      if (nextConnection) { activeConnection = nextConnection; chrome.updateConnection(nextConnection); }
      topicsCtrl.render(); tagsCtrl.render(); syncHeroAndLinks();
    },
    updateMatch(nextMatch?: ExistingWorkMatch, forcePrefill = false) { applyMatch(nextMatch, forcePrefill); },
    destroy() {
      doc.removeEventListener('keydown', onKeyDown);
      doc.defaultView?.removeEventListener('resize', onWinResize);
      shadow.replaceChildren();
    },
  };
}
