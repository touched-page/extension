import { testPageDetection, type PageTestResult } from './content-detector';
import { isSafeHttpUrl, normalizeBaseUrl } from './popup-connection';
import type { RulePacksController } from './popup-rules-panel';
import { validateRulePackUrl, type RulePacksState } from './rule-packs-storage';
import type { RuleStoreCatalog, RuleStorePack } from './rule-store';
import type { ExtensionBrowser } from './runtime';
import type { DeclarativeSiteRule, RulePack } from './site-rules/index.js';
import type { PublicSettings } from './storage';

function escapeHtmlText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function getActiveDeclarativeRules(state: RulePacksState): DeclarativeSiteRule[] {
  const seen = new Set(state.disabledRuleIds);
  const rules: DeclarativeSiteRule[] = [];
  for (const { pack } of state.packs) {
    for (const rule of pack.rules) {
      if (seen.has(rule.id)) continue;
      seen.add(rule.id);
      rules.push(rule);
    }
  }
  return rules;
}

export interface CreateRulePacksControllerDeps {
  api: ExtensionBrowser;
  request: <T>(message: unknown) => Promise<T>;
  ensureHostPermission: (normalizedUrl: string) => Promise<void>;
  queryActiveHttpTab: () => Promise<{ id?: number; url?: string; title?: string } | undefined>;
  getSettings: () => PublicSettings;
  getState: () => RulePacksState;
  setState: (next: RulePacksState) => void;
}

export function createPopupRulePacksController(deps: CreateRulePacksControllerDeps): RulePacksController {
  return {
    get initialState() {
      return deps.getState();
    },
    async loadState() {
      const state = await deps.request<RulePacksState>({ type: 'GET_RULE_PACKS' });
      deps.setState(state);
      return state;
    },
    async loadStore() {
      return deps.request<RuleStoreCatalog>({ type: 'FETCH_RULE_STORE' });
    },
    async installStorePack(storePack: RuleStorePack) {
      const validUrl = validateRulePackUrl(storePack.packUrl);
      await deps.ensureHostPermission(validUrl);
      const result = await deps.request<{ pack: RulePack; state: RulePacksState }>({
        type: 'INSTALL_RULE_PACK_URL',
        url: validUrl,
        isOfficial: storePack.isOfficial,
      });
      deps.setState(result.state);
      return result;
    },
    async installOfficial() {
      const url = `${normalizeBaseUrl(deps.getSettings().serverUrl)}/api/extension/rules/starter.json`;
      await deps.ensureHostPermission(url);
      const result = await deps.request<{ pack: RulePack; state: RulePacksState }>({
        type: 'INSTALL_RULE_PACK_URL',
        url,
        isOfficial: true,
      });
      deps.setState(result.state);
      return result;
    },
    async installUrl(rawUrl: string) {
      const validUrl = validateRulePackUrl(rawUrl.trim());
      await deps.ensureHostPermission(validUrl);
      const result = await deps.request<{ pack: RulePack; state: RulePacksState }>({
        type: 'INSTALL_RULE_PACK_URL',
        url: validUrl,
      });
      deps.setState(result.state);
      return result;
    },
    async importJson(json: string) {
      const result = await deps.request<{ pack: RulePack; state: RulePacksState }>({
        type: 'IMPORT_RULE_PACK_JSON',
        json,
      });
      deps.setState(result.state);
      return result;
    },
    async refreshPack(packId: string) {
      const found = deps.getState().packs.find(entry => entry.pack.id === packId);
      if (found?.sourceUrl) await deps.ensureHostPermission(found.sourceUrl);
      const result = await deps.request<{ pack: RulePack; state: RulePacksState }>({
        type: 'REFRESH_RULE_PACK',
        packId,
      });
      deps.setState(result.state);
      return result;
    },
    async removePack(packId: string) {
      const state = await deps.request<RulePacksState>({ type: 'REMOVE_RULE_PACK', packId });
      deps.setState(state);
      return state;
    },
    async toggleRule(ruleId: string, enabled: boolean) {
      const state = await deps.request<RulePacksState>({ type: 'TOGGLE_RULE_ENABLED', ruleId, enabled });
      deps.setState(state);
      return state;
    },
    async testCurrentPage() {
      const tab = await deps.queryActiveHttpTab();
      if (!tab || !isSafeHttpUrl(tab.url)) return null;
      if (tab.id !== undefined) {
        try {
          const tested = (await deps.api.tabs.sendMessage(tab.id, { type: 'TEST_PAGE' })) as PageTestResult | null | undefined;
          if (tested?.detection?.work && isSafeHttpUrl(tested.detection.work.rawUrl)) return tested;
        } catch (error) {
          console.warn('[touched.page] content test fallback', error instanceof Error ? error.name : 'unknown');
        }
      }
      const html = tab.title ? `<title>${escapeHtmlText(tab.title)}</title>` : '';
      return testPageDetection({
        url: tab.url,
        html,
        customRules: deps.getSettings().customSiteRules,
        declarativeRules: getActiveDeclarativeRules(deps.getState()),
      });
    },
  };
}
