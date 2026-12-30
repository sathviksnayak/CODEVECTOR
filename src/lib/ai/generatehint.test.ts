import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateHint,
  HINT_MAX_RETRIES,
  HINT_REQUEST_TIMEOUT_MS,
  HINT_RETRY_BACKOFF_MS,
  HINT_SERVICE_BUSY_MESSAGE,
  HintServiceBusyError,
} from "./generatehint";

const BASE_PARAMS = {
  problem: "Given an array, find the maximum element.",
  constraints: "1 <= n <= 10^5",
  code: "int main() { return 0; }",
  previousHints: [],
};

function geminiSuccessResponse(text: string): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          finishReason: "STOP",
          content: {
            parts: [{ text }],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

describe("generateHint hardening", () => {
  it("uses a 15-second timeout and 2 retries by default", () => {
    assert.equal(HINT_REQUEST_TIMEOUT_MS, 15_000);
    assert.equal(HINT_MAX_RETRIES, 2);
    assert.deepEqual(HINT_RETRY_BACKOFF_MS, [500, 1_500]);
  });

  it("returns trimmed hint on first attempt without retrying", async () => {
    const urls: string[] = [];
    const delays: number[] = [];

    const hint = await generateHint(BASE_PARAMS, {
      apiKey: "test-key",
      primaryModel: "gemini-primary",
      fallbackModel: "gemini-fallback",
      sleepFn: async (ms) => {
        delays.push(ms);
      },
      fetchFn: async (input, init) => {
        urls.push(String(input));
        assert.ok(init?.signal instanceof AbortSignal);
        return geminiSuccessResponse("  Check your loop boundary condition.  ");
      },
    });

    assert.equal(hint, "Check your loop boundary condition.");
    assert.equal(urls.length, 1);
    assert.match(urls[0], /\/models\/gemini-primary:generateContent$/);
    assert.deepEqual(delays, []);
  });

  it("retries on 429 with short backoff and succeeds", async () => {
    const urls: string[] = [];
    const delays: number[] = [];
    let call = 0;

    const hint = await generateHint(BASE_PARAMS, {
      apiKey: "test-key",
      primaryModel: "gemini-primary",
      sleepFn: async (ms) => {
        delays.push(ms);
      },
      fetchFn: async (input) => {
        urls.push(String(input));
        call += 1;
        if (call === 1) {
          return new Response("quota exceeded secret details", { status: 429 });
        }
        return geminiSuccessResponse("Reconsider how you initialize your running maximum.");
      },
    });

    assert.equal(hint, "Reconsider how you initialize your running maximum.");
    assert.equal(urls.length, 2);
    assert.deepEqual(delays, [500]);
  });

  it("uses GEMINI_FALLBACK_MODEL on the last attempt after 503 retries", async () => {
    const urls: string[] = [];
    const delays: number[] = [];
    let call = 0;

    const hint = await generateHint(BASE_PARAMS, {
      apiKey: "test-key",
      primaryModel: "gemini-primary",
      fallbackModel: "gemini-fallback",
      sleepFn: async (ms) => {
        delays.push(ms);
      },
      fetchFn: async (input) => {
        urls.push(String(input));
        call += 1;
        if (call < 3) {
          return new Response("overloaded", { status: 503 });
        }
        return geminiSuccessResponse("Consider negative numbers in the input array.");
      },
    });

    assert.equal(hint, "Consider negative numbers in the input array.");
    assert.equal(urls.length, 3);
    assert.match(urls[0], /\/models\/gemini-primary:generateContent$/);
    assert.match(urls[1], /\/models\/gemini-primary:generateContent$/);
    assert.match(urls[2], /\/models\/gemini-fallback:generateContent$/);
    assert.deepEqual(delays, [500, 1_500]);
  });

  it("retries on timeout up to 2 times and throws busy error without raw details", async () => {
    const urls: string[] = [];
    const delays: number[] = [];

    await assert.rejects(
      () =>
        generateHint(BASE_PARAMS, {
          apiKey: "test-key",
          primaryModel: "gemini-primary",
          fallbackModel: "gemini-fallback",
          timeoutMs: 25,
          sleepFn: async (ms) => {
            delays.push(ms);
          },
          fetchFn: async (input, init) => {
            urls.push(String(input));
            return await new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => {
                const err = new Error("Internal socket timeout");
                err.name = "AbortError";
                reject(err);
              });
            });
          },
        }),
      (err) => {
        assert.ok(err instanceof HintServiceBusyError);
        assert.equal(err.message, HINT_SERVICE_BUSY_MESSAGE);
        assert.ok(!err.message.includes("socket timeout"));
        return true;
      }
    );

    assert.equal(urls.length, 3);
    assert.match(urls[0], /\/models\/gemini-primary:generateContent$/);
    assert.match(urls[1], /\/models\/gemini-primary:generateContent$/);
    assert.match(urls[2], /\/models\/gemini-fallback:generateContent$/);
    assert.deepEqual(delays, [500, 1_500]);
  });

  it("uses primary model on all attempts when GEMINI_FALLBACK_MODEL is not set", async () => {
    const urls: string[] = [];

    await assert.rejects(
      () =>
        generateHint(BASE_PARAMS, {
          apiKey: "test-key",
          primaryModel: "gemini-primary",
          fallbackModel: "",
          sleepFn: async () => {},
          fetchFn: async (input) => {
            urls.push(String(input));
            return new Response('{"error":{"message":"RAW_GEMINI_SECRET"}}', {
              status: 429,
            });
          },
        }),
      (err) => {
        assert.ok(err instanceof HintServiceBusyError);
        assert.equal(err.message, "The hint service is busy. Try again in a minute.");
        assert.ok(!err.message.includes("RAW_GEMINI_SECRET"));
        return true;
      }
    );

    assert.equal(urls.length, 3);
    for (const url of urls) {
      assert.match(url, /\/models\/gemini-primary:generateContent$/);
    }
  });

  it("does not retry non-retryable 400 errors and hides raw Gemini response", async () => {
    let calls = 0;

    await assert.rejects(
      () =>
        generateHint(BASE_PARAMS, {
          apiKey: "test-key",
          primaryModel: "gemini-primary",
          sleepFn: async () => {},
          fetchFn: async () => {
            calls += 1;
            return new Response("API_KEY_INVALID: raw details", { status: 400 });
          },
        }),
      (err) => {
        assert.ok(err instanceof HintServiceBusyError);
        assert.equal(err.message, HINT_SERVICE_BUSY_MESSAGE);
        assert.ok(!err.message.includes("API_KEY_INVALID"));
        return true;
      }
    );

    assert.equal(calls, 1);
  });

  it("throws HintServiceBusyError without retrying when Gemini returns empty text", async () => {
    let calls = 0;

    await assert.rejects(
      () =>
        generateHint(BASE_PARAMS, {
          apiKey: "test-key",
          primaryModel: "gemini-primary",
          sleepFn: async () => {},
          fetchFn: async () => {
            calls += 1;
            return geminiSuccessResponse("   ");
          },
        }),
      (err) =>
        err instanceof HintServiceBusyError &&
        err.message === HINT_SERVICE_BUSY_MESSAGE
    );

    assert.equal(calls, 1);
  });
});
