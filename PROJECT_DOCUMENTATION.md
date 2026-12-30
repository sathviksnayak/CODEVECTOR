# CodeVector Problem Database

## Architecture

Problems are stored in PostgreSQL through Prisma. The canonical problem draft
schema and Zod validation live in `src/types/problem-import.ts`; structural,
judge-compatibility, and test-quality checks are under
`src/lib/problem-import/validation/`. Importers call the shared persistence
service in `src/lib/problem-import/persistence.ts`, which records source
registries, source mappings, import batches, and record-level outcomes in
serializable transactions.

The Express judge receives standard-input/output test cases from the Next.js
submission routes and executes C++17 in Docker. Existing manually authored
problems continue to use `Problem.memoryLimit` in MiB. Imported problems may
use nullable `Problem.memoryLimitBytes`; when set, the exact byte value is
validated and sent to Docker with matching byte-based memory and memory-swap
limits. GNU time reports RSS in KiB, compared against the exact byte limit
divided by 1,024.

## Source and rights decision

CodeContests was not imported. Its repository says the code is Apache-2.0 and
non-code materials are CC BY 4.0, but also disclaims representations about
rights to third-party material. The dataset README identifies Codeforces as an
upstream source. Codeforces' terms restrict commercializing website material
and do not grant an unambiguous general redistribution/storage license for
these statements and test cases. The available terms therefore did not
establish that the selected records could be stored and used in CodeVector.

Sources reviewed:

