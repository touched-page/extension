import { DEFAULT_SERVER_URL } from './manifest';
import { SiteRuleSchema, type SiteRule } from './site-rules/index.js';

export const API_KEY_PATTERN = /^tp_live_[A-Za-z0-9_-]+$/;

export type ThemePreference = 'system' | 'dark' | 'light';

export interface ExtensionSettings {
  serverUrl: string;
  apiKey: string;
  customSiteRules: SiteRule[];
  preferredLanguages: string[];
  defaultVisibility: 'public' | 'private';
  defaultVisibilityOverridden?: boolean;
  defaultAllowComments: boolean;
  theme: ThemePreference;
}
export type PublicSettings = Omit<ExtensionSettings, 'apiKey'> & {
  hasApiKey?: boolean;
};
export interface StorageAdapter {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  setAccessLevel?(options: { accessLevel: 'TRUSTED_CONTEXTS' }): Promise<void>;
}
const KEY = 'touched.settings';
export const defaultSettings: ExtensionSettings = {
  serverUrl: DEFAULT_SERVER_URL,
  apiKey: '',
  customSiteRules: [],
  preferredLanguages: ['zh'],
  defaultVisibility: 'public',
  defaultAllowComments: true,
  theme: 'system',
};

export function validateServerUrl(value: string): string {
  const url = new URL(value.trim());
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('服务器地址必须使用 HTTPS（本地开发可使用 HTTP）');
  }
  return url.href.replace(/\/$/, '');
}

/** Import only from trusted extension pages/background. Never from content scripts.
 * Chromium local storage is restricted to trusted contexts before the first read/write.
 * Firefox content scripts receive only the allowlisted rule response via messaging.
 */
export function createSettingsStore(adapter?: StorageAdapter) {
  const local =
    adapter ??
    (globalThis as typeof globalThis & { chrome?: { storage?: { local: StorageAdapter } }; browser?: { storage?: { local: StorageAdapter } } })
      .browser?.storage?.local ??
    (globalThis as typeof globalThis & { chrome?: { storage?: { local: StorageAdapter } } }).chrome?.storage?.local;
  if (!local) throw new Error('Extension-isolated storage is unavailable');
  const ready = local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' }) ?? Promise.resolve();
  async function getSettings(): Promise<ExtensionSettings> {
    await ready;
    const values = await local!.get(KEY);
    return { ...defaultSettings, ...(values[KEY] as Partial<ExtensionSettings> | undefined) };
  }
  return {
    getSettings,
    async getPublicSettings(): Promise<PublicSettings> {
      const { apiKey, ...settings } = await getSettings();
      return { ...settings, hasApiKey: Boolean(apiKey) };
    },
    async saveSettings(patch: Partial<ExtensionSettings>): Promise<void> {
      const current = await getSettings();
      const settings: ExtensionSettings = {
        ...current,
        ...patch,
        ...(patch.defaultVisibility !== undefined ? { defaultVisibilityOverridden: true } : {}),
        serverUrl: (patch.serverUrl ?? current.serverUrl).trim(),
        apiKey: patch.apiKey !== undefined ? patch.apiKey.trim() : current.apiKey,
      };
      settings.serverUrl = validateServerUrl(settings.serverUrl);
      if (settings.apiKey && !API_KEY_PATTERN.test(settings.apiKey)) {
        throw new Error('Invalid scoped API key');
      }
      settings.customSiteRules = settings.customSiteRules.map(rule => SiteRuleSchema.parse(rule));
      if (!['public', 'private'].includes(settings.defaultVisibility)) throw new Error('Invalid visibility');
      if (!['system', 'dark', 'light'].includes(settings.theme)) throw new Error('Invalid theme preference');
      if (!Array.isArray(settings.preferredLanguages) || settings.preferredLanguages.some(lang => !/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(lang))) {
        throw new Error('Invalid languages');
      }
      await local!.set({ [KEY]: settings });
    },
  };
}
export type SettingsStore = ReturnType<typeof createSettingsStore>;
