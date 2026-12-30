import test from "node:test";
import assert from "node:assert/strict";
import {
  createQueueRedisOptions,
  createWorkerRedisOptions,
  enqueueSubmissionJob,
  SUBMISSION_QUEUE_DEFAULT_JOB_OPTIONS,
} from "./queue";
import {
  SUBMISSION_JOB_ATTEMPTS,
  SUBMISSION_JOB_BACKOFF_DELAY_MS,
  submissionJobId,
} from "./constants";

test("worker Redis options use maxRetriesPerRequest: null", () => {
  const options = createWorkerRedisOptions();
  assert.equal(options.maxRetriesPerRequest, null);
});

test("API queue Redis options fail fast with finite retries and offline queue disabled", () => {
  const options = createQueueRedisOptions();

  const maxRetries = options.maxRetriesPerRequest;
  assert.equal(typeof maxRetries, "number");
  assert.ok(
    typeof maxRetries === "number" &&
      Number.isFinite(maxRetries) &&
      maxRetries >= 0
  );
  assert.equal(options.enableOfflineQueue, false);
  assert.equal(typeof options.connectTimeout, "number");
  assert.ok((options.connectTimeout ?? 0) > 0 && (options.connectTimeout ?? 0) <= 5_000);

  assert.equal(typeof options.retryStrategy, "function");
  const retryStrategy = options.retryStrategy!;
  let stopped = false;
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const delay = retryStrategy(attempt);
    if (delay === null) {
      stopped = true;
      break;
    }
  }
  assert.equal(stopped, true, "queue retryStrategy must eventually return null");
});

test("default job options use 5 attempts and exponential backoff starting at 2000ms", () => {
  assert.equal(SUBMISSION_QUEUE_DEFAULT_JOB_OPTIONS.attempts, 5);
  assert.equal(SUBMISSION_JOB_ATTEMPTS, 5);
  assert.deepEqual(SUBMISSION_QUEUE_DEFAULT_JOB_OPTIONS.backoff, {
    type: "exponential",
    delay: 2_000,
  });
  assert.equal(SUBMISSION_JOB_BACKOFF_DELAY_MS, 2_000);
});

test("enqueueSubmissionJob uses deterministic jobId and default retry policy", async () => {
  let captured: { name: string; data: unknown; opts: unknown } | null = null;
  const fakeQueue = {
    add: async (name: string, data: unknown, opts?: unknown) => {
      captured = { name, data, opts };
      return { id: submissionJobId(42) } as never;
    },
  };

  await enqueueSubmissionJob(42, fakeQueue);

  assert.ok(captured);
  const call = captured as {
    name: string;
    data: { submissionId: number };
    opts: { jobId: string; attempts: number; backoff: { type: string; delay: number } };
  };
  assert.equal(call.name, "judge-submission");
  assert.deepEqual(call.data, { submissionId: 42 });
  assert.equal(call.opts.jobId, "submission-42");
  assert.equal(call.opts.attempts, 5);
  assert.deepEqual(call.opts.backoff, { type: "exponential", delay: 2_000 });
});
