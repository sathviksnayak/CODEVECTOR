const BYTES_PER_KIB = 1024;
const BYTES_PER_MIB = 1024 * 1024;
export const MINIMUM_MEMORY_BYTES = 16 * BYTES_PER_MIB;
export const MAXIMUM_MEMORY_BYTES = 512 * BYTES_PER_MIB;

export interface MemoryLimitInput {
  memoryLimit?: number;
  memoryLimitBytes?: number;
}

export interface ResolvedMemoryLimit {
  dockerArguments: string;
  rssLimitKb: number;
}

export function isValidExactMemoryLimitBytes(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= MINIMUM_MEMORY_BYTES &&
    value <= MAXIMUM_MEMORY_BYTES
  );
}

export function resolveMemoryLimit(
  input: MemoryLimitInput
): ResolvedMemoryLimit {
  if (input.memoryLimitBytes !== undefined) {
    if (!isValidExactMemoryLimitBytes(input.memoryLimitBytes)) {
      throw new RangeError("memoryLimitBytes is outside the supported byte range");
    }

    const dockerMemory = `${input.memoryLimitBytes}b`;
    return {
      dockerArguments: `--memory=${dockerMemory} --memory-swap=${dockerMemory}`,
      rssLimitKb: input.memoryLimitBytes / BYTES_PER_KIB,
    };
  }

  const memoryLimitMiB = input.memoryLimit ?? 256;
  const dockerMemory = `${memoryLimitMiB}m`;
  return {
    dockerArguments: `--memory=${dockerMemory} --memory-swap=${dockerMemory}`,
    rssLimitKb: memoryLimitMiB * 1024,
  };
}
