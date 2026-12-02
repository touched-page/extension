import type { WorkCategory } from './vendor/widgets/index.js';
import type { PageDetectionResult } from './content-detector';
import type { SpaceSnapshot } from './space-matcher';

export type MarkStatus = string;
export type SystemListValue = 'ready' | 'archive' | 1 | 2 | 3 | 4 | 5 | '1' | '2' | '3' | '4' | '5';

export interface QuickMarkInput {
  url: string;
  canonicalUrl?: string;
  source?: PageDetectionResult['work'];
  namespace?: string;
  workId?: string;
  title?: string;
  originalTitle?: string;
  localizedTitles?: Record<string, string[]>;
  coverUrl?: string;
  category?: WorkCategory;
  mediaType?: string;
  subtype?: string;
  creatorText?: string;
  releaseYear?: number;
  isNsfw?: boolean;
  status: MarkStatus;
  systemList?: SystemListValue;
  placement?: 'library' | 'inbox';
  rating?: number;
  statusText?: string;
  tags?: string[];
  topicIds?: string[];
  note?: string;
  impression?: string;
  partProgressText?: string;
  visibility: 'public' | 'private';
  allowComments: boolean;
  isReconsume: boolean;
  allowFallbackToPrivate?: boolean;
}

export interface ResolveWorkInput {
  url?: string;
  canonicalUrl?: string;
  namespace?: string;
  workId?: string;
  title?: string;
  originalTitle?: string;
  localizedTitles?: Record<string, string[]>;
  coverUrl?: string;
  category?: WorkCategory;
  mediaType?: string;
  subtype?: string;
  creatorText?: string;
  releaseYear?: number;
  isNsfw?: boolean;
}

export interface CommunityAuthor {
  handle: string;
  displayName?: string;
}

export interface SideDrawerData {
  work?: {
    id: string;
    slug?: string | null;
    primaryTitle?: string;
    titlesI18n?: Record<string, string[]>;
    coverUrl?: string | null;
    category?: string;
    subtype?: string | null;
  };
  averageRating?: number | null;
  impressions: {
    id: string;
    author: CommunityAuthor;
    content: string;
    rating?: number | null;
    statusAtLog?: string;
    createdAt?: string;
  }[];
  articles: {
    id: string;
    author: CommunityAuthor;
    title: string;
    originalUrl?: string | null;
    summary?: string;
  }[];
}

export interface ConnectionUser {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  canPublishPublicly: boolean;
  defaultWorkVisibility?: 'public' | 'private';
}

export type ConnectionErrorCode =
  | 'MISSING_KEY'
  | 'INVALID_KEY_FORMAT'
  | 'INVALID_SERVER_URL'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NETWORK'
  | 'SERVER_ERROR';

export interface ConnectionStatus {
  ok: boolean;
  serverUrl: string;
  user?: ConnectionUser;
  worksCount?: number;
  space?: SpaceSnapshot;
  statusCode?: number;
  errorCode?: ConnectionErrorCode;
  errorMessage?: string;
}

export interface CreateTopicInput {
  title: string;
  description?: string;
  visibility?: 'public' | 'private';
}

export interface LinkSourceToWorkInput {
  workKey: string;
  url?: string;
  canonicalUrl?: string;
  namespace: string;
  externalId: string;
  title?: string;
  originalTitle?: string;
  localizedTitles?: Record<string, string[]>;
  coverUrl?: string;
  category?: WorkCategory;
  subtype?: string;
  creatorText?: string;
  releaseYear?: number;
  isNsfw?: boolean;
}

export interface LinkSourceToWorkResult {
  ok: true;
  status: 'linked' | 'already_linked' | 'merged' | 'proposed';
  workId: string;
  canonicalKey?: string;
  proposalId?: string;
  deduplicated?: boolean;
  message?: string;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code: ConnectionErrorCode | 'BAD_REQUEST' = 'SERVER_ERROR',
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}
