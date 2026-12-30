# Phase 5C: Exact-Memory Runtime Verification

Date: 2026-11-05

This verification exercised the existing judge without importing or storing
CodeContests data. No problem, submission, or other application database record
was created or changed by the runtime tests.

## Docker configuration and live cgroups

Docker Desktop 29.6.2 was available with its Linux engine running on Docker
Desktop's WSL2 Linux environment. For each exact-byte limit, Docker accepted
the byte-suffixed memory and memory-swap settings. Both the inspected container
configuration and the live cgroup `memory.max` reported the requested exact
byte count.

| Requested exact limit | Docker `HostConfig.Memory` | Docker `HostConfig.MemorySwap` | Live `memory.max` |
|---:|---:|---:|---:|
| 128,000,000 bytes | 128,000,000 | 128,000,000 | 128,000,000 |
| 256,000,000 bytes | 256,000,000 | 256,000,000 | 256,000,000 |
| 512,000,000 bytes | 512,000,000 | 512,000,000 | 512,000,000 |

The judge's `/execute` endpoint was also exercised with C++ programs that read
`/sys/fs/cgroup/memory.max`. The endpoint successfully compiled and ran a probe
for each exact limit; each runtime observed the corresponding exact-byte
limit. The legacy `memoryLimit: 128` request observed 134,217,728 bytes
(128 MiB), confirming that requests without `memoryLimitBytes` retain the
legacy path. RSS is reported by GNU time in KiB; the exact-byte threshold uses
`memoryLimitBytes / 1024`.

The implementation applies the resolved memory and memory-swap arguments to
both the compiler and runtime containers. Runtime verification compiled a
valid program with the 128,000,000-byte configuration and executed it under
that same limit. The limit-generation unit tests cover the compile and runtime
argument construction for all three exact values.

## Judge endpoint execution

Tests were sent to the running Express judge's authenticated `POST /execute`
endpoint using a temporary local test secret. The endpoint returned HTTP 200
for each valid execution request:

| Case | Result | Runtime details |
|---|---|---|
| Correct C++ output | AC | 20 ms, 3,200 KiB peak RSS |
| Deliberately wrong output | WA | 10 ms, 3,328 KiB peak RSS |
| Invalid C++ source | Compile error | `compileError` populated; no test results |
| Infinite loop, 300 ms limit | TLE | 300 ms |
| 200 MiB allocation under 128,000,000 bytes | MLE | 370 ms, 126,464 KiB reported before the container was killed |

The memory test was bounded by the 128,000,000-byte container limit; it did
not attempt to exhaust host memory. The MLE followed the Docker/kernel
out-of-memory termination. Docker's byte limit and the judge's RSS threshold
use bytes and KiB respectively, with the conversion documented above.

`docker run --rm` left no judge execution containers after success, timeout,
compile failure, or memory failure. No containers matching the judge job name
remained after the tests. The judge removes each request's workspace in its
request cleanup path. An empty directory observed under `judge-server/temp`
had a filesystem creation timestamp of 2026-09-06, predating this verification;
it was left untouched.

## BigInt JSON serialization audit

The exact-byte memory column is Prisma `BigInt`, which cannot be passed directly
to `JSON.stringify`. The API review found that the admin contest update response
includes nested problem records. That response now serializes each nested
`memoryLimitBytes` as a decimal string (or `null`). A regression test verifies
that a problem containing a non-null BigInt serializes to JSON safely.

Other reviewed surfaces either select fields that exclude the BigInt, convert
it to a string before passing problem data to a client component, return judge
results rather than a Prisma problem, or return only a newly-created manual
problem whose exact-byte field is null.

## Verification categories and limits

- **Unit tests:** exact-byte argument/range/RSS tests and the BigInt serializer
  regression test are part of the focused test run. The focused import,
  persistence, validation, judge-memory, and serializer suites passed: 96 tests,
  0 failures.
- **Docker integration tests:** actual container configuration, live cgroup
  values, byte and legacy memory limits, plus success/WA/TLE/MLE/compile-error
  behavior were exercised.
- **Judge API tests:** the isolated Express `/execute` endpoint was exercised
  directly with temporary C++ submissions. The Next.js submission API was not
  called because it requires authenticated application users and persisted
  problem fixtures.
- **Database-backed tests:** none were run for these runtime scenarios. Prisma
  schema validation and migration status checks are separate checks and do not
  establish API persistence behavior.
- **CodeContests:** import remains blocked pending licensing clarification.
  No dataset statement, test case, solution, or record was imported.

The application TypeScript check, judge-server TypeScript build, Prisma schema
validation, migration status check, and production application build all
passed. `git diff --check` passed. ESLint reported no errors in the focused
serialization fix; it reported one existing unused-variable warning elsewhere
in the edited admin contest route.
