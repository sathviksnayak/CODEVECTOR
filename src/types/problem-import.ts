import { z } from "zod";

export const problemDifficulties = ["EASY", "MEDIUM", "HARD"] as const;
export type ProblemDifficulty = (typeof problemDifficulties)[number];

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export interface ProblemStatement {
  format: "plain-text" | "markdown";
  content: string;
  inputFormat?: string;
  outputFormat?: string;
  constraints?: string;
}

export type ProblemProvenance =
  | {
      kind: "imported";
      platform: string;
      dataset: string;
      externalId?: string;
      originalUrl?: string;
      license?: {
        name: string;
        url?: string;
      };
      importedAt?: string;
      metadata?: { [key: string]: JsonValue };
    }
  | {
      kind: "manual";
      author?: string;
    };

export type ProblemJudgeMode =
  | { mode: "STANDARD_IO" }
  | {
      mode: "FILE_IO";
      inputFile: string;
      outputFile: string;
    }
  | { mode: "INTERACTIVE" }
  | { mode: "SPECIAL_CHECKER" };

export type ProblemTestVisibility = "SAMPLE" | "HIDDEN";

export type ProblemTestOrigin =
  | "SOURCE_PUBLIC"
  | "SOURCE_PRIVATE"
  | "GENERATED"
  | "MANUAL";

export interface CodeVectorTestCase {
  input: string;
  expectedOutput: string;
  visibility: ProblemTestVisibility;
  ordinal: number;
  origin: ProblemTestOrigin;
  testGroup?: string;
}

export interface CodeVectorProblemDraft {
  slug: string;
  title: string;
  statement: ProblemStatement;
  difficulty?: ProblemDifficulty;
  tags?: string[];
  resourceLimits: {
    timeLimitMs: number;
    memoryLimitBytes: number;
  };
  judge: ProblemJudgeMode;
  tests: CodeVectorTestCase[];
  provenance: ProblemProvenance;
}

declare const validatedCodeVectorProblem: unique symbol;

export type ValidatedCodeVectorProblem = CodeVectorProblemDraft & {
  readonly [validatedCodeVectorProblem]: true;
};

export type ValidationDiagnostic = {
  kind: "fatal" | "warning" | "unsupported";
  code: string;
  message: string;
  path?: (string | number)[];
};

export type CodeVectorProblemValidation =
  | {
      success: true;
      problem: ValidatedCodeVectorProblem;
      diagnostics: ValidationDiagnostic[];
    }
  | {
      success: false;
      diagnostics: ValidationDiagnostic[];
    };

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

const statementSchema = z.strictObject({
  format: z.enum(["plain-text", "markdown"]),
  content: z.string().refine((value) => value.trim().length > 0, {
    message: "Statement content must not be empty",
  }),
  inputFormat: z.string().optional(),
  outputFormat: z.string().optional(),
  constraints: z.string().optional(),
});

const provenanceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("imported"),
    platform: z.string().refine((value) => value.trim().length > 0, {
      message: "Source platform must not be empty",
    }),
    dataset: z.string().refine((value) => value.trim().length > 0, {
      message: "Dataset name must not be empty",
    }),
    externalId: z.string().optional(),
    originalUrl: z.string().url().optional(),
    license: z
      .strictObject({
        name: z.string().refine((value) => value.trim().length > 0, {
          message: "License name must not be empty",
        }),
        url: z.string().url().optional(),
      })
      .optional(),
    importedAt: z.string().datetime({ offset: true }).optional(),
    metadata: z.record(z.string(), jsonValueSchema).optional(),
  }),
  z.strictObject({
    kind: z.literal("manual"),
    author: z.string().optional(),
  }),
]);

const judgeModeSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("STANDARD_IO") }),
  z.strictObject({
    mode: z.literal("FILE_IO"),
    inputFile: z.string().min(1),
    outputFile: z.string().min(1),
  }),
  z.strictObject({ mode: z.literal("INTERACTIVE") }),
  z.strictObject({ mode: z.literal("SPECIAL_CHECKER") }),
]);

const testCaseSchema = z.strictObject({
  input: z.string(),
  expectedOutput: z.string(),
  visibility: z.enum(["SAMPLE", "HIDDEN"]),
  ordinal: z.number().int().nonnegative(),
  origin: z.enum(["SOURCE_PUBLIC", "SOURCE_PRIVATE", "GENERATED", "MANUAL"]),
  testGroup: z.string().optional(),
});

