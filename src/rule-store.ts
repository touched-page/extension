import { validateRulePackUrl, RulePackError } from './rule-packs-storage';
import {
  DeclarativeCategorySchema,
  MAX_RULE_PACK_BYTES,
  validateRulePackJson,
  type RulePack,
} from './site-rules/declarative-schema';

export const DEFAULT_RULE_STORE_REGISTRY_URL =
  'https://raw.githubusercontent.com/touched-page/extension-store/main/registry.json';
export const OFFICIAL_GITHUB_ORG = 'touched-page';
export const OFFICIAL_EXTENSION_REPOSITORY = 'https://github.com/touched-page/extension';
export const MAX_RULE_STORE_BYTES = MAX_RULE_PACK_BYTES;

const PACK_ID_RE = /^[a-z0-9][a-z0-9._-]{0,99}(?![\s\S])/i;
const GITHUB_REPO_RE =
  /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]+)\/?$/;

export interface RuleStorePack {
  id: string;
  name: string;
  description: string;
  author: string;
  repository: string;
  packUrl: string;
  sites: string[];
  categories: string[];
  tags: string[];
  license: string;
  version?: string;
  isOfficial: boolean;
}

export interface RuleStoreRejectedEntry {
  index: number;
  id?: string;
  reason: string;
}

export interface RuleStoreParseResult {
  schemaVersion: 1;
  packs: RuleStorePack[];
  rejected: RuleStoreRejectedEntry[];
}

export interface RuleStoreCatalog {
  schemaVersion: 1;
  source: 'registry' | 'fallback';
  packs: RuleStorePack[];
  rejectedCount: number;
  fetchedAt: string;
}

export function normalizeGitHubRepoUrl(raw: unknown): { url: string; owner: string; repo: string } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = GITHUB_REPO_RE.exec(trimmed);
  if (!match) return null;
  const [, owner, repo] = match;
  if (repo === '.' || repo === '..') return null;
  return { url: `https://github.com/${owner}/${repo}`, owner, repo };
}

export function isOfficialRepository(repository: string): boolean {
  const parsed = normalizeGitHubRepoUrl(repository);
  return parsed !== null && parsed.owner.toLowerCase() === OFFICIAL_GITHUB_ORG;
}

function cleanString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

function cleanStringList(value: unknown, { min, max, maxItemLen }: { min: number; max: number; maxItemLen: number }): string[] | null {
  if (!Array.isArray(value) || value.length < min || value.length > max) return null;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const cleaned = cleanString(item, maxItemLen);
    if (!cleaned) return null;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out.length >= min ? out : null;
}

function parseStorePackEntry(raw: unknown, index: number, seenIds: Set<string>): { ok: true; pack: RuleStorePack } | { ok: false; rejected: RuleStoreRejectedEntry } {
  const fail = (reason: string, id?: string) => ({ ok: false as const, rejected: { index, ...(id ? { id } : {}), reason } });
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail('Entry must be an object');
  const record = raw as Record<string, unknown>;

  const id = cleanString(record.id, 100);
  if (!id || !PACK_ID_RE.test(id)) return fail('Invalid pack id');
  if (seenIds.has(id)) return fail('Duplicate pack id', id);

  const name = cleanString(record.name, 120);
  if (!name) return fail('Missing or invalid name', id);
  const description = cleanString(record.description, 500);
  if (!description) return fail('Missing or invalid description', id);
  const author = cleanString(record.author, 120);
  if (!author) return fail('Missing or invalid author', id);

  const repo = normalizeGitHubRepoUrl(record.repository);
  if (!repo) return fail('Repository must be a valid https://github.com/<owner>/<repo> URL', id);

  let packUrl: string;
  if (typeof record.packUrl !== 'string') return fail('Missing packUrl', id);
  try {
    packUrl = validateRulePackUrl(record.packUrl.trim());
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Invalid packUrl', id);
  }

  const sites = cleanStringList(record.sites, { min: 1, max: 100, maxItemLen: 80 });
  if (!sites) return fail('Sites must be a non-empty string list', id);

  const rawCategories = cleanStringList(record.categories, { min: 1, max: 10, maxItemLen: 32 });
  if (!rawCategories || !rawCategories.every(cat => DeclarativeCategorySchema.safeParse(cat).success)) {
    return fail('Categories must contain valid work categories', id);
  }

  const tags = record.tags === undefined ? [] : cleanStringList(record.tags, { min: 0, max: 20, maxItemLen: 40 });
  if (!tags) return fail('Tags must be an array of short strings', id);

  const license = cleanString(record.license, 60);
  if (!license) return fail('Missing or invalid license', id);

  let version: string | undefined;
  if (record.version !== undefined) {
    const cleanedVersion = cleanString(record.version, 60);
    if (!cleanedVersion) return fail('Invalid version', id);
    version = cleanedVersion;
  }

  seenIds.add(id);
  return {
    ok: true,
    pack: {
      id,
      name,
      description,
      author,
      repository: repo.url,
      packUrl,
      sites,
      categories: rawCategories,
      tags,
      license,
      ...(version ? { version } : {}),
      isOfficial: repo.owner.toLowerCase() === OFFICIAL_GITHUB_ORG,
    },
  };
}

