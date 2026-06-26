import { z } from "zod";
import { messageSchema, scheduleStateSchema } from "./message.js";

export const snapshotEventSchema = z.object({
  type: z.literal("snapshot"),
  messages: z.array(messageSchema),
  schedule: scheduleStateSchema,
});

export const messageUpsertEventSchema = z.object({
  type: z.literal("message.upsert"),
  message: messageSchema,
});

export const messageDeletedEventSchema = z.object({
  type: z.literal("message.deleted"),
  id: z.string().uuid(),
});

export const scheduleEventSchema = z.object({
  type: z.literal("schedule"),
  schedule: scheduleStateSchema,
});

export const serverEventSchema = z.discriminatedUnion("type", [
  snapshotEventSchema,
  messageUpsertEventSchema,
  messageDeletedEventSchema,
  scheduleEventSchema,
]);

export type ServerEvent = z.infer<typeof serverEventSchema>;
