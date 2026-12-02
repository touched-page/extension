import { z } from 'zod';
import type { WorkCategory } from './types';

export const DECLARATIVE_RULE_PACK_PROTOCOL = 'touched.page/site-rules/v1' as const;
export const MAX_RULES_PER_PACK = 100;
export const MAX_RULE_PACK_BYTES = 512 * 1024;
export const MAX_REGEX_LENGTH = 200;
export const MAX_HOSTS_PER_RULE = 20;
export const MAX_EXTRACTOR_STEPS = 12;

export const DeclarativeCategorySchema = z.enum(['game', 'book', 'video', 'music', 'other']);
export type DeclarativeCategory = z.infer<typeof DeclarativeCategorySchema>;
export function mapDeclarativeCategoryToWorkCategory(cat: DeclarativeCategory): WorkCategory {
  return cat === 'video' ? 'screen' : cat === 'music' ? 'audio' : cat;
}

export const BADGE_ICON_KEYS = [
  'steam',
  'bangumi',
  'douban',
  'bilibili',
  'vndb',
  'tmdb',
  'qidian',
  'weread',
  'dlsite',
  'fanza',
  'spotify',
  'netease',
  'game',
  'film',
  'book',
  'music',
  'globe',
] as const;
export type BadgeIconKey = (typeof BADGE_ICON_KEYS)[number];
export const BADGE_LABEL_RE = /^[A-Za-z0-9.+]{1,3}(?![\s\S])/;
export const BADGE_HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}(?![\s\S])/;

export const DeclarativeRuleBadgeSchema = z.object({
  label: z.string().regex(BADGE_LABEL_RE, 'Badge label must be 1-3 ASCII characters (A-Z, a-z, 0-9, ., +)'),
  bg: z.string().regex(BADGE_HEX_COLOR_RE, 'Badge bg must be a 6-digit hex color'),
  fg: z.string().regex(BADGE_HEX_COLOR_RE, 'Badge fg must be a 6-digit hex color'),
  icon: z.enum(BADGE_ICON_KEYS).optional(),
}).strict();
export type DeclarativeRuleBadge = z.infer<typeof DeclarativeRuleBadgeSchema>;

export function isValidRuleBadge(badge: unknown): badge is DeclarativeRuleBadge {
  return DeclarativeRuleBadgeSchema.safeParse(badge).success;
}

function quantifierAt(pattern: string, start: number): {
  length: number; repeats: boolean; unbounded: boolean; variable: boolean; max: number;
} | undefined {
  const token = pattern[start];
  if (token === '+' || token === '*') return { length: 1, repeats: true, unbounded: true, variable: true, max: 0 };
  if (token === '?') return { length: 1, repeats: false, unbounded: false, variable: true, max: 1 };
  if (token !== '{') return undefined;
  const match = /^\{(\d+)(?:,(\d*))?\}/.exec(pattern.slice(start));
  if (!match) return undefined;
  const unbounded = match[2] === '';
  const max = Number(match[2] ?? match[1]);
  return { length: match[0].length, repeats: unbounded || max > 1, unbounded, variable: unbounded || max !== Number(match[1]), max };
}

// A branch must start with a literal prefix that cannot be confused with any
// other branch. Unknown prefixes (classes, assertions, nested groups) fail closed.
function disjointLiteralPrefixes(branches: string[]): boolean {
  const prefixes: string[] = [];
  for (const branch of branches) {
    const prefix = /^[-A-Za-z0-9_/:]+/.exec(branch)?.[0];
    if (!prefix || prefixes.some(other => prefix.startsWith(other) || other.startsWith(prefix))) return false;
    prefixes.push(prefix);
  }
  return true;
}

