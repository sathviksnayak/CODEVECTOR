import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CodeVectorProblemDraft } from "@/types/problem-import";
import {
  completeProblemImportBatch,
  createProblemImportBatch,
  recordFailedProblemImportRecord,
  persistProblemImportRecord,
  type ProblemImportPersistenceDatabase,
  type ProblemImportTransaction,
} from "./persistence";
import { validateProblemDraft } from "./validation";
import { validProblem } from "./validation/test-utils";

interface FakeProblem {
  id: number;
  title: string;
  publicationStatus: string;
  [key: string]: unknown;
}

interface FakeMapping {
  id: string;
  problemId: number | null;
  payloadHash: string | null;
  contentManagedBySource: boolean;
  [key: string]: unknown;
}

interface FakeRecord {
  externalProblemId: string;
  payloadHash: string;
  status: "IMPORTED" | "UNSUPPORTED" | "REJECTED" | "SKIPPED" | "FAILED";
  eligibility: "READY" | "UNSUPPORTED" | "REJECTED" | null;
  problemId: number | null;
  normalizedDraft?: unknown;
}

interface FakeState {
  batchStatus: string;
  batchCounters: {
    totalRecords: number;
    successfulRecords: number;
    failedRecords: number;
    unsupportedRecords: number;
    rejectedRecords: number;
    skippedRecords: number;
  };
  problem?: FakeProblem;
  mapping?: FakeMapping;
  records: Map<number, FakeRecord>;
  tests: Array<Record<string, unknown>>;
  sourceUpserts: number;
}

function createFakeDatabase(): {
  database: ProblemImportPersistenceDatabase;
  state: FakeState;
} {
  const state: FakeState = {
    batchStatus: "RUNNING",
    batchCounters: {
      totalRecords: 0,
      successfulRecords: 0,
      failedRecords: 0,
      unsupportedRecords: 0,
      rejectedRecords: 0,
      skippedRecords: 0,
    },
    records: new Map(),
    tests: [],
    sourceUpserts: 0,
  };

  const transaction = {
    problemSource: {
      upsert: async () => {
        state.sourceUpserts += 1;
        return { id: "source-1" };
      },
    },
    problemImportBatch: {
      create: async () => ({ id: "batch-1", sourceId: "source-1" }),
      findUnique: async () => ({
        id: "batch-1",
        sourceId: "source-1",
        status: state.batchStatus,
        failedRecords: state.batchCounters.failedRecords,
        unsupportedRecords: state.batchCounters.unsupportedRecords,
        rejectedRecords: state.batchCounters.rejectedRecords,
      }),
      update: async (args: {
        data: {
          totalRecords?: { increment: number };
          successfulRecords?: { increment: number };
          failedRecords?: { increment: number };
          unsupportedRecords?: { increment: number };
          rejectedRecords?: { increment: number };
          skippedRecords?: { increment: number };
          status?: string;
        };
      }) => {
        for (const key of Object.keys(state.batchCounters) as Array<
          keyof FakeState["batchCounters"]
        >) {
          const increment = args.data[key]?.increment ?? 0;
          state.batchCounters[key] += increment;
        }
        if (args.data.status) {
          state.batchStatus = args.data.status;
        }
        return { id: "batch-1", status: state.batchStatus };
      },
    },
    problemImportRecord: {
      findUnique: async (args: {
        where: { batchId_recordIndex: { recordIndex: number } };
      }) => state.records.get(args.where.batchId_recordIndex.recordIndex) ?? null,
      create: async (args: {
        data: {
          recordIndex: number;
          externalProblemId: string;
          payloadHash: string;
          status: FakeRecord["status"];
          eligibility: FakeRecord["eligibility"];
          problemId?: number | null;
          normalizedDraft?: unknown;
        };
      }) => {
        state.records.set(args.data.recordIndex, {
          externalProblemId: args.data.externalProblemId,
          payloadHash: args.data.payloadHash,
          status: args.data.status,
          eligibility: args.data.eligibility,
          problemId: args.data.problemId ?? null,
          normalizedDraft: args.data.normalizedDraft,
        });
        return { id: `record-${args.data.recordIndex}` };
      },
    },
    problemSourceMapping: {
      findUnique: async () => state.mapping
        ? {
            ...state.mapping,
            problem: {
              publicationStatus: state.problem?.publicationStatus,
            },
          }
        : null,
      create: async (args: { data: Record<string, unknown> }) => {
        state.mapping = {
          id: "mapping-1",
          problemId: args.data.problemId as number,
          payloadHash: args.data.payloadHash as string,
          contentManagedBySource: true,
          ...args.data,
        };
        return state.mapping;
      },
      update: async (args: {
        where: { id: string };
        data: Record<string, unknown>;
      }) => {
        assert.equal(args.where.id, "mapping-1");
        state.mapping = { ...state.mapping!, ...args.data };
        return state.mapping;
      },
    },
    problem: {
      create: async (args: { data: Record<string, unknown> }) => {
        state.problem = {
          id: 7,
          title: args.data.title as string,
          publicationStatus: args.data.publicationStatus as string,
          ...args.data,
        };
        return { id: 7 };
      },
      update: async (args: {
        where: { id: number };
        data: Record<string, unknown>;
      }) => {
        assert.equal(args.where.id, 7);
        state.problem = { ...state.problem!, ...args.data };
        return state.problem;
      },
    },
    testCase: {
      deleteMany: async () => {
        state.tests = [];
        return { count: 0 };
      },
      createMany: async (args: { data: Array<Record<string, unknown>> }) => {
        state.tests = args.data;
        return { count: args.data.length };
      },
    },
  } as unknown as ProblemImportTransaction;

  return {
    database: {
      transaction: async (callback) => callback(transaction),
    },
    state,
  };
}

