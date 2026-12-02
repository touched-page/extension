import type { PageTestResult } from './content-detector';
import type { InstalledRulePack, RulePacksState } from './rule-packs-storage';
import type { RuleStoreCatalog, RuleStorePack } from './rule-store';
import { STARTER_RULE_PACK_ID, type RulePack } from './site-rules/index.js';
import { createSvgIcon, type PopupIconName } from './popup-icons';
import { createRuleBadgeNode, resolvePopupRuleBadge } from './popup-badge';
import { renderRuleStoreBody } from './popup-rules-store';

export interface RulePacksController {
  initialState?: RulePacksState;
  loadState?: () => Promise<RulePacksState>;
  loadStore?: () => Promise<RuleStoreCatalog>;
  installStorePack?: (pack: RuleStorePack) => Promise<{ pack: RulePack; state: RulePacksState }>;
  installOfficial?: () => Promise<{ pack: RulePack; state: RulePacksState }>;
  installUrl?: (url: string) => Promise<{ pack: RulePack; state: RulePacksState }>;
  importJson?: (json: string) => Promise<{ pack: RulePack; state: RulePacksState }>;
  refreshPack?: (packId: string) => Promise<{ pack: RulePack; state: RulePacksState }>;
  removePack?: (packId: string) => Promise<RulePacksState>;
  toggleRule?: (ruleId: string, enabled: boolean) => Promise<RulePacksState>;
  testCurrentPage?: () => Promise<PageTestResult | null>;
}

export interface MountRulesPanelOptions {
  controller?: RulePacksController;
  onClose: () => void;
  onStateChanged?: (state: RulePacksState) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  game: '游戏', book: '书籍', video: '影视', screen: '影视', music: '声音', audio: '声音', other: '其他',
};

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document, tag: K, className?: string, text?: string, ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  if (children.length) node.append(...children);
  return node;
}

function makeIconBtn(doc: Document, icon: PopupIconName, size: number, cls: string, label: string, title = label) {
  const btn = Object.assign(el(doc, 'button', cls, undefined, createSvgIcon(doc, icon, size), el(doc, 'span', 'sr-only', label)), { type: 'button', title });
  btn.setAttribute('aria-label', label);
  return btn;
}

function countEnabledRules(state: RulePacksState): number {
  const seen = new Set(state.disabledRuleIds);
  let count = 0;
  for (const { pack } of state.packs) {
    for (const rule of pack.rules) {
      if (!seen.has(rule.id)) { seen.add(rule.id); count++; }
    }
  }
  return count;
}

const formatError = (error: unknown, fallback: string) =>
  error instanceof Error && error.message.trim() ? error.message.trim() : fallback;

const resolveOrigin = (entry: InstalledRulePack): [string, 'official' | 'remote' | 'local'] =>
  entry.isOfficial ? ['官方', 'official'] : entry.sourceUrl ? ['远程', 'remote'] : ['本地', 'local'];

