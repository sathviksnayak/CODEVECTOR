import type {
  CodeVectorProblemDraft,
  JsonValue,
} from "@/types/problem-import";

export type ProblemValidationSeverity = "ERROR" | "WARNING" | "INFO";

export type ProblemValidationCategory =
  | "STRUCTURAL"
  | "COMPATIBILITY"
  | "TEST_QUALITY"
  | "SOURCE_METADATA"
  | "REFERENCE_SOLUTION";

export type ProblemEligibility = "READY" | "UNSUPPORTED" | "REJECTED";

export interface ProblemValidationDiagnostic {
  code: string;
  severity: ProblemValidationSeverity;
  category: ProblemValidationCategory;
  message: string;
  path?: (string | number)[];
  metadata?: Record<string, JsonValue>;
}

export interface ValidationSection {
  valid: boolean;
  diagnostics: ProblemValidationDiagnostic[];
}

export interface CompatibilitySection extends ValidationSection {
  compatible: boolean;
}

export interface ProblemValidationOptions {
  requiredLanguage?: string;
  referenceSolutions?: readonly ReferenceSolutionSource[];
}

export interface ReferenceSolutionSource {
  language: string;
  sourceCode: string;
  trust: "trusted";
}

export type ReferenceSolutionStatus = "NOT_EXECUTED";

export interface ReferenceSolutionResult {
  index: number;
  language: string;
  status: ReferenceSolutionStatus;
  diagnostics: ProblemValidationDiagnostic[];
}

export interface ReferenceSolutionSection {
  requested: boolean;
  results: ReferenceSolutionResult[];
  diagnostics: ProblemValidationDiagnostic[];
}

export interface ReferenceSolutionValidationInput {
  solutions: readonly ReferenceSolutionSource[];
  tests: ProblemTestCases;
  resourceLimits: CodeVectorProblemDraft["resourceLimits"];
}

export interface ProblemValidationReport {
  structural: ValidationSection;
  compatibility: CompatibilitySection;
  testQuality: ValidationSection;
  referenceSolution?: ReferenceSolutionSection;
  diagnostics: ProblemValidationDiagnostic[];
  eligibility: ProblemEligibility;
}

export interface BatchProblemValidationReport {
  index: number;
  report: ProblemValidationReport;
}

export interface ProblemValidationBatchResult {
  total: number;
  ready: number;
  unsupported: number;
  rejected: number;
  diagnosticCounts: Record<string, number>;
  records: BatchProblemValidationReport[];
}

export type ProblemTestCases = CodeVectorProblemDraft["tests"];
