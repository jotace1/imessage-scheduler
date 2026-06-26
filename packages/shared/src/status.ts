import { z } from "zod";

export const MESSAGE_STATUSES = [
  "QUEUED",
  "ACCEPTED",
  "SENT",
  "DELIVERED",
  "RECEIVED",
  "FAILED",
] as const;

export const messageStatusSchema = z.enum(MESSAGE_STATUSES);

export type MessageStatus = z.infer<typeof messageStatusSchema>;

export const LIFECYCLE_STATUSES = [
  "QUEUED",
  "ACCEPTED",
  "SENT",
  "DELIVERED",
  "RECEIVED",
] as const satisfies readonly MessageStatus[];

const lifecycleRank: Record<MessageStatus, number> = {
  QUEUED: 0,
  ACCEPTED: 1,
  SENT: 2,
  DELIVERED: 3,
  RECEIVED: 4,
  FAILED: -1,
};

export const TERMINAL_STATUSES = ["RECEIVED", "FAILED"] as const;

export function isTerminalStatus(status: MessageStatus): boolean {
  return TERMINAL_STATUSES.includes(status as (typeof TERMINAL_STATUSES)[number]);
}

export function isInFlightStatus(status: MessageStatus): boolean {
  return status === "ACCEPTED" || status === "SENT" || status === "DELIVERED";
}

export function isPendingStatus(status: MessageStatus): boolean {
  return status === "QUEUED" || status === "ACCEPTED";
}

export function isProgressionForward(from: MessageStatus, to: MessageStatus): boolean {
  if (to === "FAILED") return from !== "RECEIVED";
  return lifecycleRank[to] > lifecycleRank[from];
}
