# CodeContests Adapter

The CodeContests adapter converts one source record at a time into the canonical
CodeVector problem draft. It does not write to the database or call production
APIs or the judge.

## API

Import `normalizeCodeContestsProblem` or `normalizeCodeContestsBatch` from
`src/lib/problem-import/adapters/code-contests`.

- `normalizeCodeContestsProblem(record, options?)` returns a `draft` when the
  record is an object, together with validation and adapter diagnostics.
- `normalizeCodeContestsBatch(records, options?)` returns drafts, per-record
  failures, and summary counts. A record is counted as successful when it has a
  draft and no fatal diagnostic. Unsupported diagnostics do not by themselves
  make a record fail; the draft's `validation.success` still indicates whether
  it is compatible with the current judge.
- `includeGeneratedTests` is false by default. When enabled, available
  `generated_tests` are appended after public and private tests. A
  `generated_tests_count` field alone does not create test cases.
- `difficultyThresholds` can override the default Codeforces rating cutoffs:
  below 1400 maps to `EASY`, 1400 through 1999 to `MEDIUM`, and 2000 or above
  to `HARD`.

## Field mapping

- `name` becomes the title and a lowercase kebab-case slug.
- `description` is preserved as the plain-text statement; it is not parsed or
  trimmed into separate sections.
- `cf_rating` determines difficulty when present. Otherwise, recognized
  `difficulty` values (`EASY`, `MEDIUM`, `HARD`, `A`–`D`) are mapped.
- `cf_tags` become normalized lowercase tags.
- `time_limit` is converted to milliseconds. `memory_limit_bytes` remains an
  exact byte value.
- Public tests become `SAMPLE` / `SOURCE_PUBLIC`; private tests become
  `HIDDEN` / `SOURCE_PRIVATE`. Input and expected-output strings are preserved
  exactly, including trailing newlines, and test order is retained.
- Generated tests, when explicitly enabled and present, become `HIDDEN` /
  `GENERATED`.
- Source identity, URL, and selected source metadata are stored under imported
  provenance. Reference solution contents are not copied into the canonical
  draft.
- When a non-empty `input_file` is present, file-based I/O is represented in
  the draft. Non-empty input or output file names are reported as unsupported
  by the current judge.

Exact memory limits are stored in the additive nullable
`Problem.memoryLimitBytes` field. Submission and run APIs send this value as a
safe JSON integer; the judge uses Docker byte limits for both compilation and
execution and compares RSS against the corresponding KiB threshold. Manually
managed problems leave this field null and continue using `Problem.memoryLimit`
unchanged.

## Diagnostics and compatibility

Missing required title, statement, valid limits, or usable test cases produces
fatal diagnostics. Missing optional rating, tags, or license information can
produce warnings. File-based I/O and canonical resource or judge limitations
produce unsupported diagnostics. The canonical validator is authoritative for
compatibility with the current judge.

For example, the extracted
`C:\datasets\code-contests\sample_problem.json` record normalizes to the title
`1548_C. The Three Little Pigs`, slug `1548-c-the-three-little-pigs`, four
source tests, and an exact 512,000,000-byte memory limit. Its validation reports
the memory limit as compatible with exact-byte execution, and `missing-license`
as a source-metadata warning. The draft is still not thereby approved for import.

Batch `unsupported` and `warnings` are diagnostic counts, with duplicate
source-identity warnings added by duplicate identity key. They are not counts
of distinct records bearing those diagnostics.

## Tests

Run the canonical validation and adapter tests with:

```text
npx tsx --test src/types/problem-import.test.ts
npx tsx --test src/lib/problem-import/adapters/code-contests/normalize.test.ts
```
