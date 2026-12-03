import { RATING_SEMANTIC_MAP, getRatingSemanticLabel, type WorkCategory } from './vendor/widgets/index.js';
import type { PageDetectionResult } from './content-detector';
import type { CreateTopicInput, SideDrawerData } from './background-client';
import type { SpaceTopicEntry } from './space-matcher';
import { createSvgIcon } from './popup-icons';
import { createEl, createSafeAnchor, normalizeBaseUrl } from './popup-connection';

const stripLeadingHashes = (tag: string): string => tag.trim().replace(/^#+/, '').trim();

export const parseTags = (raw: string): string[] =>
  [...new Set(raw.split(/[,，]/).map(tag => stripLeadingHashes(tag).slice(0, 40)).filter(Boolean))].slice(0, 50);

export function describeSystemList(value: 'ready' | 'archive' | 1 | 2 | 3 | 4 | 5): { label: string; tier?: string } {
  if (value === 'ready') return { label: '收藏' };
  if (value === 'archive') return { label: '归档' };
  return { label: getRatingSemanticLabel(value) || '收藏', tier: String(value) };
}

export function extractWorkIdFromResponse(res: unknown): string | undefined {
  if (!res || typeof res !== 'object') return undefined;
  const obj = res as Record<string, unknown>;
  if (typeof obj.workId === 'string' && obj.workId) return obj.workId;
  if (obj.work && typeof obj.work === 'object' && typeof (obj.work as Record<string, unknown>).id === 'string') {
    return (obj.work as Record<string, unknown>).id as string;
  }
  if (obj.state && typeof obj.state === 'object' && typeof (obj.state as Record<string, unknown>).workId === 'string') {
    return (obj.state as Record<string, unknown>).workId as string;
  }
  return undefined;
}

export function getDiscussUrl(serverUrl: string, work: PageDetectionResult['work'], community?: SideDrawerData): string {
  const base = normalizeBaseUrl(serverUrl);
  const workKey = community?.work?.slug || community?.work?.id;
  return workKey
    ? `${base}/works/${encodeURIComponent(workKey)}`
    : `${base}/works/by-url?${new URLSearchParams({ url: work.canonicalUrl })}`;
}

export function getCommunityCount(community?: SideDrawerData): number {
  return (community?.impressions?.length ?? 0) + (community?.articles?.length ?? 0);
}

function formatShortDate(raw?: string): string | undefined {
  if (!raw) return undefined;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return undefined;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function renderDrawerContent(
  doc: Document,
  drawer: HTMLElement,
  serverUrl: string,
  work: PageDetectionResult['work'],
  community?: SideDrawerData,
) {
  drawer.replaceChildren();
  const baseUrl = normalizeBaseUrl(serverUrl);
  const workAnchor = createSafeAnchor(doc, '前往作品页', getDiscussUrl(baseUrl, work, community), 'tp-inline-link');
  workAnchor?.append(createSvgIcon(doc, 'external', 12));
  drawer.append(
    createEl(
      doc,
      'div',
      'tp-drawer-head',
      undefined,
      createEl(doc, 'h2', undefined, '同好评价与随笔'),
      ...(workAnchor ? [workAnchor] : []),
    ),
  );

  const consensusTier =
    community?.averageRating != null ? Math.min(5, Math.max(1, Math.round(community.averageRating))) : undefined;
  const consensusLabel = consensusTier ? getRatingSemanticLabel(consensusTier) : undefined;
  if (consensusLabel && consensusTier) {
    const pill = createEl(doc, 'span', 'tp-tier-pill', consensusLabel);
    pill.dataset.tier = String(consensusTier);
    drawer.append(createEl(doc, 'p', 'tp-consensus', undefined, createEl(doc, 'span', undefined, '同好评价'), pill));
  } else {
    drawer.append(createEl(doc, 'p', 'muted', '还没有评价，留下你的第一条评价吧。'));
  }

  for (const impression of community?.impressions ?? []) {
    const authorName = impression.author.displayName ?? `@${impression.author.handle}`;
    const authorNode =
      createSafeAnchor(doc, authorName, `${baseUrl}/@${encodeURIComponent(impression.author.handle)}`) ??
      createEl(doc, 'span', undefined, authorName);
    const meta = createEl(doc, 'div', 'tp-entry-meta', undefined, authorNode);
    const tierLabel = impression.rating ? getRatingSemanticLabel(impression.rating) : undefined;
    if (tierLabel && impression.rating) {
      const pill = createEl(doc, 'span', 'tp-tier-pill', tierLabel);
      pill.dataset.tier = String(impression.rating);
      meta.append(pill);
    }
    const statusClean = impression.statusAtLog?.trim();
    if (statusClean && !/^(wish|doing|done|on_hold|dropped)$/i.test(statusClean)) {
      meta.append(createEl(doc, 'span', 'tp-status-chip', statusClean));
    }
    const dateLabel = formatShortDate(impression.createdAt);
    if (dateLabel) meta.append(createEl(doc, 'span', 'tp-status-chip', dateLabel));
    drawer.append(
      createEl(
        doc,
        'article',
        'tp-entry',
        undefined,
        meta,
        ...(impression.content ? [createEl(doc, 'p', 'tp-entry-body', impression.content)] : []),
      ),
    );
  }

  for (const post of community?.articles ?? []) {
    const titleUrl = post.originalUrl ?? `${baseUrl}/articles/${encodeURIComponent(post.id)}`;
    const titleNode =
      createSafeAnchor(doc, post.title, titleUrl, 'tp-essay-title') ??
      createEl(doc, 'span', 'tp-essay-title', post.title);
    if (post.originalUrl && titleNode.tagName === 'A') titleNode.append(createSvgIcon(doc, 'external', 12));
    const authorLink = createSafeAnchor(
      doc,
      `@${post.author.handle}`,
      `${baseUrl}/@${encodeURIComponent(post.author.handle)}`,
    );
    drawer.append(
      createEl(
        doc,
        'article',
        'tp-entry',
        undefined,
        titleNode,
        createEl(doc, 'div', 'tp-entry-meta', undefined, ...(authorLink ? [authorLink] : [])),
        ...(post.summary ? [createEl(doc, 'p', 'muted tp-entry-body', post.summary)] : []),
      ),
    );
  }

  if (!community?.impressions.length && !community?.articles.length) {
    drawer.append(createEl(doc, 'p', 'muted', '这里还很安静，留下你的第一条评价吧。'));
  }
}

export interface TopicsControlOptions {
  selectedIds: Set<string>;
  getTopics: () => SpaceTopicEntry[];
  canCreate: () => boolean;
  onCreateTopic?: (input: CreateTopicInput) => Promise<{ topic: SpaceTopicEntry }>;
  onTopicAdded: (topic: SpaceTopicEntry) => void;
  onChange: () => void;
}

export function createTopicsControl(doc: Document, opts: TopicsControlOptions) {
  let expanded = false;
  let creating = false;
  const countPill = createEl(doc, 'span', 'tp-count-pill');
  const addBtn = Object.assign(
    createEl(doc, 'button', 'tp-icon-btn tp-mini-btn', undefined, createSvgIcon(doc, 'plus', 13), createEl(doc, 'span', 'sr-only', '新建主题清单')),
    { type: 'button', title: '新建主题清单' },
  );
  addBtn.dataset.addTopicToggle = 'true';
  addBtn.setAttribute('aria-label', '新建主题清单');

  const chipsWrap = createEl(doc, 'div', 'tp-chip-row');
  const input = Object.assign(createEl(doc, 'input'), { type: 'text', maxLength: 80, placeholder: '输入主题清单名称…' });
  input.setAttribute('aria-label', '新主题清单名称');
  const confirmBtn = Object.assign(
    createEl(doc, 'button', 'tp-icon-btn tp-mini-btn', undefined, createSvgIcon(doc, 'check', 13), createEl(doc, 'span', 'sr-only', '创建主题清单')),
    { type: 'button', title: '创建' },
  );
  const cancelBtn = Object.assign(
    createEl(doc, 'button', 'tp-icon-btn tp-mini-btn', undefined, createSvgIcon(doc, 'close', 13), createEl(doc, 'span', 'sr-only', '取消')),
    { type: 'button', title: '取消' },
  );
  const creator = Object.assign(createEl(doc, 'div', 'tp-topic-creator', undefined, input, confirmBtn, cancelBtn), { hidden: true });
  const errEl = Object.assign(createEl(doc, 'p', 'tp-topic-err'), { hidden: true });

  const element = createEl(
    doc, 'div', 'tp-field', undefined,
    createEl(
      doc, 'div', 'tp-field-head', undefined,
      createEl(doc, 'span', 'tp-field-label', undefined, createSvgIcon(doc, 'layers', 13), doc.createTextNode('主题清单'), countPill),
      addBtn,
    ),
    chipsWrap, creator, errEl,
  );

  function render() {
    const topics = opts.getTopics();
    const canCreate = Boolean(opts.onCreateTopic && opts.canCreate());
    addBtn.hidden = !canCreate;
    element.hidden = topics.length === 0 && !canCreate;
    countPill.textContent = opts.selectedIds.size > 0 ? `已选 ${opts.selectedIds.size}` : '';
    chipsWrap.replaceChildren();

    const ordered = [...topics].sort((a, b) => Number(opts.selectedIds.has(b.id)) - Number(opts.selectedIds.has(a.id)));
    const visible = expanded ? ordered : ordered.slice(0, 6);
    for (const topic of visible) {
      const chip = Object.assign(createEl(doc, 'button', 'tp-topic-chip', topic.title), {
        type: 'button',
        onclick: () => {
          if (opts.selectedIds.has(topic.id)) opts.selectedIds.delete(topic.id);
          else opts.selectedIds.add(topic.id);
          render();
          opts.onChange();
        },
      });
      chip.dataset.topicId = topic.id;
      chip.setAttribute('aria-pressed', String(opts.selectedIds.has(topic.id)));
      chipsWrap.append(chip);
    }
    if (ordered.length > 6) {
      chipsWrap.append(
        Object.assign(createEl(doc, 'button', 'tp-chip-more', expanded ? '收起' : `展开全部 (${ordered.length})`), {
          type: 'button',
          onclick: () => { expanded = !expanded; render(); },
        }),
      );
    }
  }

  async function submitNewTopic() {
    if (!opts.onCreateTopic || creating) return;
    const raw = input.value.trim();
    if (!raw) { errEl.textContent = '请输入主题清单名称'; errEl.hidden = false; return; }
    creating = true; confirmBtn.disabled = true; errEl.hidden = true;
    try {
      const { topic } = await opts.onCreateTopic({ title: raw });
      opts.onTopicAdded(topic);
      opts.selectedIds.add(topic.id);
      input.value = '';
      creator.hidden = true;
      render();
      opts.onChange();
    } catch (error) {
      console.warn('[touched.page] create topic failed', error instanceof Error ? error.name : 'unknown');
      errEl.textContent = error instanceof Error && error.message ? error.message : '无法创建主题清单，请重新生成扩展 API Key 后重试。';
      errEl.hidden = false;
    } finally {
      creating = false; confirmBtn.disabled = false;
    }
  }

  addBtn.onclick = () => {
    creator.hidden = !creator.hidden;
    errEl.hidden = true;
    if (!creator.hidden) input.focus();
  };
  cancelBtn.onclick = () => { creator.hidden = true; errEl.hidden = true; input.value = ''; };
  confirmBtn.onclick = () => { void submitNewTopic(); };
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); void submitNewTopic(); }
    else if (event.key === 'Escape') cancelBtn.click();
  });

  return { element, render };
}

