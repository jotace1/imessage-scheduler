import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import dotenv from "dotenv";
import { z } from "zod";
import { parseDuration } from "@scheduler/shared";

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, "../../../.env") });

const durationMs = z.string().transform((value, ctx) => {
  try {
    return parseDuration(value);
  } catch (error) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: (error as Error).message });
    return z.NEVER;
  }
});

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  BACKEND_PORT: z.coerce.number().int().positive().default(3000),
  GATEWAY_URL: z.string().url().default("http://localhost:3001"),
  SEND_INTERVAL: durationMs.default("1h"),
  STATUS_POLL_INTERVAL: durationMs.default("3s"),
  SEND_TIMEOUT: durationMs.default("90s"),
  READ_RECEIPT_GRACE: durationMs.default("5m"),
  SCHEDULER_TICK_INTERVAL: durationMs.default("1s"),
});

export type Config = {
  databaseUrl: string;
  port: number;
  gatewayUrl: string;
  sendIntervalMs: number;
  statusPollIntervalMs: number;
  sendTimeoutMs: number;
  readReceiptGraceMs: number;
  schedulerTickIntervalMs: number;
};

export function loadConfig(): Config {
  const env = envSchema.parse(process.env);
  return {
    databaseUrl: env.DATABASE_URL,
    port: env.BACKEND_PORT,
    gatewayUrl: env.GATEWAY_URL,
    sendIntervalMs: env.SEND_INTERVAL,
    statusPollIntervalMs: env.STATUS_POLL_INTERVAL,
    sendTimeoutMs: env.SEND_TIMEOUT,
    readReceiptGraceMs: env.READ_RECEIPT_GRACE,
    schedulerTickIntervalMs: env.SCHEDULER_TICK_INTERVAL,
  };
}
