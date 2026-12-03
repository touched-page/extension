import type { PageDetectionResult } from './content-detector';
import { API_KEY_PATTERN, validateServerUrl, type SettingsStore } from './storage';
import { parseSpaceSnapshot, type SpaceTopicEntry } from './space-matcher';
import { REVIEW_NOTE_MAX_WEIGHT, STATUS_TEXT_MAX, TOPIC_DESC_MAX, TOPIC_TITLE_MAX, URL_MAX, weightedTextLength } from './limits';
import {
  ApiRequestError,
  type ConnectionErrorCode,
  type ConnectionStatus,
  type ConnectionUser,
  type CreateTopicInput,
  type LinkSourceToWorkInput,
  type LinkSourceToWorkResult,
  type QuickMarkInput,
  type ResolveWorkInput,
  type SideDrawerData,
} from './background-client-types';

export * from './background-client-types';

const VALID_SYSTEM_LISTS = new Set(['ready', 'archive', '1', '2', '3', '4', '5']);

function isHttpUrl(value: string | undefined): value is string {
  if (!value || value.length > URL_MAX) return false;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch (error) {
    void error;
    return false;
  }
}

function sanitizeLocalizedTitlesMap(raw?: Record<string, string[]>): Record<string, string[]> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, string[]> = {};
  for (const [locale, values] of Object.entries(raw)) {
    const key = locale.trim().slice(0, 16);
    if (!key || !Array.isArray(values)) continue;
    const cleaned = values
      .filter((v): v is string => typeof v === 'string')
      .map(v => v.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 8);
    if (cleaned.length > 0) out[key] = cleaned;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeSource(source?: PageDetectionResult['work']): Record<string, unknown> | undefined {
  if (!source) return undefined;
  const cleanedTitle = source.extractedTitle?.trim().slice(0, 300);
  const cleanedOriginal = source.originalTitle?.trim().slice(0, 300);
  const cleanedLocalized = sanitizeLocalizedTitlesMap(source.localizedTitles);
  return {
    namespace: source.namespace,
    externalId: source.externalId,
    ...(isHttpUrl(source.canonicalUrl) ? { canonicalUrl: source.canonicalUrl } : {}),
    ...(cleanedTitle ? { extractedTitle: cleanedTitle } : {}),
    ...(cleanedOriginal ? { originalTitle: cleanedOriginal } : {}),
    ...(cleanedLocalized ? { localizedTitles: cleanedLocalized } : {}),
    ...(isHttpUrl(source.extractedCoverUrl) ? { extractedCoverUrl: source.extractedCoverUrl } : {}),
    ...(source.extractedCategory ? { extractedCategory: source.extractedCategory } : {}),
    ...(source.extractedSubtype ? { extractedSubtype: source.extractedSubtype.slice(0, 60) } : {}),
    ...(source.creatorText?.trim() ? { creatorText: source.creatorText.trim().slice(0, 200) } : {}),
    ...(source.releaseYear != null ? { releaseYear: source.releaseYear } : {}),
    ...(typeof source.isNsfw === 'boolean' ? { isNsfw: source.isNsfw } : {}),
  };
}

/** Instantiate only in a background worker or trusted extension page. */
export function createBackgroundClient(store: SettingsStore, fetcher: typeof fetch = fetch) {
  async function request<T>(
    path: string,
    init?: RequestInit,
    options: { requireAuth?: boolean } = { requireAuth: true },
  ): Promise<T> {
    const settings = await store.getSettings();
    if (options.requireAuth !== false && !settings.apiKey) {
      throw new ApiRequestError('请先在扩展设置中填写 API Key', undefined, 'MISSING_KEY');
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
    let response: Response;
    try {
      response = await fetcher(`${validateServerUrl(settings.serverUrl)}${path}`, {
        ...init,
        credentials: 'omit',
        redirect: 'error',
        headers,
      });
    } catch (error) {
      void error;
      throw new ApiRequestError('无法连接服务器，请检查服务器地址与网络。', undefined, 'NETWORK');
    }
    // Do not forward response bodies/error details that could contain credentials.
    if (!response.ok) {
      const code: ConnectionErrorCode | 'BAD_REQUEST' =
        response.status === 401
          ? 'UNAUTHORIZED'
          : response.status === 403
            ? 'FORBIDDEN'
            : response.status === 400 || response.status === 409
              ? 'BAD_REQUEST'
              : 'SERVER_ERROR';
      let detail: string | undefined;
      if (response.status === 400 || response.status === 409) {
        try {
          const body = (await response.json()) as { error?: unknown; errmsg?: unknown };
          const raw = typeof body?.error === 'string' ? body.error : typeof body?.errmsg === 'string' ? body.errmsg : '';
          const cleaned = raw.replace(/tp_live_[A-Za-z0-9_-]+/g, '[redacted]').trim().slice(0, 200);
          if (cleaned) detail = cleaned;
        } catch (error) {
          console.warn('[touched.page] error body parse skipped', error instanceof Error ? error.name : 'unknown');
        }
      }
      throw new ApiRequestError(detail || `touched.page 请求失败 (${response.status})`, response.status, code);
    }
    return response.json() as Promise<T>;
  }

  return {
    async verifyConnection(override?: { serverUrl?: string; apiKey?: string }): Promise<ConnectionStatus> {
      const stored = await store.getSettings();
      let serverUrl: string;
      try {
        serverUrl = validateServerUrl(override?.serverUrl ?? stored.serverUrl);
      } catch (error) {
        void error;
        return {
          ok: false,
          serverUrl: (override?.serverUrl ?? stored.serverUrl).trim(),
          errorCode: 'INVALID_SERVER_URL',
          errorMessage: '服务器地址必须使用 HTTPS（本地开发可使用 http://127.0.0.1:4200）。',
        };
      }
      const apiKey = (override?.apiKey !== undefined ? override.apiKey : stored.apiKey).trim();
      if (!apiKey) {
        return {
          ok: false,
          serverUrl,
          errorCode: 'MISSING_KEY',
          errorMessage: '请先填写 API Key（以 tp_live_ 开头）。',
        };
      }
      if (!API_KEY_PATTERN.test(apiKey)) {
        return {
          ok: false,
          serverUrl,
          errorCode: 'INVALID_KEY_FORMAT',
          errorMessage: 'API Key 格式无效，应以 tp_live_ 开头。',
        };
      }
      let response: Response;
      try {
        response = await fetcher(`${serverUrl}/api/me/space`, {
          method: 'GET',
          credentials: 'omit',
          redirect: 'error',
          headers: { Authorization: `Bearer ${apiKey}` },
        });
      } catch (error) {
        void error;
        return {
          ok: false,
          serverUrl,
          errorCode: 'NETWORK',
          errorMessage: '无法连接服务器，请检查地址、网络或扩展连接权限。',
        };
      }
      if (response.status === 401) {
        return {
          ok: false,
          serverUrl,
          statusCode: 401,
          errorCode: 'UNAUTHORIZED',
          errorMessage: 'API Key 无效或已撤销，请前往设置页重新生成。',
        };
      }
      if (response.status === 403) {
        return {
          ok: false,
          serverUrl,
          statusCode: 403,
          errorCode: 'FORBIDDEN',
          errorMessage: '当前 API Key 权限不足，需要个人库读取与标记写入权限。',
        };
      }
      if (!response.ok) {
        return {
          ok: false,
          serverUrl,
          statusCode: response.status,
          errorCode: 'SERVER_ERROR',
          errorMessage: '服务器暂时无法响应，请稍后重试。',
        };
      }
      try {
        const payload = (await response.json()) as Record<string, unknown> & {
          user?: Partial<ConnectionUser>;
          works?: unknown[];
        };
        if (!payload.user?.handle || !payload.user?.id) {
          return {
            ok: false,
            serverUrl,
            statusCode: response.status,
            errorCode: 'SERVER_ERROR',
            errorMessage: '服务器未返回有效的空间用户信息。',
          };
        }
        const space = parseSpaceSnapshot(payload);
        return {
          ok: true,
          serverUrl,
          statusCode: 200,
          worksCount: Array.isArray(payload.works) ? payload.works.length : space.works.length,
          space,
          user: {
            id: payload.user.id,
            handle: payload.user.handle,
            displayName: payload.user.displayName || payload.user.handle,
            ...(payload.user.avatarUrl ? { avatarUrl: payload.user.avatarUrl } : {}),
            canPublishPublicly: Boolean(payload.user.canPublishPublicly),
            ...(payload.user.defaultWorkVisibility === 'public' || payload.user.defaultWorkVisibility === 'private'
              ? { defaultWorkVisibility: payload.user.defaultWorkVisibility }
              : {}),
          },
        };
      } catch (error) {
        void error;
        return {
          ok: false,
          serverUrl,
          statusCode: response.status,
          errorCode: 'SERVER_ERROR',
          errorMessage: '服务器返回数据格式异常。',
        };
      }
    },

    async resolveWork(input: ResolveWorkInput): Promise<unknown> {
      if (input.url && !isHttpUrl(input.url)) throw new Error('Invalid source URL');
      if (input.canonicalUrl && !isHttpUrl(input.canonicalUrl)) throw new Error('Invalid canonical URL');
      const cleanedOriginal = input.originalTitle?.trim().slice(0, 300);
      const cleanedLocalized = sanitizeLocalizedTitlesMap(input.localizedTitles);
      const payload = {
        ...(input.url ? { url: input.url } : {}),
        ...(input.canonicalUrl ? { canonicalUrl: input.canonicalUrl } : {}),
        ...(input.namespace ? { namespace: input.namespace } : {}),
        ...(input.workId ? { workId: input.workId } : {}),
        ...(input.title?.trim() ? { title: input.title.trim().slice(0, 300) } : {}),
        ...(cleanedOriginal ? { originalTitle: cleanedOriginal } : {}),
        ...(cleanedLocalized ? { localizedTitles: cleanedLocalized } : {}),
        ...(isHttpUrl(input.coverUrl) ? { coverUrl: input.coverUrl } : {}),
        ...(input.category ? { category: input.category } : {}),
        ...(input.mediaType ? { mediaType: input.mediaType.slice(0, 60) } : {}),
        ...(input.subtype ? { subtype: input.subtype.slice(0, 60) } : {}),
        ...(input.creatorText?.trim() ? { creatorText: input.creatorText.trim().slice(0, 200) } : {}),
        ...(input.releaseYear != null ? { releaseYear: input.releaseYear } : {}),
        ...(typeof input.isNsfw === 'boolean' ? { isNsfw: input.isNsfw } : {}),
      };
      return request('/api/works/resolve', { method: 'POST', body: JSON.stringify(payload) }, { requireAuth: false });
    },

    async fetchSideDrawerData(
      url: string,
      source?: { namespace?: string; workId?: string },
    ): Promise<SideDrawerData> {
      if (!isHttpUrl(url)) throw new Error('Invalid source URL');
      const { preferredLanguages } = await store.getPublicSettings();
      const params = new URLSearchParams({ url, langs: preferredLanguages.join(',') });
      if (source?.namespace && source?.workId) {
        params.set('namespace', source.namespace);
        params.set('workId', source.workId);
      }
      return request(`/api/works/by-url?${params}`, undefined, { requireAuth: false });
    },

    async submitQuickMark(input: QuickMarkInput): Promise<unknown> {
      if (typeof input.status !== 'string' || input.status.length > STATUS_TEXT_MAX) {
        throw new Error('Status must be text up to 120 characters');
      }
      for (const value of [input.statusText, input.partProgressText]) {
        if (value !== undefined && (typeof value !== 'string' || value.length > STATUS_TEXT_MAX)) {
          throw new Error('Status must be text up to 120 characters');
        }
      }
      for (const noteVal of [input.note, input.impression]) {
        if (noteVal !== undefined && weightedTextLength(String(noteVal)) > REVIEW_NOTE_MAX_WEIGHT) {
          throw new Error(`Review note must be at most ${Math.floor(REVIEW_NOTE_MAX_WEIGHT / 2)} CJK / ${REVIEW_NOTE_MAX_WEIGHT} ASCII characters`);
        }
      }
      if (input.rating !== undefined && (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)) {
        throw new Error('Rating must be an integer from 1 to 5');
      }
      if (input.systemList !== undefined && !VALID_SYSTEM_LISTS.has(String(input.systemList))) {
        throw new Error('Invalid system list');
      }
      if (!isHttpUrl(input.url)) throw new Error('Invalid source URL');
      const normalizedTags = input.tags
        ? [...new Set(input.tags.map(tag => tag.trim().replace(/^#+/, '').trim().slice(0, 40)).filter(Boolean))].slice(0, 50)
        : undefined;
      const normalizedTopics = input.topicIds
        ? [...new Set(input.topicIds.map(id => id.trim()).filter(Boolean))].slice(0, 50)
        : undefined;
      const cleanedTitle = input.title?.trim().slice(0, 300);
      const cleanedOriginal = input.originalTitle?.trim().slice(0, 300);
      const cleanedLocalized = sanitizeLocalizedTitlesMap(input.localizedTitles);
      const cleanedSource = sanitizeSource(input.source);
      const payload: Record<string, unknown> = {
        ...input,
        ...(cleanedTitle ? { title: cleanedTitle } : { title: undefined }),
        ...(cleanedOriginal ? { originalTitle: cleanedOriginal } : { originalTitle: undefined }),
        ...(cleanedLocalized ? { localizedTitles: cleanedLocalized } : { localizedTitles: undefined }),
        ...(isHttpUrl(input.coverUrl) ? { coverUrl: input.coverUrl } : { coverUrl: undefined }),
        ...(isHttpUrl(input.canonicalUrl) ? { canonicalUrl: input.canonicalUrl } : { canonicalUrl: undefined }),
        ...(cleanedSource ? { source: cleanedSource } : { source: undefined }),
        isNsfw: typeof input.isNsfw === 'boolean' ? input.isNsfw : cleanedSource?.isNsfw,
        ...(normalizedTags !== undefined ? { tags: normalizedTags } : {}),
        ...(normalizedTopics !== undefined ? { topicIds: normalizedTopics } : {}),
        ...(input.systemList !== undefined ? { systemList: String(input.systemList) } : {}),
      };
      for (const key of Object.keys(payload)) {
        if (payload[key] === undefined) delete payload[key];
      }
      return request('/api/marks', { method: 'POST', body: JSON.stringify(payload) }, { requireAuth: true });
    },

    async createTopic(input: CreateTopicInput): Promise<{ topic: SpaceTopicEntry }> {
      const title = input.title.trim().slice(0, TOPIC_TITLE_MAX);
      if (!title) throw new Error('请输入主题清单名称');
      const result = await request<{ topic: { id: string; title: string; description?: string; visibility?: string } }>(
        '/api/topics',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            description: (input.description ?? '').trim().slice(0, TOPIC_DESC_MAX),
            visibility: input.visibility ?? 'private',
            allowFallbackToPrivate: true,
          }),
        },
        { requireAuth: true },
      );
      return {
        topic: {
          id: result.topic.id,
          title: result.topic.title,
          ...(result.topic.description ? { description: result.topic.description } : {}),
          visibility: result.topic.visibility === 'public' ? 'public' : 'private',
          workIds: [],
        },
      };
    },

    async linkSourceToWork(input: LinkSourceToWorkInput): Promise<LinkSourceToWorkResult> {
      const workKey = input.workKey?.trim();
      const namespace = input.namespace?.trim();
      const externalId = input.externalId?.trim();
      if (!workKey || workKey.length > 128) throw new Error('Invalid work key');
      if (!namespace || namespace.length > 60) throw new Error('Invalid source namespace');
      if (!externalId || externalId.length > 200) throw new Error('Invalid source externalId');
      if (input.url && !isHttpUrl(input.url)) throw new Error('Invalid source URL');
      if (input.canonicalUrl && !isHttpUrl(input.canonicalUrl)) throw new Error('Invalid canonical URL');
      if (input.coverUrl && !isHttpUrl(input.coverUrl)) throw new Error('Invalid cover URL');
      const cleanedOriginal = input.originalTitle?.trim().slice(0, 300);
      const cleanedLocalized = sanitizeLocalizedTitlesMap(input.localizedTitles);
      const payload = {
        namespace,
        externalId,
        ...(input.url ? { url: input.url } : {}),
        ...(input.canonicalUrl ? { canonicalUrl: input.canonicalUrl } : {}),
        ...(input.title?.trim() ? { title: input.title.trim().slice(0, 300) } : {}),
        ...(cleanedOriginal ? { originalTitle: cleanedOriginal } : {}),
        ...(cleanedLocalized ? { localizedTitles: cleanedLocalized } : {}),
        ...(input.coverUrl ? { coverUrl: input.coverUrl } : {}),
        ...(input.category ? { category: input.category } : {}),
        ...(input.subtype?.trim() ? { subtype: input.subtype.trim().slice(0, 60) } : {}),
        ...(input.creatorText?.trim() ? { creatorText: input.creatorText.trim().slice(0, 200) } : {}),
        ...(input.releaseYear != null ? { releaseYear: input.releaseYear } : {}),
        ...(typeof input.isNsfw === 'boolean' ? { isNsfw: input.isNsfw } : {}),
      };
      return request<LinkSourceToWorkResult>(
        `/api/works/${encodeURIComponent(workKey)}/sources`,
        { method: 'POST', body: JSON.stringify(payload) },
        { requireAuth: true },
      );
    },
  };
}
