import { normalizePhoneNumber } from "@scheduler/shared";
import { loadConfig } from "../config.js";
import { logger } from "../logger.js";
import { createPool } from "./pool.js";
import { runMigrations } from "./migrate.js";

const DEMO_MESSAGES = [
  {
    recipient: "+1 (555) 123-4567",
    body: "Hey! Just a reminder about our meeting tomorrow at 2 PM. Looking forward to it!",
  },
  {
    recipient: "+1 (555) 987-6543",
    body: "Thanks for hopping on the call earlier! Sending the proposal over now.",
  },
  {
    recipient: "+1 (555) 246-8101",
    body: "Quick follow-up: did you get a chance to review the pricing options?",
  },
  {
    recipient: "+1 (555) 369-2580",
    body: "Welcome aboard! Let me know if you have any questions getting started.",
  },
];

async function main(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  try {
    await runMigrations(pool);
    await pool.query("TRUNCATE messages RESTART IDENTITY");
    await pool.query("UPDATE scheduler_state SET last_released_at = NULL WHERE id = 1");

    for (const message of DEMO_MESSAGES) {
      const recipient = normalizePhoneNumber(message.recipient);
      if (!recipient) continue;
      await pool.query("INSERT INTO messages (recipient, body) VALUES ($1, $2)", [
        recipient,
        message.body,
      ]);
    }
    logger.info({ count: DEMO_MESSAGES.length }, "Seeded demo messages");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  logger.error(error, "Seed failed");
  process.exit(1);
});
