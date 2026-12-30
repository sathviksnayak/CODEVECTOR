import "dotenv/config";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { validateCodeVectorProblem } from "@/types/problem-import";
import { validateProblemDraft } from "@/lib/problem-import/validation";
import {
  completeProblemImportBatch,
  createProblemImportBatch,
  persistProblemImportRecord,
  recordFailedProblemImportRecord,
} from "@/lib/problem-import/persistence";
import { codeVectorInternalSeed } from "./codevector-internal-seed";

const SOURCE_KEY = "codevector-internal";
const SOURCE_NAME = "CodeVector Original Problem Set";
const SOURCE_HOMEPAGE_URL = "https://github.com/sathviksnayak/CODEVECTOR";
const JUDGE_URL = process.env.JUDGE_SERVER_URL ?? "http://127.0.0.1:4000";

function getMode(): string {
  const index = process.argv.indexOf("--mode");
  return index < 0 ? "validate" : process.argv[index + 1] ?? "";
}

function validateSeed() {
  if (codeVectorInternalSeed.length !== 10) {
    throw new Error(`Expected exactly 10 seed records; found ${codeVectorInternalSeed.length}`);
  }

  const reports = codeVectorInternalSeed.map((entry) => {
    const canonical = validateCodeVectorProblem(entry.draft);
    if (!canonical.success) {
      throw new Error(
        `${entry.externalId} failed canonical validation: ${JSON.stringify(canonical.diagnostics)}`
      );
    }

    const validation = validateProblemDraft(canonical.problem, {
      requiredLanguage: "CPP17",
    });
    if (validation.eligibility !== "READY") {
      throw new Error(
        `${entry.externalId} is ${validation.eligibility}: ${JSON.stringify(validation.diagnostics)}`
      );
    }
    if (
      !entry.draft.tests.some((test) => test.visibility === "SAMPLE") ||
      !entry.draft.tests.some((test) => test.visibility === "HIDDEN")
    ) {
      throw new Error(`${entry.externalId} must include sample and hidden tests`);
    }
    if (
      entry.draft.tests.length > 100 ||
      entry.draft.tests.some(
        (test) =>
          Buffer.byteLength(test.input, "utf8") > 64 * 1024 ||
          Buffer.byteLength(test.expectedOutput, "utf8") > 64 * 1024
      )
    ) {
      throw new Error(`${entry.externalId} exceeds judge test-data limits`);
    }
    if (entry.draft.judge.mode !== "STANDARD_IO") {
      throw new Error(`${entry.externalId} is not standard-I/O judge compatible`);
    }
    if (entry.draft.provenance.kind !== "imported" ||
        entry.draft.provenance.platform !== "CodeVector" ||
        entry.draft.provenance.externalId !== entry.externalId) {
      throw new Error(`${entry.externalId} has invalid internal-source attribution`);
    }

    return {
      externalId: entry.externalId,
      slug: entry.draft.slug,
      title: entry.draft.title,
      difficulty: entry.draft.difficulty,
      timeLimitMs: entry.draft.resourceLimits.timeLimitMs,
      memoryLimitBytes: entry.draft.resourceLimits.memoryLimitBytes,
      sampleTests: entry.draft.tests.filter((test) => test.visibility === "SAMPLE").length,
      hiddenTests: entry.draft.tests.filter((test) => test.visibility === "HIDDEN").length,
      totalTests: entry.draft.tests.length,
      validation: validation.eligibility,
      warnings: validation.diagnostics
        .filter((diagnostic) => diagnostic.severity === "WARNING")
        .map((diagnostic) => diagnostic.code),
    };
  });

  const slugs = reports.map((report) => report.slug);
  const externalIds = reports.map((report) => report.externalId);
  if (new Set(slugs).size !== 10 || new Set(externalIds).size !== 10) {
    throw new Error("Seed slugs and external IDs must each be unique");
  }

  return reports;
}

async function getDatabaseIdentity() {
  const [identity] = await prisma.$queryRaw<
    Array<{ database_name: string; schema_name: string }>
  >`SELECT current_database() AS database_name, current_schema() AS schema_name`;
  if (!identity) {
    throw new Error("Could not establish the configured PostgreSQL database identity");
  }
  return identity;
}

