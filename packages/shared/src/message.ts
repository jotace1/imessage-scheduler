import { z } from "zod";
import { messageStatusSchema } from "./status.js";
import { normalizePhoneNumber } from "./phone.js";

export const MAX_BODY_LENGTH = 2000;

export const createMessageSchema = z.object({
  recipient: z
    .string()
    .min(1, "Phone number is required")
    .transform((value) => normalizePhoneNumber(value))
    .refine((value): value is string => value !== null, "Enter a valid phone number"),
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(MAX_BODY_LENGTH, `Message cannot exceed ${MAX_BODY_LENGTH} characters`),
});

export type CreateMessageInput = z.input<typeof createMessageSchema>;

export const messageSchema = z.object({
  id: z.string().uuid(),
  recipient: z.string(),
  recipientDisplay: z.string(),
  body: z.string(),
  status: messageStatusSchema,
  queuePosition: z.number().int().nullable(),
  scheduledFor: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  acceptedAt: z.string().datetime().nullable(),
  sentAt: z.string().datetime().nullable(),
  deliveredAt: z.string().datetime().nullable(),
  readAt: z.string().datetime().nullable(),
  failedAt: z.string().datetime().nullable(),
  failureReason: z.string().nullable(),
});

export type Message = z.infer<typeof messageSchema>;

export const scheduleStateSchema = z.object({
  intervalMs: z.number().int().nonnegative(),
  lastSentAt: z.string().datetime().nullable(),
  nextSendAt: z.string().datetime().nullable(),
  queuedCount: z.number().int().nonnegative(),
});

export type ScheduleState = z.infer<typeof scheduleStateSchema>;

export const statsSchema = z.object({
  byStatus: z.record(messageStatusSchema, z.number().int().nonnegative()),
  total: z.number().int().nonnegative(),
});

export type Stats = z.infer<typeof statsSchema>;
