import { exec, execFile } from "child_process";
import crypto from "crypto";
import { promisify } from "util";
import path from "path";
import fs from "fs/promises";
import { resolveMemoryLimit } from "./memory-limits.js";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

export const COMPILE_MEMORY_LIMIT_MIB = 512;
export const COMPILE_TIMEOUT_SECONDS = 15;
export const COMPILE_TIMEOUT_MS = COMPILE_TIMEOUT_SECONDS * 1000;
export const COMPILE_HOST_TIMEOUT_MS = COMPILE_TIMEOUT_MS + 5000;
export const COMPILE_MEMORY_ARGS = resolveMemoryLimit({
  memoryLimit: COMPILE_MEMORY_LIMIT_MIB,
}).dockerArguments.split(" ");

export interface CompileErrorLike {
  code?: number | string | null;
  signal?: NodeJS.Signals | string | null;
  killed?: boolean;
  stderr?: string;
  message?: string;
}

export interface ExecuteCppDeps {
  execFileFn?: (
    file: string,
    args: readonly string[],
    options: { timeout?: number; maxBuffer?: number }
  ) => Promise<{ stdout: string; stderr: string }>;
  execFn?: (
    command: string,
    options: { timeout?: number; maxBuffer?: number }
  ) => Promise<{ stdout: string; stderr: string }>;
  createContainerName?: () => string;
}

