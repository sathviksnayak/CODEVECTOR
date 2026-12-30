# CodeVector

CodeVector is a full-stack competitive programming platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **PostgreSQL (Neon)** with **Prisma 7**, **BullMQ + Redis**, and a separate **Express 5 + Docker C++17 judge server**.

## Features

### Problem Solving & Editor
- Browse published problems (`/problems`) with difficulty, tags, statements, examples, constraints, and time/memory limits.
- Solve problems in a **Monaco Editor** (`@monaco-editor/react`) with C++ syntax highlighting, line numbers, and a dark theme (`vs-dark`).
- **Run** (`POST /api/submissions/run`) compiles and executes against a subset of visible sample test cases (`max(1, ceil(sampleCount / 3))`) without persisting a submission.
- **Submit** (`POST /api/submissions`) validates contest/problem rules, stores the submission as `PENDING`, enqueues a BullMQ job, and returns `202` with `{ submissionId, verdict: "PENDING" }`.
- The UI polls `GET /api/submissions/[submissionId]` every second until a terminal verdict arrives (`AC`, `WA`, `TLE`, `MLE`, `RE`, `CE`, or `null` on exhausted judge failure), keeping hidden test data redacted.

### Asynchronous Queue & Worker
- Uses **BullMQ** + **Redis** (`noeviction`) with a separate worker process (`src/worker/submission-worker.ts`).
- Worker concurrency is capped at the judge server's limit of **2** (`SUBMISSION_WORKER_CONCURRENCY` is clamped to `1..2`).
- **Fail-fast API queue connection:** uses finite retries (`maxRetriesPerRequest: 1`, `enableOfflineQueue: false`, bounded `retryStrategy`) so Redis outages return `503` quickly.
- **Worker connection:** uses `maxRetriesPerRequest: null` as required by BullMQ workers.
- **Judge busy (`429`) handling:** delays and retries via `moveToDelayed` + `DelayedError` without consuming a retry attempt (respecting `Retry-After` up to 30s, default 2s).
- **Retries & recovery:** transient errors retry up to **5 attempts** with exponential backoff starting at `2000 ms` (resetting to `PENDING` between retries, transitioning to `verdict: null` + `errorMessage` on terminal failure). On startup and every minute, the worker re-enqueues stale `PENDING`/`JUDGING` rows older than 3 minutes that have no live job.

### Docker-Based C++17 Judge
- Standalone Express 5 service (`judge-server/`) listening on port `4000`, protected by `x-judge-secret` (`JUDGE_SERVER_SECRET`).
- Allows at most **2 concurrent jobs** (returns HTTP `429` when busy).
- **Compile stage (`gcc:16.1.0`):** fixed **512 MiB** memory limit (`--memory=512m --memory-swap=512m`), `15s` timeout (`timeout -k 2s 15s` inside the container, `20s` host timeout), forced container removal on timeout/kill, and sanitized `g++` stderr (never returns Docker commands or host paths; reports timeouts and killed/OOM compilations explicitly).
- **Run stage (`cpp-judge:16.1.0` with GNU `/usr/bin/time`):** enforces the problem's memory limit (`Problem.memoryLimit` in MiB, or exact `Problem.memoryLimitBytes` when set), `--network none`, `--read-only`, `--cpus=1`, `--pids-limit=64`, `--cap-drop=ALL`, `--security-opt=no-new-privileges`.
- Hidden test inputs, expected outputs, actual outputs, and stderr are scrubbed via `redactHiddenTestResults()` before persistence and API responses.

### Contests & Leaderboards
- Admins can create and edit contests, assign published problems with configurable points, and manage participants.
- Users can join contests and submit during the active `[startTime, endTime)` window.
- Leaderboards (`/api/contests/[contestid]/leaderboard`) score by total points (desc), then ICPC-style penalty (asc: solve minutes + 20 min per wrong attempt). `PENDING`, `JUDGING`, and `null` verdicts are ignored and do not incur penalties.

