export const TOUCHED_PROTOCOL_VERSION = 'touched.page/v1' as const;
export const TOUCHED_PROTOCOL_V1 = TOUCHED_PROTOCOL_VERSION;
export const TOUCHED_FOLLOWING_VERSION = 'touched.page/following/v1' as const;
export const TOUCHED_FOLLOWING_V1 = TOUCHED_FOLLOWING_VERSION;
export const TOUCHED_BACKUP_VERSION = 'touched.page/backup/v1' as const;
export const TOUCHED_BACKUP_V1 = TOUCHED_BACKUP_VERSION;

export const TOUCHED_WORK_CATEGORIES = ['game', 'screen', 'book', 'audio', 'other'] as const;
export const TOUCHED_SYSTEM_LISTS = ['ready', '5', '4', '3', '2', '1', 'archive'] as const;
export const TOUCHED_RATINGS = [1, 2, 3, 4, 5] as const;

export type TouchedWorkCategory = (typeof TOUCHED_WORK_CATEGORIES)[number];
export type TouchedSystemList = (typeof TOUCHED_SYSTEM_LISTS)[number];
export type TouchedRating = (typeof TOUCHED_RATINGS)[number];
export type TouchedTierKey = '5' | '4' | '3' | '2' | '1';
export type TouchedTierLabels = Record<TouchedTierKey, string>;

export interface TouchedPublicBinding {
  provider: string;
  username: string;
  profileUrl: string;
}

export interface TouchedExternalSourceRef {
  namespace: string;
  externalId: string;
  canonicalUrl: string;
  label?: string;
}

export interface TouchedProtocolSource {
  namespace: string;
  externalId: string;
  canonicalUrl: string;
  label: string;
}

export interface TouchedPublicProfileV1 {
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  spaceUrl: string;
  rssUrl: string;
  touchedJsonUrl: string;
  blogUrl?: string;
  publicBindings?: TouchedPublicBinding[];
  tierLabels: TouchedTierLabels;
}

export interface TouchedPublicWorkSummary {
  publicId: string;
  title: string;
  titlesI18n: Record<string, string[]>;
  category: string;
  subtype: string | null;
  creator: string | null;
  releaseYear: number | null;
  coverUrl: string | null;
  workUrl: string;
  sources: TouchedProtocolSource[];
}

export interface TouchedPublicWorkItem {
  id: string;
  rating: number | null;
  tierLabel: string | null;
  statusText: string;
  note: string;
  updatedAt: string;
  contentWarning?: 'nsfw';
  work: TouchedPublicWorkSummary;
}

export interface TouchedPublicPostItem {
  id: string;
  slug: string | null;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  updatedAt: string;
  contentWarning?: 'nsfw';
  workPublicIds: string[];
  workSources: Array<TouchedProtocolSource & { workPublicId: string }>;
}

export interface TouchedPublicTopicEntry {
  workPublicId: string;
  title?: string;
  topicScore?: number | null;
  contextNote?: string;
}

export interface TouchedPublicTopicItem {
  id: string;
  title: string;
  description: string;
  topicUrl: string;
  itemCount: number;
  updatedAt: string;
  items?: TouchedPublicTopicEntry[];
}

export interface TouchedPublicNodeV1 {
  protocol: typeof TOUCHED_PROTOCOL_VERSION;
  generatedAt: string;
  profile: TouchedPublicProfileV1;
  reviews: TouchedPublicWorkItem[];
  posts: TouchedPublicPostItem[];
  topics?: TouchedPublicTopicItem[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isTouchedPublicNodeV1(input: unknown): input is TouchedPublicNodeV1 {
  if (!isPlainObject(input)) return false;
  if (input.protocol !== TOUCHED_PROTOCOL_VERSION) return false;
  if (!isPlainObject(input.profile)) return false;
  if (typeof input.profile.handle !== 'string' || !input.profile.handle.trim()) return false;
  if (typeof input.profile.displayName !== 'string') return false;
  if (!Array.isArray(input.reviews)) return false;
  for (const item of input.reviews) {
    if (!isPlainObject(item) || !isPlainObject(item.work)) return false;
    if (typeof item.work.title !== 'string' || !item.work.title.trim()) return false;
  }
  if (!Array.isArray(input.posts)) return false;
  for (const item of input.posts) {
    if (!isPlainObject(item) || typeof item.title !== 'string') return false;
  }
  if (input.topics !== undefined) {
    if (!Array.isArray(input.topics)) return false;
    for (const topic of input.topics) {
      if (!isPlainObject(topic) || typeof topic.id !== 'string' || typeof topic.title !== 'string') {
        return false;
      }
    }
  }
  return true;
}
