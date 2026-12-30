import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import type {
  ProblemImportBatchStatus,
  ProblemImportEligibility,
  ProblemImportRecordStatus,
} from "@/generated/prisma/client";
import {
  validateCodeVectorProblem,
  type CodeVectorProblemDraft,
  type JsonValue,
} from "@/types/problem-import";
import {
  isCanonicalProblemDraft,
  type ProblemValidationReport,
} from "./validation";

export type ProblemImportTransaction = Pick<
  Prisma.TransactionClient,
  | "problem"
  | "problemImportBatch"
  | "problemImportRecord"
  | "problemSource"
  | "problemSourceMapping"
  | "testCase"
>;

export interface ProblemImportPersistenceDatabase {
  transaction<T>(
    callback: (tx: ProblemImportTransaction) => Promise<T>
  ): Promise<T>;
}

const database: ProblemImportPersistenceDatabase = {
  transaction: (callback) =>
    prisma.$transaction(
      (tx) => callback(tx),
      { isolationLevel: "Serializable" }
    ),
};

export interface CreateProblemImportBatchInput {
  sourceKey: string;
  sourceName: string;
  sourceHomepageUrl?: string;
  requestedByUserId?: number;
  executionMetadata?: JsonValue;
}

export interface PersistProblemImportRecordInput {
  batchId: string;
  recordIndex: number;
  externalProblemId: string;
  draft: unknown;
  validation: ProblemValidationReport;
}

export interface RecordFailedProblemImportInput {
  batchId: string;
  recordIndex: number;
  externalProblemId: string;
  payloadHash: string;
  failureReason: string;
}

export interface PersistProblemImportRecordResult {
  status: ProblemImportRecordStatus;
  eligibility: ProblemImportEligibility;
  payloadHash: string;
  problemId?: number;
  replayed: boolean;
}

export interface FailedProblemImportRecordResult {
  status: "FAILED";
  eligibility: null;
  payloadHash: string;
  replayed: boolean;
}

function stableJson(value: unknown): string {
  function sortObjectKeys(input: unknown): unknown {
    if (Array.isArray(input)) {
      return input.map(sortObjectKeys);
    }

    if (typeof input !== "object" || input === null) {
      return input;
    }

    const record = input as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, sortObjectKeys(record[key])])
    );
  }

  const serialized = JSON.stringify(sortObjectKeys(value));
  if (serialized === undefined) {
    throw new TypeError("Import payload must be JSON serializable");
  }
  return serialized;
}

function toInputJson(value: unknown): Prisma.InputJsonValue {
  const parsed: unknown = JSON.parse(stableJson(value));
  return parsed as Prisma.InputJsonValue;
}

function hashPayload(serializedDraft: string): string {
  return createHash("sha256").update(serializedDraft).digest("hex");
}

function hashDraftContent(draft: CodeVectorProblemDraft): string {
  const content = Object.fromEntries(
    Object.entries(draft).filter(([key]) => key !== "provenance")
  );
  return hashPayload(stableJson(content));
}

function isRetryableConflict(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }

  return error.code === "P2002" || error.code === "P2034";
}

function getEligibility(
  canonicalDiagnostics: ReturnType<typeof validateCodeVectorProblem>["diagnostics"],
  validation: ProblemValidationReport
): ProblemImportEligibility {
  if (
    validation.eligibility === "REJECTED" ||
    canonicalDiagnostics.some((diagnostic) => diagnostic.kind === "fatal")
  ) {
    return "REJECTED";
  }

  if (
    validation.eligibility === "UNSUPPORTED" ||
    canonicalDiagnostics.some((diagnostic) => diagnostic.kind === "unsupported")
  ) {
    return "UNSUPPORTED";
  }

  return "READY";
}

function toSourceMetadata(
  draft: CodeVectorProblemDraft
): Prisma.InputJsonValue | undefined {
  if (draft.provenance.kind !== "imported") {
    return undefined;
  }

  return toInputJson({
    platform: draft.provenance.platform,
    dataset: draft.provenance.dataset,
    ...(draft.provenance.metadata ?? {}),
  });
}

