export const DEFAULT_UNLOCK_LINUXDO_TL = 1;
export const DEFAULT_UNLOCK_GITHUB_DAYS = 180;
export const DEFAULT_UNLOCK_ACTIVE_DAYS = 3;

export interface PublishUnlockThresholds {
  linuxdoMinTrustLevel: number;
  githubMinAgeDays: number;
  activeDaysRequired: number;
}

function readEnvValue(
  env: Record<string, string | undefined> | undefined,
  key: string,
): string | undefined {
  if (env) return env[key];
  if (typeof process !== 'undefined' && process && process.env) return process.env[key];
  return undefined;
}

function parseIntEnv(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (raw === undefined || raw === null) return fallback;
  const trimmed = String(raw).trim();
  if (!/^\d+$/.test(trimmed)) return fallback;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

export function getPublishUnlockThresholds(
  env?: Record<string, string | undefined>,
): PublishUnlockThresholds {
  return {
    linuxdoMinTrustLevel: parseIntEnv(
      readEnvValue(env, 'TOUCHED_UNLOCK_LINUXDO_TL'),
      DEFAULT_UNLOCK_LINUXDO_TL,
      0,
      10,
    ),
    githubMinAgeDays: parseIntEnv(
      readEnvValue(env, 'TOUCHED_UNLOCK_GITHUB_DAYS'),
      DEFAULT_UNLOCK_GITHUB_DAYS,
      0,
      36500,
    ),
    activeDaysRequired: parseIntEnv(
      readEnvValue(env, 'TOUCHED_UNLOCK_ACTIVE_DAYS'),
      DEFAULT_UNLOCK_ACTIVE_DAYS,
      1,
      3650,
    ),
  };
}

export function isLinuxDoTrustLevelEligible(
  trustLevel: number,
  env?: Record<string, string | undefined>,
): boolean {
  const { linuxdoMinTrustLevel } = getPublishUnlockThresholds(env);
  return Number.isFinite(trustLevel) && Math.floor(trustLevel) >= linuxdoMinTrustLevel;
}

export function isProviderAccountAgeEligible(
  createdMs: number,
  nowMs = Date.now(),
  env?: Record<string, string | undefined>,
): boolean {
  const { githubMinAgeDays } = getPublishUnlockThresholds(env);
  return Number.isFinite(createdMs) && createdMs <= nowMs - githubMinAgeDays * 86400000;
}

export function isActiveCheckinDaysEligible(
  checkinDaysCount: number,
  env?: Record<string, string | undefined>,
): boolean {
  const { activeDaysRequired } = getPublishUnlockThresholds(env);
  return Number.isFinite(checkinDaysCount) && checkinDaysCount >= activeDaysRequired;
}