async function inspectCollisions() {
  const source = await prisma.problemSource.findUnique({
    where: { key: SOURCE_KEY },
    select: { id: true },
  });
  const externalIds = codeVectorInternalSeed.map((entry) => entry.externalId);
  const slugs = codeVectorInternalSeed.map((entry) => entry.draft.slug);

  const mappings = source
    ? await prisma.problemSourceMapping.findMany({
        where: {
          sourceId: source.id,
          externalProblemId: { in: externalIds },
        },
        select: {
          externalProblemId: true,
          problemId: true,
          problem: { select: { id: true, slug: true, title: true, publicationStatus: true } },
        },
      })
    : [];
  const problems = await prisma.problem.findMany({
    where: { slug: { in: slugs } },
    select: {
      id: true,
      slug: true,
      title: true,
      publicationStatus: true,
      sourceMappings: {
        where: { source: { key: SOURCE_KEY } },
        select: { externalProblemId: true },
      },
    },
  });

  const mappingsByExternalId = new Map(
    mappings.map((mapping) => [mapping.externalProblemId, mapping])
  );
  const problemsBySlug = new Map(
    problems.map((problem) => [problem.slug, problem])
  );
  const conflicts: string[] = [];

  for (const entry of codeVectorInternalSeed) {
    const mapping = mappingsByExternalId.get(entry.externalId);
    const problem = problemsBySlug.get(entry.draft.slug);
    if (mapping && mapping.problem?.slug !== entry.draft.slug) {
      conflicts.push(
        `${entry.externalId} is mapped to ${mapping.problem?.slug ?? "no problem"}`
      );
    }
    if (
      problem &&
      (!mapping || mapping.problemId !== problem.id ||
        !problem.sourceMappings.some(
          (existing) => existing.externalProblemId === entry.externalId
        ))
    ) {
      conflicts.push(`${entry.draft.slug} is already used by an unrelated problem`);
    }
  }

  return {
    sourceId: source?.id ?? null,
    mappings,
    problems,
    conflicts,
  };
}

