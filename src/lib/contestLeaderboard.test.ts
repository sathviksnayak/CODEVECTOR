import test from "node:test";
import assert from "node:assert/strict";
import { calculateContestLeaderboard } from "./contestLeaderboard";

test("calculateContestLeaderboard ignores PENDING, JUDGING, and null verdicts", () => {
  const startTime = new Date("2026-12-30T10:00:00Z");

  const leaderboard = calculateContestLeaderboard({
    startTime,
    problems: [{ problemId: 1, points: 100 }],
    participants: [{ userId: 10, username: "alice" }],
    submissions: [
      {
        id: 1,
        userId: 10,
        problemId: 1,
        verdict: "PENDING",
        submittedAt: new Date("2026-12-30T10:05:00Z"),
      },
      {
        id: 2,
        userId: 10,
        problemId: 1,
        verdict: "JUDGING",
        submittedAt: new Date("2026-12-30T10:06:00Z"),
      },
      {
        id: 3,
        userId: 10,
        problemId: 1,
        verdict: null,
        submittedAt: new Date("2026-12-30T10:07:00Z"),
      },
      {
        id: 4,
        userId: 10,
        problemId: 1,
        verdict: "WA",
        submittedAt: new Date("2026-12-30T10:08:00Z"),
      },
      {
        id: 5,
        userId: 10,
        problemId: 1,
        verdict: "AC",
        submittedAt: new Date("2026-12-30T10:10:00Z"),
      },
    ],
  });

  assert.equal(leaderboard.length, 1);
  assert.equal(leaderboard[0].score, 100);
  assert.equal(leaderboard[0].solved, 1);
  // 10 minutes elapsed + 1 real wrong attempt (20 min) = 30
  assert.equal(leaderboard[0].penalty, 30);
});
