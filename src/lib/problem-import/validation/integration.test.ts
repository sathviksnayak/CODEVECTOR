import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { normalizeCodeContestsProblem } from "../adapters/code-contests";
import { validateProblemDraft } from "./index";

const SAMPLE_RECORD = JSON.parse(
  readFileSync("C:\\datasets\\code-contests\\sample_problem.json", "utf8")
) as Record<string, unknown>;

describe("CodeContests adapter validation integration", () => {
  it("preserves the extracted sample and exact byte limit", () => {
    const normalized = normalizeCodeContestsProblem(SAMPLE_RECORD);
    assert.ok(normalized.draft);
    assert.equal(normalized.validation.success, true);

    const report = validateProblemDraft(normalized.draft);
    assert.equal(report.eligibility, "READY");
    assert.equal(
      report.structural.valid,
      true
    );
    assert.equal(normalized.draft.resourceLimits.memoryLimitBytes, 512_000_000);
    assert.ok(
      report.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "missing-license" &&
          diagnostic.category === "SOURCE_METADATA"
      )
    );
    assert.equal(normalized.draft.statement.content, SAMPLE_RECORD.description);
    assert.deepEqual(
      normalized.draft.tests.map((test) => test.visibility),
      ["SAMPLE", "SAMPLE", "HIDDEN", "HIDDEN"]
    );
    assert.ok(normalized.draft.tests.every((test) => test.origin !== "GENERATED"));
    const rawPublicTests = SAMPLE_RECORD.public_tests as Array<{ input: string; output: string }>;
    assert.deepEqual(
      normalized.draft.tests.slice(0, rawPublicTests.length).map((test) => [
        test.input,
        test.expectedOutput,
      ]),
      rawPublicTests.map((test) => [test.input, test.output])
    );
    const rawPrivateTests = SAMPLE_RECORD.private_tests as Array<{ input: string; output: string }>;
    assert.deepEqual(
      normalized.draft.tests
        .slice(rawPublicTests.length)
        .map((test) => [test.input, test.expectedOutput]),
      rawPrivateTests.map((test) => [test.input, test.output])
    );
  });
});
