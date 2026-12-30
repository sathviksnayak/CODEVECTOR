import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { codeVectorInternalSeed } from "./codevector-internal-seed";

const APP_URL = process.env.CODEVECTOR_APP_URL ?? "http://127.0.0.1:3001";
const SOURCE_KEY = "codevector-internal";
const selectedSeeds = codeVectorInternalSeed.slice(0, 3);
const fixtureProblemIds: number[] = [];
let fixtureUserId: number | undefined;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function submit(
  cookie: string,
  problemId: number,
  code: string
): Promise<{
  verdict: string;
  submissionId: number;
  results: Array<{
    verdict: string;
    input: string;
    expectedOutput: string;
    actualOutput: string;
  }>;
  executionTime: number | null;
  memoryUsed: number | null;
}> {
  const response = await fetch(`${APP_URL}/api/submissions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({
      problemId,
      code,
      language: "CPP",
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const result = await response.json() as {
    error?: string;
    verdict?: string;
    submissionId?: number;
    results?: Array<{
      verdict: string;
      input: string;
      expectedOutput: string;
      actualOutput: string;
    }>;
    executionTime?: number | null;
    memoryUsed?: number | null;
  };
  assert(response.ok, `Submission API returned HTTP ${response.status}: ${result.error ?? "unknown error"}`);
  assert(typeof result.verdict === "string", "Submission API omitted the final verdict");
  assert(typeof result.submissionId === "number", "Submission API did not persist a submission");
  assert(Array.isArray(result.results), "Submission API omitted per-test results");
  return {
    verdict: result.verdict,
    submissionId: result.submissionId,
    results: result.results,
    executionTime: result.executionTime ?? null,
    memoryUsed: result.memoryUsed ?? null,
  };
}

async function createPublishedFixture(input: {
  title: string;
  slug: string;
  statement: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  timeLimit: number;
  memoryLimitBytes: number;
  testCases: Array<{
    input: string;
    output: string;
    isHidden: boolean;
    ordinal: number;
    origin: "SOURCE_PUBLIC" | "SOURCE_PRIVATE" | "MANUAL";
  }>;
}): Promise<number> {
  const problem = await prisma.problem.create({
    data: {
      slug: input.slug,
      title: input.title,
      statement: input.statement,
      statementFormat: "PLAIN_TEXT",
      difficulty: input.difficulty,
      example: "",
      constraints: "Temporary local integration fixture; removed by the smoke script.",
      timeLimit: input.timeLimit,
      memoryLimit: 256,
      memoryLimitBytes: BigInt(input.memoryLimitBytes),
      publicationStatus: "PUBLISHED",
      tags: ["temporary-smoke-test"],
      testCases: {
        create: input.testCases,
      },
    },
    select: { id: true },
  });
  fixtureProblemIds.push(problem.id);
  return problem.id;
}

async function cleanup() {
  if (fixtureUserId === undefined && fixtureProblemIds.length === 0) return;
  const removedProblemIds = [...fixtureProblemIds];
  const removedUserId = fixtureUserId;
  await prisma.$transaction(async (tx) => {
    if (removedUserId !== undefined) {
      await tx.submission.deleteMany({ where: { userId: removedUserId } });
    }
    if (removedProblemIds.length > 0) {
      await tx.testCase.deleteMany({
        where: { problemId: { in: removedProblemIds } },
      });
      await tx.problem.deleteMany({
        where: { id: { in: removedProblemIds } },
      });
    }
    if (removedUserId !== undefined) {
      await tx.user.delete({ where: { id: removedUserId } });
    }
  });
  const [remainingProblems, remainingUser] = await Promise.all([
    removedProblemIds.length === 0
      ? Promise.resolve(0)
      : prisma.problem.count({ where: { id: { in: removedProblemIds } } }),
    removedUserId === undefined
      ? Promise.resolve(null)
      : prisma.user.findUnique({ where: { id: removedUserId }, select: { id: true } }),
  ]);
  if (remainingProblems !== 0 || remainingUser !== null) {
    throw new Error("Temporary application fixtures were not fully removed");
  }
  console.log(
    `Temporary API cleanup verified: ${removedProblemIds.length} problems and ${removedUserId === undefined ? 0 : 1} user removed`
  );
  fixtureProblemIds.length = 0;
  fixtureUserId = undefined;
}

async function main() {
  const source = await prisma.problemSource.findUnique({
    where: { key: SOURCE_KEY },
    select: { id: true },
  });
  assert(source, `The ${SOURCE_KEY} source is not present`);
  const imported = await prisma.problemSourceMapping.findMany({
    where: {
      sourceId: source.id,
      externalProblemId: { in: selectedSeeds.map((seed) => seed.externalId) },
    },
    include: {
      problem: {
        select: {
          id: true,
          publicationStatus: true,
          memoryLimitBytes: true,
        },
      },
    },
  });
  assert(imported.length === selectedSeeds.length, "Expected the first three imported seed mappings");
  assert(
    imported.every((mapping) => mapping.problem?.publicationStatus === "DRAFT"),
    "Imported source problems must remain unpublished during API smoke tests"
  );

  const nonce = randomUUID().replace(/-/g, "").slice(0, 12);
  const username = `cvsmoke${nonce}`;
  const password = randomUUID();
  const user = await prisma.user.create({
    data: {
      username,
      email: `${username}@example.invalid`,
      password: await hash(password, 10),
    },
    select: { id: true },
  });
  fixtureUserId = user.id;
  const testUserId = user.id;

  const fixtures = [];
  for (const [index, seed] of selectedSeeds.entries()) {
    const testCases = seed.draft.tests.map((test) => {
      if (test.origin === "GENERATED") {
        throw new Error(`${seed.externalId} unexpectedly contains a generated test`);
      }
      return {
        input: test.input,
        output: test.expectedOutput,
        isHidden: test.visibility === "HIDDEN",
        ordinal: test.ordinal,
        origin: test.origin,
      };
    });
    const problemId = await createPublishedFixture({
      title: `[Temporary Local Smoke] ${seed.draft.title}`,
      slug: `${seed.draft.slug}-smoke-${nonce}`,
      statement: seed.draft.statement.content,
      difficulty: seed.draft.difficulty ?? "MEDIUM",
      timeLimit: seed.draft.resourceLimits.timeLimitMs,
      memoryLimitBytes: seed.draft.resourceLimits.memoryLimitBytes,
      testCases,
    });
    fixtures.push({ index, seed, problemId });
  }

  const memoryLimitBytes = 128_000_000;
  const memoryProbeCode = `#include <fstream>
#include <iostream>
#include <string>
int main() {
    std::ifstream file("/sys/fs/cgroup/memory.max");
    std::string limit;
    file >> limit;
    std::cout << limit << '\\n';
}`;
  const memoryProbeId = await createPublishedFixture({
    title: `[Temporary Local Smoke] Exact memory API probe`,
    slug: `exact-memory-api-probe-${nonce}`,
    statement: "Temporary local integration fixture.",
    difficulty: "EASY",
    timeLimit: 5000,
    memoryLimitBytes,
    testCases: [{
      input: "",
      output: `${memoryLimitBytes}\n`,
      isHidden: false,
      ordinal: 0,
      origin: "MANUAL",
    }],
  });

  const login = await fetch(`${APP_URL}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: username, password }),
    signal: AbortSignal.timeout(30_000),
  });
  const loginBody = await login.json() as { error?: string };
  assert(login.ok, `Local app login failed with HTTP ${login.status}: ${loginBody.error ?? "unknown error"}`);
  const cookieHeader = login.headers.get("set-cookie");
  if (!cookieHeader || !cookieHeader.startsWith("token=")) {
    throw new Error("Local app login did not issue the authentication cookie");
  }
  const cookie = cookieHeader.split(";")[0];

  const submissions = [];
  for (const fixture of fixtures) {
    const accepted = await submit(
      cookie,
      fixture.problemId,
      fixture.seed.referenceSolution
    );
    assert(accepted.verdict === "AC", `${fixture.seed.externalId} API reference submission was ${accepted.verdict}`);
    assert(
      accepted.results.length === fixture.seed.draft.tests.length &&
        accepted.results.every((result) => result.verdict === "AC"),
      `${fixture.seed.externalId} did not pass all visible and hidden tests`
    );
    for (const [index, result] of accepted.results.entries()) {
      const expectedHidden = fixture.seed.draft.tests[index].visibility === "HIDDEN";
      if (expectedHidden) {
        assert(
          result.input === "" && result.expectedOutput === "",
          `${fixture.seed.externalId} leaked hidden test content`
        );
      }
    }

    const wrong = await submit(
      cookie,
      fixture.problemId,
      '#include <iostream>\nint main() { std::cout << "not-the-answer\\n"; }\n'
    );
    assert(wrong.verdict === "WA", `${fixture.seed.externalId} wrong solution was ${wrong.verdict}`);
    assert(
      wrong.results.length === fixture.seed.draft.tests.length &&
        wrong.results.every((result) => result.verdict === "WA"),
      `${fixture.seed.externalId} did not execute all tests for the wrong solution`
    );
    submissions.push({
      externalId: fixture.seed.externalId,
      title: fixture.seed.draft.title,
      accepted: {
        submissionId: accepted.submissionId,
        verdict: accepted.verdict,
        testVerdicts: accepted.results.map((result) => result.verdict),
        executionTimeMs: accepted.executionTime,
        memoryUsedKiB: accepted.memoryUsed,
      },
      wrongAnswer: {
        submissionId: wrong.submissionId,
        verdict: wrong.verdict,
        testVerdicts: wrong.results.map((result) => result.verdict),
      },
    });
  }

  const memoryProbe = await submit(cookie, memoryProbeId, memoryProbeCode);
  assert(memoryProbe.verdict === "AC", "Exact memory API probe did not observe the database limit in Docker");
  assert(
    memoryProbe.results[0]?.actualOutput === `${memoryLimitBytes}\n`,
    `Docker observed ${JSON.stringify(memoryProbe.results[0]?.actualOutput)} instead of the exact byte limit`
  );
  const persisted = await prisma.submission.findMany({
    where: {
      userId: testUserId,
      id: { in: [
        ...submissions.flatMap((submission) => [
          submission.accepted.submissionId,
          submission.wrongAnswer.submissionId,
        ]),
        memoryProbe.submissionId,
      ] },
    },
    select: { id: true, problemId: true, verdict: true, executionTime: true, memoryUsed: true },
    orderBy: { id: "asc" },
  });
  assert(persisted.length === 7, `Expected seven persisted smoke submissions, found ${persisted.length}`);
  assert(
    persisted.every((submission) => submission.verdict === "AC" || submission.verdict === "WA"),
    "Persisted submission verdicts do not match API results"
  );
  const probeProblem = await prisma.problem.findUnique({
    where: { id: memoryProbeId },
    select: { memoryLimitBytes: true },
  });
  assert(
    probeProblem?.memoryLimitBytes === BigInt(memoryLimitBytes),
    "Exact memory probe fixture did not retain the exact byte limit"
  );

  console.log(JSON.stringify({
    appUrl: APP_URL,
    fixtureCount: fixtureProblemIds.length,
    importedProblemsTestedRemainDraft: true,
    submissionsPersisted: persisted.length,
    exactMemoryBytesObservedByDocker: memoryLimitBytes,
    memoryProbe: {
      submissionId: memoryProbe.submissionId,
      verdict: memoryProbe.verdict,
      observedCgroupLimitBytes: memoryProbe.results[0]?.actualOutput.trim() ?? undefined,
      testVerdict: memoryProbe.results[0]?.verdict,
    },
    submissions,
  }, null, 2));
}

main()
  .catch((error: unknown) => {
    console.error(
      `CodeVector application smoke test failed: ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } catch (error) {
      console.error(
        `CRITICAL: failed to remove temporary application fixtures: ${error instanceof Error ? error.message : String(error)}`
      );
      process.exitCode = 1;
    }
    await prisma.$disconnect();
  });
