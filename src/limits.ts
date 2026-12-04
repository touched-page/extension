import {
  getFirstReviewLine,
  REVIEW_NOTE_MAX,
  REVIEW_NOTE_MAX_WEIGHT,
  REVIEW_QUOTE_MAX_WEIGHT,
  weightedTextLength,
} from './vendor/shared/index.js';

export {
  codePointLength,
  getFirstReviewLine,
  REVIEW_NOTE_MAX,
  REVIEW_NOTE_MAX_WEIGHT,
  REVIEW_QUOTE_MAX_CJK,
  REVIEW_QUOTE_MAX_WEIGHT,
  STATUS_TEXT_MAX,
  STATUS_TEXT_MAX_LEN,
  TAG_MAX_LEN,
  TAGS_MAX_COUNT,
  TOPIC_DESC_MAX,
  TOPIC_DESC_MAX_LEN,
  TOPIC_TITLE_MAX,
  TOPIC_TITLE_MAX_LEN,
  truncateByWeight,
  truncateToVisualWeight,
  URL_MAX,
  URL_MAX_LEN,
  weightedTextLength,
} from './vendor/shared/index.js';

export function evaluateExtensionReviewNote(str: string): {
  totalWeight: number;
  displayCount: number;
  displayMax: number;
  over: boolean;
  quoteOver: boolean;
} {
  const totalWeight = weightedTextLength(str);
  const firstLineWeight = weightedTextLength(getFirstReviewLine(str));
  return {
    totalWeight,
    displayCount: Math.ceil(totalWeight / 2),
    displayMax: REVIEW_NOTE_MAX,
    over: totalWeight > REVIEW_NOTE_MAX_WEIGHT,
    quoteOver: firstLineWeight > REVIEW_QUOTE_MAX_WEIGHT,
  };
}
