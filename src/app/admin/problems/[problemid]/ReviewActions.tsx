"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const checklistItems = [
  ["statementAccurate", "Statement, examples, and expected behavior reviewed"],
  ["formatsAndConstraintsReviewed", "Input/output formats and constraints reviewed"],
  ["sampleAndHiddenTestsReviewed", "Every sample and hidden test reviewed"],
  ["judgeLimitsReviewed", "Time and exact memory limits reviewed"],
  ["sourceRightsReviewed", "Source attribution and rights reviewed"],
  ["referenceSolutionUnavailableAcknowledged", "I understand no persisted reference solution is available"],
] as const;

type Props = {
  problemId: number;
  publicationStatus: string;
  reviewStatus: string;
  approvedForCurrentRevision: boolean;
  hasHistory: boolean;
};

export default function ReviewActions({
  problemId,
  publicationStatus,
  reviewStatus,
  approvedForCurrentRevision,
  hasHistory,
}: Props) {
  const router = useRouter();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [reason, setReason] = useState("");
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const isDraft = publicationStatus === "DRAFT" || publicationStatus === "REVIEW";
  const allChecked = checklistItems.every(([key]) => checked[key]);

  async function act(body: Record<string, unknown>) {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/problems/${problemId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(
          [result.error, ...(result.blockers ?? [])].filter(Boolean).join(" ")
        );
        return;
      }
      setMessage("Review state updated.");
      router.refresh();
    } catch {
      setError("The review action could not be completed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-700 bg-gray-950 p-5">
      <h2 className="text-xl font-semibold">Review decision</h2>
      {isDraft ? (
        <>
          <div className="space-y-2">
            {checklistItems.map(([key, label]) => (
              <label key={key} className="flex items-start gap-2 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={checked[key] ?? false}
                  onChange={(event) =>
                    setChecked((previous) => ({
                      ...previous,
                      [key]: event.target.checked,
                    }))
                  }
                  className="mt-1"
                />
                {label}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading || !allChecked}
              onClick={() =>
                act({
                  action: "APPROVE",
                  checklist: Object.fromEntries(
                    checklistItems.map(([key]) => [key, true])
                  ),
                })
              }
              className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              Approve review
            </button>
            <button
              type="button"
              disabled={loading || reason.trim().length < 10}
              onClick={() => act({ action: "REJECT", reason })}
              className="rounded bg-red-800 px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              Reject draft
            </button>
          </div>
          <label className="block text-sm text-gray-300">
            Rejection reason (at least 10 characters)
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={2000}
              className="mt-1 min-h-20 w-full rounded border border-gray-700 bg-gray-900 p-2"
            />
          </label>
          {reviewStatus === "APPROVED" && approvedForCurrentRevision && (
            <div className="border-t border-gray-800 pt-4">
              <label className="flex items-center gap-2 text-sm text-gray-300">
                <input
                  type="checkbox"
                  checked={confirmPublish}
                  onChange={(event) => setConfirmPublish(event.target.checked)}
                />
                I explicitly confirm that this problem should be published.
              </label>
              <button
                type="button"
                disabled={loading || !confirmPublish}
                onClick={() => act({ action: "PUBLISH", confirm: true })}
                className="mt-3 rounded bg-blue-600 px-4 py-2 text-sm font-semibold disabled:opacity-40"
              >
                Publish problem
              </button>
            </div>
          )}
        </>
      ) : publicationStatus === "PUBLISHED" ? (
        <div>
          <p className="text-sm text-gray-300">
            Published problems with contest or submission history cannot be unpublished.
          </p>
          <label className="mt-3 flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={confirmUnpublish}
              disabled={hasHistory}
              onChange={(event) => setConfirmUnpublish(event.target.checked)}
            />
            Confirm unpublishing this problem.
          </label>
          <button
            type="button"
            disabled={loading || hasHistory || !confirmUnpublish}
            onClick={() => act({ action: "UNPUBLISH", confirm: true })}
            className="mt-3 rounded border border-amber-700 px-4 py-2 text-sm font-semibold text-amber-300 disabled:opacity-40"
          >
            Unpublish
          </button>
        </div>
      ) : (
        <p className="text-sm text-gray-400">
          This problem is {publicationStatus.toLowerCase()} and cannot be changed through draft review.
        </p>
      )}
      {hasHistory && publicationStatus === "PUBLISHED" && (
        <p className="text-sm text-amber-300">
          Existing contest assignments or submissions were found; public access will be preserved.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {message && <p role="status" className="text-sm text-emerald-400">{message}</p>}
    </section>
  );
}
