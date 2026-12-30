# Phase 4: Import Persistence

## Scope

Phase 4 adds database persistence for validated canonical problem drafts. It
does not add an ingestion API or run a bulk import. The persistence entry point
is `src/lib/problem-import/persistence.ts`; adapters and validation remain
separate from Prisma.

## Schema and compatibility

- `ProblemSource` is a stable source registry. A
  `ProblemSourceMapping` is unique on `(sourceId, externalProblemId)` and
  points to the canonical `Problem`, retaining source/license metadata and the
  last successfully imported content hash.
- `ProblemImportBatch` records source, requester, lifecycle, and terminal
  outcome counts. `ProblemImportRecord` stores a per-batch index, source
  identity, normalized draft (when structurally valid), validation diagnostics,
  eligibility, payload hash, status, and optional canonical/mapping links.
- Imported problems start as `DRAFT`. Existing/manual problems remain
  `PUBLISHED` through the additive column default. Public problem pages,
  contest pages, leaderboards, and submission endpoints only serve published
  problems. Admin problem lists continue to include drafts.
- `TestCase.ordinal` is nullable for existing records and unique per problem
  when supplied. Imported tests always receive their canonical ordinal,
  visibility, origin, and optional group. Existing admin writes now assign
  ordinals and mark their tests `MANUAL`.
- An admin edit marks every source mapping for that problem as no longer
  source-managed. Future upstream changes are recorded as skipped with a
  warning instead of replacing that manually edited problem or its tests.
- No publication action is provided; importing or editing a draft does not
  publish it.

## Persistence behavior

1. `createProblemImportBatch` creates or reuses the source registry entry and
   creates a `RUNNING` batch.
2. `persistProblemImportRecord` validates the canonical draft again and stores
   `UNSUPPORTED` or `REJECTED` records without creating a `Problem`. A ready
   record must have a difficulty because the current `Problem` model requires
   it; missing difficulty is rejected rather than fabricated.
3. Eligible content is written in one serializable transaction. The unique
   source mapping and `(batchId, recordIndex)` constraint prevent duplicate
   identities and attempts. Retryable serialization/unique conflicts are
   retried up to three times.
4. An identical content hash records a `SKIPPED` attempt without rewriting
   problem/tests. The SHA-256 hash is over canonical content, excluding
   provenance timestamps/metadata; those metadata fields can still be refreshed.
5. A changed source-managed record updates the existing `Problem` and replaces
   its tests atomically. It preserves publication status. A manually managed
   record is not overwritten; its attempt is `SKIPPED`, and its last accepted
   content hash remains unchanged.
6. `recordFailedProblemImportRecord` records explicit upstream/normalization
   failures with a caller-provided payload hash. `completeProblemImportBatch`
   reports `COMPLETED_WITH_ERRORS` when any record was failed, unsupported, or
   rejected.

Canonical memory limits are stored as exact bytes in the optional
`Problem.memoryLimitBytes` field; legacy/manual `Problem.memoryLimit` remains
whole MiB and is unchanged. Test inputs and outputs remain exact strings. The
legacy `example` field is derived
from the first visible sample test; the full statement and separated input /
output formats are stored independently.

Database transaction failures roll back and are surfaced to the caller; they
are not disguised as persisted import outcomes. No reference solution or raw
dataset payload is persisted.

## Migration and verification

Migration:
`prisma/migrations/20261105132946_phase4_import_persistence/migration.sql`

The migration adds enums, nullable/defaulted columns, indexes, tables, and
foreign keys. Existing problems receive `PUBLISHED`; existing test cases get
`MANUAL` origin and a null ordinal. It does not drop or rewrite existing
columns, tables, rows, or migration history.

The additive exact-memory migration is
`prisma/migrations/20261105132947_add_problem_exact_memory_limit_bytes/migration.sql`.
It adds nullable `Problem.memoryLimitBytes BIGINT`; existing rows remain `NULL`
and all existing `memoryLimit` values are unchanged. The migration is generated
and reviewed but is not applied by this implementation.

The persistence tests use an in-memory Prisma transaction double. They cover
batch/source creation, unpublished creation, exact test ordering/visibility,
idempotent replay, content-only hashes, source-managed updates, manual-edit
protection, unsupported and failed records, and batch completion. No bulk
dataset import is part of this phase.
