import test from "node:test";
import assert from "node:assert/strict";
import { UnrecoverableError } from "bullmq";
import { isFinalVerdict, resolveWorkerConcurrency } from "./constants";
import {
  callJudgeForSubmission,
  computeJudgeRequestTimeoutMs,
  JUDGE_COMPILE_BUFFER_MS,
  JUDGE_PER_TEST_OVERHEAD_MS,
  JUDGE_RESPONSE_MARGIN_MS,
  JudgeBusyError,
  JudgeTransientError,
  type JudgeProblemData,
} from "./judge";

const PROBLEM: JudgeProblemData = {
  id: 7,
  timeLimit: 2000,
  memoryLimit: 256,
  memoryLimitBytes: null,
  testCases: [
    { input: "sample-in", output: "sample-out", isHidden: false },
    { input: "secret-in", output: "secret-out", isHidden: true },
  ],
};

test("resolveWorkerConcurrency never exceeds judge limit of 2", () => {
  assert.equal(resolveWorkerConcurrency(undefined), 2);
  assert.equal(resolveWorkerConcurrency(""), 2);
  assert.equal(resolveWorkerConcurrency("1"), 1);
  assert.equal(resolveWorkerConcurrency("2"), 2);
  assert.equal(resolveWorkerConcurrency("5"), 2);
  assert.equal(resolveWorkerConcurrency("0"), 1);
  assert.equal(resolveWorkerConcurrency("-3"), 1);
  assert.equal(resolveWorkerConcurrency("abc"), 2);
});

test("isFinalVerdict treats only PENDING and JUDGING as non-terminal", () => {
  assert.equal(isFinalVerdict("PENDING"), false);
  assert.equal(isFinalVerdict("JUDGING"), false);
  assert.equal(isFinalVerdict("AC"), true);
  assert.equal(isFinalVerdict("WA"), true);
  assert.equal(isFinalVerdict("CE"), true);
  assert.equal(isFinalVerdict(null), true);
  assert.equal(isFinalVerdict(undefined), true);
});

test("computeJudgeRequestTimeoutMs scales with test count, time limit, and buffers", () => {
  const timeout = computeJudgeRequestTimeoutMs(20, 2000);
  assert.equal(
    timeout,
    JUDGE_COMPILE_BUFFER_MS +
      20 * (2000 + JUDGE_PER_TEST_OVERHEAD_MS) +
      JUDGE_RESPONSE_MARGIN_MS
  );
  assert.ok(computeJudgeRequestTimeoutMs(50, 3000) > computeJudgeRequestTimeoutMs(5, 1000));
});

test("callJudgeForSubmission redacts hidden tests", async () => {
  const outcome = await callJudgeForSubmission(
    { code: "int main(){}", problem: PROBLEM },
    {
      judgeUrl: "http://judge.local",
      judgeSecret: "secret",
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            allPassed: false,
            executionTime: 42.4,
            memoryUsed: 4096.2,
            results: [
              {
                verdict: "AC",
                input: "sample-in",
                expectedOutput: "sample-out",
                actualOutput: "sample-out",
                stderr: "",
              },
              {
                verdict: "WA",
                input: "secret-in",
                expectedOutput: "secret-out",
                actualOutput: "wrong",
                stderr: "debug",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        ),
    }
  );

  assert.equal(outcome.verdict, "WA");
  assert.equal(outcome.executionTime, 42);
  assert.equal(outcome.memoryUsed, 4096);
  assert.equal(outcome.results[0].input, "sample-in");
  assert.equal(outcome.results[1].input, "");
  assert.equal(outcome.results[1].expectedOutput, "");
  assert.equal(outcome.results[1].actualOutput, "");
  assert.equal(outcome.results[1].stderr, "");
});

test("callJudgeForSubmission classifies 429, 5xx, and 4xx appropriately", async () => {
  await assert.rejects(
    () =>
      callJudgeForSubmission(
        { code: "int main(){}", problem: PROBLEM },
        {
          judgeUrl: "http://judge.local",
          judgeSecret: "secret",
          fetchFn: async () =>
            new Response(JSON.stringify({ error: "busy" }), {
              status: 429,
              headers: { "retry-after": "3" },
            }),
        }
      ),
    (err) => err instanceof JudgeBusyError && err.retryAfterMs === 3_000
  );

  await assert.rejects(
    () =>
      callJudgeForSubmission(
        { code: "int main(){}", problem: PROBLEM },
        {
          judgeUrl: "http://judge.local",
          judgeSecret: "secret",
          fetchFn: async () => new Response("boom", { status: 503 }),
        }
      ),
    (err) => err instanceof JudgeTransientError
  );

  await assert.rejects(
    () =>
      callJudgeForSubmission(
        { code: "int main(){}", problem: PROBLEM },
        {
          judgeUrl: "http://judge.local",
          judgeSecret: "secret",
          fetchFn: async () => new Response("bad", { status: 400 }),
        }
      ),
    (err) => err instanceof UnrecoverableError
  );
});
