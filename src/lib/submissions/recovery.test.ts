import test from "node:test";
import assert from "node:assert/strict";
import { recoverStaleSubmissions } from "./recovery";

const silentLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

test("recoverStaleSubmissions queries cutoff, skips live jobs, removes stale jobs, resets JUDGING, and re-enqueues", async () => {
  const now = 1_000_000;
  const staleAgeMs = 180_000;
  let capturedCutoff: Date | null = null;
  const removed: string[] = [];
  const resetToPending: number[] = [];
  const enqueued: number[] = [];

  const summary = await recoverStaleSubmissions({
    now: () => now,
    staleAgeMs,
    logger: silentLogger,
    findStaleSubmissions: async (cutoff) => {
      capturedCutoff = cutoff;
      return [
        { id: 1, verdict: "PENDING" }, // active job -> skip
        { id: 2, verdict: "JUDGING" }, // delayed job -> skip
        { id: 3, verdict: "PENDING" }, // no job -> re-enqueue directly
        { id: 4, verdict: "JUDGING" }, // no job -> reset to PENDING + re-enqueue
        { id: 5, verdict: "PENDING" }, // failed job -> remove + re-enqueue
        { id: 6, verdict: "JUDGING" }, // completed job -> remove + reset + re-enqueue
      ];
    },
    getJob: async (jobId) => {
      switch (jobId) {
        case "submission-1":
          return { getState: async () => "active", remove: async () => removed.push(jobId) };
        case "submission-2":
          return { getState: async () => "delayed", remove: async () => removed.push(jobId) };
        case "submission-5":
          return { getState: async () => "failed", remove: async () => removed.push(jobId) };
        case "submission-6":
          return { getState: async () => "completed", remove: async () => removed.push(jobId) };
        default:
          return null;
      }
    },
    resetToPending: async (id) => {
      resetToPending.push(id);
    },
    enqueue: async (id) => {
      enqueued.push(id);
    },
  });

  assert.ok(capturedCutoff);
  assert.equal((capturedCutoff as Date).getTime(), now - staleAgeMs);
  assert.deepEqual(summary, {
    scanned: 6,
    skippedLive: 2,
    reEnqueued: 4,
    errors: 0,
  });
  assert.deepEqual(removed, ["submission-5", "submission-6"]);
  assert.deepEqual(resetToPending, [4, 6]);
  assert.deepEqual(enqueued, [3, 4, 5, 6]);
});

test("recoverStaleSubmissions isolates per-submission errors and keeps processing", async () => {
  const enqueued: number[] = [];

  const summary = await recoverStaleSubmissions({
    logger: silentLogger,
    findStaleSubmissions: async () => [
      { id: 10, verdict: "PENDING" },
      { id: 11, verdict: "PENDING" },
    ],
    getJob: async () => null,
    resetToPending: async () => {},
    enqueue: async (id) => {
      if (id === 10) {
        throw new Error("Redis blip");
      }
      enqueued.push(id);
    },
  });

  assert.deepEqual(summary, {
    scanned: 2,
    skippedLive: 0,
    reEnqueued: 1,
    errors: 1,
  });
  assert.deepEqual(enqueued, [11]);
});
