import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateJudgeCompatibility } from "./compatibility";
import { validProblem } from "./test-utils";

describe("validateJudgeCompatibility", () => {
  it("accepts standard C++ stdin/stdout within the judge limits", () => {
    const result = validateJudgeCompatibility(validProblem(), { requiredLanguage: "CPP" });
    assert.equal(result.compatible, true);
  });

  it("rejects interactive, special-checker, and file-based modes", () => {
    for (const mode of ["INTERACTIVE", "SPECIAL_CHECKER", "FILE_IO"]) {
      const problem = { ...validProblem(), judge: { mode } };
      const result = validateJudgeCompatibility(problem);
      assert.equal(result.compatible, false, mode);
      assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "unsupported-execution-mode"));
    }
  });

  it("rejects language requirements other than C++", () => {
    const result = validateJudgeCompatibility(validProblem(), { requiredLanguage: "PYTHON3" });
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "unsupported-language"));
  });

  it("rejects positive time limits outside supported bounds", () => {
    for (const timeLimitMs of [50, 10_001]) {
      const problem = validProblem();
      problem.resourceLimits.timeLimitMs = timeLimitMs;
      assert.ok(
        validateJudgeCompatibility(problem).diagnostics.some(
          (diagnostic) => diagnostic.code === "time-limit-out-of-range"
        )
      );
    }
  });

  it("rejects memory limits outside range and byte limits with conversion loss", () => {
    const tooSmall = validProblem();
    tooSmall.resourceLimits.memoryLimitBytes = 15 * 1024 * 1024;
    assert.ok(
      validateJudgeCompatibility(tooSmall).diagnostics.some(
        (diagnostic) => diagnostic.code === "memory-limit-out-of-range"
      )
    );

    const precisionLoss = validProblem();
    precisionLoss.resourceLimits.memoryLimitBytes = 512_000_000;
    assert.ok(
      validateJudgeCompatibility(precisionLoss).diagnostics.some(
        (diagnostic) => diagnostic.code === "memory-limit-precision"
      )
    );
  });

  it("accepts an exactly representable memory limit", () => {
    const problem = validProblem();
    problem.resourceLimits.memoryLimitBytes = 512 * 1024 * 1024;
    assert.equal(validateJudgeCompatibility(problem).compatible, true);
  });

  it("warns when expected-output whitespace is normalized by the judge", () => {
    const problem = validProblem();
    problem.tests[0].expectedOutput = "  answer\r\n";

    const result = validateJudgeCompatibility(problem);
    assert.equal(result.compatible, true);
    assert.ok(
      result.diagnostics.some(
        (diagnostic) => diagnostic.code === "judge-output-whitespace-normalized"
      )
    );
    assert.equal(problem.tests[0].expectedOutput, "  answer\r\n");
  });

  it("reports test-count and UTF-8 input/output size limits", () => {
    const tooManyTests = validProblem();
    tooManyTests.tests = Array.from({ length: 101 }, (_, ordinal) => ({
      ...tooManyTests.tests[0],
      ordinal,
    }));
    assert.ok(
      validateJudgeCompatibility(tooManyTests).diagnostics.some(
        (diagnostic) => diagnostic.code === "too-many-test-cases"
      )
    );

    const oversizedValues = validProblem();
    oversizedValues.tests[0].input = "a".repeat(64 * 1024 + 1);
    oversizedValues.tests[1].expectedOutput = "b".repeat(64 * 1024 + 1);
    const diagnostics = validateJudgeCompatibility(oversizedValues).diagnostics;
    assert.equal(
      diagnostics.filter((diagnostic) => diagnostic.code === "test-value-too-large").length,
      2
    );
  });

  it("rejects test data whose serialized judge request exceeds 1 MiB", () => {
    const problem = validProblem();
    problem.tests = Array.from({ length: 18 }, (_, ordinal) => ({
      ...problem.tests[0],
      ordinal,
      expectedOutput: "x".repeat(60 * 1024),
    }));

    assert.ok(
      validateJudgeCompatibility(problem).diagnostics.some(
        (diagnostic) => diagnostic.code === "judge-request-too-large"
      )
    );
  });
});
