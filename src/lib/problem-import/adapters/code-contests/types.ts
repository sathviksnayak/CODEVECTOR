import type {
  CodeVectorProblemDraft,
  CodeVectorProblemValidation,
  JsonValue,
  ValidationDiagnostic,
} from "@/types/problem-import";

export type CodeContestsPlatform =
  | "CODEFORCES"
  | "CODECHEF"
  | "HACKEREARTH"
  | "CODEJAM"
  | "ATCODER"
  | "AIZU"
  | "UNKNOWN";

export type CodeContestsDifficultyValue =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "EASY"
  | "MEDIUM"
  | "HARD"
  | string;

export interface CodeContestsProblemRecord {
  name?: unknown;
  description?: unknown;
  source?: unknown;
  difficulty?: unknown;
  cf_contest_id?: unknown;
  cf_index?: unknown;
  cf_points?: unknown;
  cf_rating?: unknown;
  cf_tags?: unknown;
  time_limit?: unknown;
  memory_limit_bytes?: unknown;
  input_file?: unknown;
  output_file?: unknown;
  public_tests?: unknown;
  private_tests?: unknown;
  generated_tests?: unknown;
  generated_tests_count?: unknown;
  solutions_count?: unknown;
  solutions_sample?: unknown;
  incorrect_solutions_count?: unknown;
  incorrect_solutions_sample?: unknown;
  [key: string]: unknown;
}

export interface CodeContestsDifficultyThresholds {
  easy: number;
  medium: number;
}

export interface CodeContestsAdapterOptions {
  difficultyThresholds?: CodeContestsDifficultyThresholds;
  includeGeneratedTests?: boolean;
}

export interface CodeContestsNormalizationResult {
  draft?: CodeVectorProblemDraft;
  validation: CodeVectorProblemValidation;
  diagnostics: ValidationDiagnostic[];
  warnings: ValidationDiagnostic[];
  unsupported: ValidationDiagnostic[];
}

export interface CodeContestsBatchFailure {
  index: number;
  record: unknown;
  diagnostics: ValidationDiagnostic[];
}

export interface CodeContestsBatchResult {
  total: number;
  successful: number;
  failed: number;
  unsupported: number;
  warnings: number;
  problems: Array<CodeVectorProblemDraft>;
  failures: CodeContestsBatchFailure[];
}

export function asJsonValue(value: unknown): JsonValue | undefined {
  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (value === null) {
    return null;
  }

  if (Array.isArray(value)) {
    const arrayValues = value.map((entry) => asJsonValue(entry));
    if (arrayValues.every((entry) => entry !== undefined)) {
      return arrayValues as JsonValue[];
    }
    return undefined;
  }

  if (typeof value === "object" && value !== null) {
    const record: Record<string, JsonValue> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      const serialized = asJsonValue(entry);
      if (serialized !== undefined) {
        record[key] = serialized;
      }
    }
    return record;
  }

  return undefined;
}
