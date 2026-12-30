import assert from "node:assert/strict";
import test from "node:test";
import {
  adminAuthorizationStatus,
  buildAdminProblemWhere,
  buildDraftsAwaitingReviewWhere,
  buildProblemReviewDraft,
  canPublishReviewedProblem,
  canReviewDraft,
  canUnpublishProblem,
  isAdminRole,
  problemReviewActionSchema,
  redactHiddenTestResults,
  validateProblemForPublication,
  type ReviewProblem,
} from "./problem-review";

function makeProblem(overrides: Partial<ReviewProblem> = {}): ReviewProblem {
  return {
    id: 21,
    slug: "review-example",
    title: "Review Example",
    statement: "Read a number and print it.",
    statementFormat: "PLAIN_TEXT",
    inputFormat: "One integer.",
    outputFormat: "Print the integer.",
    difficulty: "EASY",
    tags: ["implementation"],
    constraints: "1 <= n <= 10",
    timeLimit: 1000,
    memoryLimit: 256,
    memoryLimitBytes: BigInt(128_000_000),
    testCases: [
      {
        input: "1\n",
        output: "1\n",
        isHidden: false,
        ordinal: 0,
        origin: "SOURCE_PUBLIC",
        testGroup: null,
      },
      {
        input: "2\n",
        output: "2\n",
        isHidden: true,
        ordinal: 1,
        origin: "SOURCE_PRIVATE",
        testGroup: "edge",
      },
    ],
    sourceMappings: [
      {
        externalProblemId: "cv-review-021",
        sourceUrl: "https://example.test/problems/21",
        source: { key: "codevector-internal", name: "CodeVector Internal" },
      },
    ],
    ...overrides,
  };
}

test("admin authorization helper accepts only administrator roles", () => {
  assert.equal(adminAuthorizationStatus(null), 401);
  assert.equal(adminAuthorizationStatus({ role: "USER" }), 403);
  assert.equal(adminAuthorizationStatus({ role: "ADMIN" }), 200);
  assert.equal(isAdminRole("ADMIN"), true);
  assert.equal(isAdminRole("SUPERADMIN"), true);
  assert.equal(isAdminRole("USER"), false);
  assert.equal(isAdminRole(undefined), false);
});

test("admin problem listing filters drafts, source, difficulty, and title or numeric ID", () => {
  assert.deepEqual(
    buildAdminProblemWhere({
      status: "DRAFT",
      reviewStatus: "UNREVIEWED",
      difficulty: "MEDIUM",
      source: "codevector-internal",
      search: "42",
    }),
    {
      publicationStatus: "DRAFT",
      reviewStatus: "UNREVIEWED",
      difficulty: "MEDIUM",
      sourceMappings: {
        some: { source: { key: "codevector-internal" } },
      },
      OR: [
        { title: { contains: "42", mode: "insensitive" } },
        { id: 42 },
      ],
    }
  );
  assert.deepEqual(buildAdminProblemWhere({ source: "manual" }), {
    sourceMappings: { none: {} },
  });
  assert.deepEqual(
    buildAdminProblemWhere({ reviewStatus: "REJECTED", search: " title " }),
    {
      reviewStatus: "REJECTED",
      OR: [{ title: { contains: "title", mode: "insensitive" } }],
    }
  );
  assert.deepEqual(buildDraftsAwaitingReviewWhere(), {
    publicationStatus: { in: ["DRAFT", "REVIEW"] },
    reviewStatus: "UNREVIEWED",
  });
});

test("review draft preserves exact memory, visibility, order, and source identity", () => {
  const draft = buildProblemReviewDraft(makeProblem());
  assert.equal(draft.resourceLimits.memoryLimitBytes, 128_000_000);
  assert.deepEqual(
    draft.tests.map((testCase) => [testCase.ordinal, testCase.visibility]),
    [[0, "SAMPLE"], [1, "HIDDEN"]]
  );
  assert.deepEqual(draft.provenance, {
    kind: "imported",
    platform: "CodeVector Internal",
    dataset: "codevector-internal",
    externalId: "cv-review-021",
    originalUrl: "https://example.test/problems/21",
  });
});

test("valid problem with sample and hidden tests passes structural review checks", () => {
  const result = validateProblemForPublication(makeProblem());
  assert.equal(result.publishable, true);
  assert.equal(result.sampleCount, 1);
  assert.equal(result.hiddenCount, 1);
});

test("publishing without a sample test is blocked", () => {
  const result = validateProblemForPublication(
    makeProblem({
      testCases: makeProblem().testCases.map((testCase) => ({
        ...testCase,
        isHidden: true,
        origin: "SOURCE_PRIVATE",
      })),
    })
  );
  assert.equal(result.publishable, false);
  assert.ok(result.blockers.some((blocker) => blocker.includes("sample")));
});

