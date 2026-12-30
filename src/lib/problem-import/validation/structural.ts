import {
  validateCodeVectorProblem,
  type CodeVectorProblemDraft,
  type ValidationDiagnostic,
} from "@/types/problem-import";
import type {
  ProblemValidationDiagnostic,
  ValidationSection,
} from "./types";

const RESOURCE_FIELDS = new Set(["timeLimitMs", "memoryLimitBytes"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isCompatibilityRangeIssue(
  diagnostic: ValidationDiagnostic,
  input: unknown
): boolean {
  if (
    (diagnostic.code !== "too_small" && diagnostic.code !== "too_big") ||
    diagnostic.path?.[0] !== "resourceLimits" ||
    typeof diagnostic.path[1] !== "string" ||
    !RESOURCE_FIELDS.has(diagnostic.path[1]) ||
    !isRecord(input) ||
    !isRecord(input.resourceLimits)
  ) {
    return false;
  }

  return isPositiveFiniteNumber(input.resourceLimits[diagnostic.path[1]]);
}

function stableStructuralCode(
  diagnostic: ValidationDiagnostic,
  input: unknown
): string {
  const [field, index, detail] = diagnostic.path ?? [];

  if (field === "slug") return "invalid-slug";
  if (field === "title") return "invalid-title";
  if (field === "statement") return "invalid-statement";
  if (field === "provenance") return "invalid-provenance";
  if (field === "difficulty") return "invalid-difficulty";
  if (field === "tags") return "invalid-tags";
  if (field === "judge") return "invalid-judge-mode";
  if (field === "resourceLimits" && detail === "timeLimitMs") {
    return "invalid-time-limit";
  }
  if (field === "resourceLimits" && detail === "memoryLimitBytes") {
    return "invalid-memory-limit";
  }
  if (field === "tests" && diagnostic.path?.length === 1) {
    if (!isRecord(input) || !Array.isArray(input.tests)) {
      return "missing-tests";
    }
    return input.tests.length === 0 ? "no-test-cases" : "invalid-test-cases";
  }
  if (
    field === "tests" &&
    typeof index === "number" &&
    detail === "ordinal" &&
    diagnostic.message.includes("unique")
  ) {
    return "duplicate-test-ordinal";
  }
  if (
    field === "tests" &&
    typeof index === "number" &&
    detail === "visibility"
  ) {
    return "test-visibility-mismatch";
  }
  if (field === "tests") return "invalid-test-case";
  return "invalid-canonical-problem";
}

function mapDiagnostic(
  diagnostic: ValidationDiagnostic,
  input: unknown
): ProblemValidationDiagnostic | undefined {
  if (diagnostic.kind === "unsupported" || isCompatibilityRangeIssue(diagnostic, input)) {
    return undefined;
  }

  return {
    code:
      diagnostic.kind === "warning"
        ? diagnostic.code
        : stableStructuralCode(diagnostic, input),
    severity: diagnostic.kind === "fatal" ? "ERROR" : "WARNING",
    category: diagnostic.kind === "warning" ? "SOURCE_METADATA" : "STRUCTURAL",
    message: diagnostic.message,
    path: diagnostic.path,
  };
}

export function validateProblemStructure(input: unknown): ValidationSection {
  const canonical = validateCodeVectorProblem(input);
  const diagnostics = canonical.diagnostics.flatMap((diagnostic) => {
    const mapped = mapDiagnostic(diagnostic, input);
    return mapped ? [mapped] : [];
  });

  return {
    valid: diagnostics.every((diagnostic) => diagnostic.severity !== "ERROR"),
    diagnostics,
  };
}

export function isCanonicalProblemDraft(
  input: unknown
): input is CodeVectorProblemDraft {
  return validateProblemStructure(input).valid;
}
