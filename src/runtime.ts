import { createSettingsStore, type StorageAdapter } from './storage';
import { ApiRequestError, createBackgroundClient } from './background-client';
import { fetchLocalImageDataUrl, isAllowedBridgeSender, isSafeRemoteImageUrl } from './image-bridge';
import { fetchLocalPublicText, isSafePublicTextUrl } from './text-bridge';
import { createRulePacksStore, RulePackError } from './rule-packs-storage';
import { fetchRuleStoreCatalog } from './rule-store';

export interface MessageSender {
  url?: string;
  origin?: string;
  frameId?: number;
  tab?: { id?: number; url?: string };
}
export interface ExtensionBrowser {
  runtime: {
    getURL(path: string): string;
    sendMessage(message: unknown): Promise<unknown>;
    onMessage: {
      addListener(listener: (message: any, sender: MessageSender, respond: (response: unknown) => void) => boolean | void): void;
    };
  };
  storage: { local: StorageAdapter };
  permissions?: {
    contains?(permissions: { origins: string[] }): Promise<boolean>;
    request(permissions: { origins: string[] }): Promise<boolean>;
  };
  tabs: {
    getCurrent?(): Promise<{ id?: number; url?: string } | undefined>;
    query(query: { active?: boolean; currentWindow?: boolean; lastFocusedWindow?: boolean }): Promise<{ id?: number; url?: string; title?: string; active?: boolean }[]>;
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
    onActivated?: { addListener(listener: (info: { tabId: number; windowId: number }) => void): void };
    onUpdated?: { addListener(listener: (tabId: number, changeInfo: { status?: string; url?: string }, tab: { id?: number; active?: boolean; url?: string; title?: string }) => void): void };
  };
}

export function extensionBrowser(): ExtensionBrowser {
  const globals = globalThis as typeof globalThis & { browser?: ExtensionBrowser; chrome?: ExtensionBrowser };
  const api = globals.browser ?? globals.chrome;
  if (!api) throw new Error('Extension runtime unavailable');
  return api;
}

function formatTrustedError(error: unknown): { error: string; statusCode?: number; errorCode?: string } {
  if (error instanceof ApiRequestError) {
    if (error.status === 401) {
      return { error: 'API Key 无效或已撤销，请检查扩展设置。', statusCode: 401, errorCode: 'UNAUTHORIZED' };
    }
    if (error.status === 403) {
      return { error: '当前账号或 API Key 权限不足，可改为私密保存或检查权限。', statusCode: 403, errorCode: 'FORBIDDEN' };
    }
    if (error.code === 'MISSING_KEY') {
      return { error: '请先在连接设置中填写 API Key。', errorCode: 'MISSING_KEY' };
    }
    if (error.code === 'NETWORK') {
      return { error: '无法连接服务器，请检查服务器地址与网络。', errorCode: 'NETWORK' };
    }
    return {
      error: error.message.replace(/tp_live_[A-Za-z0-9_-]+/g, '[redacted]'),
      statusCode: error.status,
      errorCode: error.code,
    };
  }
  if (error instanceof Error) {
    const safe = error.message.replace(/tp_live_[A-Za-z0-9_-]+/g, '[redacted]');
    if (error instanceof RulePackError || /HTTPS|Invalid scoped|Invalid visibility|Invalid theme|Invalid languages|Status must|Rating must|Invalid (work|source|canonical|cover)|主题清单/i.test(safe)) {
      return { error: safe };
    }
  }
  return { error: '请求未完成，请检查扩展设置与网络。' };
}

