import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { createInterface } from "node:readline";
import { isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  scanCodeContestsJsonl,
  summarizeCandidateTests,
  summarizeRejectionReasons,
  type CodeContestsImportCandidate,
  type CodeContestsScanResult,
} from "@/lib/problem-import/code-contests-importer";

const SOURCE_KEY = "code-contests";
const SOURCE_NAME = "Google DeepMind CodeContests";
const SOURCE_HOMEPAGE_URL = "https://github.com/google-deepmind/code_contests";
const DEFAULT_INPUT =
  "C:\\datasets\\code-contests\\code_contests_validation_first_100.jsonl";
const REPOSITORY_ROOT = resolve(
  fileURLToPath(new URL("../..", import.meta.url))
);

interface CliOptions {
  mode: "dry-run" | "import" | "inspect";
  input?: string;
  limit: number;
  maxScan: number;
  confirmWrite: boolean;
}

function usage(): string {
  return [
    "CodeContests validation-split importer",
    "",
    "Usage:",
    "  npx tsx scripts/problem-import/import-code-contests.ts --mode dry-run [options]",
    "  npx tsx scripts/problem-import/import-code-contests.ts --mode import --confirm-write [options]",
    "  npx tsx scripts/problem-import/import-code-contests.ts --mode inspect",
    "",
    "Options:",
    `  --input <path>       External JSONL file (default: ${DEFAULT_INPUT})`,
    "  --limit <1..10>      Eligible records to select (default: 10)",
    "  --max-scan <limit>   Source records to scan (default: 100; max: 100)",
    "  --confirm-write      Required with --mode import",
    "",
    "The importer only accepts JSONL outside the repository. The extraction",
    "helper reads the validation split and excludes generated tests and solutions.",
  ].join("\n");
}

function parseIntegerOption(name: string, value: string | undefined, fallback: number) {
  if (value === undefined) {
    return fallback;
  }
  if (!/^[0-9]+$/.test(value)) {
    throw new TypeError(`${name} must be a positive integer`);
  }
  return Number(value);
}

function parseArgs(args: string[]): CliOptions {
  let mode: CliOptions["mode"] = "dry-run";
  let input: string | undefined;
  let limit = 10;
  let maxScan = 100;
  let confirmWrite = false;

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    switch (argument) {
      case "--help":
      case "-h":
        console.log(usage());
        process.exit(0);
        break;
      case "--mode": {
        const value = args[++index];
        if (value !== "dry-run" && value !== "import" && value !== "inspect") {
          throw new TypeError("--mode must be dry-run, import, or inspect");
        }
        mode = value;
        break;
      }
      case "--input":
        input = args[++index];
        if (!input) {
          throw new TypeError("--input requires a path");
        }
        break;
      case "--limit":
        limit = parseIntegerOption("--limit", args[++index], limit);
        break;
      case "--max-scan":
        maxScan = parseIntegerOption("--max-scan", args[++index], maxScan);
        break;
      case "--confirm-write":
        confirmWrite = true;
        break;
      default:
        throw new TypeError(`Unknown argument: ${argument}`);
    }
  }

  if (mode === "inspect") {
    if (confirmWrite || input !== undefined) {
      throw new TypeError("--mode inspect does not accept --input or --confirm-write");
    }
    return { mode, limit, maxScan, confirmWrite };
  }
  if (mode === "import" && !confirmWrite) {
    throw new TypeError("--mode import requires the explicit --confirm-write flag");
  }
  if (mode === "dry-run" && confirmWrite) {
    throw new TypeError("--confirm-write is only valid with --mode import");
  }
  if (limit < 1 || limit > 10 || !Number.isInteger(limit)) {
    throw new RangeError("--limit must be an integer from 1 to 10");
  }
  if (maxScan < limit || maxScan > 100 || !Number.isInteger(maxScan)) {
    throw new RangeError("--max-scan must be an integer from --limit through 100");
  }

  return {
    mode,
    input: input ?? DEFAULT_INPUT,
    limit,
    maxScan,
    confirmWrite,
  };
}

function assertExternalInput(inputPath: string): string {
  const resolvedPath = resolve(inputPath);
  const relativePath = relative(REPOSITORY_ROOT, resolvedPath);
  if (
    relativePath === "" ||
    (!relativePath.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) &&
      relativePath !== ".." &&
      !isAbsolute(relativePath))
  ) {
    throw new Error("Dataset JSONL must be outside the repository");
  }
  if (!existsSync(resolvedPath)) {
    throw new Error(`JSONL file does not exist: ${resolvedPath}`);
  }
  return resolvedPath;
}