export function createTagsControl(
  doc: Document,
  initialTags: string[],
  getPopularTags: () => string[],
  onChange: () => void,
) {
  const normalizedInitial = [...new Set(initialTags.map(tag => stripLeadingHashes(tag).slice(0, 40)).filter(Boolean))].slice(0, 50);
  const input = Object.assign(createEl(doc, 'input'), {
    id: 'tp-tags-input', name: 'tags', value: normalizedInitial.join(', '), placeholder: '配乐封神, 叙事诡计, 慢热',
  });
  const preview = Object.assign(createEl(doc, 'div', 'tp-tag-preview'), { hidden: true });
  const suggestionsRow = Object.assign(createEl(doc, 'div', 'tp-suggest-row'), { hidden: true });
  const limitHint = Object.assign(createEl(doc, 'p', 'tp-tag-hint', '单个标签最多 40 字，保存时自动截断'), { hidden: true });
  const label = Object.assign(
    createEl(doc, 'label', 'tp-field-label', undefined, createSvgIcon(doc, 'hash', 12), doc.createTextNode('标签')),
    { htmlFor: 'tp-tags-input' },
  );
  const element = createEl(doc, 'div', 'tp-field', undefined, label, input, preview, suggestionsRow, limitHint);

  function render() {
    const rawTokens = input.value.split(/[,，]/).map(stripLeadingHashes).filter(Boolean);
    limitHint.hidden = !rawTokens.some(tag => tag.length > 40);
    const items = parseTags(input.value);
    preview.replaceChildren(
      ...items.slice(0, 12).map(tag => {
        const rm = Object.assign(createEl(doc, 'button', 'tp-tag-rm', undefined, createSvgIcon(doc, 'close', 10)), {
          type: 'button', title: `移除 ${tag}`,
          onclick: () => {
            input.value = items.filter(t => t !== tag).join(', ');
            input.dispatchEvent(new Event('input', { bubbles: true }));
          },
        });
        rm.setAttribute('aria-label', `移除标签 ${tag}`);
        return createEl(doc, 'span', 'tp-tag-chip', `#${tag}`, rm);
      }),
    );
    if (items.length > 12) preview.append(createEl(doc, 'span', 'tp-tag-chip', `+${items.length - 12}`));
    preview.hidden = items.length === 0;

    const activeSet = new Set(items);
    const suggestions = [...new Set(getPopularTags().map(tag => stripLeadingHashes(tag).slice(0, 40)).filter(Boolean))]
      .filter(t => !activeSet.has(t))
      .slice(0, 8);
    suggestionsRow.replaceChildren(
      ...suggestions.map(sug =>
        Object.assign(createEl(doc, 'button', 'tp-suggest-chip', `+ #${sug}`), {
          type: 'button',
          onclick: () => {
            input.value = [...items, sug].join(', ');
            input.dispatchEvent(new Event('input', { bubbles: true }));
          },
        }),
      ),
    );
    suggestionsRow.hidden = suggestions.length === 0;
  }

  input.addEventListener('input', () => { render(); onChange(); });
  return { element, input, render };
}