### AI Mentoring (Gemini)
- **Hints (`GET`/`POST /api/ai/hint`):** authenticated, owner-only, `WA`-only, disabled during contests, capped at **3 hints per user per problem**. Uses a `15s` request timeout, up to 2 retries on `429`/`503`/timeout with short backoff (`[500, 1500] ms`), optional `GEMINI_FALLBACK_MODEL` on the last attempt, returns `503` with a safe busy message on failure without consuming a hint, and never exposes Gemini's raw error.
- **Submission Analysis (`GET`/`POST /api/submissions/[submissionId]/analysis`):** authenticated and restricted to submission owner, `ADMIN`, or `SUPERADMIN`. Available for `AC` submissions; returns cached or newly generated structured approach comparison and 0–10 code review ratings.

### Authentication, Admin & Problem Governance
- JWT authentication stored in an `httpOnly`, `sameSite: "lax"` cookie (`secure` in production), bcrypt password hashing, and `USER` / `ADMIN` / `SUPERADMIN` roles with user banning.
- Admin dashboard (`/admin`) for managing users, contests, problems, and test cases.
- Canonical multi-source problem import schema, validation pipeline, transactional persistence (`src/types/problem-import.ts`, `src/lib/problem-import/`), and draft review/approval/publication workflow (`/admin/problems/[problemid]`).

## Architecture

```mermaid
flowchart LR
    U["Browser (Monaco Editor + Polling)"] -->|"HTTP + JWT cookie"| W["Next.js 16 App & API Routes (:3000)"]
    W -->|"Prisma 7 + pg adapter"| DB[("PostgreSQL (Neon)")]
    W -->|"Enqueue (fail-fast Redis)"| R[("Redis 7 / BullMQ (:6379)")]
    W -->|"POST /api/submissions/run"| J["Express 5 Judge Server (:4000)"]
    R -->|"Pull jobs (concurrency <= 2)"| WK["Submission Worker (src/worker)"]
    WK -->|"Update PENDING/JUDGING/verdict"| DB
    WK -->|"POST /execute (x-judge-secret)"| J
    J -->|"Compile (512 MiB, 15s)"| DC["Docker: gcc:16.1.0"]
    J -->|"Run (problem limits, RO)"| DR["Docker: cpp-judge:16.1.0"]
    W -->|"Hints & AC Analysis"| AI["Google Gemini API"]
```

## Project Structure

```text
codevector/
├── src/
│   ├── app/
│   │   ├── admin/                # Admin dashboard, review, contest & user management
│   │   ├── api/                  # Auth, submissions, polling, contests, AI & admin APIs
│   │   ├── contests/             # Contest pages & leaderboards
│   │   ├── problems/             # Problem list, Monaco CodePanel, submission details
│   │   └── profile/              # Profile & submission history
│   ├── lib/
│   │   ├── ai/                   # Gemini hint generation with timeout/retries/fallback
│   │   ├── problem-import/       # Adapters, validation pipeline & Prisma persistence
│   │   ├── submissions/          # Queue, judge client, processor & stale recovery
│   │   ├── auth.ts
│   │   ├── contestLeaderboard.ts
│   │   ├── getUser.ts
│   │   ├── judge-memory-limit.ts
│   │   ├── prisma.ts
│   │   └── problem-review.ts
│   ├── types/                    # Canonical problem import types & Zod schemas
│   └── worker/
│       └── submission-worker.ts  # Separate BullMQ worker + stale recovery loop
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── judge-server/
│   ├── Dockerfile                # Builds cpp-judge:16.1.0 (gcc:16.1.0 + GNU time)
│   ├── package.json
│   └── src/
│       ├── server.ts
│       ├── executeCpp.ts
│       └── memory-limits.ts
├── scripts/problem-import/       # Seeding & import verification CLI scripts
└── docs/problem-database/        # Architecture & verification docs
```

## Environment Variables

Do not commit `.env` files.

