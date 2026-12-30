import { UnrecoverableError } from "bullmq";
import { createJudgeMemoryLimitPayload } from "@/lib/judge-memory-limit";
import { redactHiddenTestResults, type JudgeTestResult } from "@/lib/problem-review";
import type { Verdict } from "@/generated/prisma/client";
import { JUDGE_BUSY_RETRY_DELAY_MS } from "./constants";

export const JUDGE_COMPILE_BUFFER_MS = 20_000;
export const JUDGE_PER_TEST_OVERHEAD_MS = 5_000;
export const JUDGE_RESPONSE_MARGIN_MS = 10_000;
const DEFAULT_TIME_LIMIT_MS = 1_000;
const MAX_RETRY_AFTER_MS = 30_000;

export class JudgeBusyError extends Error {
  readonly retryAfterMs: number;

  constructor(message = "Judge is busy", retryAfterMs = JUDGE_BUSY_RETRY_DELAY_MS) {
    super(message);
    this.name = "JudgeBusyError";
    this.retryAfterMs = retryAfterMs;
  }
}

export class JudgeTransientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JudgeTransientError";
  }
}

export interface JudgeProblemData {
  id: number;
  timeLimit: number;
  memoryLimit: number;
  memoryLimitBytes: bigint | null;
  testCases: Array<{
    input: string;
    output: string;
    isHidden: boolean;
  }>;
}

export interface JudgeSubmissionOutcome {
  verdict: Exclude<Verdict, "PENDING" | "JUDGING">;
  executionTime: number | null;
  memoryUsed: number | null;
  compileError: string | null;
  results: JudgeTestResult[];
}

export function computeJudgeRequestTimeoutMs(
  testCount: number,
  timeLimitMs: number
): number {
  const safeTestCount = Math.max(1, Math.floor(testCount));
  const safeTimeLimitMs =
    Number.isFinite(timeLimitMs) && timeLimitMs > 0
      ? timeLimitMs
      : DEFAULT_TIME_LIMIT_MS;

  return (
    JUDGE_COMPILE_BUFFER_MS +
    safeTestCount * (safeTimeLimitMs + JUDGE_PER_TEST_OVERHEAD_MS) +
    JUDGE_RESPONSE_MARGIN_MS
  );
}

function parseRetryAfterMs(headerValue: string | null): number {
  if (!headerValue) {
    return JUDGE_BUSY_RETRY_DELAY_MS;
  }

  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(Math.ceil(seconds * 1000), MAX_RETRY_AFTER_MS);
  }

  return JUDGE_BUSY_RETRY_DELAY_MS;
}

export function determineFinalVerdict(result: {
  compileError?: string | null;
  allPassed?: boolean;
  results?: readonly JudgeTestResult[];
}): Exclude<Verdict, "PENDING" | "JUDGING"> {
  if (result.compileError) {
    return "CE";
  }

  if (result.allPassed) {
    return "AC";
  }

  const firstFailure = result.results?.find((r) => r.verdict !== "AC")?.verdict;

  switch (firstFailure) {
    case "WA":
    case "TLE":
    case "MLE":
    case "RE":
    case "CE":
      return firstFailure;
    default:
      return "WA";
  }
}

export async function callJudgeForSubmission(
  input: {
    code: string;
    problem: JudgeProblemData;
  },
  deps: {
    fetchFn?: typeof fetch;
    judgeUrl?: string;
    judgeSecret?: string;
  } = {}
): Promise<JudgeSubmissionOutcome> {
  const fetchFn = deps.fetchFn ?? fetch;
  const judgeUrl = deps.judgeUrl ?? process.env.JUDGE_SERVER_URL ?? "http://localhost:4000";
  const judgeSecret = deps.judgeSecret ?? process.env.JUDGE_SERVER_SECRET;

  if (!judgeSecret) {
    throw new JudgeTransientError("Judge server secret is not configured");
  }

  if (input.problem.testCases.length === 0) {
    throw new UnrecoverableError("Problem has no test cases configured");
  }

  const memoryLimitPayload = createJudgeMemoryLimitPayload(
    input.problem.memoryLimit,
    input.problem.memoryLimitBytes
  );
  if (!memoryLimitPayload.ok) {
    throw new UnrecoverableError(
      `Problem ${input.problem.id} has an invalid configured memory limit`
    );
  }

  const timeoutMs = computeJudgeRequestTimeoutMs(
    input.problem.testCases.length,
    input.problem.timeLimit
  );

  const formattedTestCases = input.problem.testCases.map((tc) => ({
    input: tc.input,
    expectedOutput: tc.output,
  }));

  let response: Response;
  try {
    response = await fetchFn(`${judgeUrl}/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-judge-secret": judgeSecret,
      },
      body: JSON.stringify({
        code: input.code,
        testCases: formattedTestCases,
        timeLimit: input.problem.timeLimit,
        ...memoryLimitPayload.payload,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reach judge server";
    throw new JudgeTransientError(`Judge server request failed: ${message}`);
  }

  if (response.status === 429) {
    throw new JudgeBusyError(
      "Judge is busy",
      parseRetryAfterMs(response.headers.get("retry-after"))
    );
  }

  if (response.status >= 500) {
    throw new JudgeTransientError(`Judge server returned HTTP ${response.status}`);
  }

  if (!response.ok) {
    throw new UnrecoverableError(`Judge server rejected request (HTTP ${response.status})`);
  }

  let rawResult: {
    compileError?: string | null;
    allPassed?: boolean;
    results?: JudgeTestResult[];
    executionTime?: number | null;
    memoryUsed?: number | null;
  };

  try {
    rawResult = await response.json();
  } catch {
    throw new JudgeTransientError("Judge server returned invalid JSON");
  }

  const redactedResults = redactHiddenTestResults(
    Array.isArray(rawResult.results) ? rawResult.results : [],
    input.problem.testCases.map((tc) => tc.isHidden)
  );

  return {
    verdict: determineFinalVerdict({
      compileError: rawResult.compileError,
      allPassed: rawResult.allPassed,
      results: redactedResults,
    }),
    executionTime:
      typeof rawResult.executionTime === "number"
        ? Math.round(rawResult.executionTime)
        : null,
    memoryUsed:
      typeof rawResult.memoryUsed === "number"
        ? Math.round(rawResult.memoryUsed)
        : null,
    compileError:
      typeof rawResult.compileError === "string"
        ? rawResult.compileError
        : null,
    results: redactedResults,
  };
}
