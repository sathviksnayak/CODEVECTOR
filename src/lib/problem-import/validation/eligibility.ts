import type {
  ProblemEligibility,
  ProblemValidationDiagnostic,
} from "./types";

export function classifyEligibility(
  structuralDiagnostics: readonly ProblemValidationDiagnostic[],
  compatibilityDiagnostics: readonly ProblemValidationDiagnostic[],
  testQualityDiagnostics: readonly ProblemValidationDiagnostic[]
): ProblemEligibility {
  const hasRejectionError = [
    ...structuralDiagnostics,
    ...testQualityDiagnostics,
  ].some((diagnostic) => diagnostic.severity === "ERROR");

  if (hasRejectionError) {
    return "REJECTED";
  }

  if (compatibilityDiagnostics.some((diagnostic) => diagnostic.severity === "ERROR")) {
    return "UNSUPPORTED";
  }

  return "READY";
}