function inputFor(
  draft: unknown,
  recordIndex = 0
): Parameters<typeof persistProblemImportRecord>[0] {
  return {
    batchId: "batch-1",
    recordIndex,
    externalProblemId: "problem-1",
    draft,
    validation: validateProblemDraft(draft),
  };
}

describe("problem import persistence", () => {
  it("creates an import batch using a stable source registry entry", async () => {
    const fake = createFakeDatabase();
    const batch = await createProblemImportBatch(
      { sourceKey: "code-contests", sourceName: "CodeContests" },
      fake.database
    );

    assert.deepEqual(batch, { id: "batch-1", sourceId: "source-1" });
    assert.equal(fake.state.sourceUpserts, 1);
  });

  it("creates an unpublished problem with exact ordered tests and source mapping", async () => {
    const fake = createFakeDatabase();
    const result = await persistProblemImportRecord(
      inputFor(validProblem()),
      fake.database
    );

    assert.equal(result.status, "IMPORTED");
    assert.equal(result.eligibility, "READY");
    assert.equal(result.problemId, 7);
    assert.equal(fake.state.problem?.publicationStatus, "DRAFT");
    assert.equal(
      fake.state.problem?.memoryLimitBytes,
      BigInt(validProblem().resourceLimits.memoryLimitBytes)
    );
    assert.equal(fake.state.tests.length, 3);
    assert.equal(fake.state.tests[0].input, "1\n");
    assert.equal(fake.state.tests[0].ordinal, 0);
    assert.equal(fake.state.tests[0].isHidden, false);
    assert.equal(fake.state.tests[1].ordinal, 1);
    assert.equal(fake.state.tests[1].isHidden, true);
    assert.equal(fake.state.mapping?.payloadHash, result.payloadHash);
    assert.deepEqual(fake.state.batchCounters, {
      totalRecords: 1,
      successfulRecords: 1,
      failedRecords: 0,
      unsupportedRecords: 0,
      rejectedRecords: 0,
      skippedRecords: 0,
    });

  });

  it("persists exact source byte limits without deriving or rounding legacy MiB", async () => {
    for (const bytes of [128_000_000, 256_000_000, 512_000_000]) {
      const fake = createFakeDatabase();
      const draft = validProblem();
      draft.resourceLimits.memoryLimitBytes = bytes;

      const result = await persistProblemImportRecord(
        inputFor(draft),
        fake.database
      );

      assert.equal(result.status, "IMPORTED");
      assert.equal(fake.state.problem?.memoryLimitBytes, BigInt(bytes));
      assert.equal(fake.state.problem?.memoryLimit, undefined);
    }
  });

  it("replays the same batch record without duplicating tests or counters", async () => {
    const fake = createFakeDatabase();
    const input = inputFor(validProblem());
    await persistProblemImportRecord(input, fake.database);

    const replay = await persistProblemImportRecord(input, fake.database);

    assert.equal(replay.replayed, true);
    assert.equal(replay.status, "IMPORTED");
    assert.equal(fake.state.records.size, 1);
    assert.equal(fake.state.tests.length, 3);
    assert.equal(fake.state.batchCounters.totalRecords, 1);
  });

  it("rejects a replay that changes the external problem identity", async () => {
    const fake = createFakeDatabase();
    const input = inputFor(validProblem());
    await persistProblemImportRecord(input, fake.database);

    await assert.rejects(
      persistProblemImportRecord(
        { ...input, externalProblemId: "different-problem" },
        fake.database
      ),
      /different identity or payload/
    );
    assert.equal(fake.state.batchCounters.totalRecords, 1);
  });

  it("uses the source content, not provenance timestamps, for payload idempotency", async () => {
    const fake = createFakeDatabase();
    const firstDraft = validProblem();
    await persistProblemImportRecord(inputFor(firstDraft), fake.database);

    const metadataOnlyChange = validProblem();
    if (metadataOnlyChange.provenance.kind !== "imported") {
      throw new Error("Test draft must have imported provenance");
    }
    metadataOnlyChange.provenance.importedAt = "2026-01-02T03:04:05.000Z";
    metadataOnlyChange.provenance.metadata = { revision: 2 };
    const result = await persistProblemImportRecord(
      inputFor(metadataOnlyChange, 1),
      fake.database
    );

    assert.equal(result.status, "SKIPPED");
    assert.equal(result.payloadHash, fake.state.mapping?.payloadHash);
    assert.deepEqual(fake.state.mapping?.sourceMetadata, {
      platform: "example-platform",
      dataset: "example-dataset",
      revision: 2,
    });
    assert.equal(fake.state.batchCounters.successfulRecords, 1);
    assert.equal(fake.state.batchCounters.skippedRecords, 1);
  });

  it("updates source-managed content and tests without changing publication status", async () => {
    const fake = createFakeDatabase();
    const firstDraft = validProblem();
    await persistProblemImportRecord(inputFor(firstDraft), fake.database);
    fake.state.problem!.publicationStatus = "REVIEW";
    fake.state.problem!.reviewStatus = "APPROVED";
    fake.state.problem!.reviewRevision = 4;
    fake.state.problem!.reviewedRevision = 4;

    const changedDraft = {
      ...validProblem(),
      title: "Updated source title",
      tests: [validProblem().tests[0]],
    };
    const result = await persistProblemImportRecord(
      inputFor(changedDraft, 1),
      fake.database
    );

    assert.equal(result.status, "IMPORTED");
    assert.equal(fake.state.problem?.title, "Updated source title");
    assert.equal(fake.state.problem?.publicationStatus, "REVIEW");
    assert.equal(fake.state.problem?.reviewStatus, "UNREVIEWED");
    assert.equal(fake.state.problem?.reviewedRevision, null);
    assert.deepEqual(fake.state.problem?.reviewRevision, { increment: 1 });
    assert.equal(
      fake.state.problem?.memoryLimitBytes,
      BigInt(changedDraft.resourceLimits.memoryLimitBytes)
    );
    assert.equal(fake.state.tests.length, 1);
    assert.equal(fake.state.tests[0].input, "1\n");
    assert.equal(fake.state.batchCounters.successfulRecords, 2);
  });

  it("does not apply changed source content to a published problem", async () => {
    const fake = createFakeDatabase();
    const firstDraft = validProblem();
    await persistProblemImportRecord(inputFor(firstDraft), fake.database);
    fake.state.problem!.publicationStatus = "PUBLISHED";
    const originalHash = fake.state.mapping?.payloadHash;
    const changedDraft = {
      ...validProblem(),
      title: "Changed after publication",
    };

    const result = await persistProblemImportRecord(
      inputFor(changedDraft, 1),
      fake.database
    );

    assert.equal(result.status, "SKIPPED");
    assert.equal(fake.state.problem?.title, firstDraft.title);
    assert.equal(fake.state.problem?.publicationStatus, "PUBLISHED");
    assert.equal(fake.state.mapping?.payloadHash, originalHash);
    assert.equal(fake.state.tests.length, 3);
  });

  it("does not overwrite manually managed problems when a source changes", async () => {
    const fake = createFakeDatabase();
    await persistProblemImportRecord(
      inputFor(validProblem()),
      fake.database
    );
    fake.state.mapping!.contentManagedBySource = false;
    fake.state.problem!.title = "Admin-edited title";

    const changedDraft = {
      ...validProblem(),
      title: "Changed upstream title",
    };
    const result = await persistProblemImportRecord(
      inputFor(changedDraft, 1),
      fake.database
    );

    assert.equal(result.status, "SKIPPED");
    assert.equal(fake.state.problem?.title, "Admin-edited title");
    assert.equal(
      fake.state.problem?.memoryLimitBytes,
      BigInt(validProblem().resourceLimits.memoryLimitBytes)
    );
    assert.equal(fake.state.tests.length, 3);
    assert.equal(fake.state.batchCounters.skippedRecords, 1);
  });

  it("records unsupported inputs without creating problems", async () => {
    const fake = createFakeDatabase();
    const draft: CodeVectorProblemDraft = validProblem();
    draft.tests[0].input = "x".repeat(64 * 1024 + 1);
    const result = await persistProblemImportRecord(
      inputFor(draft),
      fake.database
    );

    assert.equal(result.status, "UNSUPPORTED");
    assert.equal(result.eligibility, "UNSUPPORTED");
    assert.equal(fake.state.problem, undefined);
    assert.ok(fake.state.records.get(0)?.normalizedDraft);
    assert.equal(fake.state.batchCounters.unsupportedRecords, 1);
  });

  it("completes a batch with errors when any record is not ready", async () => {
    const fake = createFakeDatabase();
    const draft: CodeVectorProblemDraft = validProblem();
    draft.tests[0].input = "x".repeat(64 * 1024 + 1);
    await persistProblemImportRecord(inputFor(draft), fake.database);

    const batch = await completeProblemImportBatch(
      "batch-1",
      fake.database
    );

    assert.equal(batch.status, "COMPLETED_WITH_ERRORS");
    assert.equal(fake.state.batchStatus, "COMPLETED_WITH_ERRORS");
  });

  it("records and counts explicit processing failures idempotently", async () => {
    const fake = createFakeDatabase();
    const input = {
      batchId: "batch-1",
      recordIndex: 0,
      externalProblemId: "problem-1",
      payloadHash: "a".repeat(64),
      failureReason: "Source record could not be normalized",
    };

    const first = await recordFailedProblemImportRecord(input, fake.database);
    const replay = await recordFailedProblemImportRecord(input, fake.database);

    assert.equal(first.status, "FAILED");
    assert.equal(first.replayed, false);
    assert.equal(replay.replayed, true);
    assert.equal(fake.state.batchCounters.failedRecords, 1);
    assert.equal(fake.state.batchCounters.totalRecords, 1);
  });
});
