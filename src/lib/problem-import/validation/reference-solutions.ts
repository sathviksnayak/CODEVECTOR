import type { ProblemValidationDiagnostic } from "./types";
import type {
  ReferenceSolutionSection,
  ReferenceSolutionValidationInput,
} from "./types";

export function validateReferenceSolutions(
  input: ReferenceSolutionValidationInput
): ReferenceSolutionSection {
  return createNotExecutedReport(input.solutions, {
    testCount: input.tests.length,
    timeLimitMs: input.resourceLimits.timeLimitMs,
    memoryLimitBytes: input.resourceLimits.memoryLimitBytes,
  });
}

export function reportReferenceSolutionsNotExecuted(
  solutions: ReferenceSolutionValidationInput["solutions"]
): ReferenceSolutionSection {
  return createNotExecutedReport(solutions);
}

function createNotExecutedReport(
  solutions: ReferenceSolutionValidationInput["solutions"],
  context?: {
    testCount: number;
    timeLimitMs: number;
    memoryLimitBytes: number;
  }
): ReferenceSolutionSection {
  const results = solutions.map((solution, index) => {
    const diagnostic: ProblemValidationDiagnostic = {
      code: "reference-solution-not-executed",
      severity: "WARNING",
      category: "REFERENCE_SOLUTION",
      message:
        "Reference source was not executed because the existing judge does not meet the required isolation contract",
      path: ["solutions", index],
      metadata: {
        language: solution.language,
        ...(context ?? {}),
      },
    };

    return {
      index,
      language: solution.language,
      status: "NOT_EXECUTED" as const,
      diagnostics: [diagnostic],
    };
  });

  return {
    requested: solutions.length > 0,
    results,
    diagnostics: results.flatMap((result) => result.diagnostics),
  };
}
