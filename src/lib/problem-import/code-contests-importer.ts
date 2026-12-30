import {
  normalizeCodeContestsProblem,
} from "./adapters/code-contests";
import {
  classifyEligibility,
  validateProblemDraft,
  type ProblemValidationDiagnostic,
  type ProblemValidationReport,
} from "./validation";
import type {
  CodeVectorProblemDraft,
  ValidationDiagnostic,
} from "@/types/problem-import";

export type ImportDiagnostic = {
  code: string;
  severity: "ERROR" | "WARNING" | "INFO";
  message: string;
  path?: (string | number)[];
  category?: string;
};

export type CodeContestsCandidateStatus = "READY" | "UNSUPPORTED" | "REJECTED";

export interface CodeContestsImportCandidate {
  recordIndex: number;
  externalProblemId: string;
  title: string;
  status: CodeContestsCandidateStatus;
  raw: unknown;
  draft?: CodeVectorProblemDraft;
  validation: ProblemValidationReport;
  diagnostics: ImportDiagnostic[];
}

export interface CodeContestsScanResult {
  scanned: number;
  eligibleFound: number;
  rejected: CodeContestsImportCandidate[];
  unsupported: CodeContestsImportCandidate[];
  selected: CodeContestsImportCandidate[];
  records: CodeContestsImportCandidate[];
}

export interface CodeContestsTestSummary {
  sampleCount: number;
  hiddenCount: number;
  generatedCount: number;
  totalCount: number;
  totalInputBytes: number;
  totalOutputBytes: number;
  largestInputBytes: number;
  largestOutputBytes: number;
}

const textEncoder = new TextEncoder();

function integrateAdapterDiagnostics(
  report: ProblemValidationReport,
  diagnostics: readonly ValidationDiagnostic[],
  draft?: CodeVectorProblemDraft
): ProblemValidationReport {
  const structural = report.structural.diagnostics.filter(
    (diagnostic) => diagnostic.category !== "SOURCE_METADATA"
  );
  const compatibility = [...report.compatibility.diagnostics];
  const sourceMetadata = report.structural.diagnostics.filter(
    (diagnostic) => diagnostic.category === "SOURCE_METADATA"
  );

  for (const diagnostic of diagnostics) {
    const resourceField = diagnostic.path?.[1];
    const resourceValue =
      resourceField === "timeLimitMs"
        ? draft?.resourceLimits.timeLimitMs
        : resourceField === "memoryLimitBytes"
          ? draft?.resourceLimits.memoryLimitBytes
          : undefined;
    const positiveRangeIssue =
      diagnostic.kind === "fatal" &&
      (diagnostic.code === "too_small" || diagnostic.code === "too_big") &&
      diagnostic.path?.[0] === "resourceLimits" &&
      typeof resourceValue === "number" &&
      Number.isFinite(resourceValue) &&
      resourceValue > 0;
    const mapped: ProblemValidationDiagnostic = {
      code: diagnostic.code,
      severity:
        diagnostic.kind === "fatal" || diagnostic.kind === "unsupported"
          ? "ERROR"
          : "WARNING",
      category:
        diagnostic.kind === "fatal" && !positiveRangeIssue
          ? "STRUCTURAL"
          : diagnostic.kind === "unsupported" || positiveRangeIssue
            ? "COMPATIBILITY"
            : "SOURCE_METADATA",
      message: diagnostic.message,
      path: diagnostic.path,
    };

    if (mapped.category === "STRUCTURAL") {
      structural.push(mapped);
    } else if (mapped.category === "COMPATIBILITY") {
      compatibility.push(mapped);
    } else {
      sourceMetadata.push(mapped);
    }
  }

  const deduplicate = (entries: ProblemValidationDiagnostic[]) => [
    ...new Map(
      entries.map((diagnostic) => [
        JSON.stringify([
          diagnostic.code,
          diagnostic.severity,
          diagnostic.path,
          diagnostic.message,
        ]),
        diagnostic,
      ])
    ).values(),
  ];
  const uniqueStructural = deduplicate(structural);
  const uniqueCompatibility = deduplicate(compatibility);
  const uniqueSourceMetadata = deduplicate(sourceMetadata);
  const testQuality = report.testQuality.diagnostics;
  const allDiagnostics = [
    ...uniqueStructural,
    ...uniqueCompatibility,
    ...testQuality,
    ...uniqueSourceMetadata,
    ...(report.referenceSolution?.diagnostics ?? []),
  ];

  return {
    ...report,
    structural: {
      valid: !uniqueStructural.some((diagnostic) => diagnostic.severity === "ERROR"),
      diagnostics: uniqueStructural,
    },
    compatibility: {
      valid: !uniqueCompatibility.some((diagnostic) => diagnostic.severity === "ERROR"),
      compatible: !uniqueCompatibility.some((diagnostic) => diagnostic.severity === "ERROR"),
      diagnostics: uniqueCompatibility,
    },
    diagnostics: allDiagnostics,
    eligibility: classifyEligibility(
      uniqueStructural,
      uniqueCompatibility,
      testQuality
    ),
  };
}

