import { DelayedError, UnrecoverableError } from "bullmq";
import { isFinalVerdict, NON_TERMINAL_VERDICTS } from "./constants";
import {
  JudgeBusyError,
  type JudgeProblemData,
  type JudgeSubmissionOutcome,
} from "./judge";

export interface ProcessorJobLike {
  data: { submissionId: number };
  attemptsMade: number;
  opts: { attempts?: number };
  moveToDelayed: (timestamp: number, token?: string) => Promise<void>;
}

export interface SubmissionForJudging {
  id: number;
  code: string;
  verdict: string | null;
  problem: JudgeProblemData | null;
}

export interface ProcessorDependencies {
  loadSubmission: (submissionId: number) => Promise<SubmissionForJudging | null>;
  markJudging: (submissionId: number) => Promise<number>;
  markPending: (submissionId: number) => Promise<void>;
  markComplete: (
    submissionId: number,
    outcome: JudgeSubmissionOutcome
  ) => Promise<void>;
  markSystemFailure: (submissionId: number, errorMessage: string) => Promise<void>;
  judge: (input: {
    code: string;
    problem: JudgeProblemData;
  }) => Promise<JudgeSubmissionOutcome>;
  now?: () => number;
  createDelayedError?: () => Error;
}

export type ProcessResult =
  | { status: "skipped" }
  | { status: "completed"; verdict: JudgeSubmissionOutcome["verdict"] }
  | { status: "delayed"; retryAfterMs: number };

function safeFailureMessage(error: unknown): string {
  if (error instanceof UnrecoverableError) {
    return error.message.slice(0, 300);
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return `Judging failed: ${error.message}`.slice(0, 300);
  }

  return "Judging failed due to an unexpected judge server error.";
}

export async function processSubmissionJob(
  job: ProcessorJobLike,
  token: string | undefined,
  deps: ProcessorDependencies
): Promise<ProcessResult> {
  const { submissionId } = job.data;
  const now = deps.now ? deps.now() : Date.now();
  const createDelayedError =
    deps.createDelayedError ?? (() => new DelayedError());

  const submission = await deps.loadSubmission(submissionId);
  if (!submission) {
    throw new UnrecoverableError(`Submission #${submissionId} not found`);
  }

  if (isFinalVerdict(submission.verdict)) {
    return { status: "skipped" };
  }

  if (!submission.problem) {
    const message = `Problem for submission #${submissionId} not found`;
    await deps.markSystemFailure(submissionId, message);
    throw new UnrecoverableError(message);
  }

  const transitioned = await deps.markJudging(submissionId);
  if (transitioned === 0) {
    return { status: "skipped" };
  }

  try {
    const outcome = await deps.judge({
      code: submission.code,
      problem: submission.problem,
    });

    await deps.markComplete(submissionId, outcome);
    return { status: "completed", verdict: outcome.verdict };
  } catch (error) {
    if (error instanceof JudgeBusyError) {
      // Judge slots are shared with /api/submissions/run, so 429 is expected.
      // Reset to PENDING and delay WITHOUT consuming a retry attempt.
      await deps.markPending(submissionId);
      await job.moveToDelayed(now + error.retryAfterMs, token);
      throw createDelayedError();
    }

    const maxAttempts = job.opts.attempts ?? 1;
    const isUnrecoverable = error instanceof UnrecoverableError;
    const hasRetriesRemaining = !isUnrecoverable && job.attemptsMade + 1 < maxAttempts;

    if (hasRetriesRemaining) {
      await deps.markPending(submissionId);
      throw error;
    }

    await deps.markSystemFailure(submissionId, safeFailureMessage(error));
    throw error;
  }
}

export function shouldMarkFailedFromListener(verdict: string | null | undefined): boolean {
  return verdict != null && NON_TERMINAL_VERDICTS.has(verdict);
}