const CATEGORIES: [WorkCategory, string][] = [
  ['book', '书籍'], ['screen', '影视'], ['game', '游戏'], ['audio', '声音'], ['other', '其他'],
];

export type SystemListSelection = 'ready' | 'archive' | 1 | 2 | 3 | 4 | 5;

export function createCategoryAndListControls(
  doc: Document,
  shadow: ShadowRoot,
  initialCategory: WorkCategory,
  initialList: SystemListSelection,
  onCategoryChange: () => void,
  onListChange: (next: SystemListSelection) => void,
) {
  const category = Object.assign(createEl(doc, 'select'), { name: 'category', hidden: true, tabIndex: -1 });
  category.setAttribute('aria-hidden', 'true');
  const seg = createEl(doc, 'div', 'tp-seg');
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', '分类');

  const segButtons = CATEGORIES.map(([value, label]) => {
    category.append(Object.assign(createEl(doc, 'option', undefined, label), { value }));
    const btn = Object.assign(createEl(doc, 'button', 'tp-seg-btn', label), {
      type: 'button',
      onclick: () => { category.value = value; category.dispatchEvent(new Event('change')); },
    });
    btn.dataset.category = value;
    btn.setAttribute('role', 'radio');
    seg.append(btn);
    return btn;
  });

  seg.addEventListener('keydown', event => {
    const idx = segButtons.findIndex(btn => btn === shadow.activeElement || btn === doc.activeElement);
    if (idx < 0) return;
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = segButtons[(idx + step + segButtons.length) % segButtons.length];
    next.focus();
    next.click();
  });

  category.value = initialCategory;
  const syncCategory = () => {
    segButtons.forEach(btn => {
      const checked = btn.dataset.category === category.value;
      btn.setAttribute('aria-checked', String(checked));
      btn.tabIndex = checked ? 0 : -1;
    });
    onCategoryChange();
  };
  category.addEventListener('change', syncCategory);

  let selected: SystemListSelection = initialList;
  const stars = createEl(doc, 'div', 'stars');
  stars.setAttribute('role', 'group');
  stars.setAttribute('aria-label', '系统 List');

  const readyBtn = Object.assign(createEl(doc, 'button', undefined, '收藏'), {
    type: 'button',
    onclick: () => setList('ready'),
  });
  readyBtn.dataset.systemList = 'ready';
  stars.append(readyBtn);

  const tierButtons = ([5, 4, 3, 2, 1] as const).map(tier => {
    const label = RATING_SEMANTIC_MAP[tier];
    const btn = Object.assign(createEl(doc, 'button', undefined, label), {
      type: 'button',
      onclick: () => setList(selected === tier ? 'ready' : tier),
    });
    btn.setAttribute('aria-label', label);
    btn.dataset.ratingTier = String(tier);
    btn.dataset.systemList = String(tier);
    stars.append(btn);
    return btn;
  });

  const archiveBtn = Object.assign(createEl(doc, 'button', undefined, '归档'), {
    type: 'button',
    onclick: () => setList('archive'),
  });
  archiveBtn.dataset.systemList = 'archive';
  stars.append(archiveBtn);

  function syncList() {
    readyBtn.setAttribute('aria-pressed', String(selected === 'ready'));
    archiveBtn.setAttribute('aria-pressed', String(selected === 'archive'));
    tierButtons.forEach(btn => btn.setAttribute('aria-pressed', String(Number(btn.dataset.ratingTier) === selected)));
  }

  function setList(next: SystemListSelection, notify = true) {
    selected = next;
    syncList();
    if (notify) onListChange(selected);
  }

  return {
    element: createEl(doc, 'div', 'tp-group', undefined, category, seg, stars),
    category,
    getList: () => selected,
    setList,
    syncCategory,
  };
}