function analyzeRegex(pattern: string) {
  const reject = (reason: string) => ({ ok: false as const, reason });
  if (!pattern || pattern.length > MAX_REGEX_LENGTH) return reject('Invalid regular expression length');
  const groups: { branchStart: number; branches: string[]; hasQuantifier: boolean; hasNestedAlternation: boolean }[] = [];
  let inClass = false;
  let wildcardEnd = -1;
  let variableRepeats = 0;
  let backtrackingChoices = 0;
  let topLevelAlternation = false;

  for (let i = 0; i < pattern.length; i++) {
    const token = pattern[i];
    const current = groups.at(-1);
    if (token === '\\') {
      if (!inClass && /^(?:[1-9]|k<)/.test(pattern.slice(i + 1))) return reject('Regular expression backreferences are not allowed');
      i++;
      continue;
    }
    if (inClass) {
      if (token === ']') inClass = false;
      continue;
    }
    if (token === '[') {
      inClass = true;
      continue;
    }
    if (token === '(') {
      const prefix = /^\(\?(?::|[=!]|<[=!]|<[^>]+>)/.exec(pattern.slice(i));
      groups.push({ branchStart: i + (prefix?.[0].length ?? 1), branches: [], hasQuantifier: false, hasNestedAlternation: false });
      if (prefix) i += prefix[0].length - 1;
      continue;
    }
    if (token === '|') {
      backtrackingChoices++;
      if (current) {
        current.branches.push(pattern.slice(current.branchStart, i));
        current.branchStart = i + 1;
      } else topLevelAlternation = true;
      continue;
    }
    if (token === ')' && current) {
      groups.pop();
      const next = quantifierAt(pattern, i + 1);
      if (next?.repeats) {
        if (current.hasQuantifier) return reject('Nested regular expression quantifiers are not allowed');
        if (current.hasNestedAlternation ||
            (current.branches.length && !disjointLiteralPrefixes([...current.branches, pattern.slice(current.branchStart, i)]))) {
          return reject('Repeated, potentially overlapping regular expression alternatives are not allowed');
        }
      }
      const parent = groups.at(-1);
      if (parent) {
        parent.hasQuantifier ||= current.hasQuantifier;
        parent.hasNestedAlternation ||= current.hasNestedAlternation || current.branches.length > 0;
      }
      continue;
    }
    if (token === '.') {
      const next = quantifierAt(pattern, i + 1);
      if (next?.unbounded) {
        if (wildcardEnd === i) return reject('Consecutive unbounded wildcard quantifiers are not allowed');
        wildcardEnd = i + 1 + next.length;
        if (pattern[wildcardEnd] === '?') wildcardEnd++;
      }
    }
    const quantifier = quantifierAt(pattern, i);
    if (quantifier) {
      if (current) current.hasQuantifier = true;
      if (quantifier.variable && quantifier.repeats) variableRepeats++;
      if (quantifier.variable && !quantifier.repeats) backtrackingChoices++;
      if (quantifier.max > 4096 || variableRepeats > 2 || backtrackingChoices > 12) {
        return reject('Regular expression exceeds the matching complexity limit');
      }
      i += quantifier.length - 1;
      // Lazy suffixes don't introduce another quantified atom.
      if (pattern[i + 1] === '?') i++;
    }
  }
  if (backtrackingChoices > 12) return reject('Regular expression exceeds the matching complexity limit');
  try {
    const regex = new RegExp(pattern);
    return { ok: true as const, regex, variableRepeats, backtrackingChoices, topLevelAlternation };
  } catch (error) {
    void error;
    return reject('Invalid regular expression syntax');
  }
}

export function validateSafeRegex(pattern: string): { ok: true } | { ok: false; reason: string } {
  const result = analyzeRegex(pattern);
  return result.ok ? { ok: true } : result;
}

export function isSafeRegex(pattern: string): boolean {
  return validateSafeRegex(pattern).ok;
}

/** Bound backtracking on page-controlled input, including unanchored scans. */
export function prepareSafeRegex(pattern: string, inputLength: number): RegExp | undefined {
  if (inputLength > 4096) return undefined;
  const result = analyzeRegex(pattern);
  if (!result.ok) return undefined;
  // A top-level alternative could bypass a leading anchor.
  const anchored = pattern.startsWith('^') && !result.topLevelAlternation;
  const starts = anchored ? 1 : inputLength + 1;
  const estimatedWork = starts * (inputLength + 1) ** result.variableRepeats * 2 ** result.backtrackingChoices;
  return estimatedWork <= 1_000_000 ? result.regex : undefined;
}

export function isValidRuleHost(host: string): boolean {
  const domain = host.startsWith('*.') ? host.slice(2) : host;
  if (!domain || domain.length > 253 || /\s/.test(domain)) return false;
  const labels = domain.split('.');
  return labels.length >= 2 && /^[a-z]{2,63}$/i.test(labels.at(-1)!) &&
    labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

export function isSafeJsonLdPath(path: string): boolean {
  return path.length > 0 && path.length <= 200 && !/[^A-Za-z0-9_@$.[\]-]/.test(path) &&
    !path.split(/[.[\]]/).some(segment => ['__proto__', 'constructor', 'prototype'].includes(segment));
}

const ruleId = z.string().regex(/^[a-z0-9][a-z0-9._-]{0,99}(?![\s\S])/i, 'Invalid ID');
const nonempty = z.string().trim().min(1);
const selector = nonempty.max(1000);
const attr = nonempty.max(120);
const safeRegex = z.string().min(1).max(MAX_REGEX_LENGTH).refine(isSafeRegex, 'Unsafe or invalid regular expression');
const group = z.number().int().min(0).max(20);

export const ExtractorStepSchema = z.object({
  selector: selector.optional(),
  attr: attr.optional(),
  jsonLdPath: z.string().refine(isSafeJsonLdPath, 'Invalid JSON-LD path').optional(),
  regex: safeRegex.optional(),
  group: group.optional(),
}).refine(step => step.selector || step.jsonLdPath, 'An extractor needs a selector or JSON-LD path');
export type ExtractorStep = z.infer<typeof ExtractorStepSchema>;

export const ExternalIdConfigSchema = z.object({
  from: z.enum(['path', 'query', 'selector', 'meta']),
  pattern: safeRegex.optional(),
  group: group.optional(),
  param: nonempty.max(200).optional(),
  selector: selector.optional(),
  attr: attr.optional(),
}).superRefine((config, ctx) => {
  if (config.from === 'query' && !config.param) {
    ctx.addIssue({ code: 'custom', path: ['param'], message: 'A query parameter is required' });
  }
  if ((config.from === 'selector' || config.from === 'meta') && !config.selector) {
    ctx.addIssue({ code: 'custom', path: ['selector'], message: 'A selector is required' });
  }
});
export type ExternalIdConfig = z.infer<typeof ExternalIdConfigSchema>;

const steps = z.array(ExtractorStepSchema).max(MAX_EXTRACTOR_STEPS);
export const DeclarativeSiteRuleSchema = z.object({
  id: ruleId,
  name: nonempty.max(120),
  namespace: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,59}(?![\s\S])/i, 'Invalid namespace'),
  hosts: z.array(z.string().refine(isValidRuleHost, 'Invalid rule host')).min(1).max(MAX_HOSTS_PER_RULE),
  pathPattern: safeRegex,
  category: DeclarativeCategorySchema,
  subtype: z.string().max(60).optional(),
  canonicalUrlTemplate: z.string().max(500).regex(/^https?:\/\//, 'Canonical URL template must start with HTTP(S)').optional(),
  badge: DeclarativeRuleBadgeSchema.optional(),
  externalId: ExternalIdConfigSchema,
  extract: z.object({
    title: steps.min(1),
    originalTitle: steps.optional(),
    localizedTitles: steps.optional(),
    cover: steps.optional(),
    creator: steps.optional(),
    releaseYear: steps.optional(),
    subtype: steps.optional(),
  }),
});
export type DeclarativeSiteRule = z.infer<typeof DeclarativeSiteRuleSchema>;

export const RulePackSchema = z.object({
  protocol: z.literal(DECLARATIVE_RULE_PACK_PROTOCOL),
  id: ruleId,
  name: nonempty.max(120),
  description: z.string().max(2000).optional(),
  version: nonempty.max(100),
  author: nonempty.max(120).optional(),
  updatedAt: nonempty.max(100).optional(),
  rules: z.array(DeclarativeSiteRuleSchema).min(1).max(MAX_RULES_PER_PACK).refine(
    rules => new Set(rules.map(rule => rule.id)).size === rules.length,
    'Rule IDs must be unique within the rule pack',
  ),
});
export type RulePack = z.infer<typeof RulePackSchema>;
type RulePackValidation = { ok: true; pack: RulePack } | { ok: false; errors: string[] };

const oversized = (): RulePackValidation => ({ ok: false, errors: ['规则包大小不能超过 512 KB'] });
const invalidJson = (): RulePackValidation => ({ ok: false, errors: ['规则包 JSON 格式无效'] });
const exceedsByteLimit = (raw: string) => raw.length > MAX_RULE_PACK_BYTES || new TextEncoder().encode(raw).byteLength > MAX_RULE_PACK_BYTES;

function parsePack(input: unknown): RulePackValidation {
  const result = RulePackSchema.safeParse(input);
  if (result.success) return { ok: true, pack: result.data };
  return { ok: false, errors: result.error.issues.map(issue => {
    // Zod literal/enum errors include the received value; don't repeat untrusted input.
    const message = issue.code === 'invalid_literal' ? `Expected protocol ${DECLARATIVE_RULE_PACK_PROTOCOL}`
      : issue.code === 'invalid_enum_value' ? 'Unsupported value' : issue.message;
    return `${issue.path.join('.') || 'rule pack'}: ${message}`;
  }) };
}

export function validateRulePack(input: unknown): RulePackValidation {
  try {
    const raw = JSON.stringify(input);
    if (raw === undefined) return invalidJson();
    return exceedsByteLimit(raw) ? oversized() : parsePack(JSON.parse(raw));
  } catch (error) {
    void error;
    return invalidJson();
  }
}

export function validateRulePackJson(rawJson: string): RulePackValidation {
  if (typeof rawJson !== 'string') return invalidJson();
  if (exceedsByteLimit(rawJson)) return oversized();
  try {
    return parsePack(JSON.parse(rawJson));
  } catch (error) {
    void error;
    return invalidJson();
  }
}
