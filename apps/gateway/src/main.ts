import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { DryRunGateway } from "./dry-run/dry-run-gateway.js";
import type { Gateway } from "./gateway.js";
import { ChatDb } from "./live/chat-db.js";
import { LiveGateway } from "./live/live-gateway.js";
import { logger } from "./logger.js";

const FULL_DISK_ACCESS_SETTINGS =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles";

function buildGateway(config: ReturnType<typeof loadConfig>): {
  gateway: Gateway;
  statusTracking: boolean;
} {
  if (config.mode === "live") {
    const chatDb = new ChatDb(config.messagesDbPath);
    const statusTracking = chatDb.available();
    if (statusTracking) {
      logger.info("Gateway LIVE: sending via Messages, delivery status read from chat.db");
    } else {
      logger.warn(
        `Gateway LIVE: sending works, but chat.db is not readable, so status will stop at SENT.\n` +
          `  Grant Full Disk Access to your terminal to unlock Delivered/Read tracking:\n` +
          `  open "${FULL_DISK_ACCESS_SETTINGS}"`,
      );
    }
    return { gateway: new LiveGateway(chatDb), statusTracking };
  }
  logger.info({ failureRate: config.dryRunFailureRate }, "Gateway running in DRY-RUN mode");
  return { gateway: new DryRunGateway(config.dryRunFailureRate), statusTracking: true };
}

function main(): void {
  const config = loadConfig();
  const { gateway, statusTracking } = buildGateway(config);
  const app = createApp(gateway, config.mode, statusTracking);
  app.listen(config.port, () => {
    logger.info({ port: config.port, mode: config.mode }, "Gateway listening");
  });
}

main();
