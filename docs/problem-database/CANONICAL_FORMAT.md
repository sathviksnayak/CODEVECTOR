# CodeVector Canonical Problem Format

`src/types/problem-import.ts` defines a source-independent TypeScript model and its Zod validation. It does not import Prisma or CodeContests types.

## Three separate representations

1. **Raw source record** is owned by a source adapter (for example, the CodeContests Protocol Buffer record). It retains source-specific names, optional fields, and source semantics.
2. **`CodeVectorProblemDraft`** is a normalized, Prisma-independent draft. It carries canonical fields and a typed provenance metadata bag without pretending the source is already compatible with production.
3. **`ValidatedCodeVectorProblem`** is returned only after structural validation and current-judge compatibility checks pass. The validator returns diagnostics; unsupported modes or limits do not produce a validated problem.

Adapters should map source records to drafts, preserve source data under provenance metadata where useful, and call `validateCodeVectorProblem`. They must not copy reference solutions into the canonical production representation.

## Fields

| Field | Required? | Purpose |
|---|---|---|
| `slug`, `title` | Yes | Internal stable identity and display name. Slugs use lowercase kebab-case; the slug is independent of source IDs. |
| `statement` | Yes | Original content plus its format (`plain-text` or `markdown`). Optional input/output/constraint sections are only for reliably separated source data; adapters must not rewrite the full content. |
| `difficulty` | No | Internal `EASY`, `MEDIUM`, or `HARD`; omitted if no defensible mapping is available. |
| `tags` | No | Normalized tags; absent does not invalidate a problem. |
| `resourceLimits` | Yes | `timeLimitMs` in milliseconds and `memoryLimitBytes` in bytes. Values must be in the active judge range; whole-MiB memory precision is required for current compatibility. |
| `judge` | Yes | Explicit execution mode. `STANDARD_IO`, `FILE_IO`, `INTERACTIVE`, and `SPECIAL_CHECKER` can be represented; only standard I/O is currently accepted by validation. |
| `tests` | Yes | At least one exact input/expected-output string, with explicit visibility, zero-based order, and origin. |
| `provenance` | Yes | A tagged `imported` or `manual` origin. Imported entries require a non-empty source platform and dataset name. Optional metadata is JSON-safe, not `any`. |

For imported problems, `externalId` is optional because some collections may not provide stable IDs. When present, `platform` plus `externalId` is a duplicate-detection identity (`sourceIdentityKey` and `findDuplicateSourceIdentities`). Original URL, verified license, import timestamp, and source-specific metadata are retained when available. Do not infer a third-party license from the dataset's own license.

The Codeforces example's rating is source-specific metadata, not the canonical difficulty itself. A source adapter should use an independently configured mapping policy (for example, configured rating bands) to produce `EASY`/`MEDIUM`/`HARD`; preserve the original rating in provenance metadata. A missing rating need not invalidate a problem.

## Tests and generated-test policy

`visibility` is explicitly `SAMPLE` or `HIDDEN`; `origin` is `SOURCE_PUBLIC`, `SOURCE_PRIVATE`, `GENERATED`, or `MANUAL`. `ordinal` preserves order, and `testGroup` can identify related tests. Input and expected-output strings are not trimmed or normalized by validation.

Generated tests are not imported automatically. An adapter may explicitly select generated cases, vet them, map their visibility to `HIDDEN`, and preserve `origin: "GENERATED"`. The validator accepts large collections as canonical drafts but marks counts over the current judge's 100-case limit and individual input/output values over 64 KiB as unsupported. Canonical data is server-side; frontend projections must omit hidden test contents. This phase does not change any API or add such a projection.

## Judge compatibility and validation diagnostics

Structural failures are **fatal** (for example, blank title/statement, malformed slug, invalid limits, missing tests/provenance, invalid visibility, duplicate test order, or unexpected fields). Strict object validation prevents an adapter typo or source-specific field from being silently stripped; put source fields under provenance metadata. Missing optional difficulty and imported license/source ID metadata produce **warnings**. Non-standard modes, over-limit test collections/values, and memory values that cannot be represented exactly by the current judge are **unsupported** rather than silently converted.

