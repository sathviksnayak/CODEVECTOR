# Problem Validation Pipeline

The source-independent library in `src/lib/problem-import/validation/` accepts
a normalized draft (or an unknown runtime value) and returns diagnostics and an
eligibility classification. It does not import data, access Prisma or
PostgreSQL, call production APIs, or execute source code.

## Flow and report

```text
Raw record -> source adapter -> CodeVectorProblemDraft
           -> canonical Zod structure checks
           -> judge compatibility and test-quality checks
           -> optional reference-solution status
           -> READY | UNSUPPORTED | REJECTED report
```

`validateProblemDraft` returns `structural`, `compatibility`, and `testQuality`
sections, an optional `referenceSolution` section, all diagnostics, and one
eligibility value. `validateProblemBatch` returns per-record reports, totals by
eligibility, and a deterministic count of each diagnostic code. It processes
records in input order, retains diagnostics, does not mutate inputs, and
continues after malformed entries.

Every diagnostic has a stable code, severity (`ERROR`, `WARNING`, or `INFO`),
category (`STRUCTURAL`, `COMPATIBILITY`, `TEST_QUALITY`, `SOURCE_METADATA`, or
`REFERENCE_SOLUTION`), a message, and optional field path and JSON-safe
metadata. `SOURCE_METADATA` identifies provenance or source-field observations
such as a missing license or external ID; it is not a judge-compatibility
warning and does not change eligibility.

## Eligibility and precedence

1. **REJECTED**: structural errors or a test-quality error, such as malformed
   canonical data or one exact input paired with conflicting expected outputs.
2. **UNSUPPORTED**: no rejection error exists, but at least one compatibility
   error means the current judge cannot execute the problem as represented.
3. **READY**: neither condition above applies. Warnings and informational
   diagnostics do not block this state.

Thus `REJECTED` takes precedence over `UNSUPPORTED`, which takes precedence
over `READY`. A normalizer returning a draft is not proof of readiness.

## Structural validation

The pipeline reuses `validateCodeVectorProblem` and maps its validation issues
to stable diagnostic codes. It checks canonical problem shape, non-empty title
and statement, slug, provenance, difficulty, integer resource values, test
presence and structure, visibility/origin consistency, and unique nonnegative
ordinals. Zero, negative, non-finite, or malformed resource values are
structural errors. Positive but judge-out-of-range resource values are
classified by compatibility instead.

Input and expected-output strings are never trimmed or rewritten. Empty input
is valid. Empty expected output is allowed with a quality warning.

## Judge compatibility

Compatibility limits are derived from `judge-server/src/server.ts` and
`judge-server/src/executeCpp.ts`:

- Standard stdin/stdout only; the judge compiles C++17.
- At most 100 test cases and at most 64 KiB of UTF-8 bytes for each input and
  expected output.
- A 1 MiB JSON request body. Test payloads whose serialized request alone
  exceeds this limit are unsupported; payloads near it warn because source
  code also consumes request space.
- Time limits from 100 through 10,000 ms.
- Memory limits from 16 through 512 MiB. Canonical and exact-byte judge
  requests preserve safe integer byte values without conversion or rounding.
- Interactive mode, special checkers, and file-based I/O are unsupported.

The canonical model does not carry a required programming language. Callers may
provide `requiredLanguage`; the current compatibility check accepts `CPP` and
the equivalent `CPP17`, `C++`, and `C++17` identifiers, and reports other
requirements as unsupported.

The judge compares output after `.trim()` and CRLF-to-LF normalization. When
expected output contains whitespace affected by that behavior, the pipeline
reports a compatibility warning; it does not claim byte-exact comparison.
Warnings do not by themselves make a problem unsupported.

## Test-quality checks

The quality pass reports missing sample or hidden tests, small test sets,
duplicate exact input/output pairs, sets consisting entirely of duplicates,
empty input (informational), empty expected output, and values close to the
judge size limit. Identical test pairs are warned about, not rejected.
Different expected outputs for the same exact input are an error and cause
`REJECTED`.

A sample test is recommended but is a warning rather than a READY requirement:
examples may be embedded in the statement, and parsing arbitrary statements
would be unreliable. Missing hidden tests are also a warning, not structural
invalidity. Small-set and coverage diagnostics do not prove algorithmic
coverage. The pipeline does not parse natural-language statements for examples.

## Reference solutions and isolation

Reference validation is an optional, separate reporting interface that accepts
one or more trusted-source declarations, language names, tests, and resource
limits. The `trust: "trusted"` value is a caller assertion, not a provenance
check. Source text is never included in the report, canonical problem, or
provenance.

No reference source is compiled or executed. The existing judge cannot be
reused under the requested isolation contract: its compile container mounts a
writable host job directory and does not specify a non-root user or read-only
filesystem. Its runtime has network, memory, CPU, PID, capability, and
read-only-root restrictions, but does not explicitly configure non-root
execution. These are existing judge settings and were not changed. The
reference section reports `NOT_EXECUTED` with a warning for each requested
solution. Reference execution is not required for `READY`; its absence is
explicitly reported. Never pass incorrect or untrusted solutions to an
execution system.

## Meaning and limits of READY

`READY` means the draft is structurally valid, its declared execution mode and
resource requirements fit the current judge, and no test-quality check found
a definite contradiction. Warning-only observations may remain.

`READY` does **not** prove that the statement is correct, the expected outputs
are correct, the tests are complete, the tests cover important edge cases, the
source license permits redistribution, or any reference solution compiles or
passes. It is a validation result, not an import authorization or a
mathematical correctness guarantee.

Known unsupported cases include non-standard I/O, non-C++ language
requirements, unsupported time or memory values, non-exact memory conversion,
too many tests, and oversized test values.
