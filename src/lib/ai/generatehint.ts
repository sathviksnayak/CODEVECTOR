export const HINT_REQUEST_TIMEOUT_MS = 15_000;
export const HINT_MAX_RETRIES = 2;
export const HINT_RETRY_BACKOFF_MS = [500, 1_500] as const;
export const HINT_SERVICE_BUSY_MESSAGE =
  "The hint service is busy. Try again in a minute.";

const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";

const SYSTEM_PROMPT = `
You are a competitive programming hint assistant.

Your job is to help a user understand why their solution may be wrong.

Rules:
- Give exactly ONE concise hint.
- Never repeat a previous hint.
- Never merely rephrase a previous hint.
- Give a different conceptual hint about the user's mistake.
- The hint must be a complete, self-contained sentence.
- Never return a sentence fragment.
- Never begin with words like "or", "and", "because", or "but".
- Do not provide the complete solution.
- Do not provide corrected code.
- Do not write replacement code.
- Do not directly reveal the answer.
- Do not reveal hidden test cases or expected outputs.
- Point the user toward the concept, logic, edge case, or assumption they should reconsider.
- Explicitly identify the relevant part of their logic to inspect.
- Base the hint on the provided problem and submitted code.
- Keep the hint short, ideally 1-3 sentences.
`;

export class HintServiceBusyError extends Error {
  constructor(message = HINT_SERVICE_BUSY_MESSAGE) {
    super(message);
    this.name = "HintServiceBusyError";
  }
}

interface GenerateHintParams {
  problem: string;
  constraints?: string;
  code: string;
  previousHints: string[];
}

export interface GenerateHintDeps {
  fetchFn?: typeof fetch;
  sleepFn?: (ms: number) => Promise<void>;
  timeoutMs?: number;
  maxRetries?: number;
  backoffDelaysMs?: readonly number[];
  apiKey?: string;
  primaryModel?: string;
  fallbackModel?: string;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 503;
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  );
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateHint(
  {
    problem,
    constraints,
    code,
    previousHints,
  }: GenerateHintParams,
  deps: GenerateHintDeps = {}
): Promise<string> {
  const apiKey =
    deps.apiKey !== undefined
      ? deps.apiKey
      : process.env.GENERATE_HINTS_API_KEY;

  if (!apiKey) {
    console.error("GENERATE_HINTS_API_KEY is not configured");
    throw new HintServiceBusyError();
  }

  const fetchFn = deps.fetchFn ?? fetch;
  const sleepFn = deps.sleepFn ?? defaultSleep;
  const timeoutMs = deps.timeoutMs ?? HINT_REQUEST_TIMEOUT_MS;
  const maxRetries = deps.maxRetries ?? HINT_MAX_RETRIES;
  const backoffDelaysMs = deps.backoffDelaysMs ?? HINT_RETRY_BACKOFF_MS;

  const primaryModel =
    (deps.primaryModel ?? process.env.GEMINI_MODEL)?.trim() ||
    DEFAULT_GEMINI_MODEL;
  const fallbackModel =
    (deps.fallbackModel ?? process.env.GEMINI_FALLBACK_MODEL)?.trim() || "";

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [
        {
          text: SYSTEM_PROMPT,
        },
      ],
    },

    contents: [
      {
        role: "user",
        parts: [
          {
            text: `
Problem:
${problem}

Constraints:
${constraints ?? "Not provided"}

User's submission:
\`\`\`cpp
${code}
\`\`\`

The submission received Wrong Answer.

Previous hints:
${previousHints.length > 0 ? previousHints.map((hint, index) => `${index + 1}. ${hint}`).join("\n") : "None"}

Give exactly one concise conceptual hint about a different aspect of the user's mistake. Do not repeat or merely rephrase any previous hint.
`,
          },
        ],
      },
    ],

    generationConfig: {
      maxOutputTokens: 300,
      thinkingConfig: {
        thinkingLevel: "minimal",
      },
    },
  });

  const totalAttempts = Math.max(1, maxRetries + 1);

  for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
    const isLastAttempt = attempt === totalAttempts - 1;
    const model =
      isLastAttempt && fallbackModel ? fallbackModel : primaryModel;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: requestBody,
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        console.error(
          `Gemini hint API returned ${response.status} (model=${model}, attempt=${attempt + 1}/${totalAttempts}): ${errorText}`
        );

        if (isRetryableStatus(response.status) && !isLastAttempt) {
          const delayMs =
            backoffDelaysMs[attempt] ??
            backoffDelaysMs[backoffDelaysMs.length - 1] ??
            500;
          await sleepFn(delayMs);
          continue;
        }

        throw new HintServiceBusyError();
      }

      const data = await response.json();
      const candidate = data.candidates?.[0];

      console.log(
        "Gemini finish reason:",
        candidate?.finishReason
      );

      const hint =
        candidate?.content?.parts
          ?.filter(
            (part: { text?: string }) =>
              typeof part.text === "string"
          )
          .map(
            (part: { text?: string }) => part.text!
          )
          .join("")
          .trim();

      if (!hint) {
        console.error(
          `Gemini returned an empty hint (model=${model}, attempt=${attempt + 1}/${totalAttempts})`
        );
        throw new HintServiceBusyError();
      }

      return hint;
    } catch (error) {
      if (error instanceof HintServiceBusyError) {
        throw error;
      }

      const timedOut = isTimeoutError(error);
      console.error(
        `Gemini hint request ${timedOut ? "timed out" : "failed"} (model=${model}, attempt=${attempt + 1}/${totalAttempts}):`,
        error
      );

      if (timedOut && !isLastAttempt) {
        const delayMs =
          backoffDelaysMs[attempt] ??
          backoffDelaysMs[backoffDelaysMs.length - 1] ??
          500;
        await sleepFn(delayMs);
        continue;
      }

      throw new HintServiceBusyError();
    } finally {
      clearTimeout(timer);
    }
  }

  throw new HintServiceBusyError();
}