function addValidationDiagnostics(
  report: ProblemValidationReport,
  diagnostics: readonly ProblemValidationDiagnostic[]
): ProblemValidationReport {
  return integrateAdapterDiagnostics(
    report,
    diagnostics.map((diagnostic) => ({
      kind:
        diagnostic.severity === "ERROR"
          ? diagnostic.category === "COMPATIBILITY"
            ? "unsupported"
            : "fatal"
          : "warning",
      code: diagnostic.code,
      message: diagnostic.message,
      path: diagnostic.path,
    }))
  );
}

function toImportDiagnostics(
  diagnostics: readonly ProblemValidationDiagnostic[]
): ImportDiagnostic[] {
  return [
    ...new Map(
      diagnostics.map((diagnostic) => [
        JSON.stringify([
          diagnostic.code,
          diagnostic.severity,
          diagnostic.path,
          diagnostic.message,
        ]),
        {
          code: diagnostic.code,
          severity: diagnostic.severity,
          message: diagnostic.message,
          path: diagnostic.path,
          category: diagnostic.category,
        },
      ])
    ).values(),
  ];
}

function getExternalProblemId(
  raw: unknown,
  draft: CodeVectorProblemDraft | undefined,
  recordIndex: number
): string {
  if (
    draft?.provenance.kind === "imported" &&
    draft.provenance.externalId?.trim()
  ) {
    return draft.provenance.externalId.trim();
  }

  if (typeof raw === "object" && raw !== null && "name" in raw) {
    const name = raw.name;
    if (typeof name === "string" && name.trim()) {
      return name.trim();
    }
  }

  return `validation-record-${recordIndex}`;
}

export function evaluateCodeContestsRecord(
  raw: unknown,
  recordIndex: number,
  parseError?: string
): CodeContestsImportCandidate {
  const normalized = normalizeCodeContestsProblem(raw, {
    includeGeneratedTests: false,
  });
  const draft = normalized.draft;
  let validation = integrateAdapterDiagnostics(
    validateProblemDraft(draft ?? raw),
    normalized.diagnostics,
    draft
  );

  if (parseError) {
    validation = addValidationDiagnostics(validation, [{
      code: "invalid-jsonl-record",
      severity: "ERROR",
      category: "STRUCTURAL",
      message: parseError,
    }]);
  }

  if (draft && draft.difficulty === undefined) {
    validation = addValidationDiagnostics(validation, [{
      code: "missing-difficulty-for-persistence",
      severity: "ERROR",
      category: "STRUCTURAL",
      message:
        "The persistence schema requires a difficulty; the source record does not provide one",
      path: ["difficulty"],
    }]);
  }

  if (
    !draft ||
    draft.provenance.kind !== "imported" ||
    !draft.provenance.externalId?.trim()
  ) {
    validation = addValidationDiagnostics(validation, [{
      code: "missing-stable-source-id",
      severity: "ERROR",
      category: "STRUCTURAL",
      message: "The source record has no stable external problem identifier",
      path: ["provenance", "externalId"],
    }]);
  }

  if (draft?.tests.some((test) => test.origin === "GENERATED")) {
    validation = addValidationDiagnostics(validation, [{
      code: "generated-tests-not-selected",
      severity: "ERROR",
      category: "STRUCTURAL",
      message: "Generated tests are excluded from this import",
      path: ["tests"],
    }]);
  }

  const diagnostics = toImportDiagnostics(validation.diagnostics);
  const status: CodeContestsCandidateStatus = validation.eligibility;

  return {
    recordIndex,
    externalProblemId: getExternalProblemId(raw, draft, recordIndex),
    title: draft?.title ?? "(untitled)",
    status,
    raw,
    draft,
    validation,
    diagnostics,
  };
}

