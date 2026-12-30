# Phase 4A: Problem Database and Import Schema Design

**Status:** Design-only proposal from Phase 4A. The Phase 4 implementation
uses the narrowed schema and behavior documented in
[PHASE4_DATABASE.md](./PHASE4_DATABASE.md); this proposal remains the broader
architecture audit and is not the exact deployed schema.

## 1. Existing architecture audit

The current schema is PostgreSQL and uses Prisma's generated client in
`src/generated/prisma`.

### Existing entities and constraints

- `Problem` uses an auto-increment integer ID. It has required `title`,
  `statement`, `difficulty`, `example`, and `constraints`; `timeLimit Int`
  defaults to `1000`, `memoryLimit Int` defaults to `256`, `tags String[]`
  defaults to an empty array, and `createdAt` defaults to the current time.
  There is no slug, publication status, update timestamp, execution mode, or
  provenance field.
- `TestCase` has an integer ID, exact text `input` / `output`, `isHidden`
  defaulting to false, `problemId`, and `createdAt`. It has no explicit
  ordinal, source origin, or test group.
- `User` has a unique username and email, role, ban flag, password, and
  creation timestamp. It relates to submissions, contest participation, and
  problem hint usage. It has no import-specific relationship.
- `Submission` references `User`, `Problem`, and optionally `Contest`, and
  stores source code, language, verdict, resource measurements, and timestamps.
- `ContestProblem` joins contests to problems with a composite primary key and
  points. `ContestParticipant` joins users to contests with a composite
  primary key. These relationships are used by submissions and leaderboards.
- `ProblemHintUsage` is unique on `(userId, problemId)`.
- `AIAnalysis` has a unique `submissionId` and cascades when its submission is
  deleted.
- Other unique constraints are the `User` username/email and the primary keys.
  No explicit secondary indexes are declared in the current schema. PostgreSQL
  creates indexes for primary keys and unique constraints, but does not
  automatically index every foreign key.

### Existing flows and compatibility surfaces

- `POST /api/admin/problems` creates a `Problem` and nested tests; its response
  includes the created tests. Its `GET` lists problem ID, title, and
  difficulty.
- `PUT /api/admin/problems/[problemid]` updates scalar fields and replaces all
  tests in a transaction. Test order is currently implicit; the replacement
  does not record one.
- Problem admin pages read and edit the existing fields directly through
  Prisma. The public problem list reads every `Problem`. Problem detail
  includes only tests where `isHidden` is false.
- `/api/submissions/run` selects visible tests; `/api/submissions` selects all
  tests for judging and redacts hidden test contents from its response.
- Contest assignment, contest problem pages, and the leaderboard use
  `Problem.id`, `ContestProblem`, and `Submission.problemId`. Those identities
  and relationships must remain intact.
- Existing problem records are implicitly public because the public query
  reads all problems. Admin-created problems are immediately visible.
- Existing migrations are PostgreSQL migrations through
  `20260928135005_add_ai_analysis`. There are two migrations named
  `add_problem_fields`, and earlier migration SQL contains warnings about
  primary-key type/recreation and adding non-null fields. A tags
  reconciliation migration also exists. The checked-in migration directory
  does not establish which migrations have been applied in a deployed
  database; no database was queried for this design.

### Mapping canonical data to existing columns

| Canonical data | Existing representation | Gap / design note |
|---|---|---|
| Title | `Problem.title` | Reuse as-is. |
| Statement | `Problem.statement` | Reuse content; add format and optional separated input/output formats and file names if preserving canonical formatting is required. |
| Difficulty | `Problem.difficulty` | Enum exists, but canonical difficulty is optional. Do not persist a missing rating as a fabricated enum value; review/assign it before creating the durable `Problem`. |
| Time in ms | `Problem.timeLimit Int` | Compatible by value; validate against judge bounds before persistence. |
| Memory in bytes | `Problem.memoryLimitBytes BigInt?` for imported exact limits; legacy `Problem.memoryLimit Int` remains unchanged | Exact imported byte limits are stored and passed to Docker as bytes. Existing/manual integer limits continue through the legacy MiB path. |
| Tags | `Problem.tags String[]` | Reuse for canonical/display tags. Keep source-specific original tags in mapping metadata if they differ. |
| Example / constraints | Required `Problem.example`, `Problem.constraints` | Existing APIs/pages expect these fields. CodeContests has a unified statement; preserve it in `statement`, and use empty legacy strings when no reliable split exists until the product model is deliberately evolved. |
| Visibility | None | Add publication lifecycle state; imported records must not become public just because they were normalized or stored. |
| Tests | `TestCase.input/output/isHidden` | Reuse exact strings and hidden flag. Add explicit order and origin; coordinate writer changes before making order non-null. |
| Source identity / provenance | None | Store in source mapping and import-attempt records, not in `Problem` columns. |

