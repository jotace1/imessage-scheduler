import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import type { EventBroker } from "./events/broker.js";
import type { GatewayClient } from "./gateway/client.js";
import type { Logger } from "./logger.js";
import { createApiRouter } from "./messages/routes.js";
import type { MessageService } from "./messages/service.js";
import type { Dispatcher } from "./scheduler/dispatcher.js";

interface AppDeps {
  service: MessageService;
  dispatcher: Dispatcher;
  broker: EventBroker;
  gateway: GatewayClient;
  logger: Logger;
}

export function createApp({ service, dispatcher, broker, gateway, logger }: AppDeps) {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use("/api", createApiRouter({ service, dispatcher, broker, gateway }));

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    logger.error(error, "Unhandled request error");
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
