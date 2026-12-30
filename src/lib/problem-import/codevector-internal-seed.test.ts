import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateCodeVectorProblem } from "@/types/problem-import";
import { validateProblemDraft } from "./validation";
import { codeVectorInternalSeed } from "../../../scripts/problem-import/codevector-internal-seed";

describe("CodeVector original seed set", () => {
  it("contains exactly ten unique, complete, judge-compatible problems", () => {
    assert.equal(codeVectorInternalSeed.length, 10);
    assert.equal(
      new Set(codeVectorInternalSeed.map((entry) => entry.externalId)).size,
      10
    );
    assert.equal(
      new Set(codeVectorInternalSeed.map((entry) => entry.draft.slug)).size,
      10
    );

    for (const entry of codeVectorInternalSeed) {
      assert.equal(entry.draft.provenance.kind, "imported");
      if (entry.draft.provenance.kind === "imported") {
        assert.equal(entry.draft.provenance.externalId, entry.externalId);
        assert.equal(entry.draft.provenance.platform, "CodeVector");
        assert.equal(
          entry.draft.provenance.metadata?.contentOrigin,
          "codevector-internal"
        );
      }

      const canonical = validateCodeVectorProblem(entry.draft);
      assert.equal(canonical.success, true, entry.externalId);

      const validation = validateProblemDraft(entry.draft, {
        requiredLanguage: "CPP17",
      });
      assert.equal(validation.eligibility, "READY", entry.externalId);
      assert.equal(validation.structural.valid, true, entry.externalId);
      assert.equal(validation.compatibility.compatible, true, entry.externalId);
      assert.ok(entry.draft.tests.some((test) => test.visibility === "SAMPLE"));
      assert.ok(entry.draft.tests.some((test) => test.visibility === "HIDDEN"));
      assert.ok(
        entry.draft.tests.every(
          (test) =>
            test.origin !== "GENERATED" &&
            Buffer.byteLength(test.input, "utf8") <= 64 * 1024 &&
            Buffer.byteLength(test.expectedOutput, "utf8") <= 64 * 1024
        )
      );
      assert.ok(entry.referenceSolution.includes("int main()"));
      assert.equal("referenceSolution" in entry.draft, false);
    }
  });
});
