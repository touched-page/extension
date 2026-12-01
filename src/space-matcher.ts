import type { WorkCategory } from './vendor/widgets/index.js';
import type { PageDetectionResult } from './content-detector';
import type { SystemListValue } from './background-client';

export interface SpaceWorkEntry {
  id: string;
  slug?: string;
  stateId?: string;
  workTitle: string;
  titlesI18n?: Record<string, string[]>;
  workUrl?: string;
  coverUrl?: string;
  category: WorkCategory;
  systemList: 'ready' | 'archive' | '1' | '2' | '3' | '4' | '5';
  rating?: number;
  statusText: string;
  note: string;
  tags: string[];
  visibility: 'public' | 'private';
  allowComments: boolean;
  updatedAt: string;
}

export interface SpaceTopicEntry {
  id: string;
  title: string;
  description?: string;
  visibility: 'public' | 'private';
  workIds: string[];
}

export interface SpaceSourceRefEntry {
  id: string;
  workId: string;
  namespace: string;
  externalId: string;
  canonicalUrl: string;
}

export interface SpaceSnapshot {
  works: SpaceWorkEntry[];
  topics: SpaceTopicEntry[];
  sourceRefs: SpaceSourceRefEntry[];
  popularTags: string[];
}

export interface ExistingWorkMatch {
  work: SpaceWorkEntry;
  topicIds: string[];
  matchedBy: 'source_ref' | 'url' | 'work_id';
}

const VALID_CATEGORIES = new Set<WorkCategory>(['book', 'screen', 'game', 'audio', 'other']);
const VALID_LISTS = new Set(['ready', 'archive', '1', '2', '3', '4', '5']);

function normalizeComparableUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) return undefined;
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${parsed.port ? `:${parsed.port}` : ''}${pathname}${parsed.search}`;
  } catch (error) {
    void error;
    return undefined;
  }
}

export function normalizeSystemListValue(value: unknown, rating?: unknown): 'ready' | 'archive' | '1' | '2' | '3' | '4' | '5' {
  const str = typeof value === 'number' || typeof value === 'string' ? String(value) : '';
  if (VALID_LISTS.has(str)) return str as 'ready' | 'archive' | '1' | '2' | '3' | '4' | '5';
  if (typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 5) {
    return String(rating) as '1' | '2' | '3' | '4' | '5';
  }
  return 'ready';
}

export function systemListToSelection(value: SystemListValue): 'ready' | 'archive' | 1 | 2 | 3 | 4 | 5 {
  const str = String(value);
  if (str === 'ready' || str === 'archive') return str;
  const num = Number(str);
  if (Number.isInteger(num) && num >= 1 && num <= 5) return num as 1 | 2 | 3 | 4 | 5;
  return 'ready';
}

export function parseSpaceSnapshot(payload: Record<string, unknown>): SpaceSnapshot {
  const rawWorks = Array.isArray(payload.works) ? payload.works : [];
  const works: SpaceWorkEntry[] = [];
  const tagCounts = new Map<string, number>();

  for (const item of rawWorks) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : '';
    if (!id) continue;
    const category = typeof row.category === 'string' && VALID_CATEGORIES.has(row.category as WorkCategory)
      ? (row.category as WorkCategory)
      : 'other';
    const rating = typeof row.rating === 'number' && Number.isInteger(row.rating) && row.rating >= 1 && row.rating <= 5
      ? row.rating
      : undefined;
    const systemList = normalizeSystemListValue(row.systemList, rating);
    const tags = Array.isArray(row.tags)
      ? row.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0).map(tag => tag.trim())
      : [];
    for (const tag of tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
    const rawTitlesI18n = row.titlesI18n && typeof row.titlesI18n === 'object' ? (row.titlesI18n as Record<string, unknown>) : undefined;
    const titlesI18n: Record<string, string[]> = {};
    if (rawTitlesI18n) {
      for (const [loc, vals] of Object.entries(rawTitlesI18n)) {
        if (!Array.isArray(vals)) continue;
        const list = vals.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).map(v => v.trim());
        if (list.length > 0) titlesI18n[loc] = list;
      }
    }
    works.push({
      id,
      ...(typeof row.slug === 'string' && row.slug ? { slug: row.slug } : {}),
      ...(typeof row.stateId === 'string' && row.stateId ? { stateId: row.stateId } : {}),
      workTitle: typeof row.workTitle === 'string' ? row.workTitle : '',
      ...(Object.keys(titlesI18n).length > 0 ? { titlesI18n } : {}),
      ...(typeof row.workUrl === 'string' && row.workUrl ? { workUrl: row.workUrl } : {}),
      ...(typeof row.coverUrl === 'string' && row.coverUrl ? { coverUrl: row.coverUrl } : {}),
      category,
      systemList,
      ...(rating !== undefined ? { rating } : {}),
      statusText: typeof row.statusText === 'string' ? row.statusText : '',
      note: typeof row.note === 'string' ? row.note : '',
      tags,
      visibility: row.visibility === 'public' ? 'public' : 'private',
      allowComments: row.allowComments !== false,
      updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : '',
    });
  }

  works.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const rawTopics = Array.isArray(payload.topics) ? payload.topics : [];
  const topics: SpaceTopicEntry[] = [];
  for (const item of rawTopics) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : '';
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    if (!id || !title) continue;
    const topicItems = Array.isArray(row.items) ? row.items : [];
    const workIds = [...new Set(
      topicItems
        .map(entry => (entry && typeof entry === 'object' ? (entry as Record<string, unknown>).workId : undefined))
        .filter((wid): wid is string => typeof wid === 'string' && wid.length > 0),
    )];
    topics.push({
      id,
      title,
      ...(typeof row.description === 'string' && row.description ? { description: row.description } : {}),
      visibility: row.visibility === 'private' ? 'private' : 'public',
      workIds,
    });
  }

  const rawRefs = Array.isArray(payload.sourceRefs) ? payload.sourceRefs : [];
  const sourceRefs: SpaceSourceRefEntry[] = [];
  for (const item of rawRefs) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : '';
    const workId = typeof row.workId === 'string' ? row.workId : '';
    const namespace = typeof row.namespace === 'string' ? row.namespace : '';
    const externalId = typeof row.externalId === 'string' ? row.externalId : '';
    const canonicalUrl = typeof row.canonicalUrl === 'string' ? row.canonicalUrl : '';
    if (!workId || !namespace || !externalId) continue;
    sourceRefs.push({ id, workId, namespace, externalId, canonicalUrl });
  }

  const popularTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag)
    .slice(0, 24);

  return { works, topics, sourceRefs, popularTags };
}

export function matchExistingWork(
  space: SpaceSnapshot | undefined,
  work: PageDetectionResult['work'],
  communityWorkId?: string,
): ExistingWorkMatch | undefined {
  if (!space || space.works.length === 0) return undefined;
  const workById = new Map(space.works.map(entry => [entry.id, entry]));

  let matchedWork: SpaceWorkEntry | undefined;
  let matchedBy: ExistingWorkMatch['matchedBy'] | undefined;

  // 1. Primary deterministic match: unified namespace + externalId in sourceRefs
  const refMatch = space.sourceRefs.find(
    ref => ref.namespace === work.namespace && ref.externalId === work.externalId && workById.has(ref.workId),
  );
  if (refMatch) {
    matchedWork = workById.get(refMatch.workId);
    matchedBy = 'source_ref';
  }

  // 2. Fallback: canonical or raw URL match
  if (!matchedWork) {
    const candidateUrls = new Set(
      [normalizeComparableUrl(work.canonicalUrl), normalizeComparableUrl(work.rawUrl)].filter((u): u is string => Boolean(u)),
    );
    if (candidateUrls.size > 0) {
      const refUrlMatch = space.sourceRefs.find(ref => {
        const norm = normalizeComparableUrl(ref.canonicalUrl);
        return Boolean(norm && candidateUrls.has(norm) && workById.has(ref.workId));
      });
      if (refUrlMatch) {
        matchedWork = workById.get(refUrlMatch.workId);
        matchedBy = 'url';
      } else {
        const directWork = space.works.find(entry => {
          const norm = normalizeComparableUrl(entry.workUrl);
          return Boolean(norm && candidateUrls.has(norm));
        });
        if (directWork) {
          matchedWork = directWork;
          matchedBy = 'url';
        }
      }
    }
  }

  // 3. Fallback: server-resolved work ID from community drawer lookup
  if (!matchedWork && communityWorkId && workById.has(communityWorkId)) {
    matchedWork = workById.get(communityWorkId);
    matchedBy = 'work_id';
  }

  if (!matchedWork || !matchedBy) return undefined;
  const topicIds = space.topics.filter(topic => topic.workIds.includes(matchedWork!.id)).map(topic => topic.id);
  return { work: matchedWork, topicIds, matchedBy };
}
