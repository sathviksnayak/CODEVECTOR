import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateProblemDraft } from "./index";
import { validProblem } from "./test-utils";

describe("problem eligibility", () => {
  it("classifies a fully supported problem as READY", () => {
    assert.equal(validateProblemDraft(validProblem()).eligibility, "READY");
  });

  it("classifies structural errors as REJECTED", () => {
    const problem = validProblem();
    problem.title = "";
    assert.equal(validateProblemDraft(problem).eligibility, "REJECTED");
  });

  it("classifies structurally valid but incompatible memory as UNSUPPORTED", () => {
    const problem = validProblem();
    problem.resourceLimits.memoryLimitBytes = 1_024_000_000;
    const report = validateProblemDraft(problem);
    assert.equal(report.structural.valid, true);
    assert.equal(report.eligibility, "UNSUPPORTED");
  });

  it("gives REJECTED precedence over UNSUPPORTED", () => {
    const problem = validProblem();
    problem.title = "";
    problem.judge = { mode: "INTERACTIVE" };
    assert.equal(validateProblemDraft(problem).eligibility, "REJECTED");
  });

  it("does not reject warning-only reports", () => {
    const problem = validProblem();
    if (problem.provenance.kind === "imported") {
      delete problem.provenance.license;
    }
    const report = validateProblemDraft(problem);
    assert.equal(report.eligibility, "READY");
    assert.ok(report.diagnostics.some((diagnostic) => diagnostic.code === "missing-license"));
  });

  it("reports reference execution as unavailable without blocking eligibility", () => {
    const problem = validProblem();
    const report = validateProblemDraft(problem, {
      referenceSolutions: [
        { language: "CPP", sourceCode: "int main() {}", trust: "trusted" },
      ],
    });

    assert.equal(report.eligibility, "READY");
    assert.equal(report.referenceSolution?.results[0].status, "NOT_EXECUTED");
    assert.equal(
      report.referenceSolution?.diagnostics[0].code,
      "reference-solution-not-executed"
    );
    assert.equal("sourceCode" in (report.referenceSolution?.results[0] ?? {}), false);
  });
});
