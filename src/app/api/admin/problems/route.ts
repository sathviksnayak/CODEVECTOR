import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/getUser";
import {
  adminAuthorizationStatus,
  buildAdminProblemWhere,
  buildDraftsAwaitingReviewWhere,
} from "@/lib/problem-review";

const createProblemSchema = z.strictObject({
  title: z.string().trim().min(1).max(200),
  statement: z.string().trim().min(1),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
  example: z.string().default(""),
  constraints: z.string().default(""),
  timeLimit: z.number().int().min(100).max(10_000),
  memoryLimit: z.number().int().min(16).max(512),
  testCases: z.array(z.strictObject({
    input: z.string(),
    output: z.string(),
    isHidden: z.boolean(),
  })).min(1).max(100),
});

const listQuerySchema = z.object({
  status: z.enum(["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"]).optional(),
  review: z.enum(["UNREVIEWED", "APPROVED", "REJECTED"]).optional(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
  source: z.string().trim().min(1).max(128).optional(),
  q: z.string().trim().max(200).optional(),
});

export async function GET(req: Request) {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (adminAuthorizationStatus(user) !== 200) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsedQuery = listQuerySchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams.entries())
  );
  if (!parsedQuery.success) {
    return Response.json(
      { error: "Invalid filters", details: parsedQuery.error.flatten() },
      { status: 400 }
    );
  }

  const { status, review, difficulty, source, q } = parsedQuery.data;
  const problems = await prisma.problem.findMany({
    where: buildAdminProblemWhere({
      status,
      reviewStatus: review,
      difficulty,
      source,
      search: q,
    }),
    orderBy: { id: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      difficulty: true,
      tags: true,
      publicationStatus: true,
      reviewStatus: true,
      createdAt: true,
      memoryLimitBytes: true,
      sourceMappings: {
        select: {
          externalProblemId: true,
          source: { select: { key: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });
  const [draftsAwaitingReview, sources] = await Promise.all([
    prisma.problem.count({ where: buildDraftsAwaitingReviewWhere() }),
    prisma.problemSource.findMany({
      select: { key: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return Response.json({
    problems: problems.map((problem) => ({
      ...problem,
      memoryLimitBytes: problem.memoryLimitBytes?.toString() ?? null,
    })),
    draftsAwaitingReview,
    sources,
  });
}

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (adminAuthorizationStatus(user) !== 200) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = createProblemSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid problem data", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const problem = await prisma.problem.create({
    data: {
      title: parsed.data.title,
      statement: parsed.data.statement,
      difficulty: parsed.data.difficulty,
      example: parsed.data.example,
      constraints: parsed.data.constraints,
      timeLimit: parsed.data.timeLimit,
      memoryLimit: parsed.data.memoryLimit,
      publicationStatus: "DRAFT",
      testCases: {
        create: parsed.data.testCases.map((testCase, ordinal) => ({
          input: testCase.input,
          output: testCase.output,
          isHidden: testCase.isHidden,
          ordinal,
          origin: "MANUAL",
        })),
      },
    },
    include: { testCases: true },
  });

  return Response.json(
    {
      success: true,
      problem: {
        ...problem,
        memoryLimitBytes: problem.memoryLimitBytes?.toString() ?? null,
      },
    },
    { status: 201 }
  );
}
