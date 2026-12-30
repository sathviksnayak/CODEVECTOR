import test from "node:test";
import assert from "node:assert/strict";
import { DelayedError, UnrecoverableError } from "bullmq";
import { JudgeBusyError, JudgeTransientError, type JudgeProblemData } from "./judge";
import { processSubmissionJob, type ProcessorJobLike } from "./processor";

const SAMPLE_PROBLEM: JudgeProblemData = {
  id: 1,
  timeLimit: 1000,
  memoryLimit: 256,
  memoryLimitBytes: null,
  testCases: [{ input: "1\n", output: "1\n", isHidden: false }],
};

function makeJob(overrides: Partial<ProcessorJobLike> = {}): {
  job: ProcessorJobLike;
  delayedCalls: Array<{ timestamp: number; token?: string }>;
} {
  const delayedCalls: Array<{ timestamp: number; token?: string }> = [];
  const job: ProcessorJobLike = {
    data: { submissionId: 10 },
    attemptsMade: 0,
    opts: { attempts: 5 },
    moveToDelayed: async (timestamp, token) => {
      delayedCalls.push({ timestamp, token });
    },
    ...overrides,
  };
  return { job, delayedCalls };
}

test("429 JudgeBusyError resets to PENDING, calls moveToDelayed, throws DelayedError without consuming attempt", async () => {
  const events: string[] = [];
  // Even on the final attempt index (4 of 5), 429 must delay instead of failing.
  const { job, delayedCalls } = makeJob({ attemptsMade: 4, opts: { attempts: 5 } });

  await assert.rejects(
    () =>
      processSubmissionJob(job, "lock-token-123", {
        now: () => 1_000_000,
        loadSubmission: async () => ({
          id: 10,
          code: "int main(){}",
          verdict: "PENDING",
          problem: SAMPLE_PROBLEM,
        }),
        markJudging: async () => {
          events.push("judging");
          return 1;
        },
        markPending: async () => {
          events.push("pending");
        },
        markComplete: async () => {
          events.push("complete");
        },
        markSystemFailure: async () => {
          events.push("system-failure");
        },
        judge: async () => {
          throw new JudgeBusyError("Judge is busy", 2_500);
        },
      }),
    (error) => error instanceof DelayedError
  );

  assert.deepEqual(events, ["judging", "pending"]);
  assert.deepEqual(delayedCalls, [
    { timestamp: 1_002_500, token: "lock-token-123" },
  ]);
});

test("transient judge error resets to PENDING and rethrows when retries remain", async () => {
  const events: string[] = [];
  const { job, delayedCalls } = makeJob({ attemptsMade: 1, opts: { attempts: 5 } });

  await assert.rejects(
    () =>
      processSubmissionJob(job, "tok", {
        loadSubmission: async () => ({
          id: 10,
          code: "int main(){}",
          verdict: "PENDING",
          problem: SAMPLE_PROBLEM,
        }),
        markJudging: async () => {
          events.push("judging");
          return 1;
        },
        markPending: async () => {
          events.push("pending");
        },
        markComplete: async () => {
          events.push("complete");
        },
        markSystemFailure: async () => {
          events.push("system-failure");
        },
        judge: async () => {
          throw new JudgeTransientError("HTTP 503");
        },
      }),
    (error) => error instanceof JudgeTransientError
  );

  assert.deepEqual(events, ["judging", "pending"]);
  assert.equal(delayedCalls.length, 0);
});

test("exhausted retries mark submission as terminal system failure", async () => {
  const events: string[] = [];
  let failureMessage = "";
  const { job } = makeJob({ attemptsMade: 4, opts: { attempts: 5 } });

  await assert.rejects(
    () =>
      processSubmissionJob(job, "tok", {
        loadSubmission: async () => ({
          id: 10,
          code: "int main(){}",
          verdict: "PENDING",
          problem: SAMPLE_PROBLEM,
        }),
        markJudging: async () => {
          events.push("judging");
          return 1;
        },
        markPending: async () => {
          events.push("pending");
        },
        markComplete: async () => {
          events.push("complete");
        },
        markSystemFailure: async (_id, msg) => {
          events.push("system-failure");
          failureMessage = msg;
        },
        judge: async () => {
          throw new JudgeTransientError("Judge unreachable");
        },
      }),
    (error) => error instanceof JudgeTransientError
  );

  assert.deepEqual(events, ["judging", "system-failure"]);
  assert.match(failureMessage, /Judge unreachable/);
});

test("UnrecoverableError marks submission failed immediately on first attempt", async () => {
  const events: string[] = [];
  const { job } = makeJob({ attemptsMade: 0, opts: { attempts: 5 } });

  await assert.rejects(
    () =>
      processSubmissionJob(job, "tok", {
        loadSubmission: async () => ({
          id: 10,
          code: "int main(){}",
          verdict: "PENDING",
          problem: SAMPLE_PROBLEM,
        }),
        markJudging: async () => {
          events.push("judging");
          return 1;
        },
        markPending: async () => {
          events.push("pending");
        },
        markComplete: async () => {
          events.push("complete");
        },
        markSystemFailure: async () => {
          events.push("system-failure");
        },
        judge: async () => {
          throw new UnrecoverableError("Bad judge request");
        },
      }),
    (error) => error instanceof UnrecoverableError
  );

  assert.deepEqual(events, ["judging", "system-failure"]);
});

test("already-final submission is skipped without invoking judge", async () => {
  let judgeCalled = false;
  const { job } = makeJob();

  const result = await processSubmissionJob(job, "tok", {
    loadSubmission: async () => ({
      id: 10,
      code: "int main(){}",
      verdict: "AC",
      problem: SAMPLE_PROBLEM,
    }),
    markJudging: async () => 1,
    markPending: async () => {},
    markComplete: async () => {},
    markSystemFailure: async () => {},
    judge: async () => {
      judgeCalled = true;
      throw new Error("should not run");
    },
  });

  assert.deepEqual(result, { status: "skipped" });
  assert.equal(judgeCalled, false);
});

test("successful judge saves final verdict and returns completed", async () => {
  let savedVerdict = "";
  const { job } = makeJob();

  const result = await processSubmissionJob(job, "tok", {
    loadSubmission: async () => ({
      id: 10,
      code: "int main(){}",
      verdict: "PENDING",
      problem: SAMPLE_PROBLEM,
    }),
    markJudging: async () => 1,
    markPending: async () => {},
    markComplete: async (_id, outcome) => {
      savedVerdict = outcome.verdict;
    },
    markSystemFailure: async () => {},
    judge: async () => ({
      verdict: "AC",
      executionTime: 15,
      memoryUsed: 3200,
      compileError: null,
      results: [{ verdict: "AC", input: "1\n", expectedOutput: "1\n", actualOutput: "1\n" }],
    }),
  });

  assert.deepEqual(result, { status: "completed", verdict: "AC" });
  assert.equal(savedVerdict, "AC");
});
