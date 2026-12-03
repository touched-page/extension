import { registerTouchedWidgets } from './snippet.js';
import { TouchedWorkCardElement } from './work-card.js';

export {
  TouchedWorkCardElement,
  STATUS_VERB_MAP,
  CATEGORY_LABEL_MAP,
  SUBTYPE_LABEL_MAP,
  RATING_SEMANTIC_MAP,
  RATING_SEMANTIC_I18N,
  WORK_CARD_STYLES,
  getStatusLabel,
  getSubtypeLabel,
  getCategoryBadgeLabel,
  getRatingSemanticLabel,
  normalizeCategory,
  normalizeStatus,
  normalizeSystemList,
  normalizeRating,
  normalizeTheme,
  renderRatingStars,
  renderWorkCardMarkup,
  escapeHtml,
  sanitizeUrl,
  parseWorkCardSourcesAttr,
  resolveSourcePlatformLabel,
  type WorkCategory,
  type ConsumptionStatus,
  type WidgetTheme,
  type SystemList,
  type WorkCardSource,
  type WorkCardProps,
} from './work-card.js';

export {
  WORK_CARD_TAG,
  generateWorkCardHtml,
  parseWorkCardSnippets,
  registerTouchedWidgets,
  escapeHtmlAttribute,
  unescapeHtmlAttribute,
} from './snippet.js';

if (typeof window !== 'undefined' && typeof customElements !== 'undefined') {
  registerTouchedWidgets();
}

declare global {
  interface HTMLElementTagNameMap {
    'touched-work-card': TouchedWorkCardElement;
  }
}
