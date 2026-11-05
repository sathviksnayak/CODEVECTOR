import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateTestQuality } from "./test-quality";
import { validProblem } from "./test-utils";

describe("validateTestQuality", () => {
  it("warns when sample or hidden tests are absent", () => {
    const problem = validProblem();
    problem.tests = problem.tests.map((test) => ({ ...test, visibility: "SAMPLE" }));
    const result = validateTestQuality(problem);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "missing-hidden-tests"));

    problem.tests = problem.tests.map((test) => ({ ...test, visibility: "HIDDEN" }));
    assert.ok(
      validateTestQuality(problem).diagnostics.some(
        (diagnostic) => diagnostic.code === "missing-sample-tests"
      )
    );
  });

  it("warns about duplicate exact cases and identifies all-identical test sets", () => {
    const problem = validProblem();
    problem.tests = [problem.tests[0], { ...problem.tests[0] }];
    const result = validateTestQuality(problem);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "duplicate-test-case"));
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "all-tests-identical"));
  });

  it("rejects conflicting outputs for the same exact input", () => {
    const problem = validProblem();
    problem.tests[1].input = problem.tests[0].input;
    problem.tests[1].expectedOutput = "different\n";
    assert.equal(validateTestQuality(problem).valid, false);
  });

  it("warns on a small test set and empty expected output, but allows both", () => {
    const problem = validProblem();
    problem.tests = [{ ...problem.tests[0], expectedOutput: "" }];
    const result = validateTestQuality(problem);
    assert.equal(result.valid, true);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "small-test-set"));
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "empty-expected-output"));
  });

  it("reports empty input as informational and near-limit values without rewriting content", () => {
    const problem = validProblem();
    const exactOutput = `${"x".repeat(60 * 1024)}\n`;
    problem.tests[0].input = "";
    problem.tests[0].expectedOutput = exactOutput;

    const result = validateTestQuality(problem);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "empty-test-input"));
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "test-value-near-limit"));
    assert.equal(problem.tests[0].expectedOutput, exactOutput);
  });
});
