import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/getUser";
import {
  isAdminRole,
  validateProblemForPublication,
} from "@/lib/problem-review";
import ReviewActions from "./ReviewActions";

function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-black p-3 text-xs text-gray-300">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export default async function AdminProblemReviewPage({
  params,
}: {
  params: Promise<{ problemid: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!isAdminRole(user.role)) redirect("/");

  const problemIdValue = Number((await params).problemid);
  if (!Number.isSafeInteger(problemIdValue) || problemIdValue < 1) notFound();

  const problem = await prisma.problem.findUnique({
    where: { id: problemIdValue },
    include: {
      testCases: {
        orderBy: [{ ordinal: "asc" }, { createdAt: "asc" }],
      },
      sourceMappings: {
        orderBy: { createdAt: "asc" },
        include: { source: true },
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
  if (!problem) notFound();

  const validation = validateProblemForPublication(problem);
  const samples = problem.testCases.filter((test) => !test.isHidden);
  const hidden = problem.testCases.filter((test) => test.isHidden);
  const testPositions = new Map(
    problem.testCases.map((test, index) => [test.id, (test.ordinal ?? index) + 1])
  );
  const sourceMapping = problem.sourceMappings[0];
  const hasHistory =
    problem._count.submissions > 0 || problem._count.contestProblems > 0;
  const approvedForCurrentRevision =
    problem.reviewStatus === "APPROVED" &&
    problem.reviewedRevision === problem.reviewRevision;

  return (
    <main className="min-h-screen bg-black px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/admin/problems" className="text-sm text-blue-300 hover:underline">
              ← All problems
            </Link>
            <h1 className="mt-3 text-3xl font-bold">{problem.title}</h1>
            <p className="mt-2 text-sm text-gray-400">
              ID {problem.id} · {problem.publicationStatus} · Review {problem.reviewStatus}
              {problem.reviewStatus === "REJECTED" && problem.rejectionReason
                ? ` · ${problem.rejectionReason}`
                : ""}
            </p>
          </div>
          <Link
            href={`/admin/problems/${problem.id}/edit`}
            className="rounded border border-gray-700 px-4 py-2 text-sm hover:bg-gray-900"
          >
            Edit problem
          </Link>
        </div>

        <section className="grid gap-4 rounded-xl border border-gray-800 bg-gray-950 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div><span className="text-xs text-gray-500">Slug</span><p>{problem.slug ?? "Not set"}</p></div>
          <div><span className="text-xs text-gray-500">Difficulty</span><p>{problem.difficulty}</p></div>
          <div><span className="text-xs text-gray-500">Tags</span><p>{problem.tags.length ? problem.tags.join(", ") : "None"}</p></div>
          <div><span className="text-xs text-gray-500">Created</span><p>{problem.createdAt.toLocaleString()}</p></div>
          <div><span className="text-xs text-gray-500">Statement format</span><p>{problem.statementFormat}</p></div>
          <div><span className="text-xs text-gray-500">Time limit</span><p>{problem.timeLimit} ms</p></div>
          <div className="sm:col-span-2">
            <span className="text-xs text-gray-500">Memory limit</span>
            <p>
              {problem.memoryLimitBytes !== null
                ? `${problem.memoryLimitBytes.toString()} bytes (exact)`
                : `${problem.memoryLimit} MiB (legacy)`}
            </p>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-gray-800 bg-gray-950 p-5">
          <h2 className="text-xl font-semibold">Problem statement</h2>
          <article className="whitespace-pre-wrap leading-7 text-gray-200">{problem.statement}</article>
          <div className="grid gap-4 border-t border-gray-800 pt-4 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 font-semibold">Input format</h3>
              <p className="whitespace-pre-wrap text-gray-300">{problem.inputFormat || "Not specified"}</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Output format</h3>
              <p className="whitespace-pre-wrap text-gray-300">{problem.outputFormat || "Not specified"}</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Constraints</h3>
              <p className="whitespace-pre-wrap text-gray-300">{problem.constraints || "Not specified"}</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Stored example</h3>
              <pre className="whitespace-pre-wrap text-gray-300">{problem.example || "No example stored"}</pre>
            </div>
          </div>
        </section>

        <section className="space-y-5 rounded-xl border border-gray-800 bg-gray-950 p-5">
          <h2 className="text-xl font-semibold">Test cases ({problem.testCases.length})</h2>
          {([["SAMPLE", samples], ["HIDDEN", hidden]] as const).map(([visibility, cases]) => (
            <div key={visibility} className="space-y-3">
              <h3 className="border-b border-gray-800 pb-2 font-semibold">
                {visibility} tests ({cases.length})
              </h3>
              {cases.map((test, index) => (
                <article key={test.id} className="rounded border border-gray-800 p-4">
                  <div className="mb-3 flex flex-wrap gap-3 text-xs text-gray-400">
                    <span>Position {testPositions.get(test.id) ?? index + 1}</span>
                    <span>Origin: {test.origin}</span>
                    {test.testGroup && <span>Group: {test.testGroup}</span>}
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <h4 className="mb-1 text-sm font-medium">Input</h4>
                      <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded bg-black p-3 font-mono text-sm">{test.input}</pre>
                    </div>
                    <div>
                      <h4 className="mb-1 text-sm font-medium">Expected output</h4>
                      <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded bg-black p-3 font-mono text-sm">{test.output}</pre>
                    </div>
                  </div>
                </article>
              ))}
              {cases.length === 0 && <p className="text-sm text-gray-500">No {visibility.toLowerCase()} tests.</p>}
            </div>
          ))}
        </section>

        <section className="space-y-3 rounded-xl border border-gray-800 bg-gray-950 p-5">
          <h2 className="text-xl font-semibold">Import provenance</h2>
          {sourceMapping ? (
            <div className="space-y-2 text-sm text-gray-300">
              <p>Source: {sourceMapping.source.name} ({sourceMapping.source.key})</p>
              <p>Source problem ID: {sourceMapping.externalProblemId}</p>
              <p>Source URL: {sourceMapping.sourceUrl ?? "Not recorded"}</p>
              <p>Source-managed content: {sourceMapping.contentManagedBySource ? "Yes" : "No (edited locally)"}</p>
              <p>First seen: {sourceMapping.firstSeenAt.toLocaleString()}</p>
              <p>Last imported: {sourceMapping.lastImportedAt?.toLocaleString() ?? "Not recorded"}</p>
              {sourceMapping.sourceMetadata !== null && (
                <div><h3 className="mb-1 font-medium">Source metadata</h3><JsonBlock value={sourceMapping.sourceMetadata} /></div>
              )}
              {sourceMapping.licenseMetadata !== null && (
                <div><h3 className="mb-1 font-medium">License metadata</h3><JsonBlock value={sourceMapping.licenseMetadata} /></div>
              )}
              <div className="space-y-3 pt-2">
                {problem.importRecords.map((record) => (
                  <article key={record.id} className="rounded border border-gray-800 p-3">
                    <p>Batch {record.batchId} · {record.batch.status} · Record {record.status}</p>
                    <p>Eligibility: {record.eligibility ?? "Not classified"} · External ID: {record.externalProblemId}</p>
                    {record.failureReason && <p className="text-amber-300">Failure: {record.failureReason}</p>}
                    {record.diagnostics !== null && (
                      <div className="mt-2"><h4 className="mb-1 font-medium">Import diagnostics</h4><JsonBlock value={record.diagnostics} /></div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-400">Manually created; no import mapping or batch is associated.</p>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-gray-800 bg-gray-950 p-5">
          <h2 className="text-xl font-semibold">Validation and verification</h2>
          <p>
            {validation.publishable
              ? "Structural and judge-compatibility checks passed; this is not proof of problem correctness."
              : "Publishing is blocked until the listed validation errors are resolved."}
          </p>
          <p className="text-sm text-gray-400">
            {validation.sampleCount} sample tests · {validation.hiddenCount} hidden tests
          </p>
          <p className="text-sm text-amber-300">
            No reference solution is persisted. Automated reference-solution verification is unavailable;
            the validation checks do not prove the expected answers are correct.
          </p>
          {validation.report.diagnostics.length > 0 ? (
            <ul className="space-y-2">
              {validation.report.diagnostics.map((diagnostic, index) => (
                <li key={`${diagnostic.code}-${index}`} className={diagnostic.severity === "ERROR" ? "text-red-300" : "text-amber-200"}>
                  [{diagnostic.severity}] {diagnostic.code}: {diagnostic.message}
                  {diagnostic.path && <span className="text-gray-500"> ({diagnostic.path.join(".")})</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400">No structural, compatibility, or test-quality diagnostics.</p>
          )}
          {validation.blockers.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-red-300">
              {validation.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
            </ul>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-800 bg-gray-950 p-5">
            <h2 className="font-semibold">Review history</h2>
            <p className="mt-2 text-sm text-gray-300">
              {problem.reviewedAt
                ? `Reviewed by ${problem.reviewedBy?.username ?? "deleted administrator"} on ${problem.reviewedAt.toLocaleString()}`
                : "No review decision recorded."}
            </p>
            {problem.reviewedRevision !== null && <p className="mt-1 text-xs text-gray-500">Reviewed revision {problem.reviewedRevision} / current {problem.reviewRevision}</p>}
            {problem.rejectionReason && <p className="mt-2 text-sm text-red-300">Reason: {problem.rejectionReason}</p>}
            {problem.reviewChecklist !== null && (
              <div className="mt-3">
                <h3 className="mb-1 text-sm font-medium">Recorded review checklist</h3>
                <JsonBlock value={problem.reviewChecklist} />
              </div>
            )}
          </div>
          <div className="rounded-xl border border-gray-800 bg-gray-950 p-5">
            <h2 className="font-semibold">Publication history</h2>
            <p className="mt-2 text-sm text-gray-300">
              {problem.publishedAt
                ? `Published by ${problem.publishedBy?.username ?? "deleted administrator"} on ${problem.publishedAt.toLocaleString()}`
                : "No publication by this workflow has been recorded."}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {problem._count.contestProblems} contest assignment(s) · {problem._count.submissions} submission(s)
            </p>
          </div>
        </section>

        <ReviewActions
          problemId={problem.id}
          publicationStatus={problem.publicationStatus}
          reviewStatus={problem.reviewStatus}
          approvedForCurrentRevision={approvedForCurrentRevision}
          hasHistory={hasHistory}
        />
      </div>
    </main>
  );
}
