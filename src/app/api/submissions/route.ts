import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/getUser";
import { createJudgeMemoryLimitPayload } from "@/lib/judge-memory-limit";
import { redactHiddenTestResults } from "@/lib/problem-review";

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
            problemId: Number(problemId),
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
   * Get problem + test cases
   */
  const problem =
    await prisma.problem.findFirst({
      where: {
        id: Number(problemId),
        publicationStatus: "PUBLISHED",
      },
      include: {
        testCases: {
          orderBy: [{ ordinal: "asc" }, { createdAt: "asc" }],
        },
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
   * Send submission to judge server.
   */
  let result;

  try {
    const judgeUrl =
      process.env.JUDGE_SERVER_URL ??
      "http://localhost:4000";
    const judgeSecret =
      process.env.JUDGE_SERVER_SECRET;

    if (!judgeSecret) {
      return Response.json(
        { error: "Judge server unavailable" },
        { status: 503 }
      );
    }

    const formattedTestCases =
      problem.testCases.map((tc) => ({
        input: tc.input,
        expectedOutput: tc.output,
      }));

    const judgeResponse = await fetch(
      `${judgeUrl}/execute`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "x-judge-secret": judgeSecret,
        },

        body: JSON.stringify({
          code,
          testCases: formattedTestCases,
          timeLimit: problem.timeLimit,
          ...memoryLimitPayload.payload,
        }),
      }
    );

    result = await judgeResponse.json();

    if (!judgeResponse.ok) {
      return Response.json(
        result,
        { status: judgeResponse.status }
      );
    }

    result.results = redactHiddenTestResults(
      result.results,
      problem.testCases.map((testCase) => testCase.isHidden)
    );

  } catch (error) {
    console.error(
      "Judge server error:",
      error
    );

    return Response.json(
      {
        error: "Judge server unavailable",
      },
      { status: 503 }
    );
  }

  /*
   * Determine final verdict.
   */
  const verdict =
    result.compileError
      ? "CE"
      : result.allPassed
      ? "AC"
      : result.results.find(
          (r: { verdict?: string }) => r.verdict !== "AC"
        )?.verdict ?? "WA";

  /*
   * Save submission.
   */
const submission =
  await prisma.submission.create({
    data: {
      code,
      language,
      problemId: Number(problemId),
      userId: payload.id,
      verdict,

      executionTime:
        result.executionTime,

      memoryUsed:
        result.memoryUsed,

      contestId: contestId
        ? Number(contestId)
        : null,

      submittedAt,
    },
  });

return Response.json({
  ...result,
  submissionId: submission.id,
  verdict,
});

 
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