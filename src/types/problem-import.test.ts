import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findDuplicateSourceIdentities,
  validateCodeVectorProblem,
  type CodeVectorProblemDraft,
} from "./problem-import";

function validProblem(): CodeVectorProblemDraft {
  return {
    slug: "three-little-pigs",
    title: "Three Little Pigs",
    statement: {
      format: "plain-text",
      content: "A non-empty statement.",
    },
    difficulty: "HARD",
    tags: ["math"],
    resourceLimits: {
      timeLimitMs: 1000,
      memoryLimitBytes: 256 * 1024 * 1024,
    },
    judge: { mode: "STANDARD_IO" },
    tests: [
      {
        input: "1\n",
        expectedOutput: "1\n",
        visibility: "SAMPLE",
        ordinal: 0,
        origin: "SOURCE_PUBLIC",
      },
    ],
    provenance: {
      kind: "imported",
      platform: "example-platform",
      dataset: "example-dataset",
      externalId: "problem-1",
      license: { name: "Example license" },
    },
  };
}

describe("validateCodeVectorProblem", () => {
  it("accepts a valid standard-I/O problem", () => {
    const result = validateCodeVectorProblem(validProblem());

    assert.equal(result.success, true);
  });

  it("rejects a missing title", () => {
    const problem = { ...validProblem(), title: "" };

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("rejects a missing statement", () => {
    const problem = {
      ...validProblem(),
      statement: { format: "plain-text", content: " \n " },
    };

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("rejects an invalid time limit", () => {
    const problem = validProblem();
    problem.resourceLimits.timeLimitMs = 10_001;

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("rejects an invalid memory limit", () => {
    const problem = validProblem();
    problem.resourceLimits.memoryLimitBytes = 15 * 1024 * 1024;

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("reports a byte limit that cannot be represented as whole MiB", () => {
    const problem = validProblem();
    problem.resourceLimits.memoryLimitBytes = 512_000_000;
    const result = validateCodeVectorProblem(problem);

    assert.equal(result.success, false);
    assert.ok(
      result.diagnostics.some(
        (diagnostic) => diagnostic.code === "memory-limit-precision"
      )
    );
  });

  it("rejects an empty test collection", () => {
    const problem = { ...validProblem(), tests: [] };

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("rejects an invalid test visibility", () => {
    const problem = validProblem();
    const invalidProblem = {
      ...problem,
      tests: [{ ...problem.tests[0], visibility: "PUBLIC" }],
    };

    assert.equal(validateCodeVectorProblem(invalidProblem).success, false);
  });

  it("rejects unexpected fields instead of discarding source data", () => {
    const problem = { ...validProblem(), sourceRating: 2500 };

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("rejects duplicate test ordering values", () => {
    const problem = validProblem();
    problem.tests.push({ ...problem.tests[0], input: "2\n" });

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("rejects missing provenance for an imported problem", () => {
    const problem = { ...validProblem(), provenance: undefined };

    assert.equal(validateCodeVectorProblem(problem).success, false);
  });

  it("reports an interactive problem as unsupported", () => {
    const problem = { ...validProblem(), judge: { mode: "INTERACTIVE" } };
    const result = validateCodeVectorProblem(problem);

    assert.equal(result.success, false);
    assert.ok(
      result.diagnostics.some(
        (diagnostic) => diagnostic.kind === "unsupported"
      )
    );
  });

  it("accepts a problem when optional metadata is absent", () => {
    const problem = validProblem();
    delete problem.difficulty;
    delete problem.tags;
    if (problem.provenance.kind === "imported") {
      delete problem.provenance.externalId;
      delete problem.provenance.license;
    }

    const result = validateCodeVectorProblem(problem);

    assert.equal(result.success, true);
    assert.ok(result.diagnostics.some((item) => item.code === "missing-license"));
  });

  it("detects repeated imported source identities", () => {
    const provenance = {
      kind: "imported" as const,
      platform: "example-platform",
      dataset: "example-dataset",
      externalId: "problem-1",
    };
    const duplicates = findDuplicateSourceIdentities([
      { provenance },
      { provenance: { ...provenance, platform: "EXAMPLE-PLATFORM" } },
    ]);

    assert.equal(duplicates.length, 1);
  });
});
