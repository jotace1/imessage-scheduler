import express, { type NextFunction, type Request, type Response } from "express";
import { sendRequestSchema, statusRequestSchema } from "@scheduler/shared";
import type { Gateway } from "./gateway.js";
import { logger } from "./logger.js";

function asyncHandler(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

export function createApp(gateway: Gateway, mode: string, statusTracking: boolean) {
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", mode, statusTracking });
  });

  app.post(
    "/send",
    asyncHandler(async (req, res) => {
      const parsed = sendRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid send request" });
        return;
      }
      res.json(await gateway.send(parsed.data));
    }),
  );

  app.post(
    "/status",
    asyncHandler(async (req, res) => {
      const parsed = statusRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid status request" });
        return;
      }
      res.json(await gateway.getStatus(parsed.data));
    }),
  );

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    logger.error(error, "Gateway request failed");
    res.status(500).json({ error: "Gateway error" });
  });

  return app;
}
