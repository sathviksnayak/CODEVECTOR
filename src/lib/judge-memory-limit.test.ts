import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createJudgeMemoryLimitPayload,
  resolveManualEditMemoryLimitBytes,
  serializeProblemMemoryLimitBytes,
} from "./judge-memory-limit";

describe("submission judge memory payload", () => {
  it("serializes exact problem memory bytes without leaking BigInt to JSON", () => {
    const problem = serializeProblemMemoryLimitBytes({
      id: 12,
      memoryLimitBytes: BigInt(256_000_000),
    });

    assert.deepEqual(problem, {
      id: 12,
      memoryLimitBytes: "256000000",
    });
    assert.doesNotThrow(() => JSON.stringify(problem));
  });

  it("serializes absent exact problem memory as null", () => {
    assert.deepEqual(
      serializeProblemMemoryLimitBytes({
        id: 12,
        memoryLimitBytes: null,
      }),
      { id: 12, memoryLimitBytes: null }
    );
  });

  it("preserves exact bytes on manual edits unless replacement is explicit", () => {
    const bytes = BigInt(256_000_000);
    assert.equal(resolveManualEditMemoryLimitBytes(bytes, false), bytes);
    assert.equal(resolveManualEditMemoryLimitBytes(bytes, true), null);
    assert.equal(resolveManualEditMemoryLimitBytes(null, false), null);
  });

  it("preserves the legacy manually managed MiB value", () => {
    assert.deepEqual(createJudgeMemoryLimitPayload(256, null), {
      ok: true,
      payload: { memoryLimit: 256 },
    });
  });

  it("passes exact imported byte limits without conversion", () => {
    for (const bytes of [
      BigInt(128_000_000),
      BigInt(256_000_000),
      BigInt(512_000_000),
    ]) {
      assert.deepEqual(createJudgeMemoryLimitPayload(256, bytes), {
        ok: true,
        payload: { memoryLimitBytes: Number(bytes) },
      });
    }
  });

  it("rejects exact byte limits outside judge support", () => {
    for (const bytes of [
      BigInt(0),
      BigInt(-1),
      BigInt(15) * BigInt(1024 * 1024),
      BigInt(513) * BigInt(1024 * 1024),
    ]) {
      const result = createJudgeMemoryLimitPayload(256, bytes);
      assert.equal(result.ok, false);
    }
  });
});
