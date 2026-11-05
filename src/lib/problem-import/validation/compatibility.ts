import type { CodeVectorProblemDraft } from "@/types/problem-import";
import type {
  CompatibilitySection,
  ProblemValidationDiagnostic,
} from "./types";

export const JUDGE_LIMITS = Object.freeze({
  minimumTimeLimitMs: 100,
  maximumTimeLimitMs: 10_000,
  minimumMemoryMiB: 16,
  maximumMemoryMiB: 512,
  maximumTestCases: 100,
  maximumTestValueBytes: 64 * 1024,
  maximumRequestBytes: 1024 * 1024,
});

const BYTES_PER_MIB = 1024 * 1024;
const UTF8_ENCODER = new TextEncoder();
const SUPPORTED_LANGUAGES = new Set(["CPP", "CPP17", "C++", "C++17"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addUnsupported(
  diagnostics: ProblemValidationDiagnostic[],
  code: string,
  message: string,
  path?: (string | number)[],
  metadata?: ProblemValidationDiagnostic["metadata"]
) {
  diagnostics.push({
    code,
    severity: "ERROR",
    category: "COMPATIBILITY",
    message,
    path,
    metadata,
  });
}

export function validateJudgeCompatibility(
  input: unknown,
  options: { requiredLanguage?: string } = {}
): CompatibilitySection {
  const diagnostics: ProblemValidationDiagnostic[] = [];

  if (!isRecord(input)) {
    return { valid: false, compatible: false, diagnostics };
  }

  const judge = input.judge;
  if (isRecord(judge) && typeof judge.mode === "string" && judge.mode !== "STANDARD_IO") {
    addUnsupported(
      diagnostics,
      "unsupported-execution-mode",
      `${judge.mode} is not supported; the judge accepts standard input/output only`,
      ["judge", "mode"]
    );
  }

  if (options.requiredLanguage !== undefined) {
    const language = options.requiredLanguage.trim().toUpperCase();
    if (!SUPPORTED_LANGUAGES.has(language)) {
      addUnsupported(
        diagnostics,
        "unsupported-language",
        `The current judge supports C++ only; ${options.requiredLanguage} is not supported`,
        ["requiredLanguage"],
        { requiredLanguage: options.requiredLanguage }
      );
    }
  }

  const resourceLimits = isRecord(input.resourceLimits) ? input.resourceLimits : undefined;
  const timeLimitMs = resourceLimits?.timeLimitMs;
  if (typeof timeLimitMs === "number" && Number.isFinite(timeLimitMs) && timeLimitMs > 0) {
    if (
      timeLimitMs < JUDGE_LIMITS.minimumTimeLimitMs ||
      timeLimitMs > JUDGE_LIMITS.maximumTimeLimitMs
    ) {
      addUnsupported(
        diagnostics,
        "time-limit-out-of-range",
        `The judge supports time limits from ${JUDGE_LIMITS.minimumTimeLimitMs} to ${JUDGE_LIMITS.maximumTimeLimitMs} ms`,
        ["resourceLimits", "timeLimitMs"],
        { actual: timeLimitMs }
      );
    }
  }

  const memoryLimitBytes = resourceLimits?.memoryLimitBytes;
  if (
    typeof memoryLimitBytes === "number" &&
    Number.isFinite(memoryLimitBytes) &&
    memoryLimitBytes > 0
  ) {
    const memoryLimitMiB = memoryLimitBytes / BYTES_PER_MIB;
    if (
      memoryLimitBytes < JUDGE_LIMITS.minimumMemoryMiB * BYTES_PER_MIB ||
      memoryLimitBytes > JUDGE_LIMITS.maximumMemoryMiB * BYTES_PER_MIB
    ) {
      addUnsupported(
        diagnostics,
        "memory-limit-out-of-range",
        `The judge supports memory limits from ${JUDGE_LIMITS.minimumMemoryMiB} to ${JUDGE_LIMITS.maximumMemoryMiB} MiB`,
        ["resourceLimits", "memoryLimitBytes"],
        { actualBytes: memoryLimitBytes }
      );
    } else if (!Number.isInteger(memoryLimitBytes) || !Number.isInteger(memoryLimitMiB)) {
      addUnsupported(
        diagnostics,
        "memory-limit-precision",
        "The byte limit cannot be represented exactly as an integer MiB limit",
        ["resourceLimits", "memoryLimitBytes"],
        { actualBytes: memoryLimitBytes }
      );
    }
  }

  if (Array.isArray(input.tests)) {
    const validTestCases = input.tests.flatMap((value) =>
      isRecord(value) &&
      typeof value.input === "string" &&
      typeof value.expectedOutput === "string"
        ? [{ input: value.input, expectedOutput: value.expectedOutput }]
        : []
    );

    if (input.tests.length > JUDGE_LIMITS.maximumTestCases) {
      addUnsupported(
        diagnostics,
        "too-many-test-cases",
        `The judge supports at most ${JUDGE_LIMITS.maximumTestCases} test cases`,
        ["tests"],
        { actual: input.tests.length }
      );
    }

    input.tests.forEach((value, index) => {
      if (!isRecord(value)) {
        return;
      }

      for (const field of ["input", "expectedOutput"] as const) {
        const content = value[field];
        if (
          typeof content === "string" &&
          UTF8_ENCODER.encode(content).byteLength > JUDGE_LIMITS.maximumTestValueBytes
        ) {
          addUnsupported(
            diagnostics,
            "test-value-too-large",
            `The judge supports inputs and expected outputs up to ${JUDGE_LIMITS.maximumTestValueBytes} UTF-8 bytes`,
            ["tests", index, field],
            { actualBytes: UTF8_ENCODER.encode(content).byteLength }
          );
        }
      }

      if (typeof value.expectedOutput === "string") {
        const judgeComparedOutput = value.expectedOutput.trim().replace(/\r\n/g, "\n");
        if (judgeComparedOutput !== value.expectedOutput) {
          diagnostics.push({
            code: "judge-output-whitespace-normalized",
            severity: "WARNING",
            category: "COMPATIBILITY",
            message:
              "The judge trims output and normalizes CRLF before comparison, so some expected-output whitespace is not compared exactly",
            path: ["tests", index, "expectedOutput"],
          });
        }
      }
    });

    if (
      validTestCases.length === input.tests.length &&
      typeof timeLimitMs === "number" &&
      typeof memoryLimitBytes === "number" &&
      Number.isInteger(memoryLimitBytes / BYTES_PER_MIB)
    ) {
      const requestBody = JSON.stringify({
        code: "",
        testCases: validTestCases,
        timeLimit: timeLimitMs,
        memoryLimit: memoryLimitBytes / BYTES_PER_MIB,
      });
      const requestBytes = UTF8_ENCODER.encode(requestBody).byteLength;

      if (requestBytes > JUDGE_LIMITS.maximumRequestBytes) {
        addUnsupported(
          diagnostics,
          "judge-request-too-large",
          "Problem test data alone exceeds the judge's 1 MiB JSON request limit",
          ["tests"],
          { requestBytes, maximumRequestBytes: JUDGE_LIMITS.maximumRequestBytes }
        );
      } else if (requestBytes >= JUDGE_LIMITS.maximumRequestBytes * 0.9) {
        diagnostics.push({
          code: "judge-request-near-limit",
          severity: "WARNING",
          category: "COMPATIBILITY",
          message:
            "The judge request body is close to 1 MiB before submitted source code is included",
          path: ["tests"],
          metadata: {
            requestBytes,
            maximumRequestBytes: JUDGE_LIMITS.maximumRequestBytes,
          },
        });
      }
    }
  }

  const hasErrors = diagnostics.some((diagnostic) => diagnostic.severity === "ERROR");
  return {
    valid: !hasErrors,
    compatible: !hasErrors,
    diagnostics,
  };
}

export function isCppJudgeCompatible(
  problem: CodeVectorProblemDraft,
  language?: string
): boolean {
  return validateJudgeCompatibility(problem, { requiredLanguage: language }).compatible;
}