async function* readJsonlLines(filePath: string): AsyncIterable<string> {
  const input = createReadStream(filePath, { encoding: "utf8" });
  const lines = createInterface({ input, crlfDelay: Infinity });
  try {
    for await (const line of lines) {
      yield line;
    }
  } finally {
    lines.close();
    input.destroy();
  }
}

async function scanInput(options: CliOptions): Promise<CodeContestsScanResult> {
  if (!options.input) {
    throw new Error("An input JSONL file is required");
  }
  return scanCodeContestsJsonl(readJsonlLines(assertExternalInput(options.input)), {
    limit: options.limit,
    maxScan: options.maxScan,
  });
}

function formatPath(path: (string | number)[] | undefined): string {
  return path ? path.map(String).join(".") : "";
}

function candidateReport(candidate: CodeContestsImportCandidate) {
  const draft = candidate.draft;
  return {
    sourceRecord: candidate.recordIndex + 1,
    sourceId: candidate.externalProblemId,
    title: candidate.title,
    timeLimitMs: draft?.resourceLimits.timeLimitMs ?? null,
    memoryLimitBytes: draft?.resourceLimits.memoryLimitBytes ?? null,
    memoryLimitMiBExact: draft
      ? draft.resourceLimits.memoryLimitBytes / (1024 * 1024)
      : null,
    tests: draft ? summarizeCandidateTests(draft) : null,
    compatibilityWarnings: candidate.diagnostics
      .filter(
        (diagnostic) =>
          diagnostic.severity === "WARNING" &&
          diagnostic.category === "COMPATIBILITY"
      )
      .map((diagnostic) => ({
        code: diagnostic.code,
        message: diagnostic.message,
        path: formatPath(diagnostic.path),
      })),
    sourceMetadataWarnings: candidate.diagnostics
      .filter(
        (diagnostic) =>
          diagnostic.severity === "WARNING" &&
          diagnostic.category === "SOURCE_METADATA"
      )
      .map((diagnostic) => ({
        code: diagnostic.code,
        message: diagnostic.message,
        path: formatPath(diagnostic.path),
      })),
  };
}

