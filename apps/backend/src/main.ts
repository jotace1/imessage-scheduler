import { systemClock } from "./clock.js";
import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { createPool } from "./db/pool.js";
import { runMigrations } from "./db/migrate.js";
import { EventBroker } from "./events/broker.js";
import { HttpGatewayClient } from "./gateway/client.js";
import { logger } from "./logger.js";
import { MessageRepository } from "./messages/repository.js";
import { MessageService } from "./messages/service.js";
import { Dispatcher } from "./scheduler/dispatcher.js";
import { StatusPoller } from "./scheduler/poller.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  await runMigrations(pool);

  const clock = systemClock;
  const broker = new EventBroker();
  const repository = new MessageRepository(pool);
  const gateway = new HttpGatewayClient(config.gatewayUrl);
  const service = new MessageService(repository, broker, config.sendIntervalMs, clock);

  const dispatcher = new Dispatcher(
    repository,
    gateway,
    service,
    config.sendIntervalMs,
    config.schedulerTickIntervalMs,
    clock,
    logger,
  );
  const poller = new StatusPoller(
    repository,
    gateway,
    service,
    config.statusPollIntervalMs,
    config.sendTimeoutMs,
    config.readReceiptGraceMs,
    clock,
    logger,
  );

  const app = createApp({ service, dispatcher, broker, gateway, logger });
  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, gateway: config.gatewayUrl }, "Backend listening");
  });

  dispatcher.start();
  poller.start();

  const shutdown = () => {
    logger.info("Shutting down");
    dispatcher.stop();
    poller.stop();
    server.close();
    void pool.end().then(() => process.exit(0));
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  logger.error(error, "Backend failed to start");
  process.exit(1);
});
