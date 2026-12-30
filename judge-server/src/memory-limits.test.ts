import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isValidExactMemoryLimitBytes,
  resolveMemoryLimit,
} from "./memory-limits.js";

describe("exact judge memory limits", () => {
  it("generates exact byte-based memory arguments for compilation", () => {
    for (const bytes of [128_000_000, 256_000_000, 512_000_000]) {
      const resolved = resolveMemoryLimit({ memoryLimitBytes: bytes });
      assert.equal(
        resolved.dockerArguments,
        `--memory=${bytes}b --memory-swap=${bytes}b`
      );
    }
  });

  it("uses the same byte limit for execution and RSS threshold calculations", () => {
    for (const bytes of [128_000_000, 256_000_000, 512_000_000]) {
      const resolved = resolveMemoryLimit({ memoryLimitBytes: bytes });
      assert.equal(
        resolved.dockerArguments,
        `--memory=${bytes}b --memory-swap=${bytes}b`
      );
      assert.equal(resolved.rssLimitKb, bytes / 1024);
    }
  });

  it("rejects zero, negative, fractional, unsafe, and out-of-range values", () => {
    for (const value of [
      0,
      -1,
      128_000_000.5,
      Number.MAX_SAFE_INTEGER + 1,
      15 * 1024 * 1024,
      512 * 1024 * 1024 + 1,
    ]) {
      assert.equal(isValidExactMemoryLimitBytes(value), false, String(value));
      assert.throws(
        () => resolveMemoryLimit({ memoryLimitBytes: value }),
        RangeError
      );
    }
  });

  it("preserves the legacy MiB Docker and RSS path when bytes are absent", () => {
    assert.deepEqual(
      resolveMemoryLimit({ memoryLimit: 256 }),
      {
        dockerArguments: "--memory=256m --memory-swap=256m",
        rssLimitKb: 256 * 1024,
      }
    );
    assert.deepEqual(
      resolveMemoryLimit({}),
      {
        dockerArguments: "--memory=256m --memory-swap=256m",
        rssLimitKb: 256 * 1024,
      }
    );
  });
});
