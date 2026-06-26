import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { Pool } from "pg";
import { loadConfig } from "../config.js";
import { logger } from "../logger.js";
import { createPool } from "./pool.js";

const migrationsDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../migrations");

function readMigrations(): { version: string; sql: string }[] {
  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => ({
      version: file,
      sql: readFileSync(join(migrationsDir, file), "utf8"),
    }));
}

export async function runMigrations(pool: Pool): Promise<string[]> {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version    text PRIMARY KEY,
       applied_at timestamptz NOT NULL DEFAULT now()
     )`,
  );

  const applied = new Set(
    (await pool.query<{ version: string }>("SELECT version FROM schema_migrations")).rows.map(
      (row) => row.version,
    ),
  );

  const executed: string[] = [];
  for (const migration of readMigrations()) {
    if (applied.has(migration.version)) continue;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(migration.sql);
      await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [migration.version]);
      await client.query("COMMIT");
      executed.push(migration.version);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  return executed;
}

async function main(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  try {
    const executed = await runMigrations(pool);
    if (executed.length === 0) {
      logger.info("No pending migrations");
    } else {
      logger.info({ executed }, "Applied migrations");
    }
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    logger.error(error, "Migration failed");
    process.exit(1);
  });
}
