import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { getUser } from "@/lib/getUser";
import { resolveManualEditMemoryLimitBytes } from "@/lib/judge-memory-limit";
import {
  adminAuthorizationStatus,
  canPublishReviewedProblem,
  canReviewDraft,
  canUnpublishProblem,
  problemReviewActionSchema,
  validateProblemForPublication,
} from "@/lib/problem-review";

async function getReviewProblem(problemId: number) {
  return prisma.problem.findUnique({
    where: { id: problemId },
    include: {
      testCases: {
        orderBy: [{ ordinal: "asc" }, { createdAt: "asc" }],
      },
      sourceMappings: {
        orderBy: { createdAt: "asc" },
        include: {
          source: true,
        },
      },
      importRecords: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          batch: { include: { source: true } },
          mapping: { include: { source: true } },
        },
      },
      reviewedBy: { select: { id: true, username: true } },
      publishedBy: { select: { id: true, username: true } },
      _count: {
        select: {
          submissions: true,
          contestProblems: true,
        },
      },
    },
  });
}

function parseProblemId(value: string) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ problemid: string }> }
) {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (adminAuthorizationStatus(user) !== 200) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const problemId = parseProblemId((await params).problemid);
  if (problemId === null) {
    return Response.json({ error: "Invalid problem ID" }, { status: 400 });
  }

  const problem = await getReviewProblem(problemId);
  if (!problem) {
    return Response.json({ error: "Problem not found" }, { status: 404 });
  }
  const validation = validateProblemForPublication(problem);

  return Response.json({
    problem: {
      ...problem,
      memoryLimitBytes: problem.memoryLimitBytes?.toString() ?? null,
    },
    validation: {
      ...validation,
      referenceSolution: {
        available: false,
        message:
          "Reference solutions are not persisted; automated reference-solution verification is unavailable.",
      },
    },
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ problemid: string }> }
) {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (adminAuthorizationStatus(user) !== 200) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const problemId = parseProblemId((await params).problemid);
  if (problemId === null) {
    return Response.json({ error: "Invalid problem ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsedAction = problemReviewActionSchema.safeParse(body);
  if (!parsedAction.success) {
    return Response.json(
      { error: "Invalid review action", details: parsedAction.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const problem = await tx.problem.findUnique({
          where: { id: problemId },
          include: {
            testCases: {
              orderBy: [{ ordinal: "asc" }, { createdAt: "asc" }],
            },
            sourceMappings: {
              orderBy: { createdAt: "asc" },
              include: { source: true },
            },
          },
        });
        if (!problem) {
          return { status: 404 as const, error: "Problem not found" };
        }

        const action = parsedAction.data;
        const validation = validateProblemForPublication(problem);

        if (action.action === "APPROVE") {
          if (!canReviewDraft(problem)) {
            return {
              status: 409 as const,
              error: "Only draft problems can be approved.",
            };
          }
          if (!validation.publishable) {
            return {
              status: 422 as const,
              error: "Problem validation failed.",
              blockers: validation.blockers,
              validation,
            };
          }

          const updated = await tx.problem.updateMany({
            where: {
              id: problemId,
              publicationStatus: problem.publicationStatus,
              reviewRevision: problem.reviewRevision,
            },
            data: {
              reviewStatus: "APPROVED",
              reviewChecklist: action.checklist,
              reviewedAt: new Date(),
              reviewedRevision: problem.reviewRevision,
              rejectionReason: null,
            },
          });
          if (updated.count === 1) {
            await tx.problem.update({
              where: { id: problemId },
              data: { reviewedBy: { connect: { id: user.id } } },
            });
          }
          return updated.count === 1
            ? { status: 200 as const, reviewStatus: "APPROVED" }
            : { status: 409 as const, error: "Problem changed during review; reload and retry." };
        }

        if (action.action === "REJECT") {
          if (!canReviewDraft(problem)) {
            return {
              status: 409 as const,
              error: "Only draft problems can be rejected.",
            };
          }
          const updated = await tx.problem.updateMany({
            where: {
              id: problemId,
              publicationStatus: problem.publicationStatus,
              reviewRevision: problem.reviewRevision,
            },
            data: {
              reviewStatus: "REJECTED",
              reviewChecklist: Prisma.DbNull,
              reviewedAt: new Date(),
              reviewedRevision: problem.reviewRevision,
              rejectionReason: action.reason,
            },
          });
          if (updated.count === 1) {
            await tx.problem.update({
              where: { id: problemId },
              data: { reviewedBy: { connect: { id: user.id } } },
            });
          }
          return updated.count === 1
            ? { status: 200 as const, reviewStatus: "REJECTED" }
            : { status: 409 as const, error: "Problem changed during review; reload and retry." };
        }

        if (action.action === "PUBLISH") {
          if (!canPublishReviewedProblem(problem)) {
            return {
              status: 409 as const,
              error: "Approve the current problem revision with the full checklist before publishing.",
            };
          }
          if (!validation.publishable) {
            return {
              status: 422 as const,
              error: "Problem validation failed.",
              blockers: validation.blockers,
              validation,
            };
          }

          const updated = await tx.problem.updateMany({
            where: {
              id: problemId,
              publicationStatus: problem.publicationStatus,
              reviewStatus: "APPROVED",
              reviewRevision: problem.reviewRevision,
              reviewedRevision: problem.reviewRevision,
            },
            data: {
              publicationStatus: "PUBLISHED",
              publishedAt: new Date(),
            },
          });
          if (updated.count === 1) {
            await tx.problem.update({
              where: { id: problemId },
              data: { publishedBy: { connect: { id: user.id } } },
            });
          }
          return updated.count === 1
            ? { status: 200 as const, publicationStatus: "PUBLISHED" }
            : { status: 409 as const, error: "Problem changed during publishing; reload and retry." };
        }

        if (problem.publicationStatus !== "PUBLISHED") {
          return {
            status: 409 as const,
            error: "Only published problems can be unpublished.",
          };
        }

        const [submissionCount, contestCount] = await Promise.all([
          tx.submission.count({ where: { problemId } }),
          tx.contestProblem.count({ where: { problemId } }),
        ]);
        if (
          !canUnpublishProblem({
            publicationStatus: problem.publicationStatus,
            submissionCount,
            contestCount,
          })
        ) {
          return {
            status: 409 as const,
            error:
              "This problem has submission or contest history and cannot be unpublished without affecting existing access.",
            submissionCount,
            contestCount,
          };
        }

        const updated = await tx.problem.updateMany({
          where: {
            id: problemId,
            publicationStatus: "PUBLISHED",
            reviewRevision: problem.reviewRevision,
          },
          data: { publicationStatus: "DRAFT" },
        });
        return updated.count === 1
          ? { status: 200 as const, publicationStatus: "DRAFT" }
          : { status: 409 as const, error: "Problem changed during unpublishing; reload and retry." };
      },
      { isolationLevel: "Serializable" }
    );

    const { status, ...payload } = result;
    return Response.json(payload, { status });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      return Response.json(
        { error: "Concurrent review update detected; reload and retry." },
        { status: 409 }
      );
    }
    console.error("PROBLEM REVIEW ACTION ERROR:", error);
    return Response.json({ error: "Failed to update problem review state" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  {
    params,
  }: {
    params: Promise<{
      problemid: string;
    }>;
  }
) {
  const user = await getUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (adminAuthorizationStatus(user) !== 200) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const { problemid } = await params;
  const problemId = parseProblemId(problemid);
  if (problemId === null) {
    return Response.json({ error: "Invalid problem ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const editSchema = z.strictObject({
    title: z.string().trim().min(1).max(200),
    statement: z.string().trim().min(1),
    difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
    example: z.string(),
    constraints: z.string(),
    timeLimit: z.number().int().min(100).max(10_000),
    memoryLimit: z.number().int().min(16).max(512),
    clearExactMemoryLimit: z.boolean(),
    testCases: z.array(z.strictObject({
      input: z.string(),
      output: z.string(),
      isHidden: z.boolean(),
    })).min(1).max(100),
  });
  const parsed = editSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid problem data", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const existingProblem = await tx.problem.findUnique({
          where: { id: problemId },
        });
        if (!existingProblem) {
          return { status: 404 as const, error: "Problem not found" };
        }

        const draftChanges = canReviewDraft(existingProblem);
        const updated = await tx.problem.updateMany({
          where: {
            id: problemId,
            publicationStatus: existingProblem.publicationStatus,
            reviewRevision: existingProblem.reviewRevision,
          },
          data: {
            title: parsed.data.title,
            statement: parsed.data.statement,
            difficulty: parsed.data.difficulty,
            example: parsed.data.example,
            constraints: parsed.data.constraints,
            timeLimit: parsed.data.timeLimit,
            memoryLimit: parsed.data.memoryLimit,
            memoryLimitBytes: resolveManualEditMemoryLimitBytes(
              existingProblem.memoryLimitBytes,
              parsed.data.clearExactMemoryLimit
            ),
            ...(draftChanges
              ? {
                  reviewRevision: { increment: 1 },
                  reviewStatus: "UNREVIEWED" as const,
                  reviewedRevision: null,
                  reviewChecklist: Prisma.DbNull,
                  reviewedAt: null,
                  rejectionReason: null,
                }
              : {}),
          },
        });
        if (updated.count !== 1) {
          return {
            status: 409 as const,
            error: "Problem changed during editing; reload and retry.",
          };
        }
        if (draftChanges) {
          await tx.problem.update({
            where: { id: problemId },
            data: { reviewedBy: { disconnect: true } },
          });
        }

        await tx.testCase.deleteMany({ where: { problemId } });
        await tx.testCase.createMany({
          data: parsed.data.testCases.map((testCase, ordinal) => ({
            input: testCase.input,
            output: testCase.output,
            isHidden: testCase.isHidden,
            problemId,
            ordinal,
            origin: "MANUAL",
          })),
        });
        await tx.problemSourceMapping.updateMany({
          where: { problemId },
          data: { contentManagedBySource: false },
        });

        const problem = await tx.problem.findUniqueOrThrow({
          where: { id: problemId },
        });
        return {
          status: 200 as const,
          problem: {
            ...problem,
            memoryLimitBytes: problem.memoryLimitBytes?.toString() ?? null,
          },
        };
      },
      { isolationLevel: "Serializable" }
    );

    const { status, ...payload } = result;
    return Response.json(payload, { status });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      return Response.json(
        { error: "Concurrent problem edit detected; reload and retry." },
        { status: 409 }
      );
    }
    console.error("UPDATE PROBLEM ERROR:", error);
    return Response.json({ error: "Failed to update problem" }, { status: 500 });
  }
}