- [CodeContests README and license statement](https://github.com/google-deepmind/code_contests)
- [CodeContests Apache-2.0 license](https://github.com/google-deepmind/code_contests/blob/main/LICENSE)
- [CodeContests problem schema](https://github.com/google-deepmind/code_contests/blob/main/contest_problem.proto)
- [Codeforces Terms and Conditions](https://codeforces.com/terms)

The database instead contains ten original problems authored for CodeVector.
Their source key is `codevector-internal`; external IDs use the `cv-` prefix.
Attribution and content origin are retained in each source mapping's metadata.
No CodeContests statement, test, solution, or identifier was copied into the
seed set. Test-only C++17 reference solutions are in the seed source file but
are excluded from canonical drafts and production records.

## Original seed records

All problems are in `DRAFT` state. Each has one sample test and three hidden
tests, for 10 sample and 30 hidden tests total. There are no generated tests.
All use exact 128,000,000-byte memory limits.

| Problem ID | Source ID | Title | Difficulty |
|---:|---|---|---|
| 3 | `cv-impl-001` | Count Multiples of Three | EASY |
| 4 | `cv-array-002` | Count Strict Peaks | EASY |
| 5 | `cv-string-003` | Lowercase Vowel Count | EASY |
| 6 | `cv-sort-004` | Minimum Adjacent Gap | EASY |
| 7 | `cv-search-005` | First Occurrence Queries | MEDIUM |
| 8 | `cv-two-pointers-006` | Pairs Under a Limit | MEDIUM |
| 9 | `cv-prefix-007` | Range Sum Queries | MEDIUM |
| 10 | `cv-greedy-008` | Minimum Wi-Fi Routers | MEDIUM |
| 11 | `cv-graph-009` | Components and the Largest Group | MEDIUM |
| 12 | `cv-dp-010` | Minimum Cost to Reach the End | HARD |

The topics cover implementation, arrays, strings, sorting, binary search, two
pointers, prefix sums, greedy algorithms, graph traversal, and dynamic
programming. Every authored reference solution passed all four authored test
cases through the Docker-backed judge before import.

## PostgreSQL import and verification

The configured Neon PostgreSQL database was `neondb`, schema `public`; all 15
migrations were applied before writing. Preflight found no existing mappings
or slug collisions for these ten internal source IDs.

The first import created batch `cmw3g6upo0001zkuehsn013os`:

- 10 records marked `IMPORTED` and `READY`
- 10 problems and 10 source mappings
- 40 exact test cases: 10 SAMPLE and 30 HIDDEN
- 0 generated tests and 0 persisted reference solutions
- 10 unpublished problems
- 0 failed, rejected, unsupported, or skipped records

The database verifier independently read each Problem, mapping, ordered
TestCase, and record history from PostgreSQL; it compared exact input/output
strings, visibility, origin, ordinals, title, source attribution, time/memory
limits, and publication status against the authored seed data.

The identical import was then run again. Replay batch
`cmw3g7yuk0000rwue2zcuj3db` contains 10 `SKIPPED` records and no failures.
Post-replay PostgreSQL verification still found 10 mappings, 10 problems, and
40 tests, with all problems still drafts. No duplicate test cases were
created, and source mappings were reused.

Reproduction and verification commands:

```powershell
npx tsx scripts/problem-import/import-codevector-seed.ts --mode validate
npx tsx scripts/problem-import/import-codevector-seed.ts --mode preflight
npx tsx scripts/problem-import/import-codevector-seed.ts --mode verify-solutions
npx tsx scripts/problem-import/import-codevector-seed.ts --mode import
npx tsx scripts/problem-import/import-codevector-seed.ts --mode verify-db
```

Run `--mode import` a second time to verify the idempotent replay. The importer
refuses source-ID or slug conflicts. `verify-solutions` requires the existing
judge server to be running with `JUDGE_SERVER_SECRET` configured.

## Judge integration

The authenticated Next.js `POST /api/submissions` route accepts only published
problems, while the ten imported records must remain unpublished. To preserve
that condition, API integration used temporary loopback-only published fixture
copies of the first three imported problems with the same statements, exact
limits, and test data. The authenticated flow returned AC for each correct
solution and WA for each wrong solution; all four tests ran, including hidden
tests, whose data remained redacted in the API response. Seven test submissions
were confirmed in PostgreSQL during the test and then removed along with the
temporary test user and four fixtures.

A separate temporary fixture sent its exact 128,000,000-byte limit through the
database, Next.js API, judge server, and Docker. Its program observed
`memory.max = 128000000` and returned AC. The original ten imported Problems
remained drafts. Thus this verifies the real authenticated app-to-judge
integration with equivalent temporary records, not direct submissions
against the unpublished imported Problem IDs.

Earlier Docker runtime checks also observed 128,000,000, 256,000,000, and
512,000,000 bytes in Docker configuration and live cgroups; the legacy
128-MiB path observed 134,217,728 bytes. Direct judge API checks returned AC,
WA, compile error, TLE, and MLE for isolated programs.

## Verification state

- Admin review and publication: `/admin/problems` lists all publication and
  review states with title/ID, difficulty, source, and search filters.
  `/admin/problems/[id]` is administrator-only and displays the full draft,
  ordered sample/hidden tests, source mappings, import batches, diagnostics,
  exact memory bytes, and available validation checks.
- Review decisions are stored separately from publication status. Approval
  stores the required manual checklist and reviewer; rejected drafts retain
  their problem, tests, and source provenance plus a reason. Publishing is a
  separate confirmed action that revalidates the current revision and records
  the publisher. Draft edits and changed source imports invalidate approval;
  changed source payloads are not applied automatically to published problems.
- Unpublishing is allowed only when there are no contest assignments or
  submissions; this preserves historical contest and submission access.
  Existing published problems keep their status and remain publicly accessible.
- Reference solutions are not persisted, so the review UI explicitly reports
  automated reference-solution verification as unavailable. Validation
  diagnostics are not represented as proof of problem correctness.
- Migration `20261105170833_problem_review_workflow` adds review decision,
  checklist, actor/timestamp, and revision metadata. It has not been applied
  to the configured Neon database; existing database rows were not modified
  by this implementation.
- Original seed validation: 10 READY, standard-I/O C++17 problems.
- Reference solutions: 40/40 test cases AC through the Docker judge.
- Focused canonical, CodeContests-adapter, import, persistence, validation,
  internal-seed, and judge-memory test suites: 97 passed, 0 failed.
- Application TypeScript check, Prisma validation, migration status, production
  build, judge-server build, and `git diff --check` passed during the final
  verification run.
- No migration was created for the internal seed import.
- CodeContests import remains blocked pending clearer rights; the ten internal
  problems are the final imported source set.
