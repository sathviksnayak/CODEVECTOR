import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/getUser";
import { isFinalVerdict } from "@/lib/submissions/constants";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { submissionId } = await params;
  const id = Number(submissionId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "Invalid submission ID" },
      { status: 400 }
    );
  }

  const submission = await prisma.submission.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      problemId: true,
      contestId: true,
      language: true,
      verdict: true,
      executionTime: true,
      memoryUsed: true,
      compileError: true,
      testResults: true,
      errorMessage: true,
      submittedAt: true,
    },
  });

  if (!submission) {
    return NextResponse.json(
      { error: "Submission not found" },
      { status: 404 }
    );
  }

  if (
    submission.userId !== user.id &&
    user.role !== "ADMIN" &&
    user.role !== "SUPERADMIN"
  ) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403 }
    );
  }

  const results = isFinalVerdict(submission.verdict) && Array.isArray(submission.testResults)
    ? submission.testResults
    : null;

  return NextResponse.json({
    submissionId: submission.id,
    problemId: submission.problemId,
    contestId: submission.contestId,
    language: submission.language,
    verdict: submission.verdict,
    executionTime: submission.executionTime,
    memoryUsed: submission.memoryUsed,
    compileError: submission.compileError,
    results,
    errorMessage: submission.errorMessage,
    submittedAt: submission.submittedAt,
  });
}
