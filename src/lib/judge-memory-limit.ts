const BYTES_PER_MIB = BigInt(1024 * 1024);
const MINIMUM_MEMORY_BYTES = BigInt(16) * BYTES_PER_MIB;
const MAXIMUM_MEMORY_BYTES = BigInt(512) * BYTES_PER_MIB;

export type JudgeMemoryLimitPayloadResult =
  | {
      ok: true;
      payload: {
        memoryLimit?: number;
        memoryLimitBytes?: number;
      };
    }
  | { ok: false; error: string };

export function serializeProblemMemoryLimitBytes<
  T extends { memoryLimitBytes: bigint | null },
>(problem: T): Omit<T, "memoryLimitBytes"> & { memoryLimitBytes: string | null } {
  return {
    ...problem,
    memoryLimitBytes: problem.memoryLimitBytes?.toString() ?? null,
  };
}

export function resolveManualEditMemoryLimitBytes(
  currentExactBytes: bigint | null,
  clearExactBytes: boolean
): bigint | null {
  return clearExactBytes ? null : currentExactBytes;
}

export function createJudgeMemoryLimitPayload(
  memoryLimit: number,
  memoryLimitBytes: bigint | null
): JudgeMemoryLimitPayloadResult {
  if (memoryLimitBytes === null) {
    return { ok: true, payload: { memoryLimit } };
  }

  if (
    memoryLimitBytes < MINIMUM_MEMORY_BYTES ||
    memoryLimitBytes > MAXIMUM_MEMORY_BYTES
  ) {
    return {
      ok: false,
      error: "Exact memory limit is outside the judge's supported byte range",
    };
  }

  const exactBytes = Number(memoryLimitBytes);
  if (!Number.isSafeInteger(exactBytes)) {
    return {
      ok: false,
      error: "Exact memory limit cannot be represented safely by the judge API",
    };
  }

  return {
    ok: true,
    payload: { memoryLimitBytes: exactBytes },
  };
}
