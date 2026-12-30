import {
  findDuplicateSourceIdentities,
  type CodeVectorProblemDraft,
  type JsonValue,
  type ProblemDifficulty,
  type ProblemProvenance,
  type ValidationDiagnostic,
  validateCodeVectorProblem,
} from "@/types/problem-import";
import {
  asJsonValue,
  type CodeContestsAdapterOptions,
  type CodeContestsBatchResult,
  type CodeContestsNormalizationResult,
  type CodeContestsProblemRecord,
  type CodeContestsPlatform,
} from "./types";

const DEFAULT_DIFFICULTY_THRESHOLDS = Object.freeze({
  easy: 1400,
  medium: 2000,
});

const CODEFORCES_BASE_URL = "https://codeforces.com/problemset/problem";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asOptionalString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  return undefined;
}

function asExactString(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }

  return undefined;
}

function asOptionalNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  return undefined;
}

function asOptionalInteger(value: unknown): number | undefined {
  const numberValue = asOptionalNumber(value);
  if (numberValue === undefined) {
    return undefined;
  }

  return Number.isInteger(numberValue) ? numberValue : undefined;
}

function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");
}

function normalizeTag(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function toCodeContestsPlatform(value: unknown): CodeContestsPlatform {
  const normalized = asOptionalString(value)?.toUpperCase();

  switch (normalized) {
    case "CODEFORCES":
      return "CODEFORCES";
    case "CODECHEF":
      return "CODECHEF";
    case "HACKEREARTH":
      return "HACKEREARTH";
    case "CODEJAM":
      return "CODEJAM";
    case "ATCODER":
      return "ATCODER";
    case "AIZU":
      return "AIZU";
    default:
      return "UNKNOWN";
  }
}

function extractSourceMetadata(raw: CodeContestsProblemRecord): Record<string, JsonValue> {
  const metadata: Record<string, JsonValue> = {};
  const entries: Array<[string, unknown]> = [
    ["source", raw.source],
    ["difficulty", raw.difficulty],
    ["cf_contest_id", raw.cf_contest_id],
    ["cf_index", raw.cf_index],
    ["cf_points", raw.cf_points],
    ["cf_rating", raw.cf_rating],
    ["cf_tags", raw.cf_tags],
    ["generated_tests_count", raw.generated_tests_count],
    ["solutions_count", raw.solutions_count],
    ["incorrect_solutions_count", raw.incorrect_solutions_count],
  ];

  for (const [key, value] of entries) {
    if (value !== undefined && value !== null) {
      const serialized = asJsonValue(value);
      if (serialized !== undefined) {
        metadata[key] = serialized;
      }
    }
  }

  return metadata;
}

function toDifficulty(
  raw: CodeContestsProblemRecord,
  thresholds: Required<CodeContestsAdapterOptions>["difficultyThresholds"]
): ProblemDifficulty | undefined {
  const rawRating = asOptionalNumber(raw.cf_rating);

  if (rawRating !== undefined) {
    if (rawRating < thresholds.easy) {
      return "EASY";
    }

    if (rawRating < thresholds.medium) {
      return "MEDIUM";
    }

    return "HARD";
  }

  const difficultyString = asOptionalString(raw.difficulty)?.toUpperCase();

  switch (difficultyString) {
    case "EASY":
      return "EASY";
    case "MEDIUM":
      return "MEDIUM";
    case "HARD":
      return "HARD";
    case "A":
    case "B":
      return "EASY";
    case "C":
    case "D":
      return "MEDIUM";
    default:
      return undefined;
  }
}

function extractTimeLimitMs(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 0 ? value : undefined;
  }

  if (isRecord(value)) {
    if (typeof value.total_ms === "number" && Number.isFinite(value.total_ms)) {
      return value.total_ms > 0 ? value.total_ms : undefined;
    }

    const seconds = asOptionalNumber(value.seconds);
    const nanos = asOptionalNumber(value.nanos);

    if (seconds !== undefined && nanos !== undefined) {
      const totalMs = seconds * 1000 + nanos / 1_000_000;
      return Number.isFinite(totalMs) && totalMs > 0 ? totalMs : undefined;
    }
  }

  return undefined;
}