/** Privileged operations are denied to all tab/content-script senders. */
export function installBackground(api: ExtensionBrowser, fetcher: typeof fetch = fetch) {
  const store = createSettingsStore(api.storage.local);
  const rulePacks = createRulePacksStore(api.storage.local);
  const client = createBackgroundClient(store, fetcher);
  api.runtime.onMessage.addListener((message, sender, respond) => {
    const extOrigin = api.runtime.getURL('');
    const trusted =
      Boolean(sender.url?.startsWith(extOrigin)) &&
      (!sender.tab || !sender.tab.url || sender.tab.url.startsWith(extOrigin));
    async function handle() {
      if (message?.type === 'GET_SITE_RULES') {
        const [{ customSiteRules }, declarativeRules] = await Promise.all([store.getPublicSettings(), rulePacks.getActiveRules()]);
        return declarativeRules.length ? { customSiteRules, declarativeRules } : { customSiteRules };
      }
      if (message?.type === 'PAGE_DETECTED') return { ok: true };
      if (message?.type === 'CHECK_IMAGE_BRIDGE_ORIGIN') {
        return { allowed: isAllowedBridgeSender(sender) };
      }
      if (message?.type === 'FETCH_LOCAL_IMAGE') {
        if (!isAllowedBridgeSender(sender)) throw new Error('Untrusted bridge sender');
        const targetUrl = typeof message.url === 'string' ? message.url : '';
        if (!isSafeRemoteImageUrl(targetUrl)) return { ok: false, error: 'Invalid or blocked image URL' };
        if (api.permissions?.contains) {
          const originPattern = `${new URL(targetUrl.trim()).origin}/*`;
          const granted = await api.permissions.contains({ origins: [originPattern] }).catch(err => {
            void err;
            return false;
          });
          if (!granted) return { ok: false, error: 'Host permission not granted for image CDN' };
        }
        return fetchLocalImageDataUrl(targetUrl, fetcher);
      }
      if (message?.type === 'FETCH_LOCAL_TEXT') {
        if (!isAllowedBridgeSender(sender)) throw new Error('Untrusted bridge sender');
        const targetUrl = typeof message.url === 'string' ? message.url : '';
        if (!isSafePublicTextUrl(targetUrl)) return { ok: false, error: 'Invalid or blocked URL' };
        const accept = typeof message.accept === 'string' ? message.accept : undefined;
        const timeoutMs =
          typeof message.timeoutMs === 'number' && Number.isFinite(message.timeoutMs) ? message.timeoutMs : undefined;
        return fetchLocalPublicText(targetUrl, { accept, timeoutMs }, fetcher);
      }
      if (!trusted) throw new Error('Untrusted sender');
      switch (message?.type) {
        case 'GET_RULE_PACKS':
          return rulePacks.getState();
        case 'FETCH_RULE_STORE': {
          const { serverUrl } = await store.getPublicSettings();
          const fallbackStarterUrl = `${serverUrl.replace(/\/+$/, '')}/api/extension/rules/starter.json`;
          return fetchRuleStoreCatalog({
            registryUrl: typeof message.registryUrl === 'string' ? message.registryUrl : undefined,
            fallbackStarterUrl,
            fetcher,
          });
        }
        case 'INSTALL_RULE_PACK_URL':
          return rulePacks.fetchAndInstallPack(message.url, fetcher, { isOfficial: Boolean(message.isOfficial) });
        case 'IMPORT_RULE_PACK_JSON':
          return rulePacks.importPackJson(String(message.json ?? ''));
        case 'REFRESH_RULE_PACK': {
          const { packs } = await rulePacks.getState();
          const found = packs.find(entry => entry.pack.id === message.packId);
          if (!found?.sourceUrl) throw new RulePackError('该规则包没有可刷新的来源 URL');
          return rulePacks.fetchAndInstallPack(found.sourceUrl, fetcher, { isOfficial: found.isOfficial });
        }
        case 'REMOVE_RULE_PACK':
          return rulePacks.removePack(String(message.packId ?? ''));
        case 'TOGGLE_RULE_ENABLED':
          return rulePacks.toggleRule(String(message.ruleId ?? ''), Boolean(message.enabled));
        case 'GET_PUBLIC_SETTINGS':
          return store.getPublicSettings();
        case 'SAVE_SETTINGS':
          await store.saveSettings(message.settings);
          return store.getPublicSettings();
        case 'VERIFY_CONNECTION':
          return client.verifyConnection(message.override);
        case 'RESOLVE_WORK':
          return client.resolveWork(message.input);
        case 'FETCH_DRAWER':
          return client.fetchSideDrawerData(message.url, message.source);
        case 'QUICK_MARK':
          return client.submitQuickMark(message.input);
        case 'CREATE_TOPIC':
          return client.createTopic(message.input);
        case 'LINK_SOURCE_TO_WORK':
          return client.linkSourceToWork(message.input);
        default:
          throw new Error('Unknown message');
      }
    }
    void handle().then(
      data => respond({ data }),
      error => respond(trusted ? formatTrustedError(error) : { error: '请求未完成，请检查扩展设置与网络。' }),
    );
    return true;
  });
}