const problemDraftSchema = z.strictObject({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  title: z.string().refine((value) => value.trim().length > 0, {
    message: "Title must not be empty",
  }),
  statement: statementSchema,
  difficulty: z.enum(problemDifficulties).optional(),
  tags: z.array(z.string()).optional(),
  resourceLimits: z.strictObject({
    timeLimitMs: z.number().int().min(100).max(10_000),
    memoryLimitBytes: z
      .number()
      .int()
      .min(16 * 1024 * 1024)
      .max(512 * 1024 * 1024),
  }),
  judge: judgeModeSchema,
  tests: z
    .array(testCaseSchema)
    .min(1, "At least one test case is required")
    .superRefine((tests, context) => {
      const seenOrdinals = new Set<number>();

      tests.forEach((test, index) => {
        if (seenOrdinals.has(test.ordinal)) {
          context.addIssue({
            code: "custom",
            message: "Test case ordinals must be unique",
            path: [index, "ordinal"],
          });
        }
        seenOrdinals.add(test.ordinal);

        const expectedVisibility =
          test.origin === "SOURCE_PUBLIC"
            ? "SAMPLE"
            : test.origin === "SOURCE_PRIVATE" || test.origin === "GENERATED"
              ? "HIDDEN"
              : undefined;

        if (
          expectedVisibility !== undefined &&
          test.visibility !== expectedVisibility
        ) {
          context.addIssue({
            code: "custom",
            message: `${test.origin} test cases must use ${expectedVisibility} visibility`,
            path: [index, "visibility"],
          });
        }
      });
    }),
  provenance: provenanceSchema,
});

const MAX_TEST_CASES = 100;
const MAX_TEST_VALUE_BYTES = 64 * 1024;
const BYTES_PER_MIB = 1024 * 1024;

export function validateCodeVectorProblem(
  input: unknown
): CodeVectorProblemValidation {
  const parsed = problemDraftSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      diagnostics: parsed.error.issues.map((issue) => ({
        kind: "fatal",
        code: issue.code,
        message: issue.message,
        path: issue.path.filter(
          (segment): segment is string | number =>
            typeof segment === "string" || typeof segment === "number"
        ),
      })),
    };
  }

  const problem = parsed.data;
  const diagnostics: ValidationDiagnostic[] = [];

  if (problem.judge.mode !== "STANDARD_IO") {
    diagnostics.push({
      kind: "unsupported",
      code: "unsupported-judge-mode",
      message: `${problem.judge.mode} is not supported by the current judge`,
      path: ["judge", "mode"],
    });
  }

  if (problem.tests.length > MAX_TEST_CASES) {
    diagnostics.push({
      kind: "unsupported",
      code: "too-many-test-cases",
      message: `The current judge supports at most ${MAX_TEST_CASES} test cases`,
      path: ["tests"],
    });
  }

  problem.tests.forEach((test, index) => {
    if (
      new TextEncoder().encode(test.input).byteLength > MAX_TEST_VALUE_BYTES ||
      new TextEncoder().encode(test.expectedOutput).byteLength >
        MAX_TEST_VALUE_BYTES
    ) {
      diagnostics.push({
        kind: "unsupported",
        code: "test-value-too-large",
        message: `The current judge supports inputs and outputs up to ${MAX_TEST_VALUE_BYTES} bytes per test case`,
        path: ["tests", index],
      });
    }
  });

  if (problem.resourceLimits.memoryLimitBytes % BYTES_PER_MIB !== 0) {
    diagnostics.push({
      kind: "unsupported",
      code: "memory-limit-precision",
      message:
        "The current judge accepts whole MiB limits; this byte limit cannot be represented without rounding",
      path: ["resourceLimits", "memoryLimitBytes"],
    });
  }

  if (
    problem.provenance.kind === "imported" &&
    problem.provenance.externalId === undefined
  ) {
    diagnostics.push({
      kind: "warning",
      code: "missing-external-id",
      message:
        "Without an external ID, duplicate source problems cannot be detected reliably",
      path: ["provenance", "externalId"],
    });
  }

  if (
    problem.provenance.kind === "imported" &&
    problem.provenance.license === undefined
  ) {
    diagnostics.push({
      kind: "warning",
      code: "missing-license",
      message:
        "The source record does not establish redistribution rights for the underlying problem",
      path: ["provenance", "license"],
    });
  }

  if (problem.difficulty === undefined) {
    diagnostics.push({
      kind: "warning",
      code: "missing-difficulty",
      message: "Difficulty is optional and was not provided",
      path: ["difficulty"],
    });
  }

  if (diagnostics.some((diagnostic) => diagnostic.kind === "unsupported")) {
    return { success: false, diagnostics };
  }

  return {
    success: true,
    problem: problem as ValidatedCodeVectorProblem,
    diagnostics,
  };
}

export function sourceIdentityKey(
  provenance: ProblemProvenance
): string | undefined {
  if (provenance.kind !== "imported" || provenance.externalId === undefined) {
    return undefined;
  }

  return JSON.stringify([
    provenance.platform.trim().toLowerCase(),
    provenance.externalId.trim(),
  ]);
}

export function findDuplicateSourceIdentities(
  problems: readonly Pick<CodeVectorProblemDraft, "provenance">[]
): string[] {
  const counts = new Map<string, number>();

  for (const problem of problems) {
    const key = sourceIdentityKey(problem.provenance);
    if (key !== undefined) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return [...counts]
    .filter(([, count]) => count > 1)
    .map(([key]) => key);
}