The judge accepts time limits from 100 through 10,000 ms, memory from 16 through 512 numeric MB, no more than 100 test cases, and no more than 64 KiB per test input or expected output. The canonical format records memory in bytes and requires an exact whole-MiB conversion for this judge. Future judge changes may support additional modes, but adapters must not claim they work until the execution path does.

## Example from the inspected Three Little Pigs record

The values below come from `C:\datasets\code-contests\sample_problem.json`: title, source IDs, rating, tags, resource limits, and the two public and two private tests. `HARD` is the result of an illustrative configured `cf_rating >= 2000` mapping; the original `difficulty: "C"` and `cf_rating: 2500` remain metadata. The statement text is intentionally redacted here; an importer must retain the complete source `description` verbatim. This is an explanatory excerpt, not a ready-to-import payload.

```json
{
  "slug": "three-little-pigs",
  "title": "1548_C. The Three Little Pigs",
  "statement": {
    "format": "plain-text",
    "content": "[Complete source description retained verbatim; redacted in this document]"
  },
  "difficulty": "HARD",
  "tags": ["combinatorics", "dp", "fft", "math"],
  "resourceLimits": {
    "timeLimitMs": 1000,
    "memoryLimitBytes": 512000000
  },
  "judge": { "mode": "STANDARD_IO" },
  "tests": [
    {
      "input": "2 3\n1\n5\n6\n",
      "expectedOutput": "9\n6\n1\n",
      "visibility": "SAMPLE",
      "ordinal": 0,
      "origin": "SOURCE_PUBLIC"
    },
    {
      "input": "5 4\n2\n4\n6\n8\n",
      "expectedOutput": "225\n2001\n6014\n6939\n",
      "visibility": "SAMPLE",
      "ordinal": 1,
      "origin": "SOURCE_PUBLIC"
    },
    {
      "input": "1 3\n1\n2\n3\n",
      "expectedOutput": "3\n3\n1\n",
      "visibility": "HIDDEN",
      "ordinal": 2,
      "origin": "SOURCE_PRIVATE"
    },
    {
      "input": "3 9\n1\n2\n3\n4\n5\n6\n7\n8\n9\n",
      "expectedOutput": "18\n54\n105\n141\n132\n85\n36\n9\n1\n",
      "visibility": "HIDDEN",
      "ordinal": 3,
      "origin": "SOURCE_PRIVATE"
    }
  ],
  "provenance": {
    "kind": "imported",
    "platform": "CODEFORCES",
    "dataset": "Google DeepMind CodeContests validation split",
    "externalId": "1548_C",
    "metadata": {
      "difficulty": "C",
      "cf_contest_id": 1548,
      "cf_index": "C",
      "cf_points": 1750,
      "cf_rating": 2500,
      "cf_tags": ["combinatorics", "dp", "fft", "math"],
      "generated_tests_count": 200
    }
  }
}
```

This example intentionally includes no license claim or original URL: neither is established by the inspected record. Its 512,000,000-byte memory limit is not an exact whole-MiB value, so the current compatibility validator reports it as unsupported pending an explicit conversion policy. The 200 generated tests are not expanded or included.

## Extending the format

Future adapters should:

1. Keep raw source types isolated from canonical types.
2. Preserve full source statement text and source-specific metadata without putting platform fields on the core problem type.
3. Use configured difficulty mapping and keep original ratings in provenance.
4. Explicitly classify every test's visibility, origin, and order; exclude generated tests unless selected deliberately.
5. Set the execution mode from verified source data and let validation reject unsupported modes and resource limits.
6. Preserve licensing evidence as supplied and require separate review of redistribution rights.
7. Keep hidden tests on the server and only expose a sample-only projection in any future API/UI work.
8. Never put accepted or incorrect reference solution source code in the canonical object or provenance metadata.

This phase adds no normalizer, database insertion, Prisma changes, API changes, or judge changes. Those belong to a separately reviewed Phase 2.
