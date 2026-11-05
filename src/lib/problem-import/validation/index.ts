import { validateJudgeCompatibility } from "./compatibility";
import { classifyEligibility } from "./eligibility";
import {
  reportReferenceSolutionsNotExecuted,
  validateReferenceSolutions,
} from "./reference-solutions";
import { isCanonicalProblemDraft, validateProblemStructure } from "./structural";
import { validateTestQuality } from "./test-quality";
import type {
  ProblemValidationBatchResult,
  ProblemValidationOptions,
  ProblemValidationReport,
} from "./types";

export * from "./compatibility";
export * from "./eligibility";
export * from "./reference-solutions";
export * from "./structural";
export * from "./test-quality";
export * from "./types";

export function validateProblemDraft(
  draft: unknown,
  options: ProblemValidationOptions = {}
): ProblemValidationReport {
  const structural = validateProblemStructure(draft);
  const compatibility = validateJudgeCompatibility(draft, {
    requiredLanguage: options.requiredLanguage,
  });
  const testQuality = validateTestQuality(draft);
  const referenceSolution =
    options.referenceSolutions === undefined
      ? undefined
      : isCanonicalProblemDraft(draft)
        ? validateReferenceSolutions({
            solutions: options.referenceSolutions,
            tests: draft.tests,
            resourceLimits: draft.resourceLimits,
          })
        : reportReferenceSolutionsNotExecuted(options.referenceSolutions);

  const diagnostics = [
    ...structural.diagnostics,
    ...compatibility.diagnostics,
    ...testQuality.diagnostics,
    ...(referenceSolution?.diagnostics ?? []),
  ];

  return {
    structural,
    compatibility,
    testQuality,
    referenceSolution,
    diagnostics,
    eligibility: classifyEligibility(
      structural.diagnostics,
      compatibility.diagnostics,
      testQuality.diagnostics
    ),
  };
}

export function validateProblemBatch(
  drafts: Iterable<unknown>,
  options: Omit<ProblemValidationOptions, "referenceSolutions"> = {}
): ProblemValidationBatchResult {
  const records = Array.from(drafts, (draft, index) => ({
    index,
    report: validateProblemDraft(draft, options),
  }));
  const diagnosticCounts: Record<string, number> = {};

  for (const { report } of records) {
    for (const diagnostic of report.diagnostics) {
      diagnosticCounts[diagnostic.code] = (diagnosticCounts[diagnostic.code] ?? 0) + 1;
    }
  }

  const sortedDiagnosticCounts = Object.fromEntries(
    Object.entries(diagnosticCounts).sort(([left], [right]) => left.localeCompare(right))
  );

  return {
    total: records.length,
    ready: records.filter(({ report }) => report.eligibility === "READY").length,
    unsupported: records.filter(({ report }) => report.eligibility === "UNSUPPORTED").length,
    rejected: records.filter(({ report }) => report.eligibility === "REJECTED").length,
    diagnosticCounts: sortedDiagnosticCounts,
    records,
  };
}
