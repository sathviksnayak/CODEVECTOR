export const SUBMISSION_QUEUE_NAME = "submission-judging";

export const DEFAULT_REDIS_URL = "redis://127.0.0.1:6379";

/**
 * Matches judge-server's MAX_CONCURRENT_JOBS (2).
 * Worker concurrency must never exceed this limit.
 */
export const MAX_JUDGE_CONCURRENCY = 2;

export const SUBMISSION_JOB_ATTEMPTS = 5;
export const SUBMISSION_JOB_BACKOFF_DELAY_MS = 2_000;
export const JUDGE_BUSY_RETRY_DELAY_MS = 2_000;

export const STALE_SUBMISSION_AGE_MS = 3 * 60 * 1000; // 3 minutes
export const STALE_RECOVERY_INTERVAL_MS = 60 * 1000; // 1 minute

export const NON_TERMINAL_VERDICTS = new Set(["PENDING", "JUDGING"]);

export const LIVE_JOB_STATES = new Set([
  "waiting",
  "active",
  "delayed",
  "prioritized",
  "waiting-children",
]);

export function isFinalVerdict(verdict: string | null | undefined): boolean {
  if (verdict === null || verdict === undefined) {
    return true;
  }

  return !NON_TERMINAL_VERDICTS.has(verdict);
}

export function isLiveJobState(state: string | null | undefined): boolean {
  return state != null && LIVE_JOB_STATES.has(state);
}

export function resolveWorkerConcurrency(
  rawValue = process.env.SUBMISSION_WORKER_CONCURRENCY
): number {
  if (rawValue === undefined || rawValue.trim() === "") {
    return MAX_JUDGE_CONCURRENCY;
  }

  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) {
    return MAX_JUDGE_CONCURRENCY;
  }

  const floored = Math.floor(parsed);
  if (floored < 1) {
    return 1;
  }

  return Math.min(floored, MAX_JUDGE_CONCURRENCY);
}

export function submissionJobId(submissionId: number): string {
  return `submission-${submissionId}`;
}
