import { Router, type Request, type Response } from "express";
import { createMessageSchema, type ServerEvent } from "@scheduler/shared";
import type { EventBroker } from "../events/broker.js";
import type { GatewayClient } from "../gateway/client.js";
import type { Dispatcher } from "../scheduler/dispatcher.js";
import type { MessageService } from "./service.js";

const HEARTBEAT_INTERVAL_MS = 15_000;

interface ApiDeps {
  service: MessageService;
  dispatcher: Dispatcher;
  broker: EventBroker;
  gateway: GatewayClient;
}

function asyncHandler(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: (error?: unknown) => void) => {
    handler(req, res).catch(next);
  };
}

export function createApiRouter({ service, dispatcher, broker, gateway }: ApiDeps): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  router.get(
    "/system",
    asyncHandler(async (_req, res) => {
      try {
        res.json(await gateway.health());
      } catch {
        res.json({ gatewayMode: "dry-run", statusTracking: true });
      }
    }),
  );

  router.get(
    "/messages",
    asyncHandler(async (_req, res) => {
      const snapshot = await service.getSnapshot();
      res.json(snapshot);
    }),
  );

  router.post(
    "/messages",
    asyncHandler(async (req, res) => {
      const parsed = createMessageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Validation failed", issues: parsed.error.flatten() });
        return;
      }
      const message = await service.create(parsed.data.recipient, parsed.data.body);
      res.status(201).json(message);
    }),
  );

  router.delete(
    "/messages/:id",
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      if (!id) {
        res.status(400).json({ error: "Message id is required" });
        return;
      }
      const canceled = await service.cancel(id);
      if (!canceled) {
        res.status(404).json({ error: "Message not found or no longer cancelable" });
        return;
      }
      res.status(204).end();
    }),
  );

  router.post(
    "/scheduler/send-next",
    asyncHandler(async (_req, res) => {
      const dispatched = await dispatcher.sendNext();
      res.status(dispatched ? 200 : 409).json({ dispatched });
    }),
  );

  router.get(
    "/stats",
    asyncHandler(async (_req, res) => {
      const stats = await service.getStats();
      res.json(stats);
    }),
  );

  router.get(
    "/stream",
    asyncHandler(async (req, res) => {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });

      const send = (event: ServerEvent) => res.write(`data: ${JSON.stringify(event)}\n\n`);

      const snapshot = await service.getSnapshot();
      send({ type: "snapshot", messages: snapshot.messages, schedule: snapshot.schedule });

      const unsubscribe = broker.subscribe(send);
      const heartbeat = setInterval(() => res.write(": ping\n\n"), HEARTBEAT_INTERVAL_MS);

      req.on("close", () => {
        clearInterval(heartbeat);
        unsubscribe();
      });
    }),
  );

  return router;
}