### Existing delete behavior and migration drift to resolve

Several schema relations omit `onDelete`, while checked-in migration SQL
explicitly uses `ON DELETE RESTRICT` for submissions, contests, and test cases.
`ProblemHintUsage` currently declares `onDelete: Cascade`, while its original
migration created a restrictive foreign key. This is potential schema/migration
drift; confirm deployed constraint state and reconcile it separately before
designing any deletion migration. Do not assume deleting a `Problem` currently
cascades consistently.

## 2. Design principles

1. Keep `Problem` as the canonical product entity and retain its integer ID.
2. Keep source registry, source identities, and import attempts outside
   `Problem`; do not add one column per source.
3. Use a dynamic `ProblemSource` model rather than an enum for source identity.
   New providers can be registered without changing a PostgreSQL enum. An
   optional enum may still be useful in application code for known providers,
   but it must not be the database's extensibility boundary.
4. Treat an import record as one record-processing attempt within one batch.
   Treat `ProblemSourceMapping` as the persistent, current mapping from one
   source identity to one canonical problem.
5. Store imported drafts and diagnostics in JSONB on the attempt record.
   Persist only validated canonical fields into `Problem`. Production problem
   and test tables never contain correct or incorrect reference solution code.
6. Separate import eligibility from publication status.

## 3. Proposed entity relationship diagram

```text
User (existing)
  └── optional requestedBy ← ProblemImportBatch

ProblemSource
  ├── 1 ── * ProblemSourceMapping * ── 0..1 Problem
  └── 1 ── * ProblemImportBatch
                 └── 1 ── * ProblemImportRecord
                                ├── 0..1 ProblemSourceMapping
                                └── 0..1 Problem

Problem (existing)
  ├── 1 ── * TestCase (existing)
  ├── 1 ── * Submission (existing)
  ├── 1 ── * ContestProblem (existing)
  ├── 1 ── * ProblemHintUsage (existing)
  ├── 1 ── * ProblemSourceMapping
  └── 1 ── * ProblemImportRecord
```

Multiple source mappings may point to one canonical `Problem`. A source
identity may map to no `Problem` temporarily (for example after an intentional
problem deletion) while retaining the external identity and audit record.
Manual problems need no mapping.

## 4. Proposed Prisma schema

The following is a target proposal, not a patch. Unchanged existing models and
enums are abbreviated. Existing API compatibility defaults and rollout notes
are described below.