export function sortRuleStorePacks(packs: readonly RuleStorePack[]): RuleStorePack[] {
  return [...packs].sort((a, b) => {
    if (a.isOfficial !== b.isOfficial) return a.isOfficial ? -1 : 1;
    return 0;
  });
}

export function parseRuleStoreRegistryDetailed(input: unknown): RuleStoreParseResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new RulePackError('规则商店索引格式无效');
  }
  const obj = input as Record<string, unknown>;
  if (obj.schema_version !== 1 || !Array.isArray(obj.packs)) {
    throw new RulePackError('规则商店索引版本不受支持或缺少 packs 列表');
  }

  const seenIds = new Set<string>();
  const validPacks: RuleStorePack[] = [];
  const rejected: RuleStoreRejectedEntry[] = [];
  for (let i = 0; i < obj.packs.length; i += 1) {
    const parsed = parseStorePackEntry(obj.packs[i], i, seenIds);
    if (parsed.ok) validPacks.push(parsed.pack);
    else rejected.push(parsed.rejected);
  }
  return {
    schemaVersion: 1,
    packs: sortRuleStorePacks(validPacks),
    rejected,
  };
}

export function parseRuleStoreRegistry(input: unknown): RuleStorePack[] {
  return parseRuleStoreRegistryDetailed(input).packs;
}

export function buildFallbackStorePack(pack: RulePack, packUrl: string): RuleStorePack {
  const sites = [...new Set(pack.rules.map(rule => rule.name.trim()).filter(Boolean))];
  const categories = [...new Set(pack.rules.map(rule => rule.category))];
  return {
    id: pack.id,
    name: pack.name,
    description: pack.description?.trim() || `${pack.rules.length} 条官方社区规则`,
    author: pack.author?.trim() || 'touched.page',
    repository: OFFICIAL_EXTENSION_REPOSITORY,
    packUrl,
    sites: sites.length > 0 ? sites : [pack.id],
    categories: categories.length > 0 ? categories : ['other'],
    tags: ['official', 'starter'],
    license: 'AGPL-3.0-only',
    version: pack.version,
    isOfficial: true,
  };
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  if (Number(response.headers.get('content-length')) > maxBytes) {
    throw new RulePackError('规则商店索引大小超过限制');
  }
  if (!response.body) {
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      throw new RulePackError('规则商店索引大小超过限制');
    }
    return text;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return raw + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(error => { void error; });
        throw new RulePackError('规则商店索引大小超过限制');
      }
      raw += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function fetchRuleStoreCatalog(options: {
  registryUrl?: string;
  fallbackStarterUrl?: string;
  fetcher?: typeof fetch;
} = {}): Promise<RuleStoreCatalog> {
  const fetcher = options.fetcher ?? fetch;
  const registryUrl = validateRulePackUrl(options.registryUrl?.trim() || DEFAULT_RULE_STORE_REGISTRY_URL);

  try {
    const response = await fetcher(registryUrl, { credentials: 'omit' });
    if (!response.ok) throw new RulePackError(`规则商店索引请求失败（HTTP ${response.status}）`);
    const raw = await readBoundedText(response, MAX_RULE_STORE_BYTES);
    const parsed = parseRuleStoreRegistryDetailed(JSON.parse(raw));
    if (parsed.packs.length === 0) throw new RulePackError('规则商店索引中暂无可用规则包');
    return {
      schemaVersion: 1,
      source: 'registry',
      packs: parsed.packs,
      rejectedCount: parsed.rejected.length,
      fetchedAt: new Date().toISOString(),
    };
  } catch (registryError) {
    const fallbackUrl = options.fallbackStarterUrl?.trim();
    if (!fallbackUrl) {
      if (registryError instanceof RulePackError) throw registryError;
      throw new RulePackError('无法加载社区规则商店，请检查网络后重试');
    }

    const validatedFallbackUrl = validateRulePackUrl(fallbackUrl);
    try {
      const response = await fetcher(validatedFallbackUrl, { credentials: 'omit', redirect: 'error' });
      if (!response.ok) throw new RulePackError(`回退规则包请求失败（HTTP ${response.status}）`);
      const raw = await readBoundedText(response, MAX_RULE_PACK_BYTES);
      const checked = validateRulePackJson(raw);
      if (!checked.ok) throw new RulePackError(`回退规则包验证失败：${checked.errors.slice(0, 3).join('；')}`);
      return {
        schemaVersion: 1,
        source: 'fallback',
        packs: [buildFallbackStorePack(checked.pack, validatedFallbackUrl)],
        rejectedCount: 0,
        fetchedAt: new Date().toISOString(),
      };
    } catch (fallbackError) {
      console.warn(
        '[touched.page] rule store registry and fallback both failed',
        registryError instanceof Error ? registryError.name : 'unknown',
        fallbackError instanceof Error ? fallbackError.name : 'unknown',
      );
      throw new RulePackError('无法加载社区规则商店，请检查网络或服务器连接');
    }
  }
}
