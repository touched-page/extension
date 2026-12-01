import type { ConnectionStatus } from './background-client';
import type { RulePacksState } from './rule-packs-storage';
import type { PublicSettings, ThemePreference } from './storage';
import { createSvgIcon } from './popup-icons';
import { mountRulesPanel, type RulePacksController } from './popup-rules-panel';

export interface ConnectionSaveInput {
  serverUrl: string;
  apiKey?: string;
  defaultVisibility?: 'public' | 'private';
  defaultAllowComments?: boolean;
}

export interface ConnectionSaveResult {
  settings: PublicSettings;
  connection: ConnectionStatus;
}

export interface ConnectionChromeOptions {
  settings: PublicSettings;
  connection?: ConnectionStatus;
  rulePacks?: RulePacksController;
  onRulesClose?: (changed: boolean) => void;
  onSaveAndVerify?: (input: ConnectionSaveInput) => Promise<ConnectionSaveResult>;
  onVerify?: () => Promise<ConnectionStatus>;
  onStateChange?: (state: ConnectionSaveResult) => void;
  onThemeChange?: (theme: 'dark' | 'light') => void;
}

export const normalizeBaseUrl = (value: string) => value.trim().replace(/\/+$/, '');

export function isSafeHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch (error) {
    void error;
    return false;
  }
}

export function resolveEffectiveTheme(doc: Document, pref?: ThemePreference): 'dark' | 'light' {
  if (pref === 'dark' || pref === 'light') return pref;
  try {
    if (doc.defaultView?.matchMedia?.('(prefers-color-scheme: light)').matches) return 'light';
  } catch (error) {
    void error;
  }
  return 'dark';
}

export function applyTheme(doc: Document, host: HTMLElement | null, pref?: ThemePreference): 'dark' | 'light' {
  const effective = resolveEffectiveTheme(doc, pref);
  if (pref === 'dark' || pref === 'light') {
    doc.documentElement.dataset.theme = pref;
    if (host) host.dataset.theme = pref;
  } else {
    delete doc.documentElement.dataset.theme;
    if (host) delete host.dataset.theme;
  }
  return effective;
}