```prisma
enum ProblemPublicationStatus {
  DRAFT
  REVIEW
  PUBLISHED
  ARCHIVED
}

enum ProblemStatementFormat {
  PLAIN_TEXT
  MARKDOWN
}

enum ProblemJudgeMode {
  STANDARD_IO
  FILE_IO
  INTERACTIVE
  SPECIAL_CHECKER
}

enum TestCaseOrigin {
  MANUAL
  SOURCE_PUBLIC
  SOURCE_PRIVATE
  GENERATED
}

enum ProblemImportBatchStatus {
  RUNNING
  COMPLETED
  COMPLETED_WITH_ERRORS
  FAILED
  CANCELLED
}

enum ProblemImportRecordStatus {
  DISCOVERED
  NORMALIZED
  VALIDATED
  IMPORTED
  SKIPPED
  FAILED
}

enum ProblemImportEligibility {
  READY
  UNSUPPORTED
  REJECTED
}

model Problem {
  id                 Int                       @id @default(autoincrement())
  slug               String?                   @unique
  title              String
  statement          String
  statementFormat    ProblemStatementFormat    @default(PLAIN_TEXT)
  inputFormat        String?
  outputFormat       String?
  inputFileName      String?
  outputFileName     String?
  difficulty         Difficulty
  example            String
  constraints        String
  timeLimit          Int                       @default(1000)
  memoryLimit        Int                       @default(256)
  judgeMode          ProblemJudgeMode          @default(STANDARD_IO)
  publicationStatus  ProblemPublicationStatus  @default(PUBLISHED)
  createdAt          DateTime                  @default(now())
  updatedAt          DateTime                  @updatedAt
  tags               String[]                  @default([])

  contestProblems    ContestProblem[]
  submissions        Submission[]
  testCases          TestCase[]
  hintUsages         ProblemHintUsage[]
  sourceMappings     ProblemSourceMapping[]
  importRecords      ProblemImportRecord[]

  @@index([publicationStatus, id])
  @@index([difficulty, publicationStatus])
}

model TestCase {
  id         Int            @id @default(autoincrement())
  input      String
  output     String
  isHidden   Boolean        @default(false)
  ordinal    Int?
  origin     TestCaseOrigin @default(MANUAL)
  testGroup  String?
  problemId  Int
  createdAt  DateTime       @default(now())
  problem    Problem       @relation(fields: [problemId], references: [id], onDelete: Restrict)

  @@unique([problemId, ordinal])
  @@index([problemId, isHidden, ordinal])
}

model ProblemSource {
  id           String                  @id @default(cuid())
  key          String                  @unique
  name         String
  homepageUrl  String?
  createdAt    DateTime                @default(now())
  updatedAt    DateTime                @updatedAt
  mappings     ProblemSourceMapping[]
  batches      ProblemImportBatch[]

  @@index([name])
}

model ProblemSourceMapping {
  id                  String       @id @default(cuid())
  sourceId            String
  problemId           Int?
  externalProblemId   String
  sourceUrl           String?
  sourceMetadata      Json?
  licenseMetadata     Json?
  sourceVersion       String?
  payloadHash         String?      @db.VarChar(64)
  firstSeenAt         DateTime     @default(now())
  lastSeenAt          DateTime     @default(now())
  lastImportedAt      DateTime?
  createdAt           DateTime     @default(now())
  updatedAt           DateTime     @updatedAt

  source              ProblemSource @relation(fields: [sourceId], references: [id], onDelete: Restrict)
  problem             Problem?      @relation(fields: [problemId], references: [id], onDelete: SetNull)
  importRecords       ProblemImportRecord[]

  @@unique([sourceId, externalProblemId])
  @@index([problemId])
  @@index([sourceId, lastSeenAt])
}

model ProblemImportBatch {
  id                 String                  @id @default(cuid())
  sourceId           String
  status             ProblemImportBatchStatus @default(RUNNING)
  startedAt          DateTime                @default(now())
  completedAt        DateTime?
  totalRecords       Int                     @default(0)
  successfulRecords  Int                     @default(0)
  failedRecords      Int                     @default(0)
  unsupportedRecords Int                     @default(0)
  skippedRecords     Int                     @default(0)
  executionMetadata  Json?
  requestedByUserId  Int?
  createdAt          DateTime                @default(now())

  source             ProblemSource            @relation(fields: [sourceId], references: [id], onDelete: Restrict)
  requestedBy        User?                    @relation(fields: [requestedByUserId], references: [id], onDelete: SetNull)
  records            ProblemImportRecord[]

  @@index([sourceId, startedAt])
  @@index([status, startedAt])
}

model ProblemImportRecord {
  id                  String                    @id @default(cuid())
  batchId             String
  recordIndex         Int
  externalProblemId   String?
  mappingId           String?
  problemId           Int?
  status              ProblemImportRecordStatus @default(DISCOVERED)
  eligibility         ProblemImportEligibility?
  payloadHash         String?                   @db.VarChar(64)
  normalizedDraft     Json?
  diagnostics         Json?
  failureReason       String?
  startedAt           DateTime                  @default(now())
  completedAt         DateTime?
  createdAt           DateTime                  @default(now())

  batch               ProblemImportBatch         @relation(fields: [batchId], references: [id], onDelete: Restrict)
  mapping             ProblemSourceMapping?      @relation(fields: [mappingId], references: [id], onDelete: SetNull)
  problem             Problem?                   @relation(fields: [problemId], references: [id], onDelete: SetNull)

  @@unique([batchId, recordIndex])
  @@index([batchId, status])
  @@index([batchId, externalProblemId])
  @@index([mappingId])
  @@index([problemId])
}
```

Add this back-relation to the existing `User` model if import batches record
the requesting administrator:

```prisma
model User {
  // Existing fields and relations remain unchanged.
  importBatches ProblemImportBatch[]
}
```

### Model purpose and field decisions

- **`Problem`**: remains the canonical, product-facing entity. Existing
  required fields are retained to avoid making old reads nullable. `slug` is
  nullable during rollout for legacy rows; backfill and writer updates must
  precede making it required. `publicationStatus` defaults to `PUBLISHED` to
  preserve the current public visibility and admin-create behavior. An import
  must explicitly set `DRAFT` or `REVIEW`; final publication is a separate
  reviewed action. The new status and slug do not change existing API response
  shapes by themselves.