### Main App & Worker (`.env`)

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL (Neon) connection string |
| `JWT_SECRET` | Yes | Secret used to sign and verify session JWT cookies |
| `REDIS_URL` | No | Defaults to `redis://127.0.0.1:6379` |
| `JUDGE_SERVER_URL` | No | Defaults to `http://localhost:4000` |
| `JUDGE_SERVER_SECRET` | Yes | Shared secret sent in `x-judge-secret` to the judge server |
| `SUBMISSION_WORKER_CONCURRENCY` | No | Optional integer clamped to `1..2` (default `2`) |
| `GENERATE_HINTS_API_KEY` | For hints | Google Gemini API key for `/api/ai/hint` |
| `AI_ANALYSIS_API_KEY` | For analysis | Google Gemini API key for `/api/submissions/[submissionId]/analysis` |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.6-flash` (hints) / `gemini-3.8-flash` (analysis) |
| `GEMINI_FALLBACK_MODEL` | No | Optional model used on the final retry attempt for hints |

### Judge Server (`judge-server/.env`)

| Variable | Required | Notes |
|---|---|---|
| `JUDGE_SERVER_SECRET` | Yes | Must match the main app/worker secret |

## Local Setup

Prerequisites: **Node.js 22+**, **Docker Desktop**, and a **PostgreSQL (Neon)** database.

### 1. Install dependencies

```powershell
npm install
cd judge-server
npm install
cd ..
```

### 2. Apply database migrations

Use a separate database branch for development/testing:

```powershell
$env:DATABASE_URL="<your-postgres-connection-string>"
npx prisma migrate deploy
```

### 3. Build the Docker judge runtime image (one-time)

```powershell
docker build -t cpp-judge:16.1.0 -f judge-server/Dockerfile judge-server
```

### 4. Start Redis (Docker)

```powershell
docker run -d --name codevector-redis -p 127.0.0.1:6379:6379 redis:7 redis-server --maxmemory-policy noeviction
```

Verify with:

```powershell
docker exec codevector-redis redis-cli ping
```

If the container already exists but is stopped: `docker start codevector-redis`.

### 5. Run all processes (separate terminals)

```powershell
# Terminal 1 — Express judge server (port 4000)
cd judge-server
npm run dev

# Terminal 2 — Next.js web app (port 3000)
npm run dev

# Terminal 3 — BullMQ submission worker
npm run worker
```

*(When testing against a separate Neon branch, set `$env:DATABASE_URL` in both the app and worker terminals.)*

## Tests

```powershell
# Submission queue, judge client, retry processor, recovery & leaderboard
npx tsx --test src/lib/submissions/queue.test.ts src/lib/submissions/processor.test.ts src/lib/submissions/recovery.test.ts src/lib/submissions/judge.test.ts src/lib/contestLeaderboard.test.ts

# AI hint hardening
npx tsx --test src/lib/ai/generatehint.test.ts

# Judge server
cd judge-server
npx tsx --test src/executeCpp.test.ts src/memory-limits.test.ts
```

## Known Limitations

- **Single active language:** Only **C++17 (`CPP`)** is enabled in the editor and supported by the judge. `JAVA`, `PYTHON`, and `JAVASCRIPT` options are commented out in `CodePanel.tsx`, and `POST /api/submissions` does not yet reject non-`CPP` language values server-side.
- **Shared judge slots:** `judge-server` caps concurrency at `2` jobs total; `/api/submissions/run` shares those two slots with queued submissions.
- **Standard I/O only:** Interactive judges, special checkers, and file-based I/O problems are not supported by the judge server.
- **Hardcoded judge port:** `judge-server/src/server.ts` listens on port `4000` directly rather than reading `process.env.PORT`.
- **Run-stage shell invocation:** `executeCpp.ts` uses `execFile` for compilation, but the test execution stage still invokes Docker via `child_process.exec`.
- **Problem statement fields in public UI:** `DescriptionTab.tsx` currently renders `statement`, `example`, and `constraints` as plain text and does not separately render `inputFormat`, `outputFormat`, or `MARKDOWN` formatting.
- **AI route stub & model defaults:** `POST /api/ai` is a placeholder stub, and `GEMINI_MODEL` falls back to different defaults for hints (`gemini-3.6-flash`) vs. analysis (`gemini-3.8-flash`).
- **AI analysis retries:** `POST /api/submissions/[submissionId]/analysis` retries `429`/`503` but does not yet have the same 15s timeout and fallback model hardening added to hints.
- **Reference solutions not persisted:** Automated post-import reference-solution re-verification is unavailable in the admin review UI.
- **Unused packages:** `next-auth`, `socket.io`, and `socket.io-client` are listed in `package.json` but not currently imported anywhere in `src/`.
