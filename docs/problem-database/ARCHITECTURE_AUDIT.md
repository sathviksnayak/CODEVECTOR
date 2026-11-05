# CodeVector Problem Architecture Audit

## Scope and evidence

This audit covers the current Prisma schema, problem pages and admin APIs, submission routes, and both judge implementations. The CodeContests field observations are from `C:\datasets\code-contests\sample_problem.json` and `INSPECTION_REPORT.md`; the inspected record is `1548_C. The Three Little Pigs`.

## Existing Prisma structure

- `Problem` has an integer auto-increment primary key; `title`, `statement`, `difficulty`, `example`, and `constraints`; `timeLimit` (default `1000`) and `memoryLimit` (default `256`); `createdAt`; and `tags` (default empty array).
- `difficulty` is the required `EASY | MEDIUM | HARD` enum. There is no slug, source platform, external ID, URL, license, or import metadata. The only uniqueness constraint on `Problem` is its primary key.
- `TestCase` has an integer primary key, exact `input` and `output` strings, `isHidden` (default false), a `problemId` relation, and `createdAt`. It has no explicit order, group, or origin field and no additional unique constraint.
- `Submission` relates a user and problem, records language and verdict, optional execution time and memory use, optional contest, and submission timestamps. Its language enum is broader than the active Express judge.
- `ContestProblem` and `ContestParticipant` use composite primary keys. `ProblemHintUsage.userId` plus `problemId` is unique. No relation or database changes are part of this phase.

## Problem and test data flow

- Problem creation and listing use `src/app/api/admin/problems/route.ts`. Creation inserts the problem and nested test cases; the response includes those test cases. The admin update API replaces all test cases transactionally in `src/app/api/admin/problems/[problemid]/route.ts`.
- The public problem listing and detail are server-rendered directly from Prisma in `src/app/problems/page.tsx` and `src/app/problems/[problemid]/page.tsx`; there is no separate public problem detail API. The detail query selects only non-hidden test cases.
- The detail view passes the statement, example, and constraints to `DescriptionTab`. It renders statement text with whitespace preserved but does not render Markdown syntax.
- The run endpoint selects only non-hidden tests and sends up to a third of them to the judge. The submission endpoint loads every test, sends all tests to the judge, then blanks hidden test input/output/diagnostic fields in the response. The database and judge server therefore remain server-side trust boundaries for hidden tests.

## Judge data flow and compatibility

- `src/app/api/submissions/route.ts` sends code, test cases, time limit, and memory limit to the separate Express service at `/execute`, authenticated with a shared secret. The route does not send the selected language.
- `judge-server/src/server.ts` validates the request and calls `judge-server/src/executeCpp.ts`. This runner compiles C++17 and executes programs using stdin/stdout only. The older `src/lib/executeCpp.ts` is not the active submission route.
- The active judge accepts 1–100 test cases, limits each input and expected output to 64 KiB, and uses a 1 MiB JSON request limit. Time limits are milliseconds and must be 100–10,000 ms. Memory limits are passed as numeric MB values and accepted from 16–512; the runner uses the value for Docker's memory cap and converts it to KiB for measured-RSS comparison. Returned execution time is milliseconds and measured memory use is KB.
- There is no support for interactive communication, custom checkers, or file-based input/output. The dataset schema includes optional input/output file names; the inspected sample has neither. The report/schema inspection did not establish explicit interactive or special-checker flags.
- The extracted sample's memory limit is 512,000,000 bytes (about 488.28 MiB). The active judge accepts whole numeric MB values and applies its own convention, so converting that source value exactly is not possible under the canonical whole-MiB compatibility rule. The adapter must reject it or use a separately reviewed conversion policy; this phase does not round it.
- The current detail renderer expects separate `example` and `constraints` values while CodeContests supplies one complete description string. Parsing those sections risks altering the statement. A future adapter should preserve the full original statement and a later presentation change can expose it faithfully.

## Validation and conventions

- TypeScript is strict. Zod 4 is already installed and is used here for import validation; no other validation or test framework is present.
- The root package has no test script and the repository contains no existing test files. The added focused tests use Node's built-in test runner through the existing `tsx` dependency.
- Canonical limits are explicit: milliseconds and bytes. A problem must stay within the active judge's time and memory ranges; byte limits must be an exact whole-MiB value for current-judge compatibility.
- Canonical tests preserve input and expected output as strings and require explicit visibility, order, and origin. Generated tests are excluded by default. An adapter may opt in selected generated cases only after checking their suitability, then record them as hidden with `origin: "GENERATED"`.
- Imported records require source platform and dataset provenance. A provided platform-plus-external-ID pair forms a duplicate-detection key. License metadata is retained when verified; missing license information is a warning, not proof of redistribution rights.

## Current limitations and compatibility risks

1. The schema cannot represent canonical identity, provenance, input/output formats, judge mode, exact test ordering, or test origin; importing these would require database work outside this phase.
2. The public renderer does not interpret Markdown and the current data model divides examples and constraints separately from the statement.
3. The active judge only runs C++, regardless of the broader submission language enum, and only supports standard stdin/stdout.
4. Judge request limits restrict the number and size of test cases, and the sample's exact memory byte limit cannot be passed through as a whole-MiB cap without a policy decision.
5. Dataset-level licensing does not establish rights for every third-party problem. Attribution and redistribution terms need review per source/problem before public import.

## Testing and verification

The canonical validation tests are in `src/types/problem-import.test.ts`. Run with:

```text
npx tsx --test src/types/problem-import.test.ts
```

The audit intentionally does not propose production schema, API, frontend, or judge changes.