function extractMemoryLimitBytes(value: unknown): number | undefined {
  const numericValue = asOptionalNumber(value);

  if (numericValue === undefined) {
    return undefined;
  }

  if (!Number.isInteger(numericValue) || numericValue <= 0) {
    return undefined;
  }

  return numericValue;
}

function normalizedTestVisibility(origin: "SOURCE_PUBLIC" | "SOURCE_PRIVATE" | "GENERATED"): "SAMPLE" | "HIDDEN" {
  return origin === "SOURCE_PUBLIC" ? "SAMPLE" : "HIDDEN";
}

function createTestCase(
  origin: "SOURCE_PUBLIC" | "SOURCE_PRIVATE" | "GENERATED",
  input: string,
  expectedOutput: string,
  ordinal: number
) {
  return {
    input,
    expectedOutput,
    visibility: normalizedTestVisibility(origin),
    ordinal,
    origin,
  };
}

function parseTestCollection(
  rawTests: unknown,
  origin: "SOURCE_PUBLIC" | "SOURCE_PRIVATE" | "GENERATED"
) {
  if (!Array.isArray(rawTests)) {
    return [];
  }

  return rawTests.flatMap((testCase, index) => {
    if (!isRecord(testCase)) {
      return [];
    }

    const input = asExactString(testCase.input);
    const expectedOutput = asExactString(testCase.output);

    if (input === undefined || expectedOutput === undefined) {
      return [];
    }

    return [createTestCase(origin, input, expectedOutput, index)];
  });
}

function buildProvenance(raw: CodeContestsProblemRecord, platform: CodeContestsPlatform): ProblemProvenance {
  const contestId = asOptionalInteger(raw.cf_contest_id);
  const problemIndex = asOptionalString(raw.cf_index);
  const externalId =
    contestId !== undefined && problemIndex !== undefined
      ? `${contestId}_${problemIndex}`
      : asOptionalString(raw.name) ?? undefined;

  const metadata = extractSourceMetadata(raw);
  delete metadata.generated_tests_count;

  const provenance: Extract<ProblemProvenance, { kind: "imported" }> = {
    kind: "imported",
    platform: platform === "UNKNOWN" ? "UNKNOWN" : platform,
    dataset: "Google DeepMind CodeContests",
    externalId,
    metadata,
  };

  if (platform === "CODEFORCES" && contestId !== undefined && problemIndex !== undefined) {
    provenance.originalUrl = `${CODEFORCES_BASE_URL}/${contestId}/${problemIndex}`;
  }

  return provenance;
}

function buildDraft(
  raw: CodeContestsProblemRecord,
  options: CodeContestsAdapterOptions
): CodeVectorProblemDraft {
  const thresholds = {
    ...DEFAULT_DIFFICULTY_THRESHOLDS,
    ...(options.difficultyThresholds ?? {}),
  };

  const sourcePlatform = toCodeContestsPlatform(raw.source);
  const title = asOptionalString(raw.name) ?? "";
  const description = asOptionalString(raw.description) ?? "";
  const tagValues = Array.isArray(raw.cf_tags)
    ? raw.cf_tags
        .map((tag) => asOptionalString(tag))
        .filter((tag): tag is string => tag !== undefined)
        .map(normalizeTag)
        .filter((tag) => tag.length > 0)
    : [];

  const publicTests = parseTestCollection(raw.public_tests, "SOURCE_PUBLIC");
  const privateTests = parseTestCollection(raw.private_tests, "SOURCE_PRIVATE");
  const generatedTests = options.includeGeneratedTests
    ? parseTestCollection(raw.generated_tests, "GENERATED")
    : [];
  const tests = [
    ...publicTests.map((test, index) => ({ ...test, ordinal: index })),
    ...privateTests.map((test, index) => ({
      ...test,
      ordinal: publicTests.length + index,
    })),
    ...generatedTests.map((test, index) => ({
      ...test,
      ordinal: publicTests.length + privateTests.length + index,
    })),
  ];

  const provenance = buildProvenance(raw, sourcePlatform);
  const resourceLimits = {
    timeLimitMs: extractTimeLimitMs(raw.time_limit) ?? 0,
    memoryLimitBytes: extractMemoryLimitBytes(raw.memory_limit_bytes) ?? 0,
  };

  const judgeMode: CodeVectorProblemDraft["judge"] =
    raw.input_file !== undefined && asOptionalString(raw.input_file) !== undefined
      ? {
          mode: "FILE_IO",
          inputFile: asOptionalString(raw.input_file) ?? "input.txt",
          outputFile: asOptionalString(raw.output_file) ?? "output.txt",
        }
      : {
          mode: "STANDARD_IO",
        };

  return {
    slug: normalizeSlug(title),
    title,
    statement: {
      format: "plain-text",
      content: description,
    },
    difficulty: toDifficulty(raw, thresholds),
    tags: tagValues.length > 0 ? tagValues : undefined,
    resourceLimits,
    judge: judgeMode,
    tests,
    provenance,
  };
}

