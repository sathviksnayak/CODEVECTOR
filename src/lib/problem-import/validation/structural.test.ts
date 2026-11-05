import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateProblemStructure } from "./structural";
import { validProblem } from "./test-utils";

describe("validateProblemStructure", () => {
  it("accepts a structurally valid canonical problem", () => {
    assert.equal(validateProblemStructure(validProblem()).valid, true);
  });

  it("rejects a missing title and invalid slug", () => {
    const problem = validProblem();
    problem.title = "";
    problem.slug = "Not A Slug";

    const result = validateProblemStructure(problem);
    assert.equal(result.valid, false);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.path?.[0] === "title"));
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.path?.[0] === "slug"));
  });

  it("rejects missing tests and duplicate ordinals", () => {
    const noTests = { ...validProblem(), tests: [] };
    assert.equal(validateProblemStructure(noTests).valid, false);

    const duplicateOrdinals = validProblem();
    duplicateOrdinals.tests[1].ordinal = 0;
    assert.equal(validateProblemStructure(duplicateOrdinals).valid, false);
  });

  it("keeps judge-unsupported test counts and sizes out of structural errors", () => {
    const tooManyTests = validProblem();
    tooManyTests.tests = Array.from({ length: 101 }, (_, ordinal) => ({
      ...tooManyTests.tests[0],
      ordinal,
    }));
    assert.equal(validateProblemStructure(tooManyTests).valid, true);

    const oversizedTest = validProblem();
    oversizedTest.tests[0].input = "x".repeat(64 * 1024 + 1);
    assert.equal(validateProblemStructure(oversizedTest).valid, true);
  });

  it("allows empty input and empty output without changing exact whitespace", () => {
    const problem = validProblem();
    problem.tests = [{
      ...problem.tests[0],
      input: "",
      expectedOutput: " \t\r\n",
    }];

    const result = validateProblemStructure(problem);
    assert.equal(result.valid, true);
    assert.equal(problem.tests[0].input, "");
    assert.equal(problem.tests[0].expectedOutput, " \t\r\n");
  });

  it("rejects non-positive or non-finite resource limits but leaves positive unsupported bounds to compatibility", () => {
    const invalidTime = validProblem();
    invalidTime.resourceLimits.timeLimitMs = 0;
    assert.equal(validateProblemStructure(invalidTime).valid, false);

    const infiniteTime = validProblem();
    infiniteTime.resourceLimits.timeLimitMs = Number.POSITIVE_INFINITY;
    assert.equal(validateProblemStructure(infiniteTime).valid, false);

    const invalidMemory = validProblem();
    invalidMemory.resourceLimits.memoryLimitBytes = 0;
    assert.equal(validateProblemStructure(invalidMemory).valid, false);

    const notANumberMemory = validProblem();
    notANumberMemory.resourceLimits.memoryLimitBytes = Number.NaN;
    assert.equal(validateProblemStructure(notANumberMemory).valid, false);

    const lowMemory = validProblem();
    lowMemory.resourceLimits.memoryLimitBytes = 15 * 1024 * 1024;
    assert.equal(validateProblemStructure(lowMemory).valid, true);
  });
});
