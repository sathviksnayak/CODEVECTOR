import { Queue, type JobsOptions } from "bullmq";
import Redis, { type RedisOptions } from "ioredis";
import {
  DEFAULT_REDIS_URL,
  SUBMISSION_JOB_ATTEMPTS,
  SUBMISSION_JOB_BACKOFF_DELAY_MS,
  SUBMISSION_QUEUE_NAME,
  submissionJobId,
} from "./constants";

export interface SubmissionJobData {
  submissionId: number;
}

export const SUBMISSION_QUEUE_DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: SUBMISSION_JOB_ATTEMPTS,
  backoff: {
    type: "exponential",
    delay: SUBMISSION_JOB_BACKOFF_DELAY_MS,
  },
  removeOnComplete: {
    age: 3600,
    count: 1000,
  },
  removeOnFail: {
    age: 86400,
    count: 1000,
  },
};

export function getRedisUrl(): string {
  return process.env.REDIS_URL?.trim() || DEFAULT_REDIS_URL;
}

/**
 * Fail-fast Redis options for the API's Queue connection so a Redis outage
 * causes POST /api/submissions to reject quickly and return 503.
 */
export function createQueueRedisOptions(): RedisOptions {
  return {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 3_000,
    retryStrategy: (times: number) => (times >= 2 ? null : 200),
  };
}

/**
 * BullMQ Workers require maxRetriesPerRequest: null for blocking commands.
 */
export function createWorkerRedisOptions(): RedisOptions {
  return {
    maxRetriesPerRequest: null,
  };
}

export function createQueueRedisConnection(
  redisUrl = getRedisUrl()
): Redis {
  const connection = new Redis(redisUrl, createQueueRedisOptions());
  connection.on("error", (error) => {
    console.error("Submission queue Redis error:", error.message);
  });
  return connection;
}

export function createWorkerRedisConnection(
  redisUrl = getRedisUrl()
): Redis {
  const connection = new Redis(redisUrl, createWorkerRedisOptions());
  connection.on("error", (error) => {
    console.error("Submission worker Redis error:", error.message);
  });
  return connection;
}

const globalForQueue = globalThis as unknown as {
  submissionQueue?: Queue<SubmissionJobData>;
  submissionQueueConnection?: Redis;
};

function isClosedStatus(status: string | undefined): boolean {
  return status === "end" || status === "close";
}

export function getSubmissionQueue(): Queue<SubmissionJobData> {
  const existingQueue = globalForQueue.submissionQueue;
  const existingConnection = globalForQueue.submissionQueueConnection;

  if (existingQueue && existingConnection && !isClosedStatus(existingConnection.status)) {
    return existingQueue;
  }

  if (existingQueue) {
    void existingQueue.close().catch(() => {});
  }
  if (existingConnection) {
    existingConnection.disconnect();
  }

  const connection = createQueueRedisConnection();
  const queue = new Queue<SubmissionJobData>(SUBMISSION_QUEUE_NAME, {
    connection,
    defaultJobOptions: SUBMISSION_QUEUE_DEFAULT_JOB_OPTIONS,
  });

  globalForQueue.submissionQueueConnection = connection;
  globalForQueue.submissionQueue = queue;

  return queue;
}

function waitForRedisReady(
  connection: Redis,
  timeoutMs = 3_000
): Promise<void> {
  if (connection.status === "ready") {
    return Promise.resolve();
  }

  if (connection.status === "end" || connection.status === "close") {
    return Promise.reject(new Error("Redis connection is closed"));
  }

  return new Promise<void>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      connection.off("ready", onReady);
      connection.off("error", onError);
      connection.off("end", onClose);
      connection.off("close", onClose);
    };

    const onReady = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const onError = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const onClose = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Redis connection closed before becoming ready"));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("Timed out connecting to Redis"));
    }, timeoutMs);

    connection.once("ready", onReady);
    connection.once("error", onError);
    connection.once("end", onClose);
    connection.once("close", onClose);
  });
}

export async function enqueueSubmissionJob(
  submissionId: number,
  queue: Pick<Queue<SubmissionJobData>, "add"> = getSubmissionQueue()
) {
  if (queue === globalForQueue.submissionQueue && globalForQueue.submissionQueueConnection) {
    await waitForRedisReady(globalForQueue.submissionQueueConnection);
  }

  return queue.add(
    "judge-submission",
    { submissionId },
    {
      ...SUBMISSION_QUEUE_DEFAULT_JOB_OPTIONS,
      jobId: submissionJobId(submissionId),
    }
  );
}
