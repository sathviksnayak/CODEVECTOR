import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import {
  validateProblemDraft,
  type ProblemValidationReport,
} from "@/lib/problem-import/validation";

export const problemReviewChecklistSchema = z.strictObject({
  statementAccurate: z.literal(true),
  formatsAndConstraintsReviewed: z.literal(true),
  sampleAndHiddenTestsReviewed: z.literal(true),
  judgeLimitsReviewed: z.literal(true),
  sourceRightsReviewed: z.literal(true),
  referenceSolutionUnavailableAcknowledged: z.literal(true),
});

export const problemReviewActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("APPROVE"),
    checklist: problemReviewChecklistSchema,
  }),
  z.strictObject({
    action: z.literal("REJECT"),
    reason: z.string().trim().min(10).max(2000),
  }),
  z.strictObject({
    action: z.literal("PUBLISH"),
    confirm: z.literal(true),
  }),
  z.strictObject({
    action: z.literal("UNPUBLISH"),
    confirm: z.literal(true),
  }),
]);

export type ProblemReviewChecklist = z.infer<
  typeof problemReviewChecklistSchema
>;
export type ProblemReviewAction = z.infer<typeof problemReviewActionSchema>;

export interface AdminProblemFilters {
  status?: "DRAFT" | "REVIEW" | "PUBLISHED" | "ARCHIVED";
  reviewStatus?: "UNREVIEWED" | "APPROVED" | "REJECTED";
  difficulty?: "EASY" | "MEDIUM" | "HARD";
  source?: string;
  search?: string;
}

export function buildAdminProblemWhere(
  filters: AdminProblemFilters
): Prisma.ProblemWhereInput {
  const query = filters.search?.trim().slice(0, 200) ?? "";
  const parsedId = /^\d+$/.test(query) ? Number(query) : Number.NaN;
  const numericId = Number.isSafeInteger(parsedId) ? parsedId : undefined;

  return {
    ...(filters.status ? { publicationStatus: filters.status } : {}),
    ...(filters.reviewStatus ? { reviewStatus: filters.reviewStatus } : {}),
    ...(filters.difficulty ? { difficulty: filters.difficulty } : {}),
    ...(filters.source === "manual"
      ? { sourceMappings: { none: {} } }
      : filters.source
        ? { sourceMappings: { some: { source: { key: filters.source } } } }
        : {}),
    ...(query
      ? {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            ...(numericId === undefined ? [] : [{ id: numericId }]),
          ],
        }
      : {}),
  };
}

export function buildDraftsAwaitingReviewWhere(): Prisma.ProblemWhereInput {
  return {
    publicationStatus: { in: ["DRAFT", "REVIEW"] },
    reviewStatus: "UNREVIEWED",
  };
}

export interface ProblemReviewState {
  publicationStatus: string;
  reviewStatus: string;
  reviewRevision: number;
  reviewedRevision: number | null;
  reviewChecklist: unknown;
}

export function canReviewDraft(problem: ProblemReviewState): boolean {
  return (
    problem.publicationStatus === "DRAFT" ||
    problem.publicationStatus === "REVIEW"
  );
}

export function canPublishReviewedProblem(problem: ProblemReviewState): boolean {
  return (
    canReviewDraft(problem) &&
    problem.reviewStatus === "APPROVED" &&
    problem.reviewedRevision === problem.reviewRevision &&
    problemReviewChecklistSchema.safeParse(problem.reviewChecklist).success
  );
}

export function canUnpublishProblem(input: {
  publicationStatus: string;
  submissionCount: number;
  contestCount: number;
}): boolean {
  return (
    input.publicationStatus === "PUBLISHED" &&
    input.submissionCount === 0 &&
    input.contestCount === 0
  );
}

export interface ReviewTestCase {
  input: string;
  output: string;
  isHidden: boolean;
  ordinal: number | null;
  origin: "MANUAL" | "SOURCE_PUBLIC" | "SOURCE_PRIVATE" | "GENERATED";
  testGroup: string | null;
}

export interface ReviewSourceMapping {
  externalProblemId: string;
  sourceUrl: string | null;
  source: {
    key: string;
    name: string;
  };
}