function collectDiagnostics(raw: CodeContestsProblemRecord): ValidationDiagnostic[] {
  const diagnostics: ValidationDiagnostic[] = [];

  const title = asOptionalString(raw.name);
  if (title === undefined) {
    diagnostics.push({
      kind: "fatal",
      code: "missing-title",
      message: "CodeContests record is missing a name/title",
      path: ["name"],
    });
  }

  if (asOptionalString(raw.description) === undefined) {
    diagnostics.push({
      kind: "fatal",
      code: "missing-description",
      message: "CodeContests record is missing a description",
      path: ["description"],
    });
  }

  if (extractTimeLimitMs(raw.time_limit) === undefined) {
    diagnostics.push({
      kind: "fatal",
      code: "invalid-time-limit",
      message: "Time limit is missing or invalid for this CodeContests record",
      path: ["time_limit"],
    });
  }

  if (extractMemoryLimitBytes(raw.memory_limit_bytes) === undefined) {
    diagnostics.push({
      kind: "fatal",
      code: "invalid-memory-limit",
      message: "Memory limit is missing or invalid for this CodeContests record",
      path: ["memory_limit_bytes"],
    });
  }

  if (raw.input_file !== undefined && asOptionalString(raw.input_file) !== undefined) {
    diagnostics.push({
      kind: "unsupported",
      code: "file-based-io",
      message: "The current judge does not support file-based input/output",
      path: ["input_file"],
    });
  }

  if (raw.output_file !== undefined && asOptionalString(raw.output_file) !== undefined) {
    diagnostics.push({
      kind: "unsupported",
      code: "file-based-io",
      message: "The current judge does not support file-based input/output",
      path: ["output_file"],
    });
  }

  for (const collectionName of ["public_tests", "private_tests"] as const) {
    const rawTests = raw[collectionName];
    if (rawTests === undefined) {
      continue;
    }

    if (!Array.isArray(rawTests)) {
      diagnostics.push({
        kind: "fatal",
        code: "malformed-test-collection",
        message: `${collectionName} must be an array`,
        path: [collectionName],
      });
      continue;
    }

    for (const [index, testCase] of rawTests.entries()) {
      if (
        !isRecord(testCase) ||
        typeof testCase.input !== "string" ||
        typeof testCase.output !== "string"
      ) {
        diagnostics.push({
          kind: "fatal",
          code: "malformed-test-case",
          message: `${collectionName} test case ${index} must contain string input and output`,
          path: [collectionName, index],
        });
      }
    }
  }

  if (raw.cf_rating === undefined) {
    diagnostics.push({
      kind: "warning",
      code: "missing-rating",
      message: "No Codeforces rating was present, so default difficulty mapping may be incomplete",
      path: ["cf_rating"],
    });
  }

  if (raw.cf_tags === undefined) {
    diagnostics.push({
      kind: "warning",
      code: "missing-tags",
      message: "No tags were found in the raw CodeContests record",
      path: ["cf_tags"],
    });
  }

  return diagnostics;
}

