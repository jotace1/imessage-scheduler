import { z } from "zod";

export const systemInfoSchema = z.object({
  gatewayMode: z.enum(["live", "dry-run"]),
  statusTracking: z.boolean(),
});

export type SystemInfo = z.infer<typeof systemInfoSchema>;
