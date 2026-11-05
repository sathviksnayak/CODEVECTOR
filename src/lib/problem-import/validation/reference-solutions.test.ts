import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateReferenceSolutions } from "./reference-solutions";
import { validProblem } from "./test-utils";

describe("validateReferenceSolutions", () => {
  it("accepts multiple trusted solution inputs but never executes or returns source", () => {
    const problem = validProblem();
    const sourceCode = "int main() { return 0; }";
    const report = validateReferenceSolutions({
      solutions: [
        { language: "CPP", sourceCode, trust: "trusted" },
        { language: "CPP", sourceCode: "int main() { return 1; }", trust: "trusted" },
      ],
      tests: problem.tests,
      resourceLimits: problem.resourceLimits,
    });

    assert.equal(report.requested, true);
    assert.deepEqual(report.results.map((result) => result.status), ["NOT_EXECUTED", "NOT_EXECUTED"]);
    assert.equal(JSON.stringify(report).includes(sourceCode), false);
    assert.equal(report.diagnostics[0].category, "REFERENCE_SOLUTION");
  });
});