function printDryRunReport(result: CodeContestsScanResult, options: CliOptions) {
  const rejected = [...result.rejected, ...result.unsupported];
  rejected.sort((left, right) => left.recordIndex - right.recordIndex);
  const reasonCounts = summarizeRejectionReasons(rejected);
  const reasonDetails = new Map<string, { message: string; path: string }>();
  const compatibilityWarningCounts = new Map<string, number>();
  const compatibilityWarningRecordCounts = new Map<string, Set<number>>();
  const compatibilityWarningDetails = new Map<
    string,
    { message: string; path: string }
  >();
  const sourceMetadataWarningCounts = new Map<string, number>();
  const sourceMetadataWarningRecordCounts = new Map<string, Set<number>>();
  const sourceMetadataWarningDetails = new Map<
    string,
    { message: string; path: string }
  >();
  const compatibilityWarningExamples: Array<{
    sourceRecord: number;
    sourceId: string;
    codes: string[];
  }> = [];
  const sourceMetadataWarningExamples: Array<{
    sourceRecord: number;
    sourceId: string;
    codes: string[];
  }> = [];

  for (const candidate of rejected) {
    for (const diagnostic of candidate.diagnostics) {
      if (diagnostic.severity === "ERROR" && !reasonDetails.has(diagnostic.code)) {
        reasonDetails.set(diagnostic.code, {
          message: diagnostic.message,
          path: formatPath(diagnostic.path),
        });
      }
    }
  }
  for (const candidate of result.records) {
    const compatibilityWarnings = candidate.diagnostics.filter(
      (diagnostic) =>
        diagnostic.severity === "WARNING" &&
        diagnostic.category === "COMPATIBILITY"
    );
    const sourceMetadataWarnings = candidate.diagnostics.filter(
      (diagnostic) =>
        diagnostic.severity === "WARNING" &&
        diagnostic.category === "SOURCE_METADATA"
    );
    for (const warning of compatibilityWarnings) {
      compatibilityWarningCounts.set(
        warning.code,
        (compatibilityWarningCounts.get(warning.code) ?? 0) + 1
      );
      const affectedRecords =
        compatibilityWarningRecordCounts.get(warning.code) ?? new Set<number>();
      affectedRecords.add(candidate.recordIndex);
      compatibilityWarningRecordCounts.set(warning.code, affectedRecords);
      if (!compatibilityWarningDetails.has(warning.code)) {
        compatibilityWarningDetails.set(warning.code, {
          message: warning.message,
          path: formatPath(warning.path),
        });
      }
    }
    for (const warning of sourceMetadataWarnings) {
      sourceMetadataWarningCounts.set(
        warning.code,
        (sourceMetadataWarningCounts.get(warning.code) ?? 0) + 1
      );
      const affectedRecords =
        sourceMetadataWarningRecordCounts.get(warning.code) ?? new Set<number>();
      affectedRecords.add(candidate.recordIndex);
      sourceMetadataWarningRecordCounts.set(warning.code, affectedRecords);
      if (!sourceMetadataWarningDetails.has(warning.code)) {
        sourceMetadataWarningDetails.set(warning.code, {
          message: warning.message,
          path: formatPath(warning.path),
        });
      }
    }
    if (
      compatibilityWarnings.length > 0 &&
      compatibilityWarningExamples.length < 10
    ) {
      compatibilityWarningExamples.push({
        sourceRecord: candidate.recordIndex + 1,
        sourceId: candidate.externalProblemId,
        codes: [...new Set(compatibilityWarnings.map((warning) => warning.code))],
      });
    }
    if (
      sourceMetadataWarnings.length > 0 &&
      sourceMetadataWarningExamples.length < 10
    ) {
      sourceMetadataWarningExamples.push({
        sourceRecord: candidate.recordIndex + 1,
        sourceId: candidate.externalProblemId,
        codes: [...new Set(sourceMetadataWarnings.map((warning) => warning.code))],
      });
    }
  }

  const report = {
    mode: "DRY RUN",
    database: "No Prisma client initialized; no database reads or writes occurred.",
    source: "Google DeepMind CodeContests validation split",
    scanLimit: options.maxScan,
    requestedEligibleLimit: options.limit,
    recordsScanned: result.scanned,
    eligibleRecordsFound: result.eligibleFound,
    rejectedRecords: result.rejected.length,
    unsupportedRecords: result.unsupported.length,
    rejectionReasons: reasonCounts,
    reasonDetails: Object.fromEntries(reasonDetails),
    nonEligibleRecords: rejected.length,
    rejected: rejected.map((candidate) => ({
      sourceRecord: candidate.recordIndex + 1,
      sourceId: candidate.externalProblemId,
      title: candidate.title,
      status: candidate.status,
      reasonCodes: [...new Set(candidate.diagnostics
        .filter((diagnostic) => diagnostic.severity === "ERROR")
        .map((diagnostic) => diagnostic.code))].sort(),
      timeLimitMs: candidate.draft?.resourceLimits.timeLimitMs ?? null,
      memoryLimitBytes: candidate.draft?.resourceLimits.memoryLimitBytes ?? null,
      tests: candidate.draft ? summarizeCandidateTests(candidate.draft) : null,
    })),
    compatibilityWarnings: {
      occurrencesByCode: Object.fromEntries(
        [...compatibilityWarningCounts].sort(([left], [right]) =>
          left.localeCompare(right)
        )
      ),
      recordsByCode: Object.fromEntries(
        [...compatibilityWarningRecordCounts]
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([code, records]) => [code, records.size])
      ),
      detailsByCode: Object.fromEntries(compatibilityWarningDetails),
      examples: compatibilityWarningExamples,
    },
    sourceMetadataWarnings: {
      occurrencesByCode: Object.fromEntries(
        [...sourceMetadataWarningCounts].sort(([left], [right]) =>
          left.localeCompare(right)
        )
      ),
      recordsByCode: Object.fromEntries(
        [...sourceMetadataWarningRecordCounts]
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([code, records]) => [code, records.size])
      ),
      detailsByCode: Object.fromEntries(sourceMetadataWarningDetails),
      examples: sourceMetadataWarningExamples,
    },
    selected: result.selected.map(candidateReport),
  };

  console.log(JSON.stringify(report, null, 2));
  if (result.eligibleFound !== options.limit) {
    console.error(
      `Only ${result.eligibleFound} of ${options.limit} requested eligible records were found in ${result.scanned} scanned records. No import was attempted.`
    );
    process.exitCode = 1;
  }
}

