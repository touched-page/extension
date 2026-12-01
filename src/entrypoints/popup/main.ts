import { detectPage, type PageDetectionResult } from '../../content-detector';
import { renderPopup, renderStandalonePopup } from '../../popup-ui';
import { applyTheme, isSafeHttpUrl, type ConnectionSaveInput, type ConnectionSaveResult } from '../../popup-connection';
import { createPopupRulePacksController, getActiveDeclarativeRules } from '../../popup-rules-controller';
import type { RulePacksState } from '../../rule-packs-storage';
import type { DeclarativeSiteRule } from '../../site-rules/index.js';
import { extensionBrowser } from '../../runtime';
import { resolveLinkedMatch } from '../../popup-link-panel';
import { matchExistingWork, type SpaceTopicEntry } from '../../space-matcher';
import { defaultSettings, validateServerUrl, type PublicSettings, type ThemePreference } from '../../storage';
import type { ConnectionStatus, CreateTopicInput, LinkSourceToWorkResult, SideDrawerData } from '../../background-client';

const api = extensionBrowser();
const root = document.getElementById('app')!;

function installPopupViewportClamp() {
  const isSidePanel = typeof location !== 'undefined' && location.pathname.endsWith('sidepanel.html');
  if (isSidePanel || typeof window === 'undefined') return;
  const syncHeight = () => {
    if (window.innerHeight >= 300) {
      document.documentElement.style.setProperty('--tp-shell-max-h', `${Math.min(580, window.innerHeight)}px`);
    }
  };
  window.addEventListener('resize', syncHeight);
  syncHeight();
}
installPopupViewportClamp();

async function request<T>(message: unknown): Promise<T> {
  const result = (await api.runtime.sendMessage(message)) as { data: T; error?: string };
  if (result?.error) throw new Error(result.error);
  return result.data;
}

