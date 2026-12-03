import {
  type WorkCategory, type ConsumptionStatus, type WidgetTheme, type SystemList, type WorkCardProps, type WorkCardSource,
  CARD_TEXT, resolveLocaleKey, normalizeCategory, normalizeStatus, normalizeRating,
  normalizeTheme, normalizeSystemList, getCategoryBadgeLabel, getRatingSemanticLabel,
  sanitizeUrl, resolveSourcePlatformLabel, parseWorkCardSourcesAttr,
} from './work-card-i18n.js';
import { WORK_CARD_STYLES } from './work-card-styles.js';
export { WORK_CARD_STYLES } from './work-card-styles.js';

export {
  type WorkCategory,
  type ConsumptionStatus,
  type WidgetTheme,
  type SystemList,
  type WorkCardSource,
  normalizeSystemList,
  resolveLocaleKey,
  type WorkCardProps,
  STATUS_VERB_MAP,
  CATEGORY_LABEL_MAP,
  SUBTYPE_LABEL_MAP,
  RATING_SEMANTIC_MAP,
  RATING_SEMANTIC_I18N,
  getRatingSemanticLabel,
  normalizeCategory,
  normalizeStatus,
  normalizeRating,
  normalizeTheme,
  getStatusLabel,
  getSubtypeLabel,
  getCategoryBadgeLabel,
  sanitizeUrl,
  resolveSourcePlatformLabel,
  parseWorkCardSourcesAttr,
} from './work-card-i18n.js';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractMonogram(title: string): string {
  const cleaned = title.replace(/^[\s《「『【(["']+/, '').trim();
  if (!cleaned) return 'T';
  return Array.from(cleaned)[0] ?? 'T';
}

function renderPlaceholderEmblem(category: WorkCategory, title: string): string {
  const monogram = escapeHtml(extractMonogram(title));
  switch (category) {
    case 'book':
      return `
        <div class="cover-placeholder cover-placeholder--book" aria-hidden="true">
          <div class="bookplate-frame">
            <span class="bookplate-Latin">EX LIBRIS</span>
            <span class="bookplate-monogram">${monogram}</span>
            <svg class="bookplate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
              <path d="M9 7h6M9 11h4"/>
            </svg>
            <span class="bookplate-caption">LIBRARY</span>
          </div>
        </div>
      `;
    case 'screen':
      return `
        <div class="cover-placeholder cover-placeholder--screen" aria-hidden="true">
          <div class="bookplate-frame">
            <span class="bookplate-Latin">CINEMA</span>
            <span class="bookplate-monogram">${monogram}</span>
            <svg class="bookplate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
              <rect x="2" y="4" width="20" height="16" rx="2"/>
              <path d="M6 4v16M18 4v16M2 8h4M2 12h20M2 16h4M18 8h4M18 16h4"/>
            </svg>
            <span class="bookplate-caption">SCREEN</span>
          </div>
        </div>
      `;
    case 'game':
      return `
        <div class="cover-placeholder cover-placeholder--game" aria-hidden="true">
          <div class="bookplate-frame">
            <span class="bookplate-Latin">GAME</span>
            <span class="bookplate-monogram">${monogram}</span>
            <svg class="bookplate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
              <rect x="2" y="6" width="20" height="12" rx="4"/>
              <path d="M6 12h4M8 10v4"/>
              <circle cx="15.5" cy="11" r="1" fill="currentColor"/>
              <circle cx="17.5" cy="13" r="1" fill="currentColor"/>
            </svg>
            <span class="bookplate-caption">PLAY</span>
          </div>
        </div>
      `;
    case 'audio':
      return `
        <div class="cover-placeholder cover-placeholder--audio" aria-hidden="true">
          <div class="bookplate-frame">
            <span class="bookplate-Latin">AUDIO</span>
            <span class="bookplate-monogram">${monogram}</span>
            <svg class="bookplate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
              <circle cx="12" cy="12" r="9"/>
              <circle cx="12" cy="12" r="5.5"/>
              <circle cx="12" cy="12" r="2"/>
            </svg>
            <span class="bookplate-caption">LISTEN</span>
          </div>
        </div>
      `;
    default:
      return `
        <div class="cover-placeholder cover-placeholder--other" aria-hidden="true">
          <div class="bookplate-frame">
            <span class="bookplate-Latin">TOUCHED</span>
            <span class="bookplate-monogram">${monogram}</span>
            <svg class="bookplate-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
            </svg>
            <span class="bookplate-caption">COLLECTION</span>
          </div>
        </div>
      `;
  }
}

export function renderRatingStars(rating?: number, locale = 'zh-CN'): string {
  if (!rating || rating < 1 || rating > 5) return '';
  const semanticLabel = getRatingSemanticLabel(rating, locale) ?? '';
  return `
    <div class="rating" aria-label="${CARD_TEXT[resolveLocaleKey(locale)].rating}${semanticLabel}" data-rating="${rating}">
      <span class="rating-score" data-tier="${rating}">${semanticLabel}</span>
    </div>
  `;
}

export function renderWorkCardMarkup(props: WorkCardProps): string {
  const text = CARD_TEXT[resolveLocaleKey(props.locale)];
  const category = normalizeCategory(props.category);
  const status = normalizeStatus(props.status);
  const rating = props.systemList ? normalizeRating(props.systemList) : normalizeRating(props.rating);
  const title = props.workTitle?.trim() || text.untitled;
  const safeWorkUrl = sanitizeUrl(props.workUrl);
  const safeCoverUrl = sanitizeUrl(props.coverUrl);
  const safeDiscussUrl = sanitizeUrl(props.discussUrl);
  const note = props.note?.trim() || '';
  const progress = (props.statusText || props.partContext ||
    (props.status && !['wish', 'doing', 'done', 'on_hold', 'dropped'].includes(props.status) ? props.status : '')).trim();

  const statusBadgeHtml = progress
    ? `<span class="status-badge">${escapeHtml(progress)}</span>`
    : '';

  const categoryBadgeHtml = `<span class="category-badge" data-category="${category}">${escapeHtml(
    getCategoryBadgeLabel(category, props.subtype, props.locale),
  )}</span>`;

  const ratingHtml =
    renderRatingStars(rating, props.locale) ||
    (props.hideUnratedBadge ? '' : `<span class="system-list">${props.systemList === 'archive' ? '归档' : '收藏'}</span>`);

  const coverContentHtml = safeCoverUrl
    ? `<img class="cover-img" src="${escapeHtml(safeCoverUrl)}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer" />`
    : renderPlaceholderEmblem(category, title);

  const normalizedSources: Array<{ url: string; displayLabel: string }> = [];
  const seenSourceUrls = new Set<string>();
  if (Array.isArray(props.sources)) {
    for (const src of props.sources) {
      const safeSrcUrl = sanitizeUrl(src?.url);
      if (!safeSrcUrl) continue;
      const dedupKey = safeSrcUrl.replace(/\/+$/, '');
      if (seenSourceUrls.has(dedupKey)) continue;
      seenSourceUrls.add(dedupKey);
      const displayLabel = resolveSourcePlatformLabel({ ...src, url: safeSrcUrl }, props.locale) || safeSrcUrl;
      normalizedSources.push({ url: safeSrcUrl, displayLabel });
    }
  }
  if (normalizedSources.length === 0 && safeWorkUrl) {
    const displayLabel = resolveSourcePlatformLabel({ url: safeWorkUrl }, props.locale) || safeWorkUrl;
    normalizedSources.push({ url: safeWorkUrl, displayLabel });
  }

  const titleTargetUrl = safeWorkUrl || normalizedSources[0]?.url;
  const titleHtml = titleTargetUrl
    ? `<a class="work-title-link" href="${escapeHtml(titleTargetUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a>`
    : `<span class="work-title-text">${escapeHtml(title)}</span>`;

  const noteHtml = note
    ? `<blockquote class="work-note">${escapeHtml(note)}</blockquote>`
    : '';

  const prefix = text.source.replace(/\s*·\s*$/, '');
  const visibleSources = normalizedSources.slice(0, 4);
  const extraSources = normalizedSources.slice(4);
  const sourceHtml = normalizedSources.length > 0
    ? `<span class="source-list" data-work-sources><span class="source-prefix">${escapeHtml(prefix)}</span>${visibleSources
        .map((src) => `<span class="source-sep" aria-hidden="true">·</span><a class="source-link" href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.displayLabel)}</a>`)
        .join('')}${extraSources.length > 0 ? `<span class="source-sep" aria-hidden="true">·</span><span class="source-more" title="${escapeHtml(extraSources.map((s) => s.displayLabel).join(' · '))}">+${extraSources.length}</span>` : ''}</span>`
    : `<span class="source-label">${text.bookplate}</span>`;

  const discussHtml = safeDiscussUrl
    ? `<a class="discuss-link" href="${escapeHtml(safeDiscussUrl)}" target="_blank" rel="noopener noreferrer">${text.discuss}</a>`
    : `<span class="brand-stamp">touched.page</span>`;

  return `
    <article class="work-card shelf-card" data-work-item data-category="${category}" ${status ? `data-status="${escapeHtml(status)}"` : ''}>
      <div class="cover-column">
        <div class="cover-wrapper">
          ${coverContentHtml}
        </div>
      </div>
      <div class="content-column">
        <div class="header-group">
          <div class="meta-row">
            ${statusBadgeHtml}
            ${categoryBadgeHtml}
            ${ratingHtml}
          </div>
          <h3 class="work-title">${titleHtml}</h3>
          ${noteHtml}
        </div>
        <footer class="footer-row">
          ${sourceHtml}
          ${discussHtml}
        </footer>
      </div>
    </article>
  `;
}

const BaseHTMLElement: typeof HTMLElement =
  typeof HTMLElement !== 'undefined'
    ? HTMLElement
    : (class {} as unknown as typeof HTMLElement);

export class TouchedWorkCardElement extends BaseHTMLElement {
  private themeObserver?: MutationObserver;

  static get observedAttributes(): string[] {
    return [
      'work-url', 'work-sources', 'work-title', 'category', 'subtype', 'cover-url',
      'rating', 'status', 'status-text', 'system-list', 'hide-unrated-badge', 'note', 'part-context',
      'discuss-url', 'theme', 'locale', 'lang',
    ];
  }

  constructor() {
    super();
    if (typeof this.attachShadow === 'function' && !this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
    }
    this.render();
  }

  connectedCallback(): void {
    this.syncHostTheme();
    this.themeObserver?.disconnect();
    this.themeObserver = new MutationObserver(() => this.syncHostTheme());
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    this.render();
  }

  disconnectedCallback(): void {
    this.themeObserver?.disconnect();
    this.themeObserver = undefined;
  }

  private syncHostTheme(): void {
    const theme = this.getAttribute('theme');
    if (theme === 'light' || theme === 'dark') {
      this.removeAttribute('data-resolved-theme');
      return;
    }
    const root = document.documentElement;
    const hostTheme = root.getAttribute('data-theme') || document.body?.getAttribute('data-theme');
    if (hostTheme === 'dark' || (hostTheme !== 'light' && root.classList.contains('dark'))) {
      this.setAttribute('data-resolved-theme', 'dark');
    } else if (hostTheme === 'light' || root.classList.contains('light')) {
      this.setAttribute('data-resolved-theme', 'light');
    } else {
      this.removeAttribute('data-resolved-theme');
    }
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue !== newValue) {
      if (name === 'theme') this.syncHostTheme();
      this.render();
    }
  }

  override getAttribute(qualifiedName: string): string | null {
    const raw = super.getAttribute(qualifiedName);
    if (raw === null) return null;
    return raw
      .replace(/&#39;/g, "'")
      .replace(/&gt;/g, '>')
      .replace(/&lt;/g, '<');
  }

  get workUrl(): string {
    return this.getAttribute('work-url') ?? '';
  }

  set workUrl(value: string) {
    this.setAttribute('work-url', value);
  }

  get sources(): WorkCardSource[] {
    return parseWorkCardSourcesAttr(this.getAttribute('work-sources'));
  }

  set sources(value: WorkCardSource[]) {
    const normalized = Array.isArray(value)
      ? value
          .map((item) => {
            const safeUrl = sanitizeUrl(item?.url);
            if (!safeUrl) return null;
            const namespace = item.namespace?.trim();
            const label = item.label?.trim();
            return {
              ...(namespace ? { namespace } : {}),
              ...(label ? { label } : {}),
              url: safeUrl,
            };
          })
          .filter((item): item is WorkCardSource => item !== null)
      : [];
    if (normalized.length === 0) {
      this.removeAttribute('work-sources');
    } else {
      this.setAttribute('work-sources', JSON.stringify(normalized));
    }
  }

  get workTitle(): string {
    return this.getAttribute('work-title') ?? '';
  }

  set workTitle(value: string) {
    this.setAttribute('work-title', value);
  }

  get category(): WorkCategory {
    return normalizeCategory(this.getAttribute('category'));
  }

  set category(value: WorkCategory) {
    this.setAttribute('category', value);
  }

  get subtype(): string {
    return this.getAttribute('subtype') ?? '';
  }

  set subtype(value: string) {
    this.setAttribute('subtype', value);
  }

  get coverUrl(): string {
    return this.getAttribute('cover-url') ?? '';
  }

  set coverUrl(value: string) {
    this.setAttribute('cover-url', value);
  }

  get rating(): number | undefined {
    return normalizeRating(this.getAttribute('rating'));
  }

  set rating(value: number | string | undefined) {
    if (value === undefined || value === null || value === '') {
      this.removeAttribute('rating');
    } else {
      this.setAttribute('rating', String(value));
    }
  }

  get status(): ConsumptionStatus | undefined {
    return normalizeStatus(this.getAttribute('status'));
  }

  set status(value: ConsumptionStatus | undefined) {
    if (!value) {
      this.removeAttribute('status');
    } else {
      this.setAttribute('status', value);
    }
  }

  get note(): string {
    return this.getAttribute('note') ?? '';
  }

  get statusText(): string { return this.getAttribute('status-text') || this.getAttribute('part-context') || ''; }
  set statusText(value: string) { this.setAttribute('status-text', value); }
  get systemList(): SystemList | undefined { return normalizeSystemList(this.getAttribute('system-list')); }
  set systemList(value: SystemList | undefined) {
    if (value) this.setAttribute('system-list', value);
    else this.removeAttribute('system-list');
  }

  set note(value: string) {
    this.setAttribute('note', value);
  }

  get partContext(): string {
    return this.getAttribute('part-context') ?? '';
  }

  set partContext(value: string) {
    this.setAttribute('part-context', value);
  }

  get discussUrl(): string {
    return this.getAttribute('discuss-url') ?? '';
  }

  set discussUrl(value: string) {
    this.setAttribute('discuss-url', value);
  }

  get theme(): WidgetTheme {
    return normalizeTheme(this.getAttribute('theme'));
  }

  set theme(value: WidgetTheme) {
    this.setAttribute('theme', value);
  }

  getProps(): WorkCardProps {
    const parsedSources = parseWorkCardSourcesAttr(this.getAttribute('work-sources'));
    return {
      workUrl: this.getAttribute('work-url') ?? undefined,
      sources: parsedSources.length > 0 ? parsedSources : undefined,
      workTitle: this.getAttribute('work-title') ?? '',
      category: normalizeCategory(this.getAttribute('category')),
      subtype: this.getAttribute('subtype') ?? undefined,
      coverUrl: this.getAttribute('cover-url') ?? undefined,
      rating: normalizeRating(this.getAttribute('rating')),
      status: normalizeStatus(this.getAttribute('status')),
      statusText: this.statusText,
      systemList: this.systemList,
      hideUnratedBadge: this.hasAttribute('hide-unrated-badge') && this.getAttribute('hide-unrated-badge') !== 'false',
      note: this.getAttribute('note') ?? undefined,
      partContext: this.getAttribute('part-context') ?? undefined,
      discussUrl: this.getAttribute('discuss-url') ?? undefined,
      theme: normalizeTheme(this.getAttribute('theme')),
      locale: this.getAttribute('locale') || this.getAttribute('lang') || this.closest('[lang]')?.getAttribute('lang') || 'zh-CN',
    };
  }

  render(): void {
    if (!this.shadowRoot) return;
    const props = this.getProps();
    this.shadowRoot.innerHTML = `<style>${WORK_CARD_STYLES}</style>${renderWorkCardMarkup(props)}`;

    const coverImg = this.shadowRoot.querySelector<HTMLImageElement>('.cover-img');
    if (coverImg) {
      coverImg.addEventListener(
        'error',
        () => {
          const wrapper = coverImg.parentElement;
          if (wrapper) {
            wrapper.innerHTML = renderPlaceholderEmblem(
              normalizeCategory(props.category),
              props.workTitle?.trim() || CARD_TEXT[resolveLocaleKey(props.locale)].untitled,
            );
          }
        },
        { once: true },
      );
    }
  }
}
