import type { CodeVectorProblemDraft } from "@/types/problem-import";

export function validProblem(): CodeVectorProblemDraft {
  return {
    slug: "sample-problem",
    title: "Sample Problem",
    statement: {
      format: "plain-text",
      content: "A sample statement.",
    },
    difficulty: "MEDIUM",
    resourceLimits: {
      timeLimitMs: 1000,
      memoryLimitBytes: 256 * 1024 * 1024,
    },
    judge: { mode: "STANDARD_IO" },
    tests: [
      {
        input: "1\n",
        expectedOutput: "1\n",
        visibility: "SAMPLE",
        ordinal: 0,
        origin: "SOURCE_PUBLIC",
      },
      {
        input: "2\n",
        expectedOutput: "2\n",
        visibility: "HIDDEN",
        ordinal: 1,
        origin: "SOURCE_PRIVATE",
      },
      {
        input: "3\n",
        expectedOutput: "3\n",
        visibility: "HIDDEN",
        ordinal: 2,
        origin: "SOURCE_PRIVATE",
      },
    ],
    provenance: {
      kind: "imported",
      platform: "example-platform",
      dataset: "example-dataset",
      externalId: "problem-1",
      license: { name: "Example license" },
    },
  };
}
