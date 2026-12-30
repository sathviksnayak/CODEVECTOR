import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/getUser";
import { createJudgeMemoryLimitPayload } from "@/lib/judge-memory-limit";
import { enqueueSubmissionJob } from "@/lib/submissions/queue";

export async function POST(req: Request) {
  const submittedAt = new Date();
  const body = await req.json();

  const payload = await getUser();

  if (!payload) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const {
    code,
    language,
    problemId,
    contestId,
  } = body;

  if (typeof code !== "string" || !problemId || !language) {
    return Response.json(
      { error: "Missing code, language, or problemId" },
      { status: 400 }
    );
  }

  const parsedProblemId = Number(problemId);
  if (!Number.isSafeInteger(parsedProblemId) || parsedProblemId <= 0) {
    return Response.json(
      { error: "Invalid problemId" },
      { status: 400 }
    );
  }

  /*
   * Contest validation
   */
  if (contestId) {
    const contest =
      await prisma.contest.findUnique({
        where: {
          id: Number(contestId),
        },
      });

    if (!contest) {
      return Response.json(
        { error: "Contest not found" },
        { status: 404 }
      );
    }

    if (submittedAt < contest.startTime) {
      return Response.json(
        { error: "Contest has not started" },
        { status: 403 }
      );
    }

    if (submittedAt >= contest.endTime) {
      return Response.json(
        { error: "Contest has ended" },
        { status: 403 }
      );
    }

    /*
     * Check user joined contest
     */
    const participant =
      await prisma.contestParticipant.findUnique({
        where: {
          contestId_userId: {
            contestId: contest.id,
            userId: payload.id,
          },
        },
      });

    if (!participant) {
      return Response.json(
        {
          error:
            "You have not joined this contest",
        },
        { status: 403 }
      );
    }

    /*
     * Check problem belongs to contest
     */
    const contestProblem =
      await prisma.contestProblem.findUnique({
        where: {
          contestId_problemId: {
            contestId: contest.id,
            problemId: parsedProblemId,
          },
        },
      });

    if (!contestProblem) {
      return Response.json(
        {
          error:
            "Problem does not belong to contest",
        },
        { status: 403 }
      );
    }
  }

  /*
   * Verify problem is published and has a valid memory limit before enqueuing
   */
  const problem =
    await prisma.problem.findFirst({
      where: {
        id: parsedProblemId,
        publicationStatus: "PUBLISHED",
      },
      select: {
        id: true,
        memoryLimit: true,
        memoryLimitBytes: true,
      },
    });

  if (!problem) {
    return Response.json(
      { error: "Problem not found" },
      { status: 404 }
    );
  }

  const memoryLimitPayload = createJudgeMemoryLimitPayload(
    problem.memoryLimit,
    problem.memoryLimitBytes
  );
  if (!memoryLimitPayload.ok) {
    console.error(
      `Invalid memory limit configured for problem ${problem.id}: ${memoryLimitPayload.error}`
    );
    return Response.json(
      { error: "Problem has an invalid configured memory limit" },
      { status: 500 }
    );
  }

  /*
   * Save submission as PENDING
   */
  const submission =
    await prisma.submission.create({
      data: {
        code,
        language,
        problemId: parsedProblemId,
        userId: payload.id,
        verdict: "PENDING",
        contestId: contestId
          ? Number(contestId)
          : null,
        submittedAt,
      },
    });

  /*
   * Enqueue judging job (fails fast when Redis is unavailable)
   */
  try {
    await enqueueSubmissionJob(submission.id);
  } catch (error) {
    console.error(
      `Failed to enqueue submission #${submission.id}:`,
      error
    );

    try {
      await prisma.submission.update({
        where: { id: submission.id },
        data: {
          verdict: null,
          errorMessage: "Failed to queue submission for judging",
        },
      });
    } catch (updateError) {
      console.error(
        `Failed to mark submission #${submission.id} after enqueue error:`,
        updateError
      );
    }

    return Response.json(
      { error: "Submission queue unavailable" },
      { status: 503 }
    );
  }

  return Response.json(
    {
      submissionId: submission.id,
      verdict: "PENDING",
    },
    { status: 202 }
  );
}

export async function GET(req: Request) {
  const { searchParams } =
    new URL(req.url);

  const problemId =
    searchParams.get("problemId");

  if (!problemId) {
    return Response.json(
      { error: "problemId is required" },
      { status: 400 }
    );
  }

  const user = await getUser();

  if (!user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const submissions =
    await prisma.submission.findMany({
      where: {
        problemId: Number(problemId),
        userId: user.id,
      },
      select: {
        id: true,
        language: true,
        verdict: true,
        executionTime: true,
        memoryUsed: true,
        userId: true,
        problemId: true,
        contestId: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

  return Response.json(submissions);
}
