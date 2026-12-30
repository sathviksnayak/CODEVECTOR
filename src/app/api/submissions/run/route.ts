import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/getUser";
import { createJudgeMemoryLimitPayload } from "@/lib/judge-memory-limit";

export async function POST(req: Request) {
  const payload = await getUser();

  if (!payload) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const body = await req.json();

  const {
    code,
    language,
    problemId,
  } = body;

  if (!code || !problemId) {
    return Response.json(
      { error: "Missing code or problemId" },
      { status: 400 }
    );
  }

  const problem = await prisma.problem.findFirst({
    where: {
      id: Number(problemId),
      publicationStatus: "PUBLISHED",
    },
    include: {
      testCases: {
        where: {
          isHidden: false,
        },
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
   * Run only a subset of test cases.
   */
  const runTestCaseCount = Math.max(
    1,
    Math.ceil(problem.testCases.length / 3)
  );

  const formattedTestCases =
    problem.testCases
      .slice(0, runTestCaseCount)
      .map((tc) => ({
        input: tc.input,
        expectedOutput: tc.output,
      }));

  /*
   * Send code to the separate judge server.
   */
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

    const result = await judgeResponse.json();

    if (!judgeResponse.ok) {
      return Response.json(
        result,
        { status: judgeResponse.status }
      );
    }

    return Response.json(result);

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
}