async function verifySolutions() {
  const secret = process.env.JUDGE_SERVER_SECRET;
  if (!secret) {
    throw new Error("JUDGE_SERVER_SECRET is required to verify seed solutions through the judge");
  }

  const results = [];
  for (const entry of codeVectorInternalSeed) {
    const response = await fetch(`${JUDGE_URL}/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-judge-secret": secret,
      },
      body: JSON.stringify({
        code: entry.referenceSolution,
        testCases: entry.draft.tests.map((test) => ({
          input: test.input,
          expectedOutput: test.expectedOutput,
        })),
        timeLimit: entry.draft.resourceLimits.timeLimitMs,
        memoryLimitBytes: entry.draft.resourceLimits.memoryLimitBytes,
      }),
      signal: AbortSignal.timeout(90_000),
    });
    const result = await response.json() as {
      allPassed?: boolean;
      compileError?: string;
      results?: Array<{ verdict: string }>;
    };
    const verdicts = result.results?.map((test) => test.verdict) ?? [];
    if (
      !response.ok ||
      result.compileError ||
      !result.allPassed ||
      verdicts.length !== entry.draft.tests.length ||
      verdicts.some((verdict) => verdict !== "AC")
    ) {
      throw new Error(
        `${entry.externalId} reference solution failed: HTTP ${response.status}, ${JSON.stringify(result)}`
      );
    }
    results.push({
      externalId: entry.externalId,
      title: entry.draft.title,
      testCount: verdicts.length,
      verdicts,
    });
  }

  return results;
}

async function importSeed() {
  const identity = await getDatabaseIdentity();
  const collisionState = await inspectCollisions();
  if (collisionState.conflicts.length > 0) {
    throw new Error(`Seed identity collision: ${collisionState.conflicts.join("; ")}`);
  }

  const batch = await createProblemImportBatch({
    sourceKey: SOURCE_KEY,
    sourceName: SOURCE_NAME,
    sourceHomepageUrl: SOURCE_HOMEPAGE_URL,
    executionMetadata: {
      source: SOURCE_KEY,
      originalContent: true,
      externalProblemIds: codeVectorInternalSeed.map((entry) => entry.externalId),
      database: identity.database_name,
      schema: identity.schema_name,
    },
  });
  const outcomes = [];

  for (let recordIndex = 0; recordIndex < codeVectorInternalSeed.length; recordIndex += 1) {
    const entry = codeVectorInternalSeed[recordIndex];
    const validation = validateProblemDraft(entry.draft, {
      requiredLanguage: "CPP17",
    });
    try {
      const outcome = await persistProblemImportRecord({
        batchId: batch.id,
        recordIndex,
        externalProblemId: entry.externalId,
        draft: entry.draft,
        validation,
      });
      outcomes.push({
        externalId: entry.externalId,
        title: entry.draft.title,
        status: outcome.status,
        problemId: outcome.problemId,
        replayedWithinBatch: outcome.replayed,
      });
    } catch (error) {
      const failureReason = error instanceof Error ? error.message : String(error);
      const payloadHash = createHash("sha256")
        .update(JSON.stringify(entry.draft))
        .digest("hex");
      await recordFailedProblemImportRecord({
        batchId: batch.id,
        recordIndex,
        externalProblemId: entry.externalId,
        payloadHash,
        failureReason,
      });
      outcomes.push({
        externalId: entry.externalId,
        title: entry.draft.title,
        status: "FAILED",
        problemId: undefined,
        replayedWithinBatch: false,
      });
    }
  }

  const completed = await completeProblemImportBatch(batch.id);
  const summary = {
    database: identity,
    sourceKey: SOURCE_KEY,
    batchId: batch.id,
    batchStatus: completed.status,
    outcomes,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (
    outcomes.length !== codeVectorInternalSeed.length ||
    outcomes.some((outcome) => outcome.status !== "IMPORTED" && outcome.status !== "SKIPPED")
  ) {
    throw new Error("Seed import did not produce ten imported or idempotently skipped records");
  }
}

async function verifyDatabase() {
  const identity = await getDatabaseIdentity();
  const source = await prisma.problemSource.findUnique({
    where: { key: SOURCE_KEY },
    select: { id: true },
  });
  if (!source) {
    throw new Error(`Problem source ${SOURCE_KEY} does not exist`);
  }

  const ids = codeVectorInternalSeed.map((entry) => entry.externalId);
  const mappings = await prisma.problemSourceMapping.findMany({
    where: { sourceId: source.id, externalProblemId: { in: ids } },
    include: {
      problem: {
        include: {
          testCases: { orderBy: { ordinal: "asc" } },
        },
      },
    },
    orderBy: { externalProblemId: "asc" },
  });
  const batches = await prisma.problemImportBatch.findMany({
    where: { sourceId: source.id },
    orderBy: { startedAt: "desc" },
    take: 2,
    include: {
      records: {
        orderBy: { recordIndex: "asc" },
        select: {
          externalProblemId: true,
          status: true,
          eligibility: true,
          problemId: true,
          normalizedDraft: true,
        },
      },
    },
  });

  const problemsByExternalId = new Map(
    mappings.map((mapping) => [mapping.externalProblemId, mapping])
  );
  const errors: string[] = [];
  let totalTests = 0;
  let sampleTests = 0;
  let hiddenTests = 0;

  if (mappings.length !== 10) {
    errors.push(`Expected 10 source mappings, found ${mappings.length}`);
  }

  for (const entry of codeVectorInternalSeed) {
    const mapping = problemsByExternalId.get(entry.externalId);
    const problem = mapping?.problem;
    if (!mapping || !problem) {
      errors.push(`${entry.externalId} has no mapped Problem`);
      continue;
    }
    if (
      problem.slug !== entry.draft.slug ||
      problem.title !== entry.draft.title ||
      problem.publicationStatus !== "DRAFT" ||
      problem.timeLimit !== entry.draft.resourceLimits.timeLimitMs ||
      problem.memoryLimitBytes !== BigInt(entry.draft.resourceLimits.memoryLimitBytes)
    ) {
      errors.push(`${entry.externalId} has mismatched Problem fields or publication state`);
    }
    const metadata = mapping.sourceMetadata;
    if (
      typeof metadata !== "object" ||
      metadata === null ||
      !("contentOrigin" in metadata) ||
      metadata.contentOrigin !== SOURCE_KEY
    ) {
      errors.push(`${entry.externalId} source attribution metadata is missing`);
    }
    if (!mapping.contentManagedBySource) {
      errors.push(`${entry.externalId} mapping is not source-managed`);
    }
    if ("licenseMetadata" in mapping && mapping.licenseMetadata !== null) {
      errors.push(`${entry.externalId} unexpectedly has third-party license metadata`);
    }

    const expectedTests = entry.draft.tests;
    const actualTests = problem.testCases;
    totalTests += actualTests.length;
    sampleTests += actualTests.filter((test) => !test.isHidden).length;
    hiddenTests += actualTests.filter((test) => test.isHidden).length;
    if (actualTests.length !== expectedTests.length) {
      errors.push(`${entry.externalId} has ${actualTests.length} tests, expected ${expectedTests.length}`);
    }
    for (let index = 0; index < expectedTests.length; index += 1) {
      const expected = expectedTests[index];
      const actual = actualTests[index];
      if (
        !actual ||
        actual.ordinal !== expected.ordinal ||
        actual.input !== expected.input ||
        actual.output !== expected.expectedOutput ||
        actual.isHidden !== (expected.visibility === "HIDDEN") ||
        actual.origin !== expected.origin
      ) {
        errors.push(`${entry.externalId} test ${index} differs from its authored seed`);
      }
      if (actual?.origin === "GENERATED") {
        errors.push(`${entry.externalId} contains a generated test`);
      }
    }
  }

  const recordHasReferenceSolution = (record: { normalizedDraft: unknown }) =>
    typeof record.normalizedDraft === "object" &&
    record.normalizedDraft !== null &&
    "referenceSolution" in record.normalizedDraft;
  if (batches.length < 1 || batches.length > 2) {
    errors.push(`Expected one initial batch or an initial and replay batch; found ${batches.length}`);
  } else {
    const initialBatch = batches[batches.length - 1];
    if (
      initialBatch.records.length !== 10 ||
      initialBatch.successfulRecords !== 10 ||
      initialBatch.skippedRecords !== 0 ||
      initialBatch.failedRecords !== 0 ||
      initialBatch.unsupportedRecords !== 0 ||
      initialBatch.rejectedRecords !== 0
    ) {
      errors.push("Initial import batch counters/statuses do not show ten successful records");
    }
    const replayBatch = batches[0];
    if (batches.length === 2 && (
      replayBatch.records.length !== 10 ||
      replayBatch.successfulRecords !== 0 ||
      replayBatch.skippedRecords !== 10 ||
      replayBatch.failedRecords !== 0 ||
      replayBatch.unsupportedRecords !== 0 ||
      replayBatch.rejectedRecords !== 0
    )) {
      errors.push("Replay batch counters/statuses do not show ten idempotent skips");
    }
    const records = batches.flatMap((batch) => batch.records);
    for (const record of records) {
      if (
        record.eligibility !== "READY" ||
        record.problemId === null ||
        recordHasReferenceSolution(record)
      ) {
        errors.push(`${record.externalProblemId} has an invalid record status or persisted reference solution`);
      }
    }
    if (initialBatch.records.some((record) => record.status !== "IMPORTED")) {
      errors.push("Initial per-record statuses do not all show IMPORTED");
    }
    if (batches.length === 2 &&
      replayBatch.records.some((record) => record.status !== "SKIPPED")) {
      errors.push("Per-record statuses do not match initial import and replay expectations");
    }
  }

  const result = {
    database: identity,
    sourceKey: SOURCE_KEY,
    mappings: mappings.length,
    problems: mappings.filter((mapping) => mapping.problem !== null).length,
    unpublishedProblems: mappings.filter(
      (mapping) => mapping.problem?.publicationStatus === "DRAFT"
    ).length,
    totalTests,
    sampleTests,
    hiddenTests,
    generatedTests: mappings.reduce(
      (count, mapping) =>
        count +
        (mapping.problem?.testCases.filter((test) => test.origin === "GENERATED").length ?? 0),
      0
    ),
    batches: batches.map((batch) => ({
      id: batch.id,
      status: batch.status,
      totalRecords: batch.totalRecords,
      successfulRecords: batch.successfulRecords,
      skippedRecords: batch.skippedRecords,
      failedRecords: batch.failedRecords,
      recordStatuses: batch.records.map((record) => ({
        externalProblemId: record.externalProblemId,
        status: record.status,
      })),
    })),
    errors,
  };
  console.log(JSON.stringify(result, null, 2));
  if (errors.length > 0) {
    throw new Error("Database verification failed");
  }
}

async function main() {
  const mode = getMode();
  if (mode === "validate") {
    console.log(JSON.stringify({ records: validateSeed() }, null, 2));
    return;
  }
  if (mode === "preflight") {
    const [database, collisions] = await Promise.all([
      getDatabaseIdentity(),
      inspectCollisions(),
    ]);
    const result = {
      database,
      sourceKey: SOURCE_KEY,
      expectedRecords: codeVectorInternalSeed.map((entry) => ({
        externalId: entry.externalId,
        slug: entry.draft.slug,
        title: entry.draft.title,
      })),
      existingMappings: collisions.mappings.length,
      existingSlugProblems: collisions.problems.length,
      conflicts: collisions.conflicts,
    };
    console.log(JSON.stringify(result, null, 2));
    if (collisions.conflicts.length > 0) {
      throw new Error("Seed identities conflict with existing database records");
    }
    return;
  }
  if (mode === "verify-solutions") {
    console.log(JSON.stringify({ solutions: await verifySolutions() }, null, 2));
    return;
  }
  if (mode === "import") {
    validateSeed();
    await importSeed();
    return;
  }
  if (mode === "verify-db") {
    await verifyDatabase();
    return;
  }
  throw new Error(`Unknown mode "${mode}"; use validate, preflight, verify-solutions, import, or verify-db`);
}

main()
  .catch((error: unknown) => {
    console.error(
      `CodeVector seed operation failed: ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