function toLicenseMetadata(
  draft: CodeVectorProblemDraft
): Prisma.InputJsonValue | undefined {
  if (draft.provenance.kind !== "imported" || !draft.provenance.license) {
    return undefined;
  }

  return toInputJson(draft.provenance.license);
}

function problemFields(
  draft: CodeVectorProblemDraft,
  difficulty: NonNullable<CodeVectorProblemDraft["difficulty"]>
) {
  const sample = draft.tests.find((test) => test.visibility === "SAMPLE");

  return {
    slug: draft.slug,
    title: draft.title,
    statement: draft.statement.content,
    statementFormat:
      draft.statement.format === "markdown"
        ? ("MARKDOWN" as const)
        : ("PLAIN_TEXT" as const),
    inputFormat: draft.statement.inputFormat,
    outputFormat: draft.statement.outputFormat,
    difficulty,
    example: sample
      ? `Input:\n${sample.input}\n\nOutput:\n${sample.expectedOutput}`
      : "",
    constraints: draft.statement.constraints ?? "",
    timeLimit: draft.resourceLimits.timeLimitMs,
    memoryLimitBytes: BigInt(draft.resourceLimits.memoryLimitBytes),
    tags: draft.tags ?? [],
  };
}

async function replaceTestCases(
  tx: ProblemImportTransaction,
  problemId: number,
  draft: CodeVectorProblemDraft
): Promise<void> {
  await tx.testCase.deleteMany({ where: { problemId } });
  await tx.testCase.createMany({
    data: draft.tests.map((test) => ({
      problemId,
      input: test.input,
      output: test.expectedOutput,
      isHidden: test.visibility === "HIDDEN",
      ordinal: test.ordinal,
      origin: test.origin,
      testGroup: test.testGroup,
    })),
  });
}

function counterUpdate(
  status: ProblemImportRecordStatus
): Prisma.ProblemImportBatchUpdateInput {
  const data: Prisma.ProblemImportBatchUpdateInput = {
    totalRecords: { increment: 1 },
  };

  switch (status) {
    case "IMPORTED":
      data.successfulRecords = { increment: 1 };
      break;
    case "UNSUPPORTED":
      data.unsupportedRecords = { increment: 1 };
      break;
    case "REJECTED":
      data.rejectedRecords = { increment: 1 };
      break;
    case "FAILED":
      data.failedRecords = { increment: 1 };
      break;
    case "SKIPPED":
      data.skippedRecords = { increment: 1 };
      break;
    default:
      throw new Error(`Cannot count non-terminal import status: ${status}`);
  }

  return data;
}

export async function createProblemImportBatch(
  input: CreateProblemImportBatchInput,
  store: ProblemImportPersistenceDatabase = database
): Promise<{ id: string; sourceId: string }> {
  if (!input.sourceKey.trim() || !input.sourceName.trim()) {
    throw new TypeError("Source key and name must not be empty");
  }

  return store.transaction(async (tx) => {
    const source = await tx.problemSource.upsert({
      where: { key: input.sourceKey },
      create: {
        key: input.sourceKey,
        name: input.sourceName,
        homepageUrl: input.sourceHomepageUrl,
      },
      update: {},
      select: { id: true },
    });

    const batch = await tx.problemImportBatch.create({
      data: {
        sourceId: source.id,
        requestedByUserId: input.requestedByUserId,
        executionMetadata:
          input.executionMetadata === undefined
            ? undefined
            : toInputJson(input.executionMetadata),
      },
      select: { id: true, sourceId: true },
    });

    return batch;
  });
}

