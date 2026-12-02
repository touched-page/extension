import { z } from 'zod';

export const WorkCategorySchema = z.enum(['book', 'screen', 'game', 'audio', 'other']);
export type WorkCategory = z.infer<typeof WorkCategorySchema>;
const nonempty = z.string().min(1);
export const SiteRuleSchema = z.object({
  id: nonempty,
  name: nonempty,
  namespace: nonempty,
  urlPattern: nonempty.refine((value) => {
    try { new RegExp(value); return true; } catch { return false; }
  }, 'Invalid URL regular expression'),
  preserveQueryParams: z.array(nonempty).optional(),
  extract: z.object({
    externalId: nonempty,
    canonicalUrlTemplate: nonempty,
    defaultCategory: WorkCategorySchema,
    defaultSubtype: nonempty.optional(),
    // Example: { '$1': { movie: 'screen', music: 'audio' } }.
    categoryByCaptureGroup: z.record(z.record(WorkCategorySchema)).optional(),
    categoryBySelector: z.object({
      selector: nonempty,
      mapping: z.record(WorkCategorySchema),
    }).optional(),
    titleSelector: nonempty,
    originalTitleSelector: nonempty.optional(),
    coverSelector: nonempty,
    yearSelector: nonempty.optional(),
    creatorSelector: nonempty.optional(),
    partContextSelector: nonempty.optional(),
  }),
});
export const SiteRule = SiteRuleSchema;
export type SiteRule = z.infer<typeof SiteRuleSchema>;

export interface ExtractedWorkCandidate {
  namespace: string;
  externalId: string;
  rawUrl: string;
  canonicalUrl: string;
  extractedTitle: string;
  originalTitle?: string;
  localizedTitles?: Record<string, string[]>;
  extractedCoverUrl?: string;
  extractedCategory: WorkCategory;
  extractedSubtype?: string;
  releaseYear?: number;
  isNsfw?: boolean;
  creatorText?: string;
  partContext?: string;
  matchedRuleBadge?: {
    label: string;
    bg: string;
    fg: string;
    icon?: string;
  };
  extractionMethod: 'site_rule' | 'opengraph' | 'ai_fallback' | 'manual';
  rawMetadata: Record<string, unknown>;
}

export interface AiFallbackInput {
  url: string;
  summary: string;
  candidate: ExtractedWorkCandidate;
}
export type AiFallbackExtractor = (input: AiFallbackInput) =>
  Promise<Partial<ExtractedWorkCandidate> | null | undefined> | Partial<ExtractedWorkCandidate> | null | undefined;
