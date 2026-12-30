import { UnrecoverableError, Worker, type Job } from "bullmq";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import {
  STALE_RECOVERY_INTERVAL_MS,
  SUBMISSION_QUEUE_NAME,
  resolveWorkerConcurrency,
} from "@/lib/submissions/constants";
import { callJudgeForSubmission } from "@/lib/submissions/judge";
import {
  processSubmissionJob,
  shouldMarkFailedFromListener,
} from "@/lib/submissions/processor";
import {
  createWorkerRedisConnection,
  enqueueSubmissionJob,
  getSubmissionQueue,
  type SubmissionJobData,
} from "@/lib/submissions/queue";
import { recoverStaleSubmissions } from "@/lib/submissions/recovery";

const concurrency = resolveWorkerConcurrency();
const workerConnection = createWorkerRedisConnection();
let activeRecoveryQueue: ReturnType<typeof getSubmissionQueue> | null = null;

async function loadSubmission(submissionId: number) {
  return prisma.submission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      code: true,
      verdict: true,
      problem: {
        select: {
          id: true,
          timeLimit: true,
          memoryLimit: true,
          memoryLimitBytes: true,
          testCases: {
            orderBy: [{ ordinal: "asc" }, { createdAt: "asc" }],
            select: {
              input: true,
              output: true,
              isHidden: true,
            },
          },
        },
      },
    },
  });
}

async function markJudging(submissionId: number): Promise<number> {
  const result = await prisma.submission.updateMany({
    where: {
      id: submissionId,
      verdict: { in: ["PENDING", "JUDGING"] },
    },
    data: {
      verdict: "JUDGING",
      errorMessage: null,
    },
  });

  return result.count;
}

async function markPending(submissionId: number): Promise<void> {
  await prisma.submission.updateMany({
    where: {
      id: submissionId,
      verdict: { in: ["PENDING", "JUDGING"] },
    },
    data: {
      verdict: "PENDING",
    },
  });
}

async function markSystemFailure(
  submissionId: number,
  errorMessage: string
): Promise<void> {
  await prisma.submission.updateMany({
    where: {
      id: submissionId,
      verdict: { in: ["PENDING", "JUDGING"] },
    },
    data: {
      verdict: null,
      compileError: null,
      testResults: Prisma.DbNull,
      errorMessage: errorMessage.slice(0, 300),
    },
  });
}

const worker = new Worker<SubmissionJobData>(
  SUBMISSION_QUEUE_NAME,
  async (job: Job<SubmissionJobData>, token?: string) => {
    return processSubmissionJob(job, token, {
      loadSubmission,
      markJudging,
      markPending,
      markComplete: async (submissionId, outcome) => {
        await prisma.submission.update({
          where: { id: submissionId },
          data: {
            verdict: outcome.verdict,
            executionTime: outcome.executionTime,
            memoryUsed: outcome.memoryUsed,
            compileError: outcome.compileError,
            testResults: outcome.results as Prisma.InputJsonValue,
            errorMessage: null,
          },
        });
      },
      markSystemFailure,
      judge: callJudgeForSubmission,
    });
  },
  {
    connection: workerConnection,
    concurrency,
    lockDuration: 60_000,
    maxStalledCount: 2,
  }
);

worker.on("failed", async (job, error) => {
  if (!job) {
    console.error("Submission worker job failed without job metadata:", error);
    return;
  }

  const maxAttempts = job.opts.attempts ?? 1;
  const isTerminal =
    error instanceof UnrecoverableError || job.attemptsMade >= maxAttempts;

  console.error(
    `Submission job ${job.id} (submission #${job.data.submissionId}) failed ` +
      `[attempt ${job.attemptsMade}/${maxAttempts}, terminal=${isTerminal}]: ${error.message}`
  );

  if (!isTerminal) {
    return;
  }

  try {
    const current = await prisma.submission.findUnique({
      where: { id: job.data.submissionId },
      select: { verdict: true },
    });

    if (shouldMarkFailedFromListener(current?.verdict)) {
      await markSystemFailure(
        job.data.submissionId,
        `Judging failed: ${error.message}`.slice(0, 300)
      );
    }
  } catch (dbError) {
    console.error(
      `Failed to update terminal status for submission #${job.data.submissionId}:`,
      dbError
    );
  }
});

worker.on("error", (error) => {
  console.error("Submission worker error:", error);
});

let isRecovering = false;

async function runRecoverySweep() {
  if (isRecovering) {
    return;
  }

  isRecovering = true;
  try {
    const recoveryQueue = getSubmissionQueue();
    activeRecoveryQueue = recoveryQueue;

    const summary = await recoverStaleSubmissions({
      findStaleSubmissions: async (cutoff) => {
        const rows = await prisma.submission.findMany({
          where: {
            verdict: { in: ["PENDING", "JUDGING"] },
            submittedAt: { lt: cutoff },
          },
          select: {
            id: true,
            verdict: true,
          },
          orderBy: { submittedAt: "asc" },
          take: 100,
        });

        return rows.filter(
          (row): row is { id: number; verdict: "PENDING" | "JUDGING" } =>
            row.verdict === "PENDING" || row.verdict === "JUDGING"
        );
      },
      getJob: (jobId) => recoveryQueue.getJob(jobId),
      resetToPending: markPending,
      enqueue: (submissionId) => enqueueSubmissionJob(submissionId, recoveryQueue),
    });

    if (summary.reEnqueued > 0 || summary.errors > 0) {
      console.info(
        `Stale submission recovery: scanned=${summary.scanned}, ` +
          `skippedLive=${summary.skippedLive}, reEnqueued=${summary.reEnqueued}, errors=${summary.errors}`
      );
    }
  } catch (error) {
    console.error("Stale submission recovery sweep failed:", error);
  } finally {
    isRecovering = false;
  }
}

console.info(
  `Submission worker started (queue=${SUBMISSION_QUEUE_NAME}, concurrency=${concurrency})`
);

void runRecoverySweep();
const recoveryTimer = setInterval(() => {
  void runRecoverySweep();
}, STALE_RECOVERY_INTERVAL_MS);

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  console.info(`Received ${signal}, shutting down submission worker...`);
  clearInterval(recoveryTimer);

  try {
    await worker.close();
  } catch (error) {
    console.error("Error closing worker:", error);
  }

  try {
    await activeRecoveryQueue?.close();
  } catch (error) {
    console.error("Error closing recovery queue:", error);
  }

  try {
    await workerConnection.quit();
  } catch {
    workerConnection.disconnect();
  }

  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
