import type { ProblemValidationDiagnostic, ValidationSection } from "./types";

const MAX_TEST_VALUE_BYTES = 64 * 1024;
const NEAR_LIMIT_RATIO = 0.9;
const UTF8_ENCODER = new TextEncoder();

interface TestCaseLike {
  input: string;
  expectedOutput: string;
  visibility: string;
  ordinal: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTestCaseLike(value: unknown): value is TestCaseLike {
  return (
    isRecord(value) &&
    typeof value.input === "string" &&
    typeof value.expectedOutput === "string" &&
    typeof value.visibility === "string" &&
    typeof value.ordinal === "number"
  );
}

function addDiagnostic(
  diagnostics: ProblemValidationDiagnostic[],
  code: string,
  severity: ProblemValidationDiagnostic["severity"],
  message: string,
  path?: (string | number)[],
  metadata?: ProblemValidationDiagnostic["metadata"]
) {
  diagnostics.push({
    code,
    severity,
    category: "TEST_QUALITY",
    message,
    path,
    metadata,
  });
}

export function validateTestQuality(input: unknown): ValidationSection {
  const diagnostics: ProblemValidationDiagnostic[] = [];
  if (!isRecord(input) || !Array.isArray(input.tests)) {
    return { valid: true, diagnostics };
  }

  const tests = input.tests.filter(isTestCaseLike);
  const exactCaseCounts = new Map<string, number>();
  const expectedOutputsByInput = new Map<string, Set<string>>();

  if (tests.filter((test) => test.visibility === "SAMPLE").length === 0) {
    addDiagnostic(
      diagnostics,
      "missing-sample-tests",
      "WARNING",
      "No sample test cases are marked for the problem experience",
      ["tests"]
    );
  }

  if (tests.filter((test) => test.visibility === "HIDDEN").length === 0) {
    addDiagnostic(
      diagnostics,
      "missing-hidden-tests",
      "WARNING",
      "No hidden test cases are available for judging",
      ["tests"]
    );
  }

  if (tests.length > 0 && tests.length < 3) {
    addDiagnostic(
      diagnostics,
      "small-test-set",
      "WARNING",
      "Fewer than three usable tests may provide limited coverage; this is not a correctness guarantee",
      ["tests"],
      { count: tests.length }
    );
  }

  for (const [index, test] of tests.entries()) {
    const exactKey = JSON.stringify([test.input, test.expectedOutput]);
    exactCaseCounts.set(exactKey, (exactCaseCounts.get(exactKey) ?? 0) + 1);

    const inputKey = JSON.stringify(test.input);
    const outputs = expectedOutputsByInput.get(inputKey) ?? new Set<string>();
    outputs.add(test.expectedOutput);
    expectedOutputsByInput.set(inputKey, outputs);

    if (test.input.length === 0) {
      addDiagnostic(
        diagnostics,
        "empty-test-input",
        "INFO",
        "An empty input is permitted and may be intentional",
        ["tests", index, "input"]
      );
    }

    if (test.expectedOutput.length === 0) {
      addDiagnostic(
        diagnostics,
        "empty-expected-output",
        "WARNING",
        "An empty expected output may be intentional but should be reviewed",
        ["tests", index, "expectedOutput"]
      );
    }

    const inputBytes = UTF8_ENCODER.encode(test.input).byteLength;
    const outputBytes = UTF8_ENCODER.encode(test.expectedOutput).byteLength;
    if (
      inputBytes >= MAX_TEST_VALUE_BYTES * NEAR_LIMIT_RATIO ||
      outputBytes >= MAX_TEST_VALUE_BYTES * NEAR_LIMIT_RATIO
    ) {
      addDiagnostic(
        diagnostics,
        "test-value-near-limit",
        "INFO",
        "A test input or expected output is close to the judge's per-value size limit",
        ["tests", index],
        { inputBytes, outputBytes }
      );
    }
  }

  for (const count of exactCaseCounts.values()) {
    if (count > 1) {
      addDiagnostic(
        diagnostics,
        "duplicate-test-case",
        "WARNING",
        "Identical input and expected-output test pairs are duplicated",
        ["tests"],
        { count }
      );
    }
  }

  for (const outputs of expectedOutputsByInput.values()) {
    if (outputs.size > 1) {
      addDiagnostic(
        diagnostics,
        "conflicting-outputs-for-input",
        "ERROR",
        "The same exact input is paired with different expected outputs",
        ["tests"],
        { outputCount: outputs.size }
      );
    }
  }

  if (exactCaseCounts.size === 1 && tests.length > 1) {
    addDiagnostic(
      diagnostics,
      "all-tests-identical",
      "WARNING",
      "Every usable test case has the same exact input and expected output",
      ["tests"],
      { count: tests.length }
    );
  }

  return {
    valid: diagnostics.every((diagnostic) => diagnostic.severity !== "ERROR"),
    diagnostics,
  };
}
