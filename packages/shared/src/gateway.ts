import { z } from "zod";

export const GATEWAY_STATUSES = ["ACCEPTED", "SENT", "DELIVERED", "RECEIVED", "FAILED"] as const;

export const gatewayStatusSchema = z.enum(GATEWAY_STATUSES);

export type GatewayStatus = z.infer<typeof gatewayStatusSchema>;

export const gatewayRefSchema = z.object({
  sentAtUnix: z.number(),
  baselineRowId: z.number(),
});

export type GatewayRef = z.infer<typeof gatewayRefSchema>;

export const sendRequestSchema = z.object({
  recipient: z.string(),
  body: z.string(),
});

export type SendRequest = z.infer<typeof sendRequestSchema>;

export const sendResultSchema = z.object({
  status: z.enum(["ACCEPTED", "FAILED"]),
  ref: gatewayRefSchema.nullable(),
  failureReason: z.string().nullable(),
});

export type SendResult = z.infer<typeof sendResultSchema>;

export const statusRequestSchema = z.object({
  recipient: z.string(),
  body: z.string(),
  ref: gatewayRefSchema,
});

export type StatusRequest = z.infer<typeof statusRequestSchema>;

export const statusResultSchema = z.object({
  status: gatewayStatusSchema,
  sentAt: z.string().datetime().nullable(),
  deliveredAt: z.string().datetime().nullable(),
  readAt: z.string().datetime().nullable(),
  failedAt: z.string().datetime().nullable(),
  failureReason: z.string().nullable(),
});

export type StatusResult = z.infer<typeof statusResultSchema>;
