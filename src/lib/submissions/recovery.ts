import {
  STALE_SUBMISSION_AGE_MS,
  isLiveJobState,
  submissionJobId,
} from "./constants";

export interface StaleSubmissionCandidate {
  id: number;
  verdict: "PENDING" | "JUDGING";
}

export interface RecoveryQueueJob {
  getState: () => Promise<string | null | undefined>;
  remove: () => Promise<unknown>;
}

export interface RecoveryDependencies {
  findStaleSubmissions: (cutoff: Date) => Promise<StaleSubmissionCandidate[]>;
  getJob: (jobId: string) => Promise<RecoveryQueueJob | null | undefined>;
  resetToPending: (submissionId: number) => Promise<void>;
  enqueue: (submissionId: number) => Promise<unknown>;
  now?: () => number;
  staleAgeMs?: number;
  logger?: Pick<Console, "info" | "warn" | "error">;
}

export interface RecoverySummary {
  scanned: number;
  skippedLive: number;
  reEnqueued: number;
  errors: number;
}

/**
 * Finds PENDING or JUDGING submissions older than `staleAgeMs` that have no
 * live BullMQ job, removes any stale non-live job with the same ID, resets
 * JUDGING rows back to PENDING, and re-enqueues them.
 */
export async function recoverStaleSubmissions(
  deps: RecoveryDependencies
): Promise<RecoverySummary> {
  const now = deps.now ? deps.now() : Date.now();
  const staleAgeMs = deps.staleAgeMs ?? STALE_SUBMISSION_AGE_MS;
  const cutoff = new Date(now - staleAgeMs);
  const logger = deps.logger ?? console;

  const candidates = await deps.findStaleSubmissions(cutoff);

  const summary: RecoverySummary = {
    scanned: candidates.length,
    skippedLive: 0,
    reEnqueued: 0,
    errors: 0,
  };

  for (const candidate of candidates) {
    try {
      const jobId = submissionJobId(candidate.id);
      const existingJob = await deps.getJob(jobId);

      if (existingJob) {
        const state = await existingJob.getState();
        if (isLiveJobState(state)) {
          summary.skippedLive += 1;
          continue;
        }

        // Non-live job (completed/failed/unknown) with the same jobId would
        // cause BullMQ to deduplicate and skip queue.add(). Remove it first.
        await existingJob.remove();
      }

      if (candidate.verdict === "JUDGING") {
        await deps.resetToPending(candidate.id);
      }

      await deps.enqueue(candidate.id);
      summary.reEnqueued += 1;
      logger.info(
        `Recovered stale ${candidate.verdict} submission #${candidate.id}`
      );
    } catch (error) {
      summary.errors += 1;
      logger.error(
        `Failed to recover stale submission #${candidate.id}:`,
        error
      );
    }
  }

  return summary;
}