export async function persistProblemImportRecord(
  input: PersistProblemImportRecordInput,
  store: ProblemImportPersistenceDatabase = database
): Promise<PersistProblemImportRecordResult> {
  if (!Number.isInteger(input.recordIndex) || input.recordIndex < 0) {
    throw new TypeError("recordIndex must be a non-negative integer");
  }
  if (!input.externalProblemId.trim()) {
    throw new TypeError("externalProblemId must not be empty");
  }

  const serializedInput = stableJson(input.draft);
  const canonical = validateCodeVectorProblem(input.draft);
  const draft = canonical.success
    ? canonical.problem
    : isCanonicalProblemDraft(input.draft)
      ? input.draft
      : undefined;
  const payloadHash = draft
    ? hashDraftContent(draft)
    : hashPayload(serializedInput);
  const diagnostics: unknown[] = [
    ...canonical.diagnostics,
    ...input.validation.diagnostics,
  ];
  let eligibility = getEligibility(canonical.diagnostics, input.validation);

  if (draft && draft.difficulty === undefined) {
    eligibility = "REJECTED";
    diagnostics.push({
      kind: "fatal",
      code: "missing-difficulty",
      message: "A difficulty must be assigned before creating a Problem record",
      path: ["difficulty"],
    });
  }

  if (
    draft &&
    (draft.provenance.kind !== "imported" ||
      (draft.provenance.externalId !== undefined &&
        draft.provenance.externalId !== input.externalProblemId))
  ) {
    eligibility = "REJECTED";
    diagnostics.push({
      kind: "fatal",
      code: "source-identity-mismatch",
      message: "The imported draft must match the requested source identity",
      path: ["provenance", "externalId"],
    });
  }

  const normalizedDraft =
    draft === undefined ? undefined : toInputJson(draft);
  const diagnosticsJson = toInputJson(diagnostics);
  const sourceMetadata = draft ? toSourceMetadata(draft) : undefined;
  const licenseMetadata = draft ? toLicenseMetadata(draft) : undefined;
  const sourceUrl =
    draft?.provenance.kind === "imported"
      ? draft.provenance.originalUrl
      : undefined;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await store.transaction(async (tx) => {
        const attemptDiagnostics = [...diagnostics];
        const batch = await tx.problemImportBatch.findUnique({
          where: { id: input.batchId },
          select: { id: true, sourceId: true, status: true },
        });
        if (!batch) {
          throw new Error(`Import batch not found: ${input.batchId}`);
        }
        if (batch.status !== "RUNNING") {
          throw new Error(`Import batch is not running: ${input.batchId}`);
        }

        const existingAttempt = await tx.problemImportRecord.findUnique({
          where: {
            batchId_recordIndex: {
              batchId: input.batchId,
              recordIndex: input.recordIndex,
            },
          },
          select: {
            externalProblemId: true,
            payloadHash: true,
            status: true,
            eligibility: true,
            problemId: true,
          },
        });

        if (existingAttempt) {
          if (
            existingAttempt.externalProblemId !== input.externalProblemId ||
            existingAttempt.payloadHash !== payloadHash
          ) {
            throw new Error(
              `Import record index ${input.recordIndex} already has a different identity or payload`
            );
          }
          if (!existingAttempt.eligibility) {
            throw new Error("Existing import record has no eligibility");
          }

          return {
            status: existingAttempt.status,
            eligibility: existingAttempt.eligibility,
            payloadHash,
            problemId: existingAttempt.problemId ?? undefined,
            replayed: true,
          };
        }

        if (!draft || eligibility !== "READY" || draft.difficulty === undefined) {
          const status: ProblemImportRecordStatus =
            eligibility === "UNSUPPORTED" ? "UNSUPPORTED" : "REJECTED";
          await tx.problemImportRecord.create({
            data: {
              batchId: input.batchId,
              recordIndex: input.recordIndex,
              externalProblemId: input.externalProblemId,
              status,
              eligibility,
              payloadHash,
              normalizedDraft,
              diagnostics: diagnosticsJson,
              completedAt: new Date(),
            },
          });
          await tx.problemImportBatch.update({
            where: { id: input.batchId },
            data: counterUpdate(status),
          });
          return { status, eligibility, payloadHash, replayed: false };
        }

        const mapping = await tx.problemSourceMapping.findUnique({
          where: {
            sourceId_externalProblemId: {
              sourceId: batch.sourceId,
              externalProblemId: input.externalProblemId,
            },
          },
          select: {
            id: true,
            problemId: true,
            payloadHash: true,
            contentManagedBySource: true,
            problem: {
              select: { publicationStatus: true },
            },
          },
        });

        let status: ProblemImportRecordStatus = "IMPORTED";
        let problemId = mapping?.problemId ?? undefined;
        const now = new Date();

        if (
          mapping?.problemId !== null &&
          mapping?.problemId !== undefined &&
          mapping.payloadHash === payloadHash
        ) {
          status = "SKIPPED";
          await tx.problemSourceMapping.update({
            where: { id: mapping.id },
            data: {
              lastSeenAt: now,
              sourceUrl,
              sourceMetadata,
              licenseMetadata,
            },
          });
        } else if (mapping?.problem?.publicationStatus === "PUBLISHED") {
          status = "SKIPPED";
          attemptDiagnostics.push({
            severity: "WARNING",
            code: "published-source-update-needs-review",
            message:
              "Source changes were recorded but not applied because the problem is published",
          });
          await tx.problemSourceMapping.update({
            where: { id: mapping.id },
            data: {
              lastSeenAt: now,
              sourceUrl,
              sourceMetadata,
              licenseMetadata,
            },
          });
        } else if (mapping && !mapping.contentManagedBySource) {
          status = "SKIPPED";
          attemptDiagnostics.push({
            severity: "WARNING",
            code: "source-update-needs-review",
            message:
              "Source changes were recorded but not applied because this problem has been manually edited",
          });
          await tx.problemSourceMapping.update({
            where: { id: mapping.id },
            data: {
              lastSeenAt: now,
              sourceUrl,
              sourceMetadata,
              licenseMetadata,
            },
          });
        } else {
          const difficulty = draft.difficulty;
          if (difficulty === undefined) {
            throw new Error("Persistable import draft has no difficulty");
          }
          const fields = problemFields(draft, difficulty);

          if (problemId !== undefined) {
            await tx.problem.update({
              where: { id: problemId },
              data: {
                ...fields,
                reviewRevision: { increment: 1 },
                reviewStatus: "UNREVIEWED",
                reviewedRevision: null,
                reviewChecklist: Prisma.DbNull,
                reviewedAt: null,
                reviewedBy: { disconnect: true },
                rejectionReason: null,
              },
            });
            await replaceTestCases(tx, problemId, draft);
          } else {
            const problem = await tx.problem.create({
              data: {
                ...fields,
                publicationStatus: "DRAFT",
              },
              select: { id: true },
            });
            problemId = problem.id;
            await replaceTestCases(tx, problemId, draft);
          }

          const mappingData = {
            problemId,
            sourceUrl,
            sourceMetadata,
            licenseMetadata,
            payloadHash,
            contentManagedBySource: true,
            lastSeenAt: now,
            lastImportedAt: now,
          };

          if (mapping) {
            await tx.problemSourceMapping.update({
              where: { id: mapping.id },
              data: mappingData,
            });
          } else {
            await tx.problemSourceMapping.create({
              data: {
                ...mappingData,
                sourceId: batch.sourceId,
                externalProblemId: input.externalProblemId,
              },
            });
          }
        }

        const finalDiagnostics =
          attemptDiagnostics.length === 0
            ? undefined
            : toInputJson(attemptDiagnostics);
        await tx.problemImportRecord.create({
          data: {
            batchId: input.batchId,
            recordIndex: input.recordIndex,
            externalProblemId: input.externalProblemId,
            mappingId: mapping?.id,
            problemId,
            status,
            eligibility,
            payloadHash,
            normalizedDraft,
            diagnostics: finalDiagnostics,
            completedAt: now,
          },
        });
        await tx.problemImportBatch.update({
          where: { id: input.batchId },
          data: counterUpdate(status),
        });

        return {
          status,
          eligibility,
          payloadHash,
          problemId,
          replayed: false,
        };
      });
    } catch (error) {
      if (!isRetryableConflict(error) || attempt === 2) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }

  throw new Error("Import transaction retry limit exceeded");
}

