import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateCodeContestsRecord,
  scanCodeContestsJsonl,
  summarizeCandidateTests,
  summarizeRejectionReasons,
} from "./code-contests-importer";

const mib = 1024 * 1024;

function validRecord(
  contestId: number,
  index: string,
  overrides: Record<string, unknown> = {}
) {
  return {
    name: `${contestId}_${index}. Sample Problem`,
    source: "CODEFORCES",
    description: "Input and output problem.",
    cf_contest_id: contestId,
    cf_index: index,
    cf_rating: 1200,
    time_limit: { seconds: 1, nanos: 0 },
    memory_limit_bytes: 256 * mib,
    public_tests: [{ input: "1\n", output: "1\n" }],
    private_tests: [{ input: "2\n", output: "2\n" }],
    generated_tests: [{ input: "3\n", output: "3\n" }],
    solutions_sample: [{ language: "CPP", solution: "must not persist" }],
    ...overrides,
  };
}

async function* linesFor(records: unknown[]): AsyncIterable<string> {
  for (const record of records) {
    yield JSON.stringify(record);
  }
}

describe("CodeContests bounded importer", () => {
  it("uses the adapter and complete validation pipeline for eligibility", () => {
    const candidate = evaluateCodeContestsRecord(validRecord(100, "A"), 0);

    assert.equal(candidate.status, "READY");
    assert.equal(candidate.externalProblemId, "100_A");
    assert.equal(candidate.draft?.tests.length, 2);
    assert.equal(candidate.draft?.tests.some((test) => test.origin === "GENERATED"), false);
    assert.equal(
      JSON.stringify(candidate.draft).includes("must not persist"),
      false
    );
    assert.ok(
      candidate.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "missing-license" &&
          diagnostic.category === "SOURCE_METADATA"
      )
    );
  });

  it("rejects source memory limits outside the judge range without rounding", () => {
    const candidate = evaluateCodeContestsRecord(
      validRecord(100, "B", { memory_limit_bytes: 1_024_000_000 }),
      0
    );

    assert.equal(candidate.status, "UNSUPPORTED");
    assert.ok(
      candidate.diagnostics.some(
        (diagnostic) => diagnostic.code === "memory-limit-out-of-range"
      )
    );
  });

  it("rejects output-file I/O even when input-file I/O is absent", () => {
    const candidate = evaluateCodeContestsRecord(
      validRecord(100, "C", { output_file: "output.txt" }),
      0
    );

    assert.equal(candidate.status, "UNSUPPORTED");
    assert.ok(candidate.diagnostics.some((diagnostic) => diagnostic.code === "file-based-io"));
  });

  it("rejects missing difficulty because persistence requires it", () => {
    const candidate = evaluateCodeContestsRecord(
      validRecord(100, "D", { cf_rating: undefined, difficulty: "UNKNOWN" }),
      0
    );

    assert.equal(candidate.status, "REJECTED");
    assert.ok(
      candidate.diagnostics.some(
        (diagnostic) => diagnostic.code === "missing-difficulty-for-persistence"
      )
    );
  });

  it("selects the first eligible records in source order and rejects duplicate IDs", async () => {
    const duplicate = validRecord(101, "A", { name: "Different title" });
    const result = await scanCodeContestsJsonl(
      linesFor([
        validRecord(100, "A", { memory_limit_bytes: 1_024_000_000 }),
        validRecord(101, "A"),
        duplicate,
        validRecord(102, "B"),
        validRecord(103, "C"),
      ]),
      { limit: 2, maxScan: 5 }
    );

    assert.equal(result.scanned, 4);
    assert.equal(result.eligibleFound, 2);
    assert.deepEqual(
      result.selected.map((candidate) => candidate.externalProblemId),
      ["101_A", "102_B"]
    );
    assert.equal(result.unsupported.length, 1);
    assert.equal(result.rejected.length, 1);
    assert.deepEqual(
      summarizeRejectionReasons([...result.rejected, ...result.unsupported]),
      {
        "duplicate-source-identity-in-scan": 1,
        "memory-limit-out-of-range": 1,
        too_big: 1,
      }
    );
  });

  it("reports invalid JSONL records without silently discarding them", async () => {
    async function* lines(): AsyncIterable<string> {
      yield "{bad json";
      yield JSON.stringify(validRecord(200, "A"));
    }

    const result = await scanCodeContestsJsonl(lines(), { limit: 1, maxScan: 2 });
    assert.equal(result.scanned, 2);
    assert.equal(result.rejected.length, 1);
    assert.ok(
      result.rejected[0].diagnostics.some(
        (diagnostic) => diagnostic.code === "invalid-jsonl-record"
      )
    );
  });

  it("summarizes exact UTF-8 test sizes by visibility and origin", () => {
    const candidate = evaluateCodeContestsRecord(
      validRecord(300, "A", {
        public_tests: [{ input: "é", output: "ok\n" }],
        private_tests: [{ input: "hidden", output: "yes" }],
      }),
      0
    );

    assert.ok(candidate.draft);
    const summary = summarizeCandidateTests(candidate.draft);
    assert.deepEqual(summary, {
      sampleCount: 1,
      hiddenCount: 1,
      generatedCount: 0,
      totalCount: 2,
      totalInputBytes: 8,
      totalOutputBytes: 6,
      largestInputBytes: 6,
      largestOutputBytes: 3,
    });
  });

  it("keeps configured selection and scan bounds within the controlled limits", async () => {
    await assert.rejects(
      scanCodeContestsJsonl(linesFor([]), { limit: 11, maxScan: 100 }),
      /limit must be an integer from 1 to 10/
    );
    await assert.rejects(
      scanCodeContestsJsonl(linesFor([]), { limit: 10, maxScan: 101 }),
      /maxScan must be an integer from limit through 100/
    );
  });
});
