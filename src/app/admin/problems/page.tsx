import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/getUser";
import {
  buildAdminProblemWhere,
  buildDraftsAwaitingReviewWhere,
  isAdminRole,
} from "@/lib/problem-review";

type SearchParams = {
  q?: string;
  status?: string;
  difficulty?: string;
  source?: string;
};

const publicationStatuses = ["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"] as const;
const difficulties = ["EASY", "MEDIUM", "HARD"] as const;

export default async function AdminProblemsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!isAdminRole(user.role)) redirect("/");

  const filters = await searchParams;
  const query = filters.q?.trim().slice(0, 200) ?? "";
  const status = filters.status ?? "";
  const difficulty = filters.difficulty ?? "";
  const source = filters.source ?? "";
  const parsedStatus = publicationStatuses.includes(
    status as typeof publicationStatuses[number]
  ) ? status as typeof publicationStatuses[number] : undefined;
  const parsedDifficulty = difficulties.includes(
    difficulty as typeof difficulties[number]
  ) ? difficulty as typeof difficulties[number] : undefined;

  const problems = await prisma.problem.findMany({
    where: buildAdminProblemWhere({
      status: parsedStatus,
      reviewStatus: status === "REJECTED" ? "REJECTED" : undefined,
      difficulty: parsedDifficulty,
      source,
      search: query,
    }),
    orderBy: { id: "desc" },
    select: {
      id: true,
      title: true,
      difficulty: true,
      tags: true,
      publicationStatus: true,
      reviewStatus: true,
      createdAt: true,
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

  return (
    <main className="min-h-screen bg-black px-6 py-10 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Problem review</h1>
            <p className="mt-1 text-sm text-gray-400">
              {draftsAwaitingReview} draft{draftsAwaitingReview === 1 ? "" : "s"} awaiting review
            </p>
          </div>
          <Link
            href="/admin/problems/create"
            className="rounded-lg bg-blue-600 px-4 py-2 font-medium hover:bg-blue-700"
          >
            + Create Problem
          </Link>
        </div>

        <form className="mt-7 grid gap-3 rounded-xl border border-gray-800 bg-gray-950 p-4 md:grid-cols-4">
          <label className="text-sm text-gray-300">
            Search title or ID
            <input
              name="q"
              defaultValue={query}
              className="mt-1 w-full rounded border border-gray-700 bg-gray-900 p-2 text-white"
            />
          </label>
          <label className="text-sm text-gray-300">
            Status
            <select name="status" defaultValue={status} className="mt-1 w-full rounded border border-gray-700 bg-gray-900 p-2 text-white">
              <option value="">All statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="REVIEW">In review</option>
              <option value="REJECTED">Rejected</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
          <label className="text-sm text-gray-300">
            Difficulty
            <select name="difficulty" defaultValue={difficulty} className="mt-1 w-full rounded border border-gray-700 bg-gray-900 p-2 text-white">
              <option value="">All difficulties</option>
              {difficulties.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="text-sm text-gray-300">
            Source
            <select name="source" defaultValue={source} className="mt-1 w-full rounded border border-gray-700 bg-gray-900 p-2 text-white">
              <option value="">All sources</option>
              <option value="manual">Manually created</option>
              {sources.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
            </select>
          </label>
          <div className="flex gap-2 md:col-span-4">
            <button className="rounded bg-gray-700 px-4 py-2 text-sm hover:bg-gray-600">Apply filters</button>
            <Link href="/admin/problems" className="rounded border border-gray-700 px-4 py-2 text-sm text-gray-300">Clear</Link>
          </div>
        </form>

        <div className="mt-6 overflow-hidden rounded-xl border border-gray-800">
          {problems.length === 0 ? (
            <p className="p-8 text-center text-gray-400">No matching problems.</p>
          ) : (
            <div className="divide-y divide-gray-800">
              {problems.map((problem) => {
                const sourceMapping = problem.sourceMappings[0];
                const rejected = problem.reviewStatus === "REJECTED";
                return (
                  <article key={problem.id} className="flex flex-wrap items-center justify-between gap-4 bg-gray-950 p-5">
                    <div className="min-w-0">
                      <Link href={`/admin/problems/${problem.id}`} className="font-semibold hover:text-blue-300">
                        {problem.title}
                      </Link>
                      <p className="mt-1 text-sm text-gray-400">
                        ID {problem.id} · {problem.difficulty} · Created {problem.createdAt.toLocaleDateString()}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {sourceMapping
                          ? `Imported · ${sourceMapping.source.name} · ${sourceMapping.externalProblemId}`
                          : "Manually created"}
                        {problem.tags.length > 0 ? ` · ${problem.tags.join(", ")}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-gray-800 px-3 py-1 text-xs">{rejected ? "REJECTED" : problem.publicationStatus}</span>
                      {!rejected && <span className="rounded-full bg-gray-800 px-3 py-1 text-xs">{problem.reviewStatus}</span>}
                      <Link href={`/admin/problems/${problem.id}`} className="rounded border border-gray-700 px-3 py-2 text-sm hover:bg-gray-900">Review</Link>
                      <Link href={`/admin/problems/${problem.id}/edit`} className="rounded border border-gray-700 px-3 py-2 text-sm hover:bg-gray-900">Edit</Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
        <p className="mt-3 text-xs text-gray-500">{problems.length} problem{problems.length === 1 ? "" : "s"} shown</p>
      </div>
    </main>
  );
}