function escapeHtmlText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function isExtensionPageUrl(url?: string): boolean {
  return Boolean(url && /^(chrome|moz|edge)-extension:\/\//i.test(url));
}

async function fetchCommunity(detection: PageDetectionResult): Promise<SideDrawerData | undefined> {
  try {
    return await request<SideDrawerData>({
      type: 'FETCH_DRAWER',
      url: detection.work.rawUrl,
      source: { namespace: detection.work.namespace, workId: detection.work.externalId },
    });
  } catch (error) {
    console.warn('[touched.page] fetch community skipped', error instanceof Error ? error.name : 'unknown');
    return undefined;
  }
}

async function detectActiveTab(
  tab: { id?: number; url?: string; title?: string },
  settings: PublicSettings,
  declarativeRules: DeclarativeSiteRule[],
): Promise<PageDetectionResult | undefined> {
  if (tab.id !== undefined) {
    try {
      const detected = (await api.tabs.sendMessage(tab.id, { type: 'DETECT_PAGE' })) as PageDetectionResult | undefined;
      if (detected?.work && isSafeHttpUrl(detected.work.rawUrl)) return detected;
    } catch (error) {
      // Content script may not be injected into pre-existing or restricted tabs; fall back cleanly.
      console.warn('[touched.page] content detect fallback', error instanceof Error ? error.name : 'unknown');
    }
  }
  if (!isSafeHttpUrl(tab.url)) return undefined;
  const html = tab.title ? `<title>${escapeHtmlText(tab.title)}</title>` : '';
  return detectPage({ url: tab.url, html, customRules: settings.customSiteRules, declarativeRules });
}

async function ensureHostPermission(normalizedUrl: string): Promise<void> {
  if (!api.permissions) return;
  try {
    const parsed = new URL(normalizedUrl);
    const originPattern = `${parsed.protocol}//${parsed.hostname}/*`;
    const granted = api.permissions.contains
      ? await api.permissions.contains({ origins: [originPattern] })
      : false;
    if (granted) return;
    await api.permissions.request({ origins: [originPattern] });
  } catch (error) {
    console.warn('[touched.page] host permission check skipped', error instanceof Error ? error.name : 'unknown');
  }
}

async function queryActiveHttpTab(): Promise<{ id?: number; url?: string; title?: string } | undefined> {
  try {
    const selfTab = api.tabs.getCurrent
      ? await api.tabs.getCurrent().catch(error => {
          console.warn('[touched.page] getCurrent tab skipped', error instanceof Error ? error.name : 'unknown');
          return undefined;
        })
      : undefined;
    const isSelfOrExt = (t?: { id?: number; url?: string }) =>
      !t || (selfTab?.id !== undefined && t.id === selfTab.id) || isExtensionPageUrl(t.url);
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    const tab = tabs.find(t => !isSelfOrExt(t));
    if (tab) return tab;
    const lastFocused = await api.tabs.query({ active: true, lastFocusedWindow: true });
    const focusedTab = lastFocused.find(t => !isSelfOrExt(t));
    if (focusedTab) return focusedTab;
    const allInWindow = await api.tabs.query({ currentWindow: true });
    const candidates = allInWindow.filter(t => !isSelfOrExt(t) && isSafeHttpUrl(t.url));
    return candidates[candidates.length - 1];
  } catch (error) {
    console.warn('[touched.page] query active tab failed', error instanceof Error ? error.name : 'unknown');
    return undefined;
  }
}

async function start() {
  const [initialSettings, initialRulePacks] = await Promise.all([
    request<PublicSettings>({ type: 'GET_PUBLIC_SETTINGS' }),
    request<RulePacksState>({ type: 'GET_RULE_PACKS' }).catch(error => {
      console.warn('[touched.page] load rule packs skipped', error instanceof Error ? error.name : 'unknown');
      return { packs: [], disabledRuleIds: [] } as RulePacksState;
    }),
  ]);
  let currentSettings = initialSettings;
  let currentRulePacksState: RulePacksState = initialRulePacks;
  applyTheme(document, root, currentSettings.theme);

  let currentConnection: ConnectionStatus | undefined;
  let activeDetection: PageDetectionResult | undefined;
  let activePopup: ReturnType<typeof renderPopup> | undefined;
  let activeStandalone: ReturnType<typeof renderStandalonePopup> | undefined;
  const manualCaptureUrls = new Set<string>();
  let renderSeq = 0;

  const rulePacksController = createPopupRulePacksController({
    api,
    request,
    ensureHostPermission,
    queryActiveHttpTab,
    getSettings: () => currentSettings,
    getState: () => currentRulePacksState,
    setState: next => { currentRulePacksState = next; },
  });

  const onRulesClose = (changed: boolean) => {
    if (changed) void renderForCurrentTab(false);
  };

  const onThemeChange = (theme: ThemePreference) => {
    applyTheme(document, root, theme);
    currentSettings = { ...currentSettings, theme };
    void request<PublicSettings>({ type: 'SAVE_SETTINGS', settings: { theme } })
      .then(saved => { currentSettings = saved; })
      .catch(error => {
        console.warn('[touched.page] save theme failed', error instanceof Error ? error.name : 'unknown');
      });
  };

  const onVerify = async (): Promise<ConnectionStatus> => {
    try {
      const conn = await request<ConnectionStatus>({ type: 'VERIFY_CONNECTION' });
      currentConnection = conn;
      return conn;
    } catch (error) {
      console.warn('[touched.page] verify connection failed', error instanceof Error ? error.name : 'unknown');
      const fallback: ConnectionStatus = {
        ok: false,
        serverUrl: currentSettings.serverUrl,
        errorCode: 'NETWORK',
        errorMessage: error instanceof Error && error.message ? error.message : '无法验证连接，请稍后重试。',
      };
      currentConnection = fallback;
      return fallback;
    }
  };

  const onCreateTopic = async (input: CreateTopicInput): Promise<{ topic: SpaceTopicEntry }> => {
    const result = await request<{ topic: SpaceTopicEntry }>({ type: 'CREATE_TOPIC', input });
    if (currentConnection?.space && !currentConnection.space.topics.some(t => t.id === result.topic.id)) {
      currentConnection = {
        ...currentConnection,
        space: { ...currentConnection.space, topics: [result.topic, ...currentConnection.space.topics] },
      };
    }
    return result;
  };

  const onSaveAndVerify = async (input: ConnectionSaveInput): Promise<ConnectionSaveResult> => {
    let normalizedUrl: string;
    try {
      normalizedUrl = validateServerUrl(input.serverUrl);
    } catch (error) {
      console.warn('[touched.page] invalid server url', error instanceof Error ? error.name : 'unknown');
      return {
        settings: currentSettings,
        connection: {
          ok: false,
          serverUrl: input.serverUrl.trim(),
          errorCode: 'INVALID_SERVER_URL',
          errorMessage: '服务器地址必须使用 HTTPS（本地开发可使用 http://127.0.0.1:4200）。',
        },
      };
    }

    await ensureHostPermission(normalizedUrl);

    const trimmedKey = input.apiKey?.trim();
    const connection = await request<ConnectionStatus>({
      type: 'VERIFY_CONNECTION',
      override: { serverUrl: normalizedUrl, ...(trimmedKey ? { apiKey: trimmedKey } : {}) },
    });
    currentConnection = connection;

    const urlChanged = normalizedUrl !== currentSettings.serverUrl;
    if (connection.ok) {
      currentSettings = await request<PublicSettings>({
        type: 'SAVE_SETTINGS',
        settings: {
          serverUrl: normalizedUrl,
          ...(trimmedKey ? { apiKey: trimmedKey } : {}),
          ...(input.defaultVisibility ? { defaultVisibility: input.defaultVisibility } : {}),
          ...(input.defaultAllowComments !== undefined ? { defaultAllowComments: input.defaultAllowComments } : {}),
        },
      });
    } else if (urlChanged && !trimmedKey) {
      currentSettings = await request<PublicSettings>({ type: 'SAVE_SETTINGS', settings: { serverUrl: normalizedUrl } });
    }

    if (urlChanged && activeDetection && activePopup) {
      activePopup.updateCommunity(await fetchCommunity(activeDetection));
    }
    return { settings: currentSettings, connection };
  };

  function cleanupMounted() {
    activePopup?.destroy();
    activePopup = undefined;
    activeStandalone?.destroy();
    activeStandalone = undefined;
  }

  async function renderForCurrentTab(refreshConnection = false) {
    const seq = ++renderSeq;
    const [tab, conn] = await Promise.all([
      queryActiveHttpTab(),
      refreshConnection && currentSettings.hasApiKey ? onVerify() : Promise.resolve(currentConnection),
    ]);
    if (seq !== renderSeq) return;
    currentConnection = conn;

    if (!tab || (tab.url !== undefined && !isSafeHttpUrl(tab.url))) {
      activeDetection = undefined;
      cleanupMounted();
      activeStandalone = renderStandalonePopup(root, {
        settings: currentSettings,
        connection: currentConnection,
        space: currentConnection?.space,
        rulePacks: rulePacksController,
        onRulesClose,
        onSaveAndVerify,
        onVerify,
        onThemeChange,
      });
      return;
    }

    const detection = await detectActiveTab(tab, currentSettings, getActiveDeclarativeRules(currentRulePacksState));
    if (seq !== renderSeq) return;
    if (!detection) {
      activeDetection = undefined;
      cleanupMounted();
      activeStandalone = renderStandalonePopup(root, {
        settings: currentSettings,
        connection: currentConnection,
        space: currentConnection?.space,
        rulePacks: rulePacksController,
        onRulesClose,
        onSaveAndVerify,
        onVerify,
        onThemeChange,
      });
      return;
    }
    const pageUrl = detection.work.rawUrl;
    const community = await fetchCommunity(detection);
    if (seq !== renderSeq) return;

    const existingMatch = matchExistingWork(currentConnection?.space, detection.work, community?.work?.id);
    const isGenericNonWork =
      !existingMatch &&
      detection.work.extractionMethod === 'opengraph' &&
      detection.work.extractedCategory === 'other' &&
      !manualCaptureUrls.has(pageUrl);

    if (isGenericNonWork) {
      activeDetection = undefined;
      cleanupMounted();
      activeStandalone = renderStandalonePopup(root, {
        settings: currentSettings,
        connection: currentConnection,
        space: currentConnection?.space,
        currentPage: { url: pageUrl, title: tab.title || detection.work.extractedTitle },
        onManualCapture: () => {
          manualCaptureUrls.add(pageUrl);
          void renderForCurrentTab(false);
        },
        rulePacks: rulePacksController,
        onRulesClose,
        onSaveAndVerify,
        onVerify,
        onThemeChange,
      });
      return;
    }

    activeDetection = detection;
    cleanupMounted();
    activePopup = renderPopup(root, {
      detection,
      settings: currentSettings,
      community,
      connection: currentConnection,
      existingMatch,
      space: currentConnection?.space,
      rulePacks: rulePacksController,
      onRulesClose,
      submitQuickMark: async input => {
        const response = await request({ type: 'QUICK_MARK', input });
        if (activeDetection && activePopup) {
          const capturedSeq = seq;
          const capturedDetection = activeDetection;
          void Promise.all([onVerify(), fetchCommunity(capturedDetection)]).then(([nextConn, nextCommunity]) => {
            if (capturedSeq !== renderSeq || !activePopup) return;
            if (nextConn.ok) activePopup.updateSpace(nextConn.space, nextConn);
            if (nextCommunity) activePopup.updateCommunity(nextCommunity);
            const nextMatch = matchExistingWork(nextConn.space, capturedDetection.work, nextCommunity?.work?.id);
            if (nextMatch) activePopup.updateMatch(nextMatch, false);
          });
        }
        return response;
      },
      onSaveAndVerify,
      onVerify,
      onCreateTopic,
      onLinkSourceToWork: async input => {
        const result = await request<LinkSourceToWorkResult>({ type: 'LINK_SOURCE_TO_WORK', input });
        if (result.status !== 'proposed' && activeDetection && activePopup) {
          const capturedSeq = seq;
          const capturedDetection = activeDetection;
          const [nextConn, nextCommunity] = await Promise.all([onVerify(), fetchCommunity(capturedDetection)]);
          if (capturedSeq === renderSeq && activePopup) {
            if (nextConn.ok) {
              currentConnection = nextConn;
              activePopup.updateSpace(nextConn.space, nextConn);
            }
            if (nextCommunity) activePopup.updateCommunity(nextCommunity);
            const activeSpace = nextConn.ok ? nextConn.space : currentConnection?.space;
            const fallback = activeSpace?.works.find(w => w.id === result.workId || w.slug === input.workKey);
            const nextMatch = fallback
              ? resolveLinkedMatch(activeSpace, capturedDetection.work, result.workId, fallback)
              : matchExistingWork(activeSpace, capturedDetection.work, result.workId || nextCommunity?.work?.id);
            if (nextMatch) activePopup.updateMatch(nextMatch, true);
          }
        }
        return result;
      },
      onThemeChange,
    });
  }

  await renderForCurrentTab(true);

  const isSidePanel = typeof location !== 'undefined' && location.pathname.endsWith('sidepanel.html');
  if (isSidePanel) {
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = () => {
      if (debounceTimer !== undefined) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = undefined;
        void renderForCurrentTab(false);
      }, 150);
    };
    api.tabs.onActivated?.addListener(() => {
      scheduleRefresh();
    });
    api.tabs.onUpdated?.addListener((_tabId, changeInfo, tab) => {
      if (!tab?.active || isExtensionPageUrl(tab.url)) return;
      if (changeInfo.status === 'complete' || changeInfo.url) {
        scheduleRefresh();
      }
    });
  }
}

void start().catch(error => {
  console.warn('[touched.page] extension bootstrap fallback', error instanceof Error ? error.name : 'unknown');
  const { apiKey: _unused, ...fallbackPublic } = defaultSettings;
  renderStandalonePopup(root, { settings: { ...fallbackPublic, hasApiKey: false } });
});
