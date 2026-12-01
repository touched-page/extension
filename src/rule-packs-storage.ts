import { MAX_RULE_PACK_BYTES, validateRulePack, validateRulePackJson, type DeclarativeSiteRule, type RulePack } from './site-rules/declarative-schema';
import type { StorageAdapter } from './storage';

export const TP_RULE_PACKS_STORAGE_KEY = 'tp_declarative_rule_packs';
export const TP_DISABLED_RULE_IDS_KEY = 'tp_disabled_rule_ids';
export const MAX_INSTALLED_RULE_PACKS = 20;

export interface InstalledRulePack {
  pack: RulePack;
  sourceUrl?: string;
  installedAt: string;
  lastSyncedAt?: string;
  isOfficial?: boolean;
}

export interface RulePacksState {
  packs: InstalledRulePack[];
  disabledRuleIds: string[];
}

export class RulePackError extends Error {}

export function validateRulePackUrl(rawUrl: string): string {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch (error) {
    void error;
    throw new RulePackError('规则包 URL 格式无效');
  }
  const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || (url.protocol !== 'https:' && !localHttp)) {
    throw new RulePackError('规则包 URL 必须使用 HTTPS（本地开发可使用 HTTP），且不能包含凭据');
  }
  url.hash = '';
  return url.href;
}

const validRuleId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{0,99}(?![\s\S])/i.test(value);
const isDateString = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value));

function restorePack(value: unknown): InstalledRulePack | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const entry = value as Record<string, unknown>;
  if (!isDateString(entry.installedAt)) return undefined;
  const parsed = validateRulePack(entry.pack);
  if (!parsed.ok) return undefined;
  let sourceUrl: string | undefined;
  if (typeof entry.sourceUrl === 'string') {
    try {
      sourceUrl = validateRulePackUrl(entry.sourceUrl);
    } catch (error) {
      void error;
      // Keep valid installed rules usable even if their stored source URL is invalid.
    }
  }
  return {
    pack: parsed.pack,
    installedAt: entry.installedAt,
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(isDateString(entry.lastSyncedAt) ? { lastSyncedAt: entry.lastSyncedAt } : {}),
    ...(typeof entry.isOfficial === 'boolean' ? { isOfficial: entry.isOfficial } : {}),
  };
}

function requirePack(result: ReturnType<typeof validateRulePack>): RulePack {
  if (!result.ok) throw new RulePackError(`规则包验证失败：${result.errors.slice(0, 6).join('；')}`);
  return result.pack;
}

const sizeError = () => new RulePackError('规则包大小不能超过 512 KB');

async function readPackResponse(response: Response): Promise<string> {
  if (Number(response.headers.get('content-length')) > MAX_RULE_PACK_BYTES) throw sizeError();
  if (!response.body) return response.text(); // Byte-checked by validateRulePackJson.
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return raw + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_RULE_PACK_BYTES) {
        void reader.cancel().catch(error => { void error; }); // Already reporting a size error.
        throw sizeError();
      }
      raw += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

