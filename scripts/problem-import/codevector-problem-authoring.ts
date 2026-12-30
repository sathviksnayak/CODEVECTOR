import type { CodeVectorProblemDraft } from "@/types/problem-import";

export interface CodeVectorAuthoredProblem {
  externalId: string;
  referenceSolution: string;
  draft: CodeVectorProblemDraft;
}

export interface CodeVectorAuthoredProblemInput {
  externalId: string;
  slug: string;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  tags: string[];
  timeLimitMs: number;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  referenceSolution: string;
  tests: Array<{
    input: string;
    expectedOutput: string;
    visibility: "SAMPLE" | "HIDDEN";
  }>;
}

export function authoredProblem(
  input: CodeVectorAuthoredProblemInput
): CodeVectorAuthoredProblem {
  return {
    externalId: input.externalId,
    referenceSolution: input.referenceSolution.replace(
      "#include <bits/stdc++.h>",
      "#include <algorithm>\n#include <array>\n#include <climits>\n#include <cmath>\n#include <cstdint>\n#include <cstdlib>\n#include <cstring>\n#include <deque>\n#include <iostream>\n#include <map>\n#include <numeric>\n#include <queue>\n#include <set>\n#include <stack>\n#include <string>\n#include <unordered_map>\n#include <unordered_set>\n#include <utility>\n#include <vector>"
    ),
    draft: {
      slug: input.slug,
      title: input.title,
      statement: {
        format: "plain-text",
        content: input.statement,
        inputFormat: input.inputFormat,
        outputFormat: input.outputFormat,
        constraints: input.constraints,
      },
      difficulty: input.difficulty,
      tags: input.tags,
      resourceLimits: {
        timeLimitMs: input.timeLimitMs,
        memoryLimitBytes: 128_000_000,
      },
      judge: { mode: "STANDARD_IO" },
      tests: input.tests.map((test, ordinal) => ({
        ...test,
        ordinal,
        origin: test.visibility === "SAMPLE" ? "SOURCE_PUBLIC" : "SOURCE_PRIVATE",
      })),
      provenance: {
        kind: "imported",
        platform: "CodeVector",
        dataset: "CodeVector Original Problems, November 2026",
        externalId: input.externalId,
        importedAt: "2026-11-05T00:00:00.000Z",
        metadata: {
          attribution:
            "Original problem authored for CodeVector; not sourced from a third-party problem set.",
          contentOrigin: "codevector-internal",
        },
      },
    },
  };
}