export function createEl<K extends keyof HTMLElementTagNameMap>(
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

export function createSafeAnchor(doc: Document, label: string, href: string, className?: string): HTMLAnchorElement | null {
  if (!isSafeHttpUrl(href)) return null;
  return Object.assign(createEl(doc, 'a', className, label), {
    href: new URL(href).href,
    target: '_blank',
    rel: 'noopener noreferrer',
  });
}

const ERROR_FALLBACKS: Record<string, string> = {
  MISSING_KEY: '请先填写 API Key（以 tp_live_ 开头）。',
  INVALID_KEY_FORMAT: 'API Key 格式无效，应以 tp_live_ 开头。',
  INVALID_SERVER_URL: '服务器地址必须使用 HTTPS（本地开发可使用 http://127.0.0.1:4200）。',
  UNAUTHORIZED: 'API Key 无效或已撤销，请前往设置页重新生成。',
  FORBIDDEN: '当前 API Key 权限不足，需要个人库读取与标记写入权限。',
  NETWORK: '无法连接服务器，请检查地址、网络或扩展连接权限。',
};

const describeError = (connection: ConnectionStatus) =>
  connection.errorMessage || (connection.errorCode && ERROR_FALLBACKS[connection.errorCode]) || '连接验证未通过，请稍后重试。';

export function mountConnectionChrome(doc: Document, container: HTMLElement, options: ConnectionChromeOptions) {
  let activeSettings: PublicSettings = { ...options.settings };
  let activeConnection: ConnectionStatus | undefined = options.connection;
  let panelOpen = options.settings.hasApiKey === false || options.connection?.ok === false;
  let themePref: ThemePreference = options.settings.theme ?? 'system';
  let busy = false;

  const rootNode = container.getRootNode();
  const shadowHost = rootNode instanceof ShadowRoot && rootNode.host instanceof HTMLElement ? rootNode.host : null;

  const pillSlot = createEl(doc, 'div');
  pillSlot.style.display = 'contents';
  const librarySlot = createEl(doc, 'div');
  librarySlot.style.display = 'contents';

  const rulesBtn = Object.assign(
    createEl(doc, 'button', 'tp-icon-btn', undefined, createSvgIcon(doc, 'sliders', 15), createEl(doc, 'span', 'sr-only', '站点规则')),
    { type: 'button', title: '站点规则' },
  );
  rulesBtn.dataset.rulesToggle = 'true';
  rulesBtn.setAttribute('aria-label', '站点规则');
  rulesBtn.setAttribute('aria-expanded', 'false');

  const themeBtn = Object.assign(createEl(doc, 'button', 'tp-icon-btn'), { type: 'button' });
  themeBtn.dataset.themeToggle = 'true';
  themeBtn.setAttribute('aria-label', '切换明暗主题');

  const gearBtn = Object.assign(
    createEl(doc, 'button', 'tp-icon-btn', undefined, createSvgIcon(doc, 'settings', 15), createEl(doc, 'span', 'sr-only', '连接设置')),
    { type: 'button', title: '连接设置' },
  );
  gearBtn.setAttribute('aria-label', '连接设置');

  const extRuntime = (globalThis as { chrome?: { runtime?: { getURL?: (path: string) => string } } }).chrome?.runtime;
  const brandIconSrc = typeof extRuntime?.getURL === 'function' ? extRuntime.getURL('icon/48.png') : 'icon/48.png';
  const brandIcon = Object.assign(createEl(doc, 'img', 'tp-brand-icon'), {
    src: brandIconSrc,
    alt: '',
    width: 20,
    height: 20,
  });
  const brandLockup = createEl(
    doc, 'span', 'tp-brand', undefined,
    brandIcon,
    createEl(
      doc, 'span', 'tp-brand-wordmark', undefined,
      doc.createTextNode('touched'),
      createEl(doc, 'span', 'tp-brand-dot-accent', '.'),
      createEl(doc, 'span', 'tp-brand-page', 'page'),
    ),
  );

  const topbar = createEl(
    doc, 'header', 'tp-topbar', undefined,
    brandLockup,
    createEl(doc, 'div', 'tp-topbar-right', undefined, pillSlot, librarySlot, rulesBtn, themeBtn, gearBtn),
  );

  const settingsLink = Object.assign(
    createEl(doc, 'a', 'tp-inline-link', undefined, doc.createTextNode('前往设置页生成 API Key'), createSvgIcon(doc, 'external', 12)),
    { target: '_blank', rel: 'noopener noreferrer' },
  );
  const connectedMeta = Object.assign(createEl(doc, 'div', 'tp-conn-meta'), { hidden: true });
  const serverInput = Object.assign(createEl(doc, 'input', 'tp-mono'), {
    type: 'url', name: 'serverUrl', value: activeSettings.serverUrl, placeholder: 'https://touched.page 或 http://127.0.0.1:4200',
  });
  const keyInput = Object.assign(createEl(doc, 'input', 'tp-mono'), {
    type: 'password', name: 'apiKey', autocomplete: 'off', value: '',
  });
  const submitBtn = Object.assign(createEl(doc, 'button', 'conn-submit', '验证并连接'), { type: 'button' });
  const verifyBtn = options.onVerify
    ? Object.assign(
        createEl(doc, 'button', 'tp-icon-btn', undefined, createSvgIcon(doc, 'refresh', 14), createEl(doc, 'span', 'sr-only', '重新验证连接')),
        { type: 'button', title: '重新验证连接' },
      )
    : undefined;
  verifyBtn?.setAttribute('aria-label', '重新验证连接');

  const statusMsg = Object.assign(createEl(doc, 'p', 'tp-status-msg'), { hidden: true });
  statusMsg.setAttribute('role', 'status');

  const connRulesBtn = Object.assign(
    createEl(doc, 'button', 'tp-conn-rules-btn', undefined, createSvgIcon(doc, 'sliders', 13), doc.createTextNode('站点规则')),
    { type: 'button' },
  );
  connRulesBtn.dataset.connRulesLink = 'true';
  const connFoot = createEl(
    doc, 'div', 'tp-conn-foot', undefined,
    createEl(doc, 'span', 'tp-conn-foot-hint', '站点识别与社区规则包'),
    connRulesBtn,
  );

  const panel = createEl(
    doc, 'section', 'tp-conn-panel', undefined,
    createEl(doc, 'div', 'tp-conn-head', undefined, createEl(doc, 'span', 'tp-conn-title', undefined, createSvgIcon(doc, 'key', 13), doc.createTextNode('连接我的空间')), settingsLink),
    connectedMeta,
    createEl(
      doc, 'div', 'tp-conn-fields', undefined,
      createEl(doc, 'label', 'tp-field', undefined, createEl(doc, 'span', 'tp-field-label', '服务器地址'), serverInput),
      createEl(doc, 'label', 'tp-field', undefined, createEl(doc, 'span', 'tp-field-label', 'API Key'), keyInput),
    ),
    createEl(doc, 'div', 'tp-conn-actions', undefined, ...(verifyBtn ? [submitBtn, verifyBtn] : [submitBtn])),
    statusMsg,
    connFoot,
  );
  panel.setAttribute('aria-label', '连接设置');
  container.append(topbar, panel);

  let didMutateRules = false;
  const rulesPanel = mountRulesPanel(doc, container, {
    controller: options.rulePacks,
    onClose: () => closeRulesPanel(),
    onStateChanged: () => { didMutateRules = true; },
  });

  function openRulesPanel() {
    panelOpen = false;
    didMutateRules = false;
    container.dataset.rulesOpen = 'true';
    rulesBtn.setAttribute('aria-expanded', 'true');
    rulesPanel.open();
    syncUi();
  }

  function closeRulesPanel() {
    if (!rulesPanel.isOpen() && container.dataset.rulesOpen !== 'true') return;
    const changed = didMutateRules;
    didMutateRules = false;
    rulesPanel.close();
    delete container.dataset.rulesOpen;
    rulesBtn.setAttribute('aria-expanded', 'false');
    options.onRulesClose?.(changed);
  }

  function syncThemeButton() {
    const effective = applyTheme(doc, shadowHost, themePref);
    const nextLabel = effective === 'dark' ? '切换浅色主题' : '切换深色主题';
    themeBtn.title = nextLabel;
    themeBtn.setAttribute('aria-label', nextLabel);
    themeBtn.dataset.themeEffective = effective;
    themeBtn.replaceChildren(createSvgIcon(doc, effective === 'dark' ? 'sun' : 'moon', 15), createEl(doc, 'span', 'sr-only', nextLabel));
  }

  themeBtn.onclick = () => {
    const current = resolveEffectiveTheme(doc, themePref);
    const next: 'dark' | 'light' = current === 'dark' ? 'light' : 'dark';
    themePref = next;
    activeSettings = { ...activeSettings, theme: next };
    syncThemeButton();
    options.onThemeChange?.(next);
  };

  function setStatus(text?: string, tone: 'error' | 'success' | 'info' = 'info') {
    statusMsg.replaceChildren();
    if (!text) { statusMsg.hidden = true; return; }
    statusMsg.dataset.tone = tone;
    statusMsg.append(createSvgIcon(doc, tone === 'success' ? 'check' : 'alert', 14), doc.createTextNode(text));
    statusMsg.hidden = false;
  }

  function updateSettingsLink(rawUrl: string) {
    const target = isSafeHttpUrl(normalizeBaseUrl(rawUrl)) ? normalizeBaseUrl(rawUrl) : normalizeBaseUrl(activeSettings.serverUrl);
    settingsLink.hidden = !isSafeHttpUrl(target);
    if (!settingsLink.hidden) settingsLink.href = `${target}/settings`;
  }

  function syncUi() {
    panel.hidden = !panelOpen;
    gearBtn.setAttribute('aria-expanded', String(panelOpen));
    updateSettingsLink(serverInput.value || activeSettings.serverUrl);
    keyInput.placeholder = activeSettings.hasApiKey ? '已配置，输入新 Key 可替换' : 'tp_live_...';

    pillSlot.replaceChildren();
    librarySlot.replaceChildren();

    if (activeConnection?.ok && activeConnection.user) {
      const base = normalizeBaseUrl(activeConnection.serverUrl || activeSettings.serverUrl);
      const handleEnc = encodeURIComponent(activeConnection.user.handle);
      const pill = createSafeAnchor(doc, '', `${base}/@${handleEnc}`, 'tp-conn-pill') ?? createEl(doc, 'span', 'tp-conn-pill');
      const dot = createEl(doc, 'span', 'tp-conn-dot');
      dot.dataset.state = 'ok';
      pill.replaceChildren(dot, createEl(doc, 'span', 'tp-conn-text', `@${activeConnection.user.handle}`));
      pillSlot.append(pill);

      const libLink = createSafeAnchor(doc, '', `${base}/@${handleEnc}?tab=library`, 'tp-icon-btn');
      if (libLink) {
        libLink.title = '打开个人库';
        libLink.setAttribute('aria-label', '打开个人库');
        libLink.replaceChildren(createSvgIcon(doc, 'library', 15), createEl(doc, 'span', 'sr-only', '打开个人库'));
        librarySlot.append(libLink);
      }

      const canPub = activeConnection.user.canPublishPublicly;
      const drawerCap = createEl(doc, 'span', 'tp-cap-badge', canPub ? '可公开发布' : '仅私密保存');
      drawerCap.dataset.tone = canPub ? 'public' : 'private';
      connectedMeta.replaceChildren(
        createEl(doc, 'span', undefined, `已连接 @${activeConnection.user.handle}`),
        ...(typeof activeConnection.worksCount === 'number' ? [createEl(doc, 'span', undefined, `· 个人库 ${activeConnection.worksCount} 部`)] : []),
        drawerCap,
      );
      connectedMeta.hidden = false;
    } else {
      const dot = createEl(doc, 'span', 'tp-conn-dot');
      dot.dataset.state = activeConnection?.ok === false ? 'error' : 'idle';
      const pill = Object.assign(
        createEl(doc, 'button', 'tp-conn-pill', undefined, dot, createEl(doc, 'span', 'tp-conn-text', activeConnection?.ok === false ? '连接异常' : '未连接')),
        { type: 'button', onclick: () => { if (rulesPanel.isOpen()) closeRulesPanel(); panelOpen = !panelOpen; syncUi(); } },
      );
      pillSlot.append(pill);
      connectedMeta.hidden = true;
    }
    if (verifyBtn) verifyBtn.hidden = !activeSettings.hasApiKey;
  }

  if (activeConnection?.ok === false) setStatus(describeError(activeConnection), 'error');
  rulesBtn.onclick = () => { if (rulesPanel.isOpen()) closeRulesPanel(); else openRulesPanel(); };
  connRulesBtn.onclick = () => openRulesPanel();
  gearBtn.onclick = () => { if (rulesPanel.isOpen()) closeRulesPanel(); panelOpen = !panelOpen; syncUi(); };
  serverInput.addEventListener('input', () => updateSettingsLink(serverInput.value));
  panel.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      submitBtn.click();
    }
  });

  async function withBusy(task: () => Promise<boolean>) {
    if (busy) return;
    busy = true;
    submitBtn.disabled = true;
    if (verifyBtn) verifyBtn.disabled = true;
    let shouldClearKey = false;
    try {
      shouldClearKey = await task();
    } finally {
      if (shouldClearKey) keyInput.value = '';
      busy = false;
      submitBtn.disabled = false;
      if (verifyBtn) verifyBtn.disabled = false;
      submitBtn.textContent = '验证并连接';
      syncUi();
    }
  }

  submitBtn.onclick = () => {
    if (!options.onSaveAndVerify) return;
    const enteredKey = keyInput.value.trim();
    if (!activeSettings.hasApiKey && !enteredKey) {
      panelOpen = true;
      setStatus('请先填写 API Key（以 tp_live_ 开头）。', 'error');
      syncUi();
      return;
    }
    const saveFn = options.onSaveAndVerify;
    void withBusy(async () => {
      submitBtn.textContent = '验证中…';
      setStatus(undefined);
      try {
        const result = await saveFn({ serverUrl: serverInput.value.trim(), ...(enteredKey ? { apiKey: enteredKey } : {}) });
        activeSettings = result.settings;
        activeConnection = result.connection;
        if (result.connection.ok) serverInput.value = activeSettings.serverUrl;
        options.onStateChange?.(result);
        panelOpen = !result.connection.ok;
        setStatus(result.connection.ok ? undefined : describeError(result.connection), 'error');
        return result.connection.ok;
      } catch (error) {
        console.warn('[touched.page] save settings failed', error instanceof Error ? error.name : 'unknown');
        panelOpen = true;
        setStatus(error instanceof Error && error.message ? error.message : '保存失败，请检查服务器地址与凭证格式。', 'error');
        return false;
      }
    });
  };

  if (verifyBtn && options.onVerify) {
    const verifyFn = options.onVerify;
    verifyBtn.onclick = () => void withBusy(async () => {
      setStatus('正在验证连接…', 'info');
      try {
        const connection = await verifyFn();
        activeConnection = connection;
        options.onStateChange?.({ settings: activeSettings, connection });
        panelOpen = !connection.ok;
        setStatus(connection.ok ? undefined : describeError(connection), 'error');
        return connection.ok;
      } catch (error) {
        console.warn('[touched.page] verify connection failed', error instanceof Error ? error.name : 'unknown');
        setStatus('无法验证连接，请检查网络或服务器地址。', 'error');
        return false;
      }
    });
  }

  syncThemeButton();
  syncUi();

  return {
    getState: () => ({ settings: activeSettings, connection: activeConnection }),
    setPanelOpen(open: boolean) { if (open && rulesPanel.isOpen()) closeRulesPanel(); panelOpen = open; syncUi(); },
    focusApiKey() { if (rulesPanel.isOpen()) closeRulesPanel(); panelOpen = true; syncUi(); keyInput.focus(); },
    openRulesPanel,
    closeRulesPanel,
    updateRulePacksState(state: RulePacksState) { rulesPanel.setState(state); },
    updateConnection(connection?: ConnectionStatus, settings?: PublicSettings) {
      if (settings) activeSettings = { ...settings };
      activeConnection = connection;
      syncUi();
    },
    syncTheme(pref: ThemePreference) { themePref = pref; syncThemeButton(); },
  };
}