export function normalizeCodeContestsProblem(
  raw: unknown,
  options: CodeContestsAdapterOptions = {}
): CodeContestsNormalizationResult {
  const diagnostics: ValidationDiagnostic[] = [];

  if (!isRecord(raw)) {
    return {
      diagnostics: [{
        kind: "fatal",
        code: "invalid-record",
        message: "CodeContests record is not an object",
      }],
      warnings: [],
      unsupported: [],
      validation: { success: false, diagnostics: [{ kind: "fatal", code: "invalid-record", message: "CodeContests record is not an object" }] },
    };
  }

  const normalizedRecord = raw as CodeContestsProblemRecord;
  const mandatoryDiagnostics = collectDiagnostics(normalizedRecord);
  diagnostics.push(...mandatoryDiagnostics);

  const draft = buildDraft(normalizedRecord, options);

  if (draft.slug.length === 0) {
    diagnostics.push({
      kind: "fatal",
      code: "missing-slug",
      message: "The source title could not produce a valid slug",
      path: ["name"],
    });
  }

  if (draft.tests.length === 0) {
    diagnostics.push({
      kind: "fatal",
      code: "empty-test-collection",
      message: "The CodeContests record contains no usable public or private test cases",
      path: ["public_tests"],
    });
  }

  if (
    draft.tests.some((test, index, collection) =>
      collection.findIndex((candidate) => candidate.ordinal === test.ordinal) !== index
    )
  ) {
    diagnostics.push({
      kind: "fatal",
      code: "duplicate-ordinal",
      message: "Canonical test ordinals must be unique after source collection merge",
      path: ["tests"],
    });
  }

  const validation = validateCodeVectorProblem(draft);
  const allDiagnostics = [...diagnostics, ...validation.diagnostics];
  const warnings = allDiagnostics.filter((diagnostic) => diagnostic.kind === "warning");
  const unsupported = allDiagnostics.filter((diagnostic) => diagnostic.kind === "unsupported");
  const validationHasErrors = allDiagnostics.some(
    (diagnostic) =>
      diagnostic.kind === "fatal" || diagnostic.kind === "unsupported"
  );
  const combinedValidation = validation.success && !validationHasErrors
    ? {
        success: true as const,
        problem: validation.problem,
        diagnostics: allDiagnostics,
      }
    : { success: false as const, diagnostics: allDiagnostics };

  const result: CodeContestsNormalizationResult = {
    draft,
    diagnostics: allDiagnostics,
    warnings,
    unsupported,
    validation: combinedValidation,
  };

  return result;
}

export function normalizeCodeContestsBatch(
  records: Iterable<unknown>,
  options: CodeContestsAdapterOptions = {}
): CodeContestsBatchResult {
  const failures: CodeContestsBatchResult["failures"] = [];
  const successfulDrafts: CodeVectorProblemDraft[] = [];
  let total = 0;
  let unsupported = 0;
  let warnings = 0;

  for (const [index, record] of Array.from(records).entries()) {
    total += 1;
    const result = normalizeCodeContestsProblem(record, options);
    const hasFatal = result.diagnostics.some((diagnostic) => diagnostic.kind === "fatal");

    if (result.draft && !hasFatal) {
      successfulDrafts.push(result.draft);
      warnings += result.warnings.length;
      unsupported += result.unsupported.length;
      continue;
    }

    warnings += result.warnings.length;
    unsupported += result.unsupported.length;
    failures.push({
      index,
      record,
      diagnostics: result.diagnostics,
    });
  }

  const duplicateKeys = findDuplicateSourceIdentities(
    successfulDrafts.map((problem) => ({ provenance: problem.provenance }))
  );

  if (duplicateKeys.length > 0) {
    warnings += duplicateKeys.length;
  }

  return {
    total,
    successful: successfulDrafts.length,
    failed: failures.length,
    unsupported,
    warnings,
    problems: successfulDrafts,
    failures,
  };
}
