import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, "../../../.env") });

const envSchema = z.object({
  GATEWAY_PORT: z.coerce.number().int().positive().default(3001),
  GATEWAY_MODE: z.enum(["live", "dry-run"]).default("dry-run"),
  DRY_RUN_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0.15),
  MESSAGES_DB_PATH: z.string().default(join(homedir(), "Library/Messages/chat.db")),
});

export type GatewayConfig = {
  port: number;
  mode: "live" | "dry-run";
  dryRunFailureRate: number;
  messagesDbPath: string;
};

export function loadConfig(): GatewayConfig {
  const env = envSchema.parse(process.env);
  return {
    port: env.GATEWAY_PORT,
    mode: env.GATEWAY_MODE,
    dryRunFailureRate: env.DRY_RUN_FAILURE_RATE,
    messagesDbPath: env.MESSAGES_DB_PATH,
  };
}