test("publishing without a hidden test is blocked", () => {
  const result = validateProblemForPublication(
    makeProblem({
      testCases: makeProblem().testCases.map((testCase) => ({
        ...testCase,
        isHidden: false,
        origin: "SOURCE_PUBLIC",
      })),
    })
  );
  assert.equal(result.publishable, false);
  assert.ok(result.blockers.some((blocker) => blocker.includes("hidden")));
});

test("unsupported exact memory limit blocks publication without rounding", () => {
  const exactLimit = 512 * 1024 * 1024 + 1;
  const result = validateProblemForPublication(
    makeProblem({ memoryLimitBytes: BigInt(exactLimit) })
  );
  assert.equal(
    buildProblemReviewDraft(makeProblem({ memoryLimitBytes: BigInt(exactLimit) }))
      .resourceLimits.memoryLimitBytes,
    exactLimit
  );
  assert.equal(result.publishable, false);
});

test("manual problems use the legacy MiB value when no exact limit is stored", () => {
  const draft = buildProblemReviewDraft(makeProblem({ memoryLimitBytes: null }));
  assert.equal(draft.resourceLimits.memoryLimitBytes, 256 * 1024 * 1024);
});

test("review action schema requires an explicit checklist, rejection reason, and confirmation", () => {
  assert.equal(
    problemReviewActionSchema.safeParse({ action: "APPROVE", checklist: {} }).success,
    false
  );
  assert.equal(
    problemReviewActionSchema.safeParse({ action: "REJECT", reason: "short" }).success,
    false
  );
  assert.equal(
    problemReviewActionSchema.safeParse({ action: "PUBLISH", confirm: false }).success,
    false
  );
  assert.equal(
    problemReviewActionSchema.safeParse({ action: "UNPUBLISH", confirm: true }).success,
    true
  );
});

test("publishing requires approval of the current draft revision", () => {
  const checklist = {
    statementAccurate: true,
    formatsAndConstraintsReviewed: true,
    sampleAndHiddenTestsReviewed: true,
    judgeLimitsReviewed: true,
    sourceRightsReviewed: true,
    referenceSolutionUnavailableAcknowledged: true,
  };
  const approved = {
    publicationStatus: "DRAFT",
    reviewStatus: "APPROVED",
    reviewRevision: 4,
    reviewedRevision: 4,
    reviewChecklist: checklist,
  };
  assert.equal(canReviewDraft(approved), true);
  assert.equal(canPublishReviewedProblem(approved), true);
  assert.equal(
    canPublishReviewedProblem({ ...approved, reviewedRevision: 3 }),
    false
  );
  assert.equal(
    canPublishReviewedProblem({ ...approved, reviewStatus: "REJECTED" }),
    false
  );
  assert.equal(
    canPublishReviewedProblem({ ...approved, publicationStatus: "PUBLISHED" }),
    false
  );
  assert.equal(
    canReviewDraft({ ...approved, publicationStatus: "PUBLISHED" }),
    false
  );
});

test("unpublishing is allowed only without contest or submission history", () => {
  assert.equal(
    canUnpublishProblem({
      publicationStatus: "PUBLISHED",
      submissionCount: 0,
      contestCount: 0,
    }),
    true
  );
  assert.equal(
    canUnpublishProblem({
      publicationStatus: "PUBLISHED",
      submissionCount: 1,
      contestCount: 0,
    }),
    false
  );
  assert.equal(
    canUnpublishProblem({
      publicationStatus: "PUBLISHED",
      submissionCount: 0,
      contestCount: 1,
    }),
    false
  );
});

test("public submission results redact hidden testcase content", () => {
  const results = redactHiddenTestResults(
    [
      {
        input: "visible input",
        expectedOutput: "visible expected",
        actualOutput: "visible actual",
        stderr: "",
        verdict: "AC",
      },
      {
        input: "secret input",
        expectedOutput: "secret expected",
        actualOutput: "secret actual",
        stderr: "private diagnostic",
        verdict: "WA",
      },
    ],
    [false, true]
  );
  assert.equal(results[0].input, "visible input");
  assert.equal(results[1].input, "");
  assert.equal(results[1].expectedOutput, "");
  assert.equal(results[1].actualOutput, "");
  assert.equal(results[1].stderr, "");
  assert.equal(results[1].verdict, "WA");

  const unexpectedResult = redactHiddenTestResults(
    [{ input: "unmapped input", expectedOutput: "unmapped expected" }],
    []
  );
  assert.equal(unexpectedResult[0].input, "");
  assert.equal(unexpectedResult[0].expectedOutput, "");
});