export async function recordFailedProblemImportRecord(
  input: RecordFailedProblemImportInput,
  store: ProblemImportPersistenceDatabase = database
): Promise<FailedProblemImportRecordResult> {
  if (!Number.isInteger(input.recordIndex) || input.recordIndex < 0) {
    throw new TypeError("recordIndex must be a non-negative integer");
  }
  if (!input.externalProblemId.trim()) {
    throw new TypeError("externalProblemId must not be empty");
  }
  if (!/^[a-f0-9]{64}$/.test(input.payloadHash)) {
    throw new TypeError("payloadHash must be a lowercase SHA-256 digest");
  }
  if (!input.failureReason.trim()) {
    throw new TypeError("failureReason must not be empty");
  }

  return store.transaction(async (tx) => {
    const batch = await tx.problemImportBatch.findUnique({
      where: { id: input.batchId },
      select: { id: true, status: true },
    });
    if (!batch) {
      throw new Error(`Import batch not found: ${input.batchId}`);
    }
    if (batch.status !== "RUNNING") {
      throw new Error(`Import batch is not running: ${input.batchId}`);
    }

    const existing = await tx.problemImportRecord.findUnique({
      where: {
        batchId_recordIndex: {
          batchId: input.batchId,
          recordIndex: input.recordIndex,
        },
      },
      select: {
        externalProblemId: true,
        payloadHash: true,
        status: true,
        eligibility: true,
      },
    });
    if (existing) {
      if (
        existing.externalProblemId !== input.externalProblemId ||
        existing.payloadHash !== input.payloadHash
      ) {
        throw new Error(
          `Import record index ${input.recordIndex} already has a different identity or payload`
        );
      }
      if (existing.status !== "FAILED" || existing.eligibility !== null) {
        throw new Error(
          `Import record index ${input.recordIndex} already has a non-failure outcome`
        );
      }
      return {
        status: "FAILED",
        eligibility: null,
        payloadHash: input.payloadHash,
        replayed: true,
      };
    }

    await tx.problemImportRecord.create({
      data: {
        batchId: input.batchId,
        recordIndex: input.recordIndex,
        externalProblemId: input.externalProblemId,
        status: "FAILED",
        eligibility: null,
        payloadHash: input.payloadHash,
        failureReason: input.failureReason,
        diagnostics: toInputJson([
          {
            severity: "ERROR",
            code: "import-processing-failed",
            message: input.failureReason,
          },
        ]),
        completedAt: new Date(),
      },
    });
    await tx.problemImportBatch.update({
      where: { id: input.batchId },
      data: counterUpdate("FAILED"),
    });

    return {
      status: "FAILED",
      eligibility: null,
      payloadHash: input.payloadHash,
      replayed: false,
    };
  });
}

export async function completeProblemImportBatch(
  batchId: string,
  store: ProblemImportPersistenceDatabase = database
): Promise<{ id: string; status: ProblemImportBatchStatus }> {
  return store.transaction(async (tx) => {
    const batch = await tx.problemImportBatch.findUnique({
      where: { id: batchId },
      select: {
        id: true,
        status: true,
        failedRecords: true,
        unsupportedRecords: true,
        rejectedRecords: true,
      },
    });
    if (!batch) {
      throw new Error(`Import batch not found: ${batchId}`);
    }
    if (batch.status !== "RUNNING") {
      throw new Error(`Import batch is not running: ${batchId}`);
    }

    const status: ProblemImportBatchStatus =
      batch.failedRecords + batch.unsupportedRecords + batch.rejectedRecords > 0
        ? "COMPLETED_WITH_ERRORS"
        : "COMPLETED";
    const completed = await tx.problemImportBatch.update({
      where: { id: batchId },
      data: { status, completedAt: new Date() },
      select: { id: true, status: true },
    });
    return completed;
  });
}
