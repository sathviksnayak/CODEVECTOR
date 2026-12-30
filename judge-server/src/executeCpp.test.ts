import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  buildCompileArgs,
  COMPILE_HOST_TIMEOUT_MS,
  COMPILE_TIMEOUT_SECONDS,
  executeCppWithTestCases,
  formatCompileError,
} from "./executeCpp.js";

describe("compile step sandbox, timeout, and error formatting", () => {
  it("builds compile args with fixed 512 MiB memory and all sandbox flags", () => {
    const jobDir = "C:\\host\\secret\\temp\\main-123";
    const args = buildCompileArgs(
      jobDir,
      "submission.cpp",
      "main",
      "judge-compile-abc"
    );

    assert.equal(args[0], "run");
    assert.ok(args.includes("--rm"));
    assert.ok(args.includes("--name"));
    assert.ok(args.includes("judge-compile-abc"));
    assert.ok(args.includes("--network"));
    assert.ok(args.includes("none"));
    assert.ok(args.includes("--memory=512m"));
    assert.ok(args.includes("--memory-swap=512m"));
    assert.ok(args.includes("--cpus=1"));
    assert.ok(args.includes("--pids-limit=64"));
    assert.ok(args.includes("--cap-drop=ALL"));
    assert.ok(args.includes("--security-opt=no-new-privileges"));
    assert.ok(args.includes(`${jobDir}:/app`));
    assert.ok(args.includes("/app"));
    assert.ok(args.includes("gcc:16.1.0"));

    const shellCmd = args[args.length - 1];
    assert.match(
      shellCmd,
      new RegExp(`^timeout -k 2s ${COMPILE_TIMEOUT_SECONDS}s g\\+\\+ submission\\.cpp`)
    );
  });

  it("uses fixed 512 MiB for compile while keeping the problem limit for run", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cv-judge-test-"));
    try {
      const compileCalls: Array<{ file: string; args: readonly string[]; timeout?: number }> = [];
      let runCommand = "";

      const result = await executeCppWithTestCases(
        tempDir,
        "submission.cpp",
        [{ input: "1\n", expectedOutput: "1\n" }],
        { timeLimit: 1000, memoryLimit: 16 },
        {
          createContainerName: () => "judge-compile-fixed",
          execFileFn: async (file, args, options) => {
            compileCalls.push({ file, args, timeout: options.timeout });
            return { stdout: "", stderr: "" };
          },
          execFn: async (cmd) => {
            runCommand = cmd;
            return {
              stdout: "1\n",
              stderr: "__STATS__:0.02:2048\n",
            };
          },
        }
      );

      assert.equal(result.allPassed, true);
      assert.equal(compileCalls.length, 1);
      const compileCall = compileCalls[0];
      assert.equal(compileCall.file, "docker");
      assert.equal(compileCall.timeout, COMPILE_HOST_TIMEOUT_MS);
      assert.ok(compileCall.args.includes("--memory=512m"));
      assert.ok(compileCall.args.includes("--memory-swap=512m"));
      assert.ok(!compileCall.args.includes("--memory=16m"));

      assert.match(runCommand, /--memory=16m --memory-swap=16m/);
      assert.match(runCommand, /--read-only/);
      assert.match(runCommand, /--network none/);
      assert.match(runCommand, /--cpus=1/);
      assert.match(runCommand, /--pids-limit=64/);
      assert.match(runCommand, /--cap-drop=ALL/);
      assert.match(runCommand, /--security-opt=no-new-privileges/);
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it("removes compile container and returns timeout message on compile timeout", async () => {
    const calls: Array<{ file: string; args: readonly string[] }> = [];

    const result = await executeCppWithTestCases(
      "C:\\secret\\jobDir",
      "submission.cpp",
      [{ input: "1\n", expectedOutput: "1\n" }],
      { memoryLimit: 16 },
      {
        createContainerName: () => "judge-compile-timeout",
        execFileFn: async (file, args) => {
          calls.push({ file, args });
          if (args[0] === "run") {
            const err = new Error(
              'Command failed: docker run -v "C:\\secret\\jobDir:/app" gcc:16.1.0'
            ) as Error & { killed?: boolean; signal?: string };
            err.killed = true;
            err.signal = "SIGTERM";
            throw err;
          }
          return { stdout: "", stderr: "" };
        },
      }
    );

    assert.equal(result.allPassed, false);
    assert.match(result.compileError ?? "", /timed out/i);
    assert.ok(!result.compileError?.includes("docker"));
    assert.ok(!result.compileError?.includes("secret\\jobDir"));

    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1], {
      file: "docker",
      args: ["rm", "-f", "judge-compile-timeout"],
    });
  });

  it("removes compile container and explains when g++ is killed (exit 137)", async () => {
    const calls: Array<{ file: string; args: readonly string[] }> = [];

    const result = await executeCppWithTestCases(
      "C:\\secret\\jobDir",
      "submission.cpp",
      [{ input: "1\n", expectedOutput: "1\n" }],
      { memoryLimit: 16 },
      {
        createContainerName: () => "judge-compile-oom",
        execFileFn: async (file, args) => {
          calls.push({ file, args });
          if (args[0] === "run") {
            const err = new Error("Command failed: docker run ...") as Error & {
              code?: number;
            };
            err.code = 137;
            throw err;
          }
          return { stdout: "", stderr: "" };
        },
      }
    );

    assert.equal(result.allPassed, false);
    assert.match(result.compileError ?? "", /killed/i);
    assert.match(result.compileError ?? "", /512 MiB/);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1], {
      file: "docker",
      args: ["rm", "-f", "judge-compile-oom"],
    });
  });

  it("returns g++ stderr without docker command or host paths on syntax errors", () => {
    const jobDir = "C:\\Users\\alice\\codevector\\judge-server\\temp\\main-abc";

    const withStderr = formatCompileError(
      {
        code: 1,
        stderr: `submission.cpp:3:5: error: expected ';' before 'return'\n${jobDir}\\submission.cpp:3:5`,
        message: `Command failed: docker run -v "${jobDir}:/app" gcc:16.1.0`,
      },
      jobDir
    );
    assert.match(withStderr, /expected ';'/);
    assert.ok(!withStderr.includes("docker run"));
    assert.ok(!withStderr.includes("Users\\alice"));

    const withoutStderr = formatCompileError(
      {
        code: 1,
        stderr: "",
        message: `Command failed: docker run -v "${jobDir}:/app" gcc:16.1.0`,
      },
      jobDir
    );
    assert.equal(withoutStderr, "Compilation failed.");

    const containerTimeout = formatCompileError({ code: 124 }, jobDir);
    assert.match(containerTimeout, /timed out/i);

    const signalKilled = formatCompileError({ signal: "SIGKILL" }, jobDir);
    assert.match(signalKilled, /killed/i);
    assert.match(signalKilled, /SIGKILL/);
  });
});
