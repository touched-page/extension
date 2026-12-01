export const REVIEW_NOTE_MAX_WEIGHT = 2_000;
export const REVIEW_NOTE_MAX = Math.floor(REVIEW_NOTE_MAX_WEIGHT / 2);
export const REVIEW_QUOTE_MAX_WEIGHT = 198;
export const REVIEW_QUOTE_MAX_CJK = Math.floor(REVIEW_QUOTE_MAX_WEIGHT / 2);
export const STATUS_TEXT_MAX = 120;
export const TOPIC_TITLE_MAX = 60;
export const TOPIC_DESC_MAX = 300;
export const URL_MAX = 2048;

export function codePointLength(value: string): number {
  return Array.from(value).length;
}

export function weightedTextLength(str: string): number {
  let weight = 0;
  for (const ch of String(str ?? '').replace(/\r\n?/g, '\n').trim()) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (cp <= 0x7f || (cp >= 0xff61 && cp <= 0xff9f)) {
      weight += 1;
    } else {
      weight += 2;
    }
  }
  return weight;
}

export function getFirstReviewLine(str: string): string {
  const normalized = String(str ?? '').replace(/\r\n?/g, '\n');
  for (const line of normalized.split('\n')) {
    const trimmed = line.trim();
    if (trimmed) return trimmed;
  }
  return '';
}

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