function candidateFromJsonlLine(
  line: string,
  recordIndex: number
): CodeContestsImportCandidate {
  try {
    return evaluateCodeContestsRecord(JSON.parse(line) as unknown, recordIndex);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The JSONL record could not be parsed";
    return evaluateCodeContestsRecord(
      line,
      recordIndex,
      `Invalid JSONL at source record ${recordIndex}: ${message}`
    );
  }
}

export async function scanCodeContestsJsonl(
  lines: AsyncIterable<string>,
  options: { limit: number; maxScan: number }
): Promise<CodeContestsScanResult> {
  if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 10) {
    throw new RangeError("limit must be an integer from 1 to 10");
  }
  if (
    !Number.isInteger(options.maxScan) ||
    options.maxScan < options.limit ||
    options.maxScan > 100
  ) {
    throw new RangeError("maxScan must be an integer from limit through 100");
  }

  const records: CodeContestsImportCandidate[] = [];
  const selected: CodeContestsImportCandidate[] = [];
  const selectedExternalIds = new Set<string>();

  for await (const line of lines) {
    if (records.length >= options.maxScan || selected.length >= options.limit) {
      break;
    }

    const candidate = candidateFromJsonlLine(line, records.length);
    if (
      candidate.status === "READY" &&
      selectedExternalIds.has(candidate.externalProblemId)
    ) {
      candidate.status = "REJECTED";
      candidate.diagnostics.push({
        code: "duplicate-source-identity-in-scan",
        severity: "ERROR",
        message:
          "A prior eligible record in this source-order scan already uses this external problem ID",
        path: ["provenance", "externalId"],
      });
    } else if (candidate.status === "READY") {
      selectedExternalIds.add(candidate.externalProblemId);
      selected.push(candidate);
    }

    records.push(candidate);
  }

  const rejected = records.filter((candidate) => candidate.status === "REJECTED");
  const unsupported = records.filter((candidate) => candidate.status === "UNSUPPORTED");

  return {
    scanned: records.length,
    eligibleFound: selected.length,
    rejected,
    unsupported,
    selected,
    records,
  };
}

export function summarizeCandidateTests(
  draft: CodeVectorProblemDraft
): CodeContestsTestSummary {
  const result: CodeContestsTestSummary = {
    sampleCount: 0,
    hiddenCount: 0,
    generatedCount: 0,
    totalCount: draft.tests.length,
    totalInputBytes: 0,
    totalOutputBytes: 0,
    largestInputBytes: 0,
    largestOutputBytes: 0,
  };

  for (const test of draft.tests) {
    const inputBytes = textEncoder.encode(test.input).byteLength;
    const outputBytes = textEncoder.encode(test.expectedOutput).byteLength;
    result.totalInputBytes += inputBytes;
    result.totalOutputBytes += outputBytes;
    result.largestInputBytes = Math.max(result.largestInputBytes, inputBytes);
    result.largestOutputBytes = Math.max(result.largestOutputBytes, outputBytes);

    if (test.origin === "GENERATED") {
      result.generatedCount += 1;
    } else if (test.visibility === "SAMPLE") {
      result.sampleCount += 1;
    } else {
      result.hiddenCount += 1;
    }
  }

  return result;
}

export function summarizeRejectionReasons(
  candidates: readonly CodeContestsImportCandidate[]
): Record<string, number> {
  const counts = new Map<string, number>();
  for (const candidate of candidates) {
    const codes = new Set(
      candidate.diagnostics
        .filter((diagnostic) => diagnostic.severity === "ERROR")
        .map((diagnostic) => diagnostic.code)
    );
    for (const code of codes) {
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
  }

  return Object.fromEntries([...counts].sort(([left], [right]) => left.localeCompare(right)));
}