- **`ProblemSource`**: a configurable registry (`CODE_CONTESTS`, `CODEFORCES`,
  `ATCODER`, `CSES`, `MANUAL`, etc.). `key` is a stable unique machine key;
  `name` is display text. `key` represents the identity namespace, not
  necessarily the transport used to obtain a record; for example, a CodeContests
  batch may create mappings in a Codeforces namespace when its external IDs are
  verified Codeforces IDs, with the dataset/split recorded in batch metadata.
  A row is not a problem identity. Source deletion is restricted while mappings
  or batches refer to it.
- **`ProblemSourceMapping`**: durable source-to-canonical identity. Its
  `(sourceId, externalProblemId)` uniqueness is the database-enforced duplicate
  prevention key. `sourceMetadata` stores source-specific JSONB such as
  original rating, tags, contest ID, and index; `licenseMetadata` stores
  evidence/claims separately and does not imply redistribution permission.
  `payloadHash` is a SHA-256 digest of a documented canonical source payload
  representation, not a replacement for the external identity. It can detect
  content changes and avoid needless rewrites.
- **`ProblemImportBatch`**: one auditable execution. Status is an enum because
  the workflow values are finite and code-controlled. Counts are denormalized
  operational summaries and should be reconciled from records when finalizing
  a batch. JSONB `executionMetadata` stores adapter version, dataset split,
  configuration, and validation ruleset version—not secrets or solution
  source. The optional requester relation uses `SetNull`, preserving history
  if a user is removed.
- **`ProblemImportRecord`**: one input record's attempt in one batch, not the
  persistent identity. `(batchId, recordIndex)` is its stable attempt key.
  `externalProblemId` is copied into the attempt so audit remains useful if a
  mapping is detached. `normalizedDraft`, `diagnostics`, and payload hash
  snapshot that attempt for revalidation and debugging. Do not copy the full
  raw dataset payload or reference solutions here. The optional mapping points
  at the persistent current identity; the optional problem points at the
  associated canonical record.
- **`TestCase`**: preserves the existing `input`, `output`, `isHidden`, and
  `problemId` columns. `ordinal` provides canonical ordering and is nullable
  during compatibility rollout; imported test creation must always supply it.
  The composite unique constraint prevents duplicate order positions for one
  problem. `origin` defaults to `MANUAL` for old admin writers; `testGroup` is
  optional. Use `isHidden` as the storage/API privacy signal to avoid
  inconsistent parallel visibility flags. Only server/admin flows may access
  hidden contents.

Prisma `Json` values on PostgreSQL use JSONB. Keep diagnostic JSON versioned in
the application format (or include a `diagnosticSchemaVersion` in batch
metadata) so old reports remain interpretable.

## 5. Import and publication lifecycles

Import-attempt state and publication state are independent.

```text
Import batch:
RUNNING -> COMPLETED | COMPLETED_WITH_ERRORS | FAILED | CANCELLED

Import record:
DISCOVERED -> NORMALIZED -> VALIDATED -> IMPORTED
                         ├-> SKIPPED
                         └-> FAILED

Validation eligibility:
READY | UNSUPPORTED | REJECTED

Problem publication:
DRAFT -> REVIEW -> PUBLISHED -> ARCHIVED
          └───────────────┘
```

Unsupported and rejected records retain their eligibility and diagnostics and
normally have no associated published `Problem`. A ready record may be staged
or associated with an unpublished `Problem`; only explicit review/publish
changes publication state. Revalidation creates or updates an import attempt
and its eligibility without requiring a source reimport. A new validator
version should be recorded with the attempt.

`Problem` fields currently require a value for difficulty, example, and
constraints, while canonical drafts may omit difficulty and keep a unified
statement. Keep incomplete work in `ProblemImportRecord.normalizedDraft` until
it is reviewed and can satisfy the existing required product fields. Do not
invent difficulty or parse statements to fabricate example/constraints.

## 6. Idempotency and duplicate handling

### Same source record imported again

1. Normalize the source's external ID according to that source's documented
   identity rules. Do not use title or slug as identity.
2. Upsert/find `ProblemSourceMapping` by unique `(sourceId,
   externalProblemId)`. Acquire a row-level lock on that mapping (or use an
   equivalent database-enforced claim protocol) before creating or associating
   a `Problem`; a unique mapping alone does not prevent two transactions from
   creating two `Problem` rows before racing to update that mapping.
