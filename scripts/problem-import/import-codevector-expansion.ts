import "dotenv/config";
import { createHash } from "node:crypto";
import { access, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { validateCodeVectorProblem } from "@/types/problem-import";
import {
  completeProblemImportBatch,
  createProblemImportBatch,
  persistProblemImportRecord,
  recordFailedProblemImportRecord,
} from "@/lib/problem-import/persistence";
import {
  validateProblemBatch,
  validateProblemDraft,
} from "@/lib/problem-import/validation";
import {
  expandedProblemsA,
} from "./expanded-problems-a";
import {
  expandedProblemsB,
} from "./expanded-problems-b";
import {
  expandedProblemsC,
} from "./expanded-problems-c";
import {
  expandedProblemsD,
} from "./expanded-problems-d";
import type {
  CodeVectorAuthoredProblem,
} from "./codevector-problem-authoring";

const SOURCE_KEY = "codevector-internal";
const SOURCE_NAME = "CodeVector Original Problem Set";
const SOURCE_HOMEPAGE_URL = "https://github.com/sathviksnayak/CODEVECTOR";
const JUDGE_URL = process.env.JUDGE_SERVER_URL ?? "http://127.0.0.1:4000";
const MANIFEST_PATH = path.join(
  process.cwd(),
  "scripts",
  "problem-import",
  "expanded-problems-manifest.json"
);
const BASELINE_PATH = path.join(tmpdir(), "codevector-expansion-problem-baseline.json");
const TOPIC_ORDER = [
  "impl",
  "array",
  "string",
  "sort",
  "binary",
  "two-pointers",
  "prefix",
  "greedy",
  "stack",
  "linked",
  "tree",
  "graph",
  "dp",
] as const;
const TOPIC_COUNTS = {
  impl: 10,
  array: 10,
  string: 10,
  sort: 8,
  binary: 8,
  "two-pointers": 10,
  prefix: 8,
  greedy: 8,
  stack: 6,
  linked: 4,
  tree: 6,
  graph: 6,
  dp: 6,
} as const;
const EXPECTED_DIFFICULTY_COUNTS = {
  EASY: 30,
  MEDIUM: 50,
  HARD: 20,
} as const;
const TOPIC_TAGS: Record<(typeof TOPIC_ORDER)[number], string[]> = {
  impl: ["implementation", "math"],
  array: ["arrays"],
  string: ["strings"],
  sort: ["sorting"],
  binary: ["binary-search"],
  "two-pointers": ["two-pointers", "sliding-window"],
  prefix: ["prefix-sums", "hashing"],
  greedy: ["greedy"],
  stack: ["stack", "queue"],
  linked: ["linked-lists"],
  tree: ["trees", "binary-search-tree"],
  graph: ["graphs", "bfs", "dfs"],
  dp: ["dynamic-programming"],
};

type Topic = (typeof TOPIC_ORDER)[number];
type BatchVerification = {
  referenceSolutions: "PENDING" | "PASSED";
  negativeCase: "PENDING" | "PASSED";
  persistence: "PENDING" | "IMPORTED" | "REPLAYED";
  batchId?: string;
};

const authoredProblems: CodeVectorAuthoredProblem[] = [
  ...expandedProblemsA,
  ...expandedProblemsB,
  ...expandedProblemsC,
  ...expandedProblemsD,
];

function getTopic(entry: CodeVectorAuthoredProblem): Topic {
  const topic = entry.externalId.split("-").slice(1, -1).join("-");
  if (!TOPIC_ORDER.includes(topic as Topic)) {
    throw new Error(`${entry.externalId} has an unsupported topic prefix`);
  }
  return topic as Topic;
}

function compareExternalIds(
  left: CodeVectorAuthoredProblem,
  right: CodeVectorAuthoredProblem
): number {
  return Number(left.externalId.split("-").at(-1)) -
    Number(right.externalId.split("-").at(-1));
}

function getBatches(): CodeVectorAuthoredProblem[][] {
  const problemsByTopic = new Map<Topic, CodeVectorAuthoredProblem[]>();
  for (const topic of TOPIC_ORDER) problemsByTopic.set(topic, []);
  for (const entry of authoredProblems) {
    problemsByTopic.get(getTopic(entry))?.push(entry);
  }
  for (const entries of problemsByTopic.values()) entries.sort(compareExternalIds);

  const ordered = TOPIC_ORDER.flatMap((topic) => {
    const entries = problemsByTopic.get(topic) ?? [];
    if (entries.length !== TOPIC_COUNTS[topic]) {
      throw new Error(
        `Expected ${TOPIC_COUNTS[topic]} ${topic} problems; found ${entries.length}`
      );
    }
    return entries;
  });
  if (ordered.length !== 100) {
    throw new Error(`Expected exactly 100 new problems; found ${ordered.length}`);
  }
  return Array.from({ length: 10 }, (_, index) =>
    ordered.slice(index * 10, index * 10 + 10)
  );
}

function assertUniqueSet(problems: readonly CodeVectorAuthoredProblem[]): void {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  const titles = new Set<string>();
  const difficultyCounts = { EASY: 0, MEDIUM: 0, HARD: 0 };
  const errors: string[] = [];

  for (const entry of problems) {
    const { draft } = entry;
    const title = draft.title.trim().toLowerCase();
    const slug = draft.slug.trim().toLowerCase();
    if (ids.has(entry.externalId)) errors.push(`Duplicate source ID ${entry.externalId}`);
    if (slugs.has(slug)) errors.push(`Duplicate slug ${draft.slug}`);
    if (titles.has(title)) errors.push(`Duplicate title ${draft.title}`);
    ids.add(entry.externalId);
    slugs.add(slug);
    titles.add(title);
    if (!draft.difficulty) {
      errors.push(`${entry.externalId} has no difficulty`);
    } else {
      difficultyCounts[draft.difficulty]++;
    }

    if (!draft.tags?.length) errors.push(`${entry.externalId} has no topic tags`);
    const topic = getTopic(entry);
    if (!TOPIC_TAGS[topic].some((tag) => draft.tags?.includes(tag))) {
      errors.push(`${entry.externalId} has no tag for its assigned topic ${topic}`);
    }
    if (draft.tests.length !== 7) {
      errors.push(`${entry.externalId} must have exactly seven test cases`);
    }
    if (draft.tests.filter((test) => test.visibility === "SAMPLE").length !== 2) {
      errors.push(`${entry.externalId} must have exactly two sample tests`);
    }
    if (draft.tests.filter((test) => test.visibility === "HIDDEN").length !== 5) {
      errors.push(`${entry.externalId} must have exactly five hidden tests`);
    }
    const distinctTestPairs = new Set(
      draft.tests.map((test) => JSON.stringify([test.input, test.expectedOutput]))
    );
    if (distinctTestPairs.size !== draft.tests.length) {
      errors.push(`${entry.externalId} contains duplicate test input/output pairs`);
    }
    if (/__int128|freopen\s*\(|system\s*\(/.test(entry.referenceSolution)) {
      errors.push(`${entry.externalId} uses a non-portable or unsupported C++ feature`);
    }
    for (const [index, test] of draft.tests.entries()) {
      const inputBytes = Buffer.byteLength(test.input, "utf8");
      const outputBytes = Buffer.byteLength(test.expectedOutput, "utf8");
      if (inputBytes > 64 * 1024 || outputBytes > 64 * 1024) {
        errors.push(
          `${entry.externalId} test ${index + 1} exceeds per-value judge limits (input=${inputBytes}, output=${outputBytes})`
        );
      }
    }
    if (draft.judge.mode !== "STANDARD_IO") {
      errors.push(`${entry.externalId} is not standard-I/O compatible`);
    }
    if (
      draft.provenance.kind !== "imported" ||
      draft.provenance.platform !== "CodeVector" ||
      draft.provenance.externalId !== entry.externalId
    ) {
      errors.push(`${entry.externalId} has invalid source attribution`);
    }
  }

  for (const difficulty of Object.keys(EXPECTED_DIFFICULTY_COUNTS) as Array<
    keyof typeof EXPECTED_DIFFICULTY_COUNTS
  >) {
    if (difficultyCounts[difficulty] !== EXPECTED_DIFFICULTY_COUNTS[difficulty]) {
      errors.push(
        `Expected ${EXPECTED_DIFFICULTY_COUNTS[difficulty]} ${difficulty} problems; found ${difficultyCounts[difficulty]}`
      );
    }
  }
  if (errors.length > 0) throw new Error(errors.join("\n"));
}

function validateBatch(batch: readonly CodeVectorAuthoredProblem[]) {
  const canonicalDrafts = batch.map((entry) => {
    const canonical = validateCodeVectorProblem(entry.draft);
    if (!canonical.success) {
      throw new Error(
        `${entry.externalId} failed canonical validation: ${JSON.stringify(canonical.diagnostics)}`
      );
    }
    return canonical.problem;
  });
  const validationBatch = validateProblemBatch(canonicalDrafts, {
    requiredLanguage: "CPP17",
  });
  const reports = validationBatch.records.map(({ report }, index) => {
    const entry = batch[index];
    if (report.eligibility !== "READY") {
      throw new Error(
        `${entry.externalId} is ${report.eligibility}: ${JSON.stringify(report.diagnostics)}`
      );
    }
    if (!entry.referenceSolution.trim()) {
      throw new Error(`${entry.externalId} has no C++17 reference solution`);
    }
    return {
      externalId: entry.externalId,
      title: entry.draft.title,
      topic: getTopic(entry),
      difficulty: entry.draft.difficulty,
      sampleTests: 2,
      hiddenTests: 5,
      warnings: report.diagnostics
        .filter((diagnostic) => diagnostic.severity === "WARNING")
        .map((diagnostic) => diagnostic.code),
    };
  });
  return { validationBatch, reports };
}

async function getDatabaseIdentity() {
  const [identity] = await prisma.$queryRaw<
    Array<{ database_name: string; schema_name: string }>
  >`SELECT current_database() AS database_name, current_schema() AS schema_name`;
  if (!identity) throw new Error("Could not establish the configured PostgreSQL identity");
  return identity;
}

async function preflight(
  batch: readonly CodeVectorAuthoredProblem[],
  allProblems: readonly CodeVectorAuthoredProblem[]
): Promise<void> {
  const existing = await prisma.problem.findMany({
    select: {
      id: true,
      slug: true,
      title: true,
      sourceMappings: {
        select: {
          externalProblemId: true,
          source: { select: { key: true } },
        },
      },
    },
  });
  const existingBySlug = new Map(
    existing.filter((problem) => problem.slug).map((problem) => [problem.slug!, problem])
  );
  const existingTitles = new Set(existing.map((problem) => problem.title.toLowerCase()));
  const source = await prisma.problemSource.findUnique({
    where: { key: SOURCE_KEY },
    select: { id: true },
  });
  const mappings = source
    ? await prisma.problemSourceMapping.findMany({
        where: {
          sourceId: source.id,
          externalProblemId: { in: allProblems.map((entry) => entry.externalId) },
        },
        select: {
          externalProblemId: true,
          problem: { select: { id: true, slug: true } },
        },
      })
    : [];
  const mappingById = new Map(mappings.map((mapping) => [mapping.externalProblemId, mapping]));
  const errors: string[] = [];

  for (const entry of batch) {
    const mapping = mappingById.get(entry.externalId);
    const sameSlug = existingBySlug.get(entry.draft.slug);
    if (mapping && mapping.problem?.slug !== entry.draft.slug) {
      errors.push(`${entry.externalId} is mapped to a different problem`);
    }
    if (sameSlug && (!mapping || mapping.problem?.id !== sameSlug.id)) {
      errors.push(`${entry.draft.slug} collides with an unrelated problem`);
    }
    if (
      existingTitles.has(entry.draft.title.toLowerCase()) &&
      !sameSlug
    ) {
      errors.push(`${entry.draft.title} duplicates an existing title`);
    }
  }
  if (errors.length > 0) throw new Error(`Database preflight failed: ${errors.join("; ")}`);
}

async function callJudge(
  code: string,
  entry: CodeVectorAuthoredProblem,
  tests = entry.draft.tests
) {
  const secret = process.env.JUDGE_SERVER_SECRET;
  if (!secret) throw new Error("JUDGE_SERVER_SECRET is required for Docker verification");
  const response = await fetch(`${JUDGE_URL}/execute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-judge-secret": secret,
    },
    body: JSON.stringify({
      code,
      testCases: tests.map((test) => ({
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
    results?: Array<{
      verdict: string;
      executionTime?: number;
      memoryUsed?: number | null;
    }>;
  };
  if (!response.ok) {
    throw new Error(`Judge returned HTTP ${response.status}: ${JSON.stringify(result)}`);
  }
  return result;
}

async function verifySolutions(
  batch: readonly CodeVectorAuthoredProblem[]
): Promise<{ externalId: string; title: string; testCount: number }[]> {
  const verified = [];
  for (const entry of batch) {
    const result = await callJudge(entry.referenceSolution, entry);
    const verdicts = result.results?.map((test) => test.verdict) ?? [];
    if (
      result.compileError ||
      !result.allPassed ||
      verdicts.length !== entry.draft.tests.length ||
      verdicts.some((verdict) => verdict !== "AC")
    ) {
      throw new Error(
        `${entry.externalId} reference solution failed: ${JSON.stringify(result)}`
      );
    }
    verified.push({
      externalId: entry.externalId,
      title: entry.draft.title,
      testCount: verdicts.length,
    });
  }
  return verified;
}

async function verifyNegativeCase(
  batch: readonly CodeVectorAuthoredProblem[]
): Promise<void> {
  const entry = batch[0];
  const test = entry.draft.tests.find(
    (candidate) => candidate.expectedOutput !== "deliberately-wrong"
  );
  if (!test) throw new Error(`${entry.externalId} has no suitable negative test`);
  const result = await callJudge(
    '#include <iostream>\nint main() { std::cout << "deliberately-wrong\\\\n"; }\n',
    entry,
    [test]
  );
  if (result.compileError || result.results?.[0]?.verdict !== "WA") {
    throw new Error(`Deliberately incorrect solution was not rejected: ${JSON.stringify(result)}`);
  }
}

async function importBatch(
  batch: readonly CodeVectorAuthoredProblem[],
  index: number,
  identity: { database_name: string; schema_name: string }
) {
  const batchRecord = await createProblemImportBatch({
    sourceKey: SOURCE_KEY,
    sourceName: SOURCE_NAME,
    sourceHomepageUrl: SOURCE_HOMEPAGE_URL,
    executionMetadata: {
      source: SOURCE_KEY,
      dataset: "CodeVector Original Problems, November 2026",
      batchNumber: index + 1,
      batchCount: 10,
      originalContent: true,
      externalProblemIds: batch.map((entry) => entry.externalId),
      database: identity.database_name,
      schema: identity.schema_name,
      referenceSolutionsVerifiedThroughDocker: true,
    },
  });
  const outcomes = [];
  for (const [recordIndex, entry] of batch.entries()) {
    const validation = validateProblemDraft(entry.draft, {
      requiredLanguage: "CPP17",
    });
    try {
      const outcome = await persistProblemImportRecord({
        batchId: batchRecord.id,
        recordIndex,
        externalProblemId: entry.externalId,
        draft: entry.draft,
        validation,
      });
      outcomes.push({
        externalId: entry.externalId,
        status: outcome.status,
        problemId: outcome.problemId,
      });
    } catch (error) {
      const failureReason = error instanceof Error ? error.message : String(error);
      await recordFailedProblemImportRecord({
        batchId: batchRecord.id,
        recordIndex,
        externalProblemId: entry.externalId,
        payloadHash: createHash("sha256")
          .update(JSON.stringify(entry.draft))
          .digest("hex"),
        failureReason,
      });
      throw new Error(`${entry.externalId} persistence failed: ${failureReason}`);
    }
  }
  const completed = await completeProblemImportBatch(batchRecord.id);
  if (
    outcomes.some((outcome) => outcome.status !== "IMPORTED" && outcome.status !== "SKIPPED")
  ) {
    throw new Error(`Batch ${index + 1} was not fully imported: ${JSON.stringify(completed)}`);
  }
  return {
    batchId: completed.id,
    status: completed.status,
    outcomes,
  };
}

async function verifyDatabase(
  batch: readonly CodeVectorAuthoredProblem[],
  batchNumber: number,
  batchId?: string
) {
  const mappings = await prisma.problemSourceMapping.findMany({
    where: {
      source: { key: SOURCE_KEY },
      externalProblemId: { in: batch.map((entry) => entry.externalId) },
    },
    include: {
      source: { select: { key: true, name: true } },
      problem: {
        include: { testCases: { orderBy: { ordinal: "asc" } } },
      },
      importRecords: {
        orderBy: { createdAt: "desc" },
        take: 2,
        select: {
          status: true,
          eligibility: true,
          problemId: true,
          normalizedDraft: true,
          batchId: true,
        },
      },
    },
  });
  const byExternalId = new Map(mappings.map((mapping) => [mapping.externalProblemId, mapping]));
  const errors: string[] = [];
  for (const entry of batch) {
    const mapping = byExternalId.get(entry.externalId);
    const problem = mapping?.problem;
    if (!mapping || !problem) {
      errors.push(`${entry.externalId} has no mapped Problem`);
      continue;
    }
    if (mapping.source.key !== SOURCE_KEY || mapping.source.name !== SOURCE_NAME) {
      errors.push(`${entry.externalId} has unexpected source attribution`);
    }
    if (
      problem.slug !== entry.draft.slug ||
      problem.title !== entry.draft.title ||
      problem.difficulty !== entry.draft.difficulty ||
      problem.publicationStatus !== "DRAFT" ||
      problem.timeLimit !== entry.draft.resourceLimits.timeLimitMs ||
      problem.memoryLimitBytes !== BigInt(entry.draft.resourceLimits.memoryLimitBytes) ||
      JSON.stringify(problem.tags) !== JSON.stringify(entry.draft.tags)
    ) {
      errors.push(`${entry.externalId} Problem fields do not match its draft`);
    }
    const tests = entry.draft.tests;
    if (problem.testCases.length !== tests.length) {
      errors.push(`${entry.externalId} has an unexpected number of test cases`);
    }
    for (const [index, expected] of tests.entries()) {
      const actual = problem.testCases[index];
      if (
        !actual ||
        actual.ordinal !== expected.ordinal ||
        actual.input !== expected.input ||
        actual.output !== expected.expectedOutput ||
        actual.isHidden !== (expected.visibility === "HIDDEN") ||
        actual.origin !== expected.origin ||
        actual.origin === "GENERATED"
      ) {
        errors.push(`${entry.externalId} test ${index} does not match the authored test`);
      }
    }
    const latestRecord = mapping.importRecords[0];
    if (
      !latestRecord ||
      latestRecord.eligibility !== "READY" ||
      (latestRecord.status !== "IMPORTED" && latestRecord.status !== "SKIPPED") ||
      hasReferenceSolution(latestRecord.normalizedDraft)
    ) {
      errors.push(`${entry.externalId} has invalid import history or persisted reference code`);
    }
    if (batchId && latestRecord.batchId !== batchId) {
      errors.push(`${entry.externalId} has no record in batch ${batchId}`);
    }
  }
  if (mappings.length !== batch.length) {
    errors.push(`Expected ${batch.length} mappings; found ${mappings.length}`);
  }
  if (errors.length > 0) throw new Error(`Database verification failed: ${errors.join("; ")}`);
  return {
    batchNumber,
    sourceMappings: mappings.length,
    problems: mappings.length,
    samples: mappings.reduce(
      (total, mapping) =>
        total + (mapping.problem?.testCases.filter((test) => !test.isHidden).length ?? 0),
      0
    ),
    hidden: mappings.reduce(
      (total, mapping) =>
        total + (mapping.problem?.testCases.filter((test) => test.isHidden).length ?? 0),
      0
    ),
  };
}

function hasReferenceSolution(draft: unknown): boolean {
  return (
    typeof draft === "object" &&
    draft !== null &&
    "referenceSolution" in draft
  );
}

function toStableJson(value: unknown): string {
  return JSON.stringify(value, (_key, child: unknown) =>
    typeof child === "bigint" ? child.toString() :
      child instanceof Date ? child.toISOString() : child
  );
}

async function snapshotExistingProblems() {
  return prisma.problem.findMany({
    where: { id: { lte: 12 } },
    select: {
      id: true,
      slug: true,
      title: true,
      statement: true,
      statementFormat: true,
      inputFormat: true,
      outputFormat: true,
      difficulty: true,
      example: true,
      constraints: true,
      timeLimit: true,
      memoryLimit: true,
      memoryLimitBytes: true,
      publicationStatus: true,
      reviewStatus: true,
      reviewRevision: true,
      reviewedRevision: true,
      reviewChecklist: true,
      reviewedAt: true,
      reviewedByUserId: true,
      rejectionReason: true,
      publishedAt: true,
      publishedByUserId: true,
      createdAt: true,
      tags: true,
      testCases: {
        select: {
          id: true,
          input: true,
          output: true,
          isHidden: true,
          ordinal: true,
          origin: true,
          testGroup: true,
          problemId: true,
          createdAt: true,
        },
        orderBy: { id: "asc" },
      },
      sourceMappings: {
        select: {
          id: true,
          sourceId: true,
          problemId: true,
          externalProblemId: true,
          sourceUrl: true,
          sourceMetadata: true,
          licenseMetadata: true,
          payloadHash: true,
          contentManagedBySource: true,
          firstSeenAt: true,
          lastSeenAt: true,
          lastImportedAt: true,
          createdAt: true,
          updatedAt: true,
          source: { select: { key: true, name: true } },
        },
        orderBy: { externalProblemId: "asc" },
      },
    },
    orderBy: { id: "asc" },
  });
}

async function writeManifest(
  verifications: Map<number, BatchVerification>,
  batchReports: Map<number, ReturnType<typeof validateBatch>["reports"]>
) {
  const manifest = {
    sourceKey: SOURCE_KEY,
    sourceName: SOURCE_NAME,
    expectedNewProblems: 100,
    topicCounts: TOPIC_COUNTS,
    difficultyCounts: EXPECTED_DIFFICULTY_COUNTS,
    batches: Array.from({ length: 10 }, (_, index) => ({
      batch: index + 1,
      verification: verifications.get(index + 1) ?? {
        referenceSolutions: "PENDING",
        negativeCase: "PENDING",
        persistence: "PENDING",
      },
      problems: batchReports.get(index + 1) ?? [],
    })),
  };
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function loadVerifications(): Promise<Map<number, BatchVerification>> {
  const exists = await access(MANIFEST_PATH).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return false;
      throw error;
    }
  );
  if (!exists) return new Map();

  const saved = JSON.parse(await readFile(MANIFEST_PATH, "utf8")) as {
    batches?: Array<{
      batch: number;
      verification: BatchVerification;
    }>;
  };
  return new Map(
    (saved.batches ?? []).map(({ batch, verification }) => [batch, verification])
  );
}

function getArgument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
}

async function main() {
  const mode = getArgument("--mode") ?? "validate";
  if (mode === "baseline") {
    const identity = await getDatabaseIdentity();
    if (identity.database_name !== "neondb" || identity.schema_name !== "public") {
      throw new Error(
        `Unexpected database target ${identity.database_name}.${identity.schema_name}; refusing to continue`
      );
    }
    const existing = await snapshotExistingProblems();
    if (existing.length !== 12) {
      throw new Error(`Expected exactly 12 existing problems; found ${existing.length}`);
    }
    await writeFile(BASELINE_PATH, toStableJson(existing), "utf8");
    console.log(JSON.stringify({
      database: identity,
      baselineProblems: existing.length,
      baselinePath: BASELINE_PATH,
    }, null, 2));
    return;
  }

  const batchArgument = getArgument("--batch");
  const batches = getBatches();
  assertUniqueSet(authoredProblems);
  const selectedBatchNumbers = batchArgument
    ? [Number(batchArgument)]
    : Array.from({ length: 10 }, (_, index) => index + 1);
  if (
    selectedBatchNumbers.some(
      (number) => !Number.isInteger(number) || number < 1 || number > 10
    )
  ) {
    throw new Error("--batch must be an integer from 1 through 10");
  }

  const batchReports = new Map<number, ReturnType<typeof validateBatch>["reports"]>();
  for (let index = 0; index < batches.length; index += 1) {
    const result = validateBatch(batches[index]);
    batchReports.set(index + 1, result.reports);
    if (selectedBatchNumbers.includes(index + 1)) {
      console.log(JSON.stringify({
        batch: index + 1,
        validation: result.reports,
        diagnostics: result.validationBatch.diagnosticCounts,
      }, null, 2));
    }
  }

  const verifications = await loadVerifications();
  if (mode === "validate") {
    await writeManifest(verifications, batchReports);
    return;
  }

  if (!["baseline", "verify-solutions", "import", "verify-db", "all"].includes(mode)) {
    throw new Error(`Unsupported mode: ${mode}`);
  }

  const identity = await getDatabaseIdentity();
  if (identity.database_name !== "neondb" || identity.schema_name !== "public") {
    throw new Error(
      `Unexpected database target ${identity.database_name}.${identity.schema_name}; refusing to continue`
    );
  }

  if (mode === "all" || mode === "import") {
    const baselineText = await readFile(BASELINE_PATH, "utf8");
    const baselineRows: unknown = JSON.parse(baselineText);
    if (!Array.isArray(baselineRows) || baselineRows.length !== 12) {
      throw new Error("Baseline must contain exactly the 12 pre-existing problems");
    }
  }

  for (const batchNumber of selectedBatchNumbers) {
    const batch = batches[batchNumber - 1];
    const state: BatchVerification = {
      referenceSolutions: "PENDING",
      negativeCase: "PENDING",
      persistence: "PENDING",
    };

    if (mode === "verify-solutions" || mode === "all") {
      await preflight(batch, authoredProblems);
      const results = await verifySolutions(batch);
      await verifyNegativeCase(batch);
      state.referenceSolutions = "PASSED";
      state.negativeCase = "PASSED";
      console.log(JSON.stringify({
        batch: batchNumber,
        dockerReferenceSolutions: results,
        negativeCase: "WA",
      }, null, 2));
      verifications.set(batchNumber, state);
      await writeManifest(verifications, batchReports);
    }
    if (mode === "import" || mode === "all") {
      if (
        mode === "import" &&
        verifications.get(batchNumber)?.referenceSolutions !== "PASSED"
      ) {
        throw new Error(
          `Batch ${batchNumber} has not passed Docker reference verification`
        );
      }
      await preflight(batch, authoredProblems);
      const result = await importBatch(batch, batchNumber - 1, identity);
      state.persistence = result.outcomes.every((outcome) => outcome.status === "SKIPPED")
        ? "REPLAYED"
        : "IMPORTED";
      state.batchId = result.batchId;
      console.log(JSON.stringify({ batch: batchNumber, import: result }, null, 2));
      verifications.set(batchNumber, state);
      await writeManifest(verifications, batchReports);
    }
    if (mode === "verify-db" || mode === "all") {
      const dbResult = await verifyDatabase(
        batch,
        batchNumber,
        state.batchId
      );
      if (mode === "all") state.persistence = state.persistence === "REPLAYED"
        ? "REPLAYED"
        : "IMPORTED";
      console.log(JSON.stringify({ batch: batchNumber, database: dbResult }, null, 2));
    }
    verifications.set(batchNumber, state);
    await writeManifest(verifications, batchReports);
  }

  if (
    (mode === "all" || mode === "verify-db") &&
    selectedBatchNumbers.length === 10
  ) {
    const [total, newSourceMappings, newPublished, groupedTests] = await Promise.all([
      prisma.problem.count(),
      prisma.problemSourceMapping.count({
        where: {
          source: { key: SOURCE_KEY },
          externalProblemId: { in: authoredProblems.map((entry) => entry.externalId) },
        },
      }),
      prisma.problem.count({
        where: {
          sourceMappings: {
            some: {
              source: { key: SOURCE_KEY },
              externalProblemId: { in: authoredProblems.map((entry) => entry.externalId) },
            },
          },
          publicationStatus: { not: "DRAFT" },
        },
      }),
      prisma.testCase.groupBy({
        by: ["isHidden"],
        where: {
          problem: {
            sourceMappings: {
              some: {
                source: { key: SOURCE_KEY },
                externalProblemId: { in: authoredProblems.map((entry) => entry.externalId) },
              },
            },
          },
        },
        _count: { _all: true },
      }),
    ]);
    if (total !== 112 || newSourceMappings !== 100 || newPublished !== 0) {
      throw new Error(
        `Global verification failed: total=${total}, mappings=${newSourceMappings}, nonDraft=${newPublished}`
      );
    }
    const counts = Object.fromEntries(
      groupedTests.map((group) => [group.isHidden ? "hidden" : "sample", group._count._all])
    );
    if (counts.sample !== 200 || counts.hidden !== 500) {
      throw new Error(`Expected 200 sample and 500 hidden tests; found ${JSON.stringify(counts)}`);
    }

    const existing = await snapshotExistingProblems();
    const originalBaseline = JSON.parse(await readFile(BASELINE_PATH, "utf8")) as unknown;
    if (toStableJson(existing) !== toStableJson(originalBaseline)) {
      throw new Error("One or more of the 12 pre-existing problems changed during import");
    }
    console.log(JSON.stringify({
      finalDatabase: identity,
      totalProblems: total,
      newProblems: 100,
      sourceMappings: newSourceMappings,
      draftProblems: 100,
      sampleTests: counts.sample,
      hiddenTests: counts.hidden,
      existingProblemsUnchanged: true,
    }, null, 2));
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