export interface ReviewProblem {
  id: number;
  slug: string | null;
  title: string;
  statement: string;
  statementFormat: "PLAIN_TEXT" | "MARKDOWN";
  inputFormat: string | null;
  outputFormat: string | null;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  tags: string[];
  constraints: string;
  timeLimit: number;
  memoryLimit: number;
  memoryLimitBytes: bigint | null;
  testCases: ReviewTestCase[];
  sourceMappings: ReviewSourceMapping[];
}

function isValidUrl(value: string | null): value is string {
  if (!value) {
    return false;
  }

  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

function bigintToSafeNumber(value: bigint): number {
  const converted = Number(value);
  return Number.isSafeInteger(converted) && BigInt(converted) === value
    ? converted
    : Number.NaN;
}

export function buildProblemReviewDraft(problem: ReviewProblem) {
  const mapping = problem.sourceMappings[0];
  const exactMemoryLimitBytes = problem.memoryLimitBytes;
  const memoryLimitBytes =
    exactMemoryLimitBytes === null
      ? problem.memoryLimit * 1024 * 1024
      : bigintToSafeNumber(exactMemoryLimitBytes);

  return {
    slug: problem.slug ?? `problem-${problem.id}`,
    title: problem.title,
    statement: {
      format: problem.statementFormat === "MARKDOWN" ? "markdown" : "plain-text",
      content: problem.statement,
      inputFormat: problem.inputFormat ?? undefined,
      outputFormat: problem.outputFormat ?? undefined,
      constraints: problem.constraints || undefined,
    },
    difficulty: problem.difficulty,
    tags: problem.tags,
    resourceLimits: {
      timeLimitMs: problem.timeLimit,
      memoryLimitBytes,
    },
    judge: { mode: "STANDARD_IO" },
    tests: problem.testCases.map((test, index) => ({
      input: test.input,
      expectedOutput: test.output,
      visibility: test.isHidden ? "HIDDEN" : "SAMPLE",
      ordinal: test.ordinal ?? index,
      origin: test.origin,
      ...(test.testGroup ? { testGroup: test.testGroup } : {}),
    })),
    provenance: mapping
      ? {
          kind: "imported",
          platform: mapping.source.name,
          dataset: mapping.source.key,
          externalId: mapping.externalProblemId,
          ...(isValidUrl(mapping.sourceUrl) ? { originalUrl: mapping.sourceUrl } : {}),
        }
      : { kind: "manual" },
  };
}

export interface ProblemPublicationValidation {
  report: ProblemValidationReport;
  sampleCount: number;
  hiddenCount: number;
  publishable: boolean;
  blockers: string[];
}

export function validateProblemForPublication(
  problem: ReviewProblem
): ProblemPublicationValidation {
  const draft = buildProblemReviewDraft(problem);
  const report = validateProblemDraft(draft);
  const sampleCount = problem.testCases.filter((test) => !test.isHidden).length;
  const hiddenCount = problem.testCases.filter((test) => test.isHidden).length;
  const blockers = report.diagnostics
    .filter((diagnostic) => diagnostic.severity === "ERROR")
    .map((diagnostic) => diagnostic.message);

  if (sampleCount === 0) {
    blockers.push("At least one sample test case is required.");
  }
  if (hiddenCount === 0) {
    blockers.push("At least one hidden test case is required.");
  }

  return {
    report,
    sampleCount,
    hiddenCount,
    publishable: blockers.length === 0,
    blockers,
  };
}

export function isAdminRole(role: string | undefined): boolean {
  return role === "ADMIN" || role === "SUPERADMIN";
}

export function adminAuthorizationStatus(
  user: { role: string } | null | undefined
): 200 | 401 | 403 {
  if (!user) return 401;
  return isAdminRole(user.role) ? 200 : 403;
}

export interface JudgeTestResult {
  input?: string;
  expectedOutput?: string;
  actualOutput?: string;
  stderr?: string;
  [key: string]: unknown;
}

export function redactHiddenTestResults(
  results: readonly JudgeTestResult[],
  hiddenFlags: readonly boolean[]
): JudgeTestResult[] {
  return results.map((result, index) =>
    hiddenFlags[index] !== false
      ? {
          ...result,
          input: "",
          expectedOutput: "",
          actualOutput: "",
          stderr: "",
        }
      : result
  );
}