3. Create one `ProblemImportRecord` per input attempt under its batch. Do not
   create another `Problem` merely because a new attempt occurred.
4. Compare the incoming canonical payload hash to the mapping's current hash.
   If unchanged, record the attempt and skip rewriting `Problem` and
   `TestCase` rows.
5. If changed, store the new normalized draft and diagnostics in the attempt.
   Update the mapping's metadata/hash; only apply canonical/test changes after
   validation and an explicit policy/review for source-owned fields.
6. When applying, use one database transaction for mapping association,
   canonical field updates, test reconciliation, and import-record status.
   Re-read the mapping after acquiring its lock; if it is already associated,
   follow the update/skip path. Use serializable isolation or a narrowly scoped
   lock/retry policy. The unique mapping constraint remains the final race
   guard.

Never delete/recreate test rows unconditionally for an unchanged payload.
When changed, reconcile by stable ordinal or a deterministic test key in one
transaction; preserve manual edits according to explicit field ownership,
rather than treating a source refresh as permission to overwrite all content.
No imported update should silently replace reviewed manual content.

### Different source identity or same title

- Different `(source, externalProblemId)` values are distinct identities even
  if titles/slugs match. They may map to one canonical problem only through
  explicit human-reviewed deduplication.
- Same title is not a duplicate key. Two genuinely different problems may
  share a title.
- If an external ID is unavailable, do not claim idempotency based on title.
  Use a stable source-provided record key if available; otherwise require
  operator review and record the absence of a dedupe key.
- When a source record disappears, mark the mapping/availability as withdrawn
  or unseen only after a complete, successful source scan. Do not delete the
  canonical problem or its tests automatically.
- A database unique violation on the mapping key means another attempt won
  the race; re-read and continue as update/skip, not create a duplicate.

## 7. Metadata, provenance, and licensing

Canonical display/search data stays in `Problem`. Source identity, original
rating/tags, contest identifiers, source name, and source-specific metadata
stay in `ProblemSourceMapping.sourceMetadata`. Keep source URL, payload hash,
source version, and license evidence in explicit mapping fields. Do not put
source-specific fields onto `Problem` or duplicate a rating into both the
canonical difficulty and source metadata without a defined mapping policy.

Do not store reference or incorrect solution text in `Problem`,
`ProblemSourceMapping`, or `ProblemImportRecord`. If validation requires
reference code, use a separately controlled validation-only artifact store
with explicit retention and access controls; the Phase 3 validator currently
reports reference execution as unavailable.

A dataset license does not establish the license for every underlying
statement/test set. Preserve supplied license evidence exactly, allow missing
license information, and require a separate rights review before publication
or redistribution. Missing license is not an implicit permission.

## 8. Delete behavior and audit retention

- Deleting a source mapping must never delete its `Problem`; the relation is
  from mapping to problem, not ownership cascade.
- Deleting a `Problem` should preserve mapping identity and import history by
  setting their optional `problemId` references to null. Existing restrictive
  references from submissions, contests, test cases, and (deployed-state
  dependent) hint usage may prevent deletion; preserve those semantics unless
  a separately reviewed retention policy says otherwise.
- Deleting a `ProblemSource` is restricted while mappings or batches exist.
- Deleting a `ProblemImportBatch` is restricted while records exist. Audit
  deletion, if ever needed, should be an explicit retention operation and
  must not delete canonical problems. Deleting an import record never deletes
  its mapping or problem; deleting the referenced mapping or problem detaches
  the record through `SetNull`.
- Historical import records retain attempt hash, draft snapshot, diagnostics,
  and external ID after a problem is detached. They intentionally do not
  preserve the entire raw source record or large solution payload.

## 9. Backward compatibility and migration risks

Adding models alone is low risk to existing query shapes, but later activation
has important call-site implications:

- The public problem list/detail and contest problem pages currently query all
  problems and have no publication filter. Once `DRAFT` rows are created,
  every public and contest query must be reviewed to ensure drafts are not
  exposed. Admin queries should continue to include drafts.
- Existing admin create/edit APIs do not write slug, publication status,
  statement format, judge mode, or ordinal. A slug cannot be made required
  until both writers are updated and existing rows are backfilled. A default
  publication status of `PUBLISHED` preserves current admin behavior; import
  code must explicitly choose a non-published status.
