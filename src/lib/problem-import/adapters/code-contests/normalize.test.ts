import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  normalizeCodeContestsBatch,
  normalizeCodeContestsProblem,
} from "./index";

const SAMPLE_RECORD = JSON.parse(
  readFileSync("C:\\datasets\\code-contests\\sample_problem.json", "utf8")
) as Record<string, unknown>;

describe("normalizeCodeContestsProblem", () => {
  it("normalizes the first extracted problem", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.equal(result.validation.success, true);
    assert.ok(result.draft);
    assert.equal(result.draft?.title, "1548_C. The Three Little Pigs");
    assert.equal(result.draft?.provenance.kind, "imported");
    if (result.draft?.provenance.kind === "imported") {
      assert.equal(result.draft.provenance.platform, "CODEFORCES");
      assert.equal(result.draft.provenance.externalId, "1548_C");
    }
  });

  it("maps the title and slug correctly", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.equal(result.draft?.slug, "1548-c-the-three-little-pigs");
    assert.equal(result.draft?.title, "1548_C. The Three Little Pigs");
  });

  it("maps difficulty and tags accurately", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.equal(result.draft?.difficulty, "HARD");
    assert.deepEqual(result.draft?.tags, ["combinatorics", "dp", "fft", "math"]);
  });

  it("converts the CodeContests time limit to milliseconds", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.equal(result.draft?.resourceLimits.timeLimitMs, 1000);
  });

  it("preserves the exact byte memory limit", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.equal(result.draft?.resourceLimits.memoryLimitBytes, 512000000);
  });

  it("maps public and private tests to the canonical visibility values", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.deepEqual(
      result.draft?.tests.map((test) => test.visibility),
      ["SAMPLE", "SAMPLE", "HIDDEN", "HIDDEN"]
    );
  });

  it("keeps the exact input and output strings", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.equal(result.draft?.tests[0].input, "2 3\n1\n5\n6\n");
    assert.equal(result.draft?.tests[0].expectedOutput, "9\n6\n1\n");
  });

  it("excludes generated tests by default", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.equal(result.draft?.tests.length, 4);
    assert.ok(result.draft?.tests.every((test) => test.origin !== "GENERATED"));
  });

  it("adds warnings for missing optional metadata", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      cf_rating: undefined,
      cf_tags: undefined,
    });

    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "missing-rating"));
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "missing-tags"));
  });

  it("includes canonical validator warnings when validation succeeds", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      memory_limit_bytes: 512_000_000,
    });

    assert.equal(result.validation.success, true);
    assert.ok(result.warnings.some((diagnostic) => diagnostic.code === "missing-license"));
  });

  it("rejects a missing title", () => {
    const result = normalizeCodeContestsProblem({ ...SAMPLE_RECORD, name: undefined });

    assert.equal(result.validation.success, false);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "missing-title"));
  });

  it("rejects a missing description", () => {
    const result = normalizeCodeContestsProblem({ ...SAMPLE_RECORD, description: undefined });

    assert.equal(result.validation.success, false);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "missing-description"));
  });

  it("rejects invalid time limits", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      time_limit: { seconds: -1, nanos: 0 },
    });

    assert.equal(result.validation.success, false);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "invalid-time-limit"));
  });

  it("rejects invalid memory limits", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      memory_limit_bytes: -10,
    });

    assert.equal(result.validation.success, false);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "invalid-memory-limit"));
  });

  it("accepts exact source byte limits without conversion", () => {
    for (const bytes of [128_000_000, 256_000_000, 512_000_000]) {
      const result = normalizeCodeContestsProblem({
        ...SAMPLE_RECORD,
        memory_limit_bytes: bytes,
      });

      assert.equal(result.draft?.resourceLimits.memoryLimitBytes, bytes);
      assert.equal(result.validation.success, true);
    }
  });

  it("rejects malformed test cases", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      private_tests: [{ input: "works" }],
    });

    assert.equal(result.validation.success, false);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "malformed-test-case"));
  });

  it("accepts empty input strings while preserving them exactly", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      public_tests: [{ input: "", output: "" }],
      private_tests: [],
    });

    assert.equal(result.draft?.tests[0].input, "");
    assert.equal(result.draft?.tests[0].expectedOutput, "");
    assert.equal(
      result.diagnostics.some((diagnostic) => diagnostic.code === "malformed-test-case"),
      false
    );
  });

  it("rejects malformed public and private test collections", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      public_tests: [{ input: "1", output: "1" }],
      private_tests: [{ input: 1, output: "1" }],
    });

    assert.equal(result.validation.success, false);
    assert.ok(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "malformed-test-case" &&
          diagnostic.path?.[0] === "private_tests"
      )
    );
  });

  it("marks file-based I/O as unsupported", () => {
    const result = normalizeCodeContestsProblem({
      ...SAMPLE_RECORD,
      input_file: "input.txt",
      output_file: "output.txt",
    });

    assert.equal(result.validation.success, false);
    assert.ok(result.diagnostics.some((diagnostic) => diagnostic.code === "file-based-io"));
  });

  it("detects duplicate source identities in batches", () => {
    const batch = normalizeCodeContestsBatch([
      SAMPLE_RECORD,
      { ...SAMPLE_RECORD, name: "1548_C. The Three Little Pigs duplicate" },
    ]);

    assert.equal(batch.total, 2);
    assert.ok(batch.warnings >= 1);
  });

  it("excludes reference solutions from canonical output", () => {
    const result = normalizeCodeContestsProblem(SAMPLE_RECORD);

    assert.ok(result.draft);
    if (result.draft?.provenance.kind === "imported") {
      assert.equal("solutions_sample" in (result.draft.provenance.metadata ?? {}), false);
      assert.equal(
        "incorrect_solutions_sample" in (result.draft.provenance.metadata ?? {}),
        false
      );
    }
  });

  it("normalizes a mixed batch and keeps per-record diagnostics", () => {
    const batch = normalizeCodeContestsBatch([
      SAMPLE_RECORD,
      { ...SAMPLE_RECORD, name: undefined },
      { ...SAMPLE_RECORD, time_limit: { seconds: "bad", nanos: 0 } },
    ]);

    assert.equal(batch.total, 3);
    assert.equal(batch.failed, 2);
    assert.equal(batch.successful, 1);
  });
});

describe("normalizeCodeContestsBatch", () => {
  it("returns summary counts for valid and invalid records", () => {
    const result = normalizeCodeContestsBatch([
      SAMPLE_RECORD,
      { ...SAMPLE_RECORD, name: undefined },
      { ...SAMPLE_RECORD, cf_rating: 1200 },
    ]);

    assert.equal(result.total, 3);
    assert.equal(result.successful, 2);
    assert.equal(result.failed, 1);
  });
});
