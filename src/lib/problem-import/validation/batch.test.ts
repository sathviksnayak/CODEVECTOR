import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateProblemBatch } from "./index";
import { validProblem } from "./test-utils";

describe("validateProblemBatch", () => {
  it("counts mixed records, keeps diagnostics, and continues after malformed input", () => {
    const ready = validProblem();
    const unsupported = validProblem();
    unsupported.resourceLimits.memoryLimitBytes = 1_024_000_000;
    const rejected = validProblem();
    rejected.title = "";

    const result = validateProblemBatch([ready, unsupported, null, rejected]);
    assert.equal(result.total, 4);
    assert.equal(result.ready, 1);
    assert.equal(result.unsupported, 1);
    assert.equal(result.rejected, 2);
    assert.ok(result.diagnosticCounts["memory-limit-out-of-range"] >= 1);
    assert.equal(result.records[2].index, 2);
    assert.equal(result.records[2].report.eligibility, "REJECTED");
  });

  it("does not mutate inputs and returns deterministic diagnostic counts", () => {
    const problem = validProblem();
    const before = structuredClone(problem);

    const first = validateProblemBatch([problem, null]);
    const second = validateProblemBatch([problem, null]);

    assert.deepEqual(problem, before);
    assert.deepEqual(first, second);
  });
});