- Existing admin edit replaces all tests. It must preserve/assign ordinal and
  origin when these fields are introduced, or source/manual provenance may be
  lost.
- Run and submission endpoints depend on `isHidden`, `Problem.timeLimit`, and
  `Problem.memoryLimit`; retain those columns and response shapes. Do not
  expose newly stored mappings, diagnostics, metadata, or hidden tests from
  current public endpoints.
- Contest joins, leaderboard calculation, submissions, and AI analysis depend
  on existing integer IDs/relations; do not replace IDs or restructure these
  relationships.
- `updatedAt` and a required unique slug need safe defaults/backfills for
  existing rows. Duplicate titles require deterministic unique slug
  generation and collision review.
- `TestCase.ordinal` uniqueness cannot be added as required immediately:
  current admin/test writers omit order. Add it nullable, backfill deterministically
  (for example by `createdAt`, then `id`), update every writer and reader, then
  consider a later not-null constraint.
- Existing `memoryLimit` is an integer used as MB-style by the API/judge, while
  the canonical format is bytes and the runtime also calculates KiB. Choose an
  exact documented unit mapping before adding an importer. Do not bulk-convert
  existing rows in this schema migration.
- Review the migration directory's duplicate problem-field migrations and
  `ProblemHintUsage` delete-action drift against the deployed migration table
  before generating/applying migrations. Do not rewrite applied migration
  history.
- JSONB is flexible but weakly constrained by PostgreSQL. Validate every
  metadata, draft, and diagnostics write in application code and version the
  serialized shapes.

## 10. Recommended migration sequence

1. **Preflight:** inspect deployed schema and `_prisma_migrations` read-only;
   reconcile expected schema with migration history, especially the duplicate
   problem-field migrations and hint-usage FK behavior.
2. **Additive schema:** add source, mapping, batch, and record tables/enums;
   add nullable slug, format/judge/publication fields, timestamps, and nullable
   test ordinal/origin/group. Keep current columns and all existing IDs.
3. **Backfill:** assign stable unique slugs, set existing rows to `PUBLISHED`,
   populate `updatedAt`, and assign test ordinals deterministically. Check
   collisions and row counts before adding unique indexes.
4. **Application compatibility:** update admin writers to preserve old response
   shapes while writing new fields; update readers to order tests; add explicit
   publication filtering to public routes before creating drafts; preserve
   `isHidden` redaction.
5. **Constraints/indexes:** after all rows are backfilled and writers deployed,
   add or validate slug uniqueness and test ordinal uniqueness. Make slug or
   ordinal non-null only in a later migration once all callers guarantee them.
6. **Import operations:** separately implement reviewed import lifecycle,
   mapping upserts, payload hashes, reconciliation, concurrency behavior, and
   audit retention. This proposal does not authorize or implement that work.
7. **Publication:** add a distinct review/publish workflow only after
   authorization and public query behavior are specified.

Use reviewed, transactional migrations for constraints and data backfills.
For large tables, consider concurrent index creation as an explicitly
engineered PostgreSQL operation; do not assume Prisma's default migration
transaction behavior is compatible with `CREATE INDEX CONCURRENTLY`.

## 11. Open architectural decisions

1. Define whether judge memory units mean decimal MB or MiB end-to-end, and how
   existing integer values map to exact canonical bytes.
2. Decide whether imported drafts belong only in `ProblemImportRecord` or may
   be materialized as unpublished `Problem` rows. The recommended initial
   policy is to keep incomplete drafts in the record and create a Problem only
   once all required product fields are reviewed.
3. Define field ownership on source refresh: which fields are source-managed,
   manually managed, or merge-reviewed.
4. Define source external-ID normalization (case, whitespace, and dataset
   namespace) and behavior when a source has no durable ID.
5. Decide how to identify a trusted, redistributable license per problem and
   who can approve publication.
6. Decide audit retention, privacy, and storage limits for normalized draft
   snapshots and diagnostics.
7. Decide whether batch counts are updated incrementally or calculated from
   records at completion; either way, define reconciliation behavior after a
   worker crash.
8. Confirm deployed migration state and reconcile the existing FK drift before
   implementation.
9. Decide whether stable slug becomes required and whether published slugs may
   ever change.

## 12. Scope and verification

This deliverable is a design document only. The real `prisma/schema.prisma`,
migration history, generated client, database data, production APIs, frontend,
and judge were not modified. No migration SQL was created, no database was
queried or written, and no dataset data was added to the repository.