function verifyMigrationStatus() {
  console.log("Checking migration status before any database writes...");
  const output = execSync("npx prisma migrate status", {
    cwd: REPOSITORY_ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  console.log(output.trim());
  if (!output.includes("Database schema is up to date")) {
    throw new Error("Database migrations are not confirmed up to date; refusing to import");
  }
}

function payloadHash(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(value) ?? "null")
    .digest("hex");
}

async function runImport(
  result: CodeContestsScanResult,
  inputPath: string,
  limit: number
) {
  if (result.selected.length !== limit) {
    throw new Error(
      `Refusing database writes: all ${limit} eligible problems are required, found ${result.selected.length}`
    );
  }

  verifyMigrationStatus();
  await import("dotenv/config");
  const persistence = await import("@/lib/problem-import/persistence");
  const batch = await persistence.createProblemImportBatch({
    sourceKey: SOURCE_KEY,
    sourceName: SOURCE_NAME,
    sourceHomepageUrl: SOURCE_HOMEPAGE_URL,
    executionMetadata: {
      split: "validation",
      inputFile: inputPath.split(/[\\/]/).pop() ?? "validation.jsonl",
      scannedRecords: result.scanned,
      selectedExternalProblemIds: result.selected.map(
        (candidate) => candidate.externalProblemId
      ),
      selectedLimit: result.selected.length,
    },
  });
  console.log(`Created import batch ${batch.id}; processing ${result.records.length} scanned records.`);

  const outcomes: Array<{
    recordIndex: number;
    status: string;
    replayed: boolean;
  }> = [];
  for (const candidate of result.records) {
    try {
      const outcome = await persistence.persistProblemImportRecord({
        batchId: batch.id,
        recordIndex: candidate.recordIndex,
        externalProblemId: candidate.externalProblemId,
        draft: candidate.draft ?? candidate.raw,
        validation: candidate.validation,
      });
      outcomes.push({
        recordIndex: candidate.recordIndex,
        status: outcome.status,
        replayed: outcome.replayed,
      });
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "Persistence operation failed";
      const failed = await persistence.recordFailedProblemImportRecord({
        batchId: batch.id,
        recordIndex: candidate.recordIndex,
        externalProblemId: candidate.externalProblemId,
        payloadHash: payloadHash(candidate.draft ?? candidate.raw),
        failureReason: reason,
      });
      outcomes.push({
        recordIndex: candidate.recordIndex,
        status: failed.status,
        replayed: failed.replayed,
      });
    }
    const outcome = outcomes[outcomes.length - 1];
    console.log(
      `Record ${candidate.recordIndex + 1}: ${candidate.externalProblemId} -> ${outcome.status}`
    );
  }

  const completed = await persistence.completeProblemImportBatch(batch.id);
  const summary = {
    batchId: completed.id,
    batchStatus: completed.status,
    scanned: result.scanned,
    outcomes,
    imported: outcomes.filter((outcome) => outcome.status === "IMPORTED").length,
    skipped: outcomes.filter((outcome) => outcome.status === "SKIPPED").length,
    failed: outcomes.filter((outcome) => outcome.status === "FAILED").length,
  };
  console.log(JSON.stringify(summary, null, 2));

  if (
    summary.failed > 0 ||
    summary.imported + summary.skipped !== limit
  ) {
    process.exitCode = 1;
  }
}

async function inspectPreviousImports() {
  await import("dotenv/config");
  const { prisma } = await import("@/lib/prisma");
  try {
    const batches = await prisma.problemImportBatch.findMany({
      where: { source: { key: SOURCE_KEY } },
      orderBy: { startedAt: "desc" },
      take: 20,
      select: {
        id: true,
        status: true,
        startedAt: true,
        completedAt: true,
        totalRecords: true,
        successfulRecords: true,
        failedRecords: true,
        unsupportedRecords: true,
        rejectedRecords: true,
        skippedRecords: true,
        records: {
          orderBy: { recordIndex: "asc" },
          select: {
            recordIndex: true,
            externalProblemId: true,
            status: true,
            eligibility: true,
            problemId: true,
          },
        },
      },
    });
    console.log(JSON.stringify({ sourceKey: SOURCE_KEY, batches }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.mode === "inspect") {
    await inspectPreviousImports();
    return;
  }

  const inputPath = assertExternalInput(options.input ?? DEFAULT_INPUT);
  const result = await scanInput({ ...options, input: inputPath });
  if (options.mode === "dry-run") {
    printDryRunReport(result, options);
    return;
  }

  await runImport(result, inputPath, options.limit);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`CodeContests import failed: ${message}`);
  process.exitCode = 1;
});