export function buildCompileArgs(
  jobDir: string,
  sourceFileName: string,
  executableName: string,
  containerName: string
): string[] {
  return [
    "run",
    "--rm",
    "--name",
    containerName,
    "--network",
    "none",
    ...COMPILE_MEMORY_ARGS,
    "--cpus=1",
    "--pids-limit=64",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
    "-v",
    `${jobDir}:/app`,
    "-w",
    "/app",
    "gcc:16.1.0",
    "bash",
    "-c",
    `timeout -k 2s ${COMPILE_TIMEOUT_SECONDS}s g++ ${sourceFileName} -O2 -std=c++17 -o ${executableName}`,
  ];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeCompileStderr(stderr: string, jobDir: string): string {
  let cleaned = stderr.replace(/^Command failed:.*(?:\r?\n)?/gim, "");

  if (jobDir) {
    const variants = new Set([
      jobDir,
      jobDir.replace(/\\/g, "/"),
      jobDir.replace(/\//g, "\\"),
    ]);

    for (const variant of variants) {
      if (variant.length > 0) {
        cleaned = cleaned.replace(
          new RegExp(escapeRegExp(variant), "gi"),
          ""
        );
      }
    }
  }

  return cleaned.trim();
}

export function formatCompileError(
  error: CompileErrorLike,
  jobDir: string
): string {
  if (error.code === 124 || error.killed === true) {
    return `Compilation timed out after ${COMPILE_TIMEOUT_SECONDS} seconds.`;
  }

  if (error.code === 137) {
    return `Compilation was killed (likely exceeded the ${COMPILE_MEMORY_LIMIT_MIB} MiB memory limit).`;
  }

  if (typeof error.signal === "string" && error.signal.length > 0) {
    return `Compilation was killed (${error.signal}).`;
  }

  const stderr =
    typeof error.stderr === "string"
      ? sanitizeCompileStderr(error.stderr, jobDir)
      : "";

  if (stderr.length > 0) {
    return stderr;
  }

  return "Compilation failed.";
}

export interface TestCase {
  input: string;
  expectedOutput: string;
}

export interface RunConstraints {
  timeLimit?: number; // milliseconds
  memoryLimit?: number; // MB
  memoryLimitBytes?: number; // exact bytes
}

export interface TestResult {
  verdict: "AC" | "WA" | "TLE" | "MLE" | "RE";
  input: string;
  expectedOutput: string;
  actualOutput: string;
  stderr?: string;
  executionTime?: number; // milliseconds
  memoryUsed?: number | null; // KB
}

const normalize = (s: string) => s.trim().replace(/\r\n/g, "\n");

// Cap how much stdout/stderr we buffer from a single run.
// Anything beyond this from a spamming submission is truncated,
// not allowed to blow up the Node process.
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024; // 2MB

/**
 * jobDir is now OWNED by the caller (the route handler).
 * This function never invents its own jobId/jobDir — it only
 * works within the directory it's given, and only ever
 * references paths *relative to that directory* when talking
 * to the container (since the container's cwd is the mounted
 * jobDir, not the host's process.cwd()).
 */
export async function executeCppWithTestCases(
  jobDir: string,
  sourceFileName: string, // e.g. "submission.cpp" — relative to jobDir
  testCases: TestCase[],
  constraints: RunConstraints = {},
  deps: ExecuteCppDeps = {}
) {
  const execFileFn = deps.execFileFn ?? execFileAsync;
  const execFn = deps.execFn ?? execAsync;
  const createContainerName =
    deps.createContainerName ??
    (() => `judge-compile-${crypto.randomUUID()}`);

  const timeLimitMs = constraints.timeLimit ?? 2000;
  const memory = resolveMemoryLimit(constraints);
  const timeLimitSeconds = timeLimitMs / 1000;

  // Everything below is container-relative. jobDir is mounted
  // at /app inside the container, so relative paths here mean
  // the same thing on both sides of the mount.
  const executableName = "main";

  // Run stage needs GNU time (/usr/bin/time) for peak-RSS
  // measurement, which plain gcc:16.1.0 doesn't ship. Build this
  // once with judge.Dockerfile. Compile stage doesn't need it.
  const runImage = "cpp-judge:16.1.0";
  const compileContainerName = createContainerName();
  /*
   * Compile (fixed 512 MiB limit so g++ is not killed on low-limit problems)
   */
  try {
    const compileArgs = buildCompileArgs(
      jobDir,
      sourceFileName,
      executableName,
      compileContainerName
    );

    await execFileFn("docker", compileArgs, {
      timeout: COMPILE_HOST_TIMEOUT_MS,
      maxBuffer: MAX_OUTPUT_BYTES,
    });
  } catch (error: unknown) {
    const compileError = (error ?? {}) as CompileErrorLike;

    // Ensure the compile container is removed even if host timeout killed
    // the docker CLI client before `--rm` could clean it up.
    if (
      compileError.killed === true ||
      compileError.code === 124 ||
      compileError.code === 137 ||
      (typeof compileError.signal === "string" &&
        compileError.signal.length > 0)
    ) {
      await execFileFn("docker", ["rm", "-f", compileContainerName], {
        timeout: 5000,
      }).catch(() => {});
    }

    return {
      compileError: formatCompileError(compileError, jobDir),
      results: [],
      allPassed: false,
      executionTime: null,
      memoryUsed: null,
    };
  }

  const results: TestResult[] = [];

  /*
   * Run test cases
   */
  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const inputFileName = `input-${i}.txt`;
    const inputFileHost = path.join(jobDir, inputFileName);

    await fs.writeFile(inputFileHost, tc.input);

    /*
     * GNU time reports both elapsed wall time (%e, seconds) and
     * peak RSS (%M, KB) in a single pass, on stderr, prefixed so
     * we can find it even if the program itself writes to stderr.
     * Example: __STATS__:0.03:18432
     */
    const runCommand =
      `docker run --rm ` +
      `--network none ` +
      `${memory.dockerArguments} ` +
      `--cpus=1 ` +
      `--pids-limit=64 ` +
      `--cap-drop=ALL ` +
      `--security-opt=no-new-privileges ` +
      `--read-only ` +
      `-v "${jobDir}:/app:ro" ` +
      `-w /app ` +
      `${runImage} ` +
      `bash -c "` +
      `timeout ${timeLimitSeconds}s ` +
      `/usr/bin/time -f '__STATS__:%e:%M' ` +
      `./${executableName} ` +
      `< ${inputFileName}` +
      `"`;

    try {
      const { stdout, stderr } = await execFn(runCommand, {
        timeout: timeLimitMs + 5000,
        maxBuffer: MAX_OUTPUT_BYTES,
      });

      const statsMatch = stderr.match(
        /__STATS__:(\d+(?:\.\d+)?):(\d+)/
      );
      const executionTime = statsMatch
        ? Number(statsMatch[1]) * 1000
        : 0;
      const memoryUsed = statsMatch ? Number(statsMatch[2]) : null;

      const cleanStderr = stderr
        .replace(/__STATS__:\d+(?:\.\d+)?:\d+\s*/g, "")
        .trim();

      const passed = normalize(stdout) === normalize(tc.expectedOutput);
      let verdict: TestResult["verdict"] = passed ? "AC" : "WA";

      if (executionTime >= timeLimitMs) {
        verdict = "TLE";
      } else if (memoryUsed !== null && memoryUsed > memory.rssLimitKb) {
        // Docker's --memory can be soft-enforced (e.g. page cache
        // pressure reclaimed instead of an OOM kill), so don't rely
        // solely on exit code 137 — check the measured peak too.
        verdict = "MLE";
      }

      results.push({
        verdict,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: stdout,
        stderr: cleanStderr,
        executionTime,
        memoryUsed,
      });
    } catch (error: any) {
      const stderr = error.stderr || error.message || "";
      const statsMatch = stderr.match(
        /__STATS__:(\d+(?:\.\d+)?):(\d+)/
      );
      const executionTime = statsMatch
        ? Number(statsMatch[1]) * 1000
        : timeLimitMs;
      // OOM kills (SIGKILL from the kernel) can happen before GNU
      // time gets to write its stats line, so this may still be
      // null even when the true cause was memory. That's fine —
      // error.code === 137 below covers that case independently.
      const memoryUsed = statsMatch ? Number(statsMatch[2]) : null;

      let verdict: TestResult["verdict"] = "RE";

      if (error.code === 124) {
        // GNU timeout
        verdict = "TLE";
      } else if (error.code === 137) {
        // OOM-killed by Docker/the kernel
        verdict = "MLE";
      } else if (memoryUsed !== null && memoryUsed > memory.rssLimitKb) {
        verdict = "MLE";
      } else if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
        // Submission spammed stdout/stderr past MAX_OUTPUT_BYTES.
        // Treat as a runtime failure rather than crashing the judge.
        verdict = "RE";
      } else if (executionTime >= timeLimitMs) {
        verdict = "TLE";
      }

      results.push({
        verdict,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: "",
        stderr,
        executionTime,
        memoryUsed,
      });
    } finally {
      await fs.rm(inputFileHost, { force: true });
    }
  }

  const executionTime =
    results.length > 0
      ? Math.max(...results.map((r) => r.executionTime ?? 0))
      : 0;

  const measuredMemory = results
    .map((r) => r.memoryUsed)
    .filter((m): m is number => m !== null);

  const memoryUsed =
    measuredMemory.length > 0 ? Math.max(...measuredMemory) : null;

  return {
    results,
    allPassed:
      results.length > 0 && results.every((r) => r.verdict === "AC"),
    executionTime,
    memoryUsed,
  };
}