export function mountRulesPanel(doc: Document, container: HTMLElement, options: MountRulesPanelOptions) {
  const ctrl = options.controller;
  let state: RulePacksState = ctrl?.initialState
    ? { packs: [...ctrl.initialState.packs], disabledRuleIds: [...ctrl.initialState.disabledRuleIds] }
    : { packs: [], disabledRuleIds: [] };
  let busy = false;
  let jsonOpen = false;
  let storeCatalog: RuleStoreCatalog | null = null;
  let storeLoading = false;
  let storeError: string | undefined;
  let installingStoreId: string | undefined;

  const section = Object.assign(el(doc, 'section', 'tp-rules-panel'), { hidden: true });
  section.setAttribute('aria-label', '站点规则');

  // 1. Sticky Header Row
  const countBadge = el(doc, 'span', 'tp-rules-count', '未安装');
  const closeBtn = makeIconBtn(doc, 'close', 14, 'tp-icon-btn tp-rules-close', '关闭站点规则');
  closeBtn.onclick = () => options.onClose();
  const head = el(doc, 'header', 'tp-rules-head', undefined,
    el(doc, 'div', 'tp-rules-head-main', undefined, createSvgIcon(doc, 'sliders', 14), el(doc, 'h2', 'tp-rules-title', '站点规则'), countBadge),
    closeBtn,
  );

  // 2. Primary Actions + Status Banner + Page Test Preview
  const officialBtn = Object.assign(el(doc, 'button', 'tp-rules-primary-btn', '订阅官方社区规则包'), { type: 'button' });
  officialBtn.dataset.subscribeOfficial = 'true';
  const testBtn = Object.assign(el(doc, 'button', 'tp-rules-secondary-btn', undefined, createSvgIcon(doc, 'flask', 13), doc.createTextNode('测试当前页')), { type: 'button' });
  testBtn.dataset.testCurrentPage = 'true';
  const statusMsg = Object.assign(el(doc, 'p', 'tp-status-msg'), { hidden: true });
  statusMsg.setAttribute('role', 'status');
  const testResultBox = Object.assign(el(doc, 'div', 'tp-rules-test-result'), { hidden: true });
  const actionsSection = el(doc, 'div', 'tp-rules-section', undefined,
    el(doc, 'div', 'tp-rules-actions', undefined, officialBtn, testBtn), statusMsg, testResultBox,
  );

  // 3. Community Rule Store (社区规则商店)
  const storeFallbackPill = Object.assign(el(doc, 'span', 'tp-rules-pill tp-store-fallback-pill', '离线回退'), { hidden: true });
  const refreshStoreBtn = makeIconBtn(doc, 'refresh', 12, 'tp-icon-btn tp-rules-pack-btn', '刷新社区规则商店', '刷新规则商店');
  refreshStoreBtn.dataset.refreshStore = 'true';
  const storeContainer = el(doc, 'div', 'tp-store-list');
  const storeSection = el(doc, 'div', 'tp-rules-section tp-store-section', undefined,
    el(doc, 'div', 'tp-store-head', undefined,
      el(doc, 'div', 'tp-store-head-main', undefined, createSvgIcon(doc, 'store', 13), el(doc, 'p', 'tp-rules-section-label', '社区规则商店'), storeFallbackPill),
      refreshStoreBtn,
    ),
    storeContainer,
  );
  storeSection.hidden = !ctrl?.loadStore;

  // 4. Add Remote URL + Collapsible JSON Import
  const urlInput = Object.assign(el(doc, 'input', 'tp-mono tp-rules-url-input'), { type: 'url', placeholder: 'https://.../rules.json' });
  urlInput.setAttribute('aria-label', '规则包 URL');
  const addUrlBtn = Object.assign(el(doc, 'button', 'tp-rules-secondary-btn', '添加'), { type: 'button' });
  addUrlBtn.dataset.addPackUrl = 'true';
  const toggleJsonBtn = Object.assign(el(doc, 'button', 'tp-rules-secondary-btn', undefined, createSvgIcon(doc, 'upload', 13), doc.createTextNode('导入 JSON')), { type: 'button' });
  toggleJsonBtn.dataset.toggleJsonImport = 'true';
  toggleJsonBtn.setAttribute('aria-expanded', 'false');

  const jsonInput = Object.assign(el(doc, 'textarea', 'tp-mono tp-rules-json-input'), { rows: 5, placeholder: '粘贴 touched.page/site-rules/v1 JSON...' });
  jsonInput.setAttribute('aria-label', '规则包 JSON');
  const submitJsonBtn = Object.assign(el(doc, 'button', 'tp-rules-primary-btn', '验证并导入'), { type: 'button' });
  submitJsonBtn.dataset.submitJsonImport = 'true';
  const cancelJsonBtn = Object.assign(el(doc, 'button', 'tp-rules-secondary-btn', '取消'), { type: 'button' });
  const jsonBox = Object.assign(el(doc, 'div', 'tp-rules-json-box', undefined, jsonInput, el(doc, 'div', 'tp-rules-json-actions', undefined, submitJsonBtn, cancelJsonBtn)), { hidden: true });
  const importSection = el(doc, 'div', 'tp-rules-section', undefined,
    el(doc, 'p', 'tp-rules-section-label', '自定义订阅或导入'),
    el(doc, 'div', 'tp-rules-url-row', undefined, urlInput, addUrlBtn, toggleJsonBtn),
    jsonBox,
  );

  // 5. Installed Rule Packs & Rules List
  const packsContainer = el(doc, 'div', 'tp-rules-packs');
  const listSection = el(doc, 'div', 'tp-rules-section', undefined, el(doc, 'p', 'tp-rules-section-label', '已安装规则包'), packsContainer);

  section.append(head, actionsSection, storeSection, importSection, listSection);
  container.append(section);

  function setStatus(text?: string, tone: 'success' | 'error' | 'info' = 'info') {
    statusMsg.replaceChildren();
    if (!text) { statusMsg.hidden = true; delete statusMsg.dataset.tone; return; }
    statusMsg.dataset.tone = tone;
    statusMsg.append(createSvgIcon(doc, tone === 'success' ? 'check' : 'alert', 14), doc.createTextNode(text));
    statusMsg.hidden = false;
  }

  function setJsonOpen(open: boolean) {
    jsonOpen = open;
    jsonBox.hidden = !open;
    toggleJsonBtn.setAttribute('aria-expanded', String(open));
    if (open) jsonInput.focus();
  }

  function syncControls() {
    officialBtn.disabled = busy || !ctrl?.installOfficial;
    testBtn.disabled = busy || !ctrl?.testCurrentPage;
    addUrlBtn.disabled = busy || !ctrl?.installUrl;
    toggleJsonBtn.disabled = !ctrl?.importJson;
    submitJsonBtn.disabled = busy || !ctrl?.importJson;
    cancelJsonBtn.disabled = busy;
    refreshStoreBtn.disabled = busy || storeLoading || !ctrl?.loadStore;
    urlInput.disabled = busy;
    jsonInput.disabled = busy;
  }

  function renderStore() {
    if (!ctrl?.loadStore) return;
    storeFallbackPill.hidden = storeCatalog?.source !== 'fallback';
    renderRuleStoreBody({
      doc,
      container: storeContainer,
      catalog: storeCatalog,
      loading: storeLoading,
      error: storeError,
      busy,
      installingId: installingStoreId,
      installedState: state,
      canInstall: Boolean(ctrl.installStorePack || ctrl.installUrl),
      onRetry: () => { void loadStore(true); },
      onInstall: (storePack, action) => {
        const installer = ctrl.installStorePack
          ? () => ctrl.installStorePack!(storePack)
          : ctrl.installUrl
            ? () => ctrl.installUrl!(storePack.packUrl)
            : undefined;
        if (!installer) return;
        installingStoreId = storePack.id;
        runAction('install store pack failed', '安装规则包失败，请检查网络或来源链接。', async () => {
          try {
            const res = await installer();
            applyState(res.state, true);
            setStatus(`已${action === 'update' ? '更新' : '安装'}「${res.pack.name}」（${res.pack.rules.length} 条规则）。`, 'success');
          } finally {
            installingStoreId = undefined;
          }
        }, action === 'update' ? `正在更新「${storePack.name}」…` : `正在安装「${storePack.name}」…`);
      },
    });
  }

  function applyState(next: RulePacksState, notify = false) {
    state = { packs: [...next.packs], disabledRuleIds: [...next.disabledRuleIds] };
    renderPacks();
    renderStore();
    if (notify) options.onStateChanged?.(state);
  }

  function runAction(logTag: string, fallbackError: string, task: () => Promise<void>, pendingInfo?: string) {
    if (busy) return;
    busy = true;
    syncControls();
    renderPacks();
    renderStore();
    setStatus(pendingInfo, 'info');
    void task()
      .catch(error => {
        console.warn(`[touched.page] ${logTag}`, error instanceof Error ? error.name : 'unknown');
        setStatus(formatError(error, fallbackError), 'error');
      })
      .finally(() => { busy = false; syncControls(); renderPacks(); renderStore(); });
  }

  function renderTestResult(result: PageTestResult | null) {
    testResultBox.replaceChildren();
    testResultBox.hidden = false;
    const badge = el(doc, 'span', 'tp-rules-match-badge');
    if (!result) {
      badge.dataset.match = 'none';
      badge.textContent = '当前标签页不是可检测网页';
      testResultBox.append(el(doc, 'div', 'tp-rules-test-head', undefined, badge));
      return;
    }

    const { work } = result.detection;
    const matchBadgeNode = createRuleBadgeNode(
      doc,
      result.matchedRuleBadge ?? work.matchedRuleBadge ?? resolvePopupRuleBadge(work.namespace),
      { size: 'sm', title: result.matchedRuleName || work.namespace },
    );
    badge.dataset.match = result.matchKind;
    badge.textContent = result.matchKind === 'declarative'
      ? `命中规则：${result.matchedRuleName || result.matchedRuleId || '自定义规则'}`
      : result.matchKind === 'builtin'
        ? `命中内置规则：${result.matchedRuleId || work.namespace}`
        : '未命中规则（OpenGraph 回退）';

    const kv = el(doc, 'dl', 'tp-rules-kv');
    const fields: [string, string, boolean][] = [
      ['namespace', work.namespace || '—', true],
      ['externalId', work.externalId || '—', true],
      ['title', work.extractedTitle || '—', false],
      ['category', CATEGORY_LABELS[work.extractedCategory] ?? work.extractedCategory, false],
      ['releaseYear', work.releaseYear != null ? String(work.releaseYear) : '—', true],
    ];
    for (const [key, value, mono] of fields) {
      const dd = Object.assign(el(doc, 'dd', mono ? 'tp-mono' : undefined, value), { title: value });
      dd.dataset.testField = key;
      kv.append(el(doc, 'dt', undefined, key), dd);
    }
    testResultBox.append(
      el(doc, 'div', 'tp-rules-test-head', undefined, ...(matchBadgeNode ? [matchBadgeNode] : []), badge),
      kv,
    );
    if (result.warnings.length > 0) {
      testResultBox.append(el(doc, 'ul', 'tp-rules-warnings', undefined, ...result.warnings.map(w => el(doc, 'li', undefined, w))));
    }
  }

  function renderPacks() {
    const hasStarter = state.packs.some(entry => entry.pack.id === STARTER_RULE_PACK_ID);
    if (!busy) officialBtn.textContent = hasStarter ? '更新官方规则包' : '订阅官方社区规则包';

    if (state.packs.length === 0) {
      countBadge.textContent = '未安装';
      delete countBadge.dataset.active;
      packsContainer.replaceChildren(
        el(doc, 'p', 'tp-rules-empty', '尚未安装自定义站点规则包。点击上方按钮订阅官方社区规则包，或通过 HTTPS 链接 / JSON 导入。'),
      );
      return;
    }

    countBadge.textContent = `已启用 ${countEnabledRules(state)} 条`;
    countBadge.dataset.active = 'true';

    const disabledSet = new Set(state.disabledRuleIds);
    const fragment = doc.createDocumentFragment();

    for (const entry of state.packs) {
      const { pack } = entry;
      const [originLabel, originKey] = resolveOrigin(entry);
      const originPill = el(doc, 'span', 'tp-rules-pill', originLabel);
      originPill.dataset.origin = originKey;

      const actions: HTMLElement[] = [];
      if (entry.sourceUrl && ctrl?.refreshPack) {
        const refreshBtn = makeIconBtn(doc, 'refresh', 13, 'tp-icon-btn tp-rules-pack-btn', `更新规则包 ${pack.name}`, '更新规则包');
        refreshBtn.disabled = busy;
        refreshBtn.dataset.refreshPack = pack.id;
        refreshBtn.onclick = () => runAction('refresh rule pack failed', '规则包更新失败，请检查网络或来源链接。', async () => {
          const res = await ctrl.refreshPack!(pack.id);
          applyState(res.state, true);
          setStatus(`已更新「${res.pack.name}」（v${res.pack.version}）。`, 'success');
        }, '正在更新规则包…');
        actions.push(refreshBtn);
      }
      if (ctrl?.removePack) {
        const removeBtn = makeIconBtn(doc, 'trash', 13, 'tp-icon-btn tp-rules-pack-btn tp-icon-btn-danger', `移除规则包 ${pack.name}`, '移除规则包');
        removeBtn.disabled = busy;
        removeBtn.dataset.removePack = pack.id;
        removeBtn.onclick = () => runAction('remove rule pack failed', '移除规则包失败，请稍后重试。', async () => {
          applyState(await ctrl.removePack!(pack.id), true);
          setStatus(`已移除规则包「${pack.name}」。`, 'success');
        });
        actions.push(removeBtn);
      }

      const ruleList = el(doc, 'div', 'tp-rules-list');
      for (const rule of pack.rules) {
        const enabled = !disabledSet.has(rule.id);
        const hostsText = rule.hosts.join(', ');
        const toggle = Object.assign(el(doc, 'input', 'tp-switch-input'), {
          type: 'checkbox', checked: enabled, disabled: busy || !ctrl?.toggleRule,
        });
        toggle.setAttribute('role', 'switch');
        toggle.dataset.ruleToggle = rule.id;
        toggle.setAttribute('aria-label', `启用或停用规则 ${rule.name}`);

        const ruleBadgeNode = createRuleBadgeNode(doc, rule.badge ?? resolvePopupRuleBadge(rule.namespace), {
          size: 'sm',
          title: rule.name,
        });
        const row = el(doc, 'div', 'tp-rules-row', undefined,
          el(doc, 'div', 'tp-rules-row-info', undefined,
            el(doc, 'div', 'tp-rules-row-head', undefined,
              ...(ruleBadgeNode ? [ruleBadgeNode] : []),
              el(doc, 'span', 'tp-rules-row-name', rule.name),
              el(doc, 'span', 'tp-rules-ns', rule.namespace),
              el(doc, 'span', 'tp-rules-cat', CATEGORY_LABELS[rule.category] ?? rule.category),
            ),
            Object.assign(el(doc, 'span', 'tp-rules-hosts', hostsText), { title: hostsText }),
          ),
          el(doc, 'label', 'tp-switch', undefined, toggle, el(doc, 'span', 'tp-switch-track')),
        );
        if (!enabled) row.dataset.disabled = 'true';
        toggle.addEventListener('change', () => {
          if (!ctrl?.toggleRule || busy) return;
          const nextEnabled = toggle.checked;
          toggle.disabled = true;
          void ctrl.toggleRule(rule.id, nextEnabled).then(
            next => applyState(next, true),
            error => {
              console.warn('[touched.page] toggle rule failed', error instanceof Error ? error.name : 'unknown');
              toggle.checked = !nextEnabled;
              if (nextEnabled) row.dataset.disabled = 'true'; else delete row.dataset.disabled;
              setStatus(formatError(error, '切换规则状态失败，请稍后重试。'), 'error');
            },
          ).finally(() => { toggle.disabled = busy; });
        });
        ruleList.append(row);
      }

      const packEl = el(doc, 'div', 'tp-rules-pack', undefined,
        el(doc, 'div', 'tp-rules-pack-head', undefined,
          el(doc, 'div', 'tp-rules-pack-meta', undefined,
            el(doc, 'span', 'tp-rules-pack-name', pack.name),
            el(doc, 'span', 'tp-rules-pill tp-rules-ver', `v${pack.version}`),
            originPill,
          ),
          el(doc, 'div', 'tp-rules-pack-actions', undefined, ...actions),
        ),
        ruleList,
      );
      packEl.dataset.packId = pack.id;
      fragment.append(packEl);
    }
    packsContainer.replaceChildren(fragment);
  }

  officialBtn.onclick = () => {
    if (!ctrl?.installOfficial) return;
    const updating = state.packs.some(entry => entry.pack.id === STARTER_RULE_PACK_ID);
    runAction('install official rule pack failed', '订阅官方规则包失败，请检查服务器地址或网络权限。', async () => {
      officialBtn.textContent = updating ? '更新中…' : '订阅中…';
      const res = await ctrl.installOfficial!();
      applyState(res.state, true);
      setStatus(`已${updating ? '更新' : '订阅'}「${res.pack.name}」（${res.pack.rules.length} 条规则）。`, 'success');
    });
  };

  testBtn.onclick = () => {
    if (!ctrl?.testCurrentPage) return;
    runAction('test current page failed', '测试当前页失败，请稍后重试。', async () => {
      renderTestResult(await ctrl.testCurrentPage!());
    });
  };

  const submitUrl = () => {
    if (!ctrl?.installUrl) return;
    const raw = urlInput.value.trim();
    if (!raw) { setStatus('请先输入规则包 HTTPS 链接。', 'error'); urlInput.focus(); return; }
    runAction('install url rule pack failed', '添加规则包失败，请检查链接格式与内容。', async () => {
      const res = await ctrl.installUrl!(raw);
      urlInput.value = '';
      applyState(res.state, true);
      setStatus(`已添加「${res.pack.name}」（${res.pack.rules.length} 条规则）。`, 'success');
    }, '正在下载并验证规则包…');
  };

  addUrlBtn.onclick = submitUrl;
  urlInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); submitUrl(); } });
  toggleJsonBtn.onclick = () => setJsonOpen(!jsonOpen);
  cancelJsonBtn.onclick = () => { jsonInput.value = ''; setJsonOpen(false); };
  submitJsonBtn.onclick = () => {
    if (!ctrl?.importJson) return;
    const raw = jsonInput.value.trim();
    if (!raw) { setStatus('请粘贴规则包 JSON 内容。', 'error'); jsonInput.focus(); return; }
    runAction('import json rule pack failed', 'JSON 验证未通过，请检查规则包协议与字段。', async () => {
      const res = await ctrl.importJson!(raw);
      jsonInput.value = '';
      setJsonOpen(false);
      applyState(res.state, true);
      setStatus(`已导入「${res.pack.name}」（${res.pack.rules.length} 条规则）。`, 'success');
    });
  };

  async function loadStore(force = false) {
    if (!ctrl?.loadStore || storeLoading || (storeCatalog && !force)) return;
    storeLoading = true;
    storeError = undefined;
    syncControls();
    renderStore();
    try {
      storeCatalog = await ctrl.loadStore();
    } catch (error) {
      console.warn('[touched.page] load rule store failed', error instanceof Error ? error.name : 'unknown');
      storeError = formatError(error, '无法加载社区规则商店，请稍后重试。');
    } finally {
      storeLoading = false;
      syncControls();
      renderStore();
    }
  }

  refreshStoreBtn.onclick = () => { void loadStore(true); };

  async function refresh() {
    const tasks: Promise<void>[] = [];
    if (ctrl?.loadState) {
      tasks.push(
        ctrl.loadState().then(
          next => applyState(next, false),
          error => {
            console.warn('[touched.page] load rule packs failed', error instanceof Error ? error.name : 'unknown');
            setStatus(formatError(error, '读取站点规则失败。'), 'error');
          },
        ),
      );
    } else {
      renderPacks();
    }
    if (ctrl?.loadStore && !storeCatalog) tasks.push(loadStore(false));
    await Promise.all(tasks);
  }

  syncControls();
  renderPacks();
  renderStore();

  return {
    element: section,
    open() { section.hidden = false; void refresh(); },
    close() { section.hidden = true; },
    isOpen: () => !section.hidden,
    setState(next: RulePacksState) { applyState(next, false); },
    refresh,
  };
}