/** Instantiate only in the background or a trusted extension page. */
export function createRulePacksStore(adapter?: StorageAdapter) {
  const globals = globalThis as typeof globalThis & {
    browser?: { storage?: { local?: StorageAdapter } };
    chrome?: { storage?: { local?: StorageAdapter } };
  };
  const local = adapter ?? globals.browser?.storage?.local ?? globals.chrome?.storage?.local;
  if (!local) throw new Error('Extension-isolated storage is unavailable');
  const ready = local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' }) ?? Promise.resolve();
  let pendingWrites: Promise<void> = Promise.resolve();

  async function readState(): Promise<RulePacksState> {
    await ready;
    const [storedPacks, storedDisabled] = await Promise.all([
      local!.get(TP_RULE_PACKS_STORAGE_KEY), local!.get(TP_DISABLED_RULE_IDS_KEY),
    ]);
    const entries = storedPacks[TP_RULE_PACKS_STORAGE_KEY];
    const values = storedDisabled[TP_DISABLED_RULE_IDS_KEY];
    const packs = new Map<string, InstalledRulePack>();
    if (Array.isArray(entries)) {
      for (const entry of entries) {
        if (packs.size >= MAX_INSTALLED_RULE_PACKS) break;
        const restored = restorePack(entry);
        if (restored && !packs.has(restored.pack.id)) packs.set(restored.pack.id, restored);
      }
    }
    return {
      packs: [...packs.values()],
      disabledRuleIds: Array.isArray(values) ? [...new Set(values.filter(validRuleId))] : [],
    };
  }
  async function getState(): Promise<RulePacksState> {
    await pendingWrites;
    return readState();
  }
  function update(mutator: (state: RulePacksState) => RulePacksState): Promise<RulePacksState> {
    const updated = pendingWrites.then(async () => {
      const state = mutator(await readState());
      await local!.set({
        [TP_RULE_PACKS_STORAGE_KEY]: state.packs,
        [TP_DISABLED_RULE_IDS_KEY]: state.disabledRuleIds,
      });
      return state;
    });
    // The caller receives the original rejection; subsequent writes are not blocked.
    pendingWrites = updated.then(() => {}, error => { void error; });
    return updated;
  }

  async function installOrUpdatePack(pack: RulePack, meta?: { sourceUrl?: string; isOfficial?: boolean }): Promise<RulePacksState> {
    const validated = requirePack(validateRulePack(pack));
    const sourceUrl = meta?.sourceUrl === undefined ? undefined : validateRulePackUrl(meta.sourceUrl);
    return update(state => {
      const index = state.packs.findIndex(entry => entry.pack.id === validated.id);
      if (index < 0 && state.packs.length >= MAX_INSTALLED_RULE_PACKS) {
        throw new RulePackError(`最多可安装 ${MAX_INSTALLED_RULE_PACKS} 个规则包`);
      }
      const previous = state.packs[index];
      const now = new Date().toISOString();
      const entry: InstalledRulePack = {
        ...previous,
        pack: validated,
        installedAt: previous?.installedAt ?? now,
        ...(sourceUrl ? { sourceUrl, lastSyncedAt: now } : {}),
        ...(meta?.isOfficial === undefined ? {} : { isOfficial: meta.isOfficial }),
      };
      if (index < 0) state.packs.push(entry);
      else state.packs[index] = entry;
      return state;
    });
  }

  return {
    getState,
    async getActiveRules(): Promise<DeclarativeSiteRule[]> {
      const { packs, disabledRuleIds } = await getState();
      const seen = new Set(disabledRuleIds);
      const rules: DeclarativeSiteRule[] = [];
      for (const { pack } of packs) {
        for (const rule of pack.rules) {
          if (seen.has(rule.id)) continue;
          seen.add(rule.id);
          rules.push(rule);
        }
      }
      return rules;
    },
    installOrUpdatePack,
    removePack(packId: string): Promise<RulePacksState> {
      return update(state => {
        const packs = state.packs.filter(entry => entry.pack.id !== packId);
        const remaining = new Set(packs.flatMap(entry => entry.pack.rules.map(rule => rule.id)));
        return { packs, disabledRuleIds: state.disabledRuleIds.filter(id => remaining.has(id)) };
      });
    },
    async toggleRule(ruleId: string, enabled: boolean): Promise<RulePacksState> {
      if (!validRuleId(ruleId)) throw new RulePackError('规则包中的规则 ID 无效');
      return update(state => {
        const disabled = new Set(state.disabledRuleIds);
        if (enabled) disabled.delete(ruleId);
        else if (state.packs.some(entry => entry.pack.rules.some(rule => rule.id === ruleId))) disabled.add(ruleId);
        return { ...state, disabledRuleIds: [...disabled] };
      });
    },
    async importPackJson(rawJson: string): Promise<{ pack: RulePack; state: RulePacksState }> {
      const pack = requirePack(validateRulePackJson(rawJson));
      return { pack, state: await installOrUpdatePack(pack) };
    },
    async fetchAndInstallPack(rawUrl: string, fetcher: typeof fetch = fetch, options?: { isOfficial?: boolean }): Promise<{ pack: RulePack; state: RulePacksState }> {
      const sourceUrl = validateRulePackUrl(rawUrl);
      let raw: string;
      try {
        const response = await fetcher(sourceUrl, { credentials: 'omit', redirect: 'error' });
        if (!response.ok) throw new RulePackError(`规则包下载失败（HTTP ${response.status}）`);
        raw = await readPackResponse(response);
      } catch (error) {
        if (error instanceof RulePackError) throw error;
        throw new RulePackError('无法下载规则包，请检查 URL、网络或扩展连接权限');
      }
      const pack = requirePack(validateRulePackJson(raw));
      return { pack, state: await installOrUpdatePack(pack, { sourceUrl, isOfficial: options?.isOfficial }) };
    },
  };
}
