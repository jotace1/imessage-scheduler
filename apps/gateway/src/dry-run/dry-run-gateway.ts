import type { SendRequest, SendResult, StatusRequest, StatusResult } from "@scheduler/shared";
import type { Gateway } from "../gateway.js";

const SENT_AFTER_MS = 1500;
const DELIVERED_AFTER_MS = 3500;
const READ_AFTER_MS = 6500;
const FAIL_AFTER_MS = 2500;

function hashToUnitInterval(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 0xffffffff;
}

export class DryRunGateway implements Gateway {
  constructor(private readonly failureRate: number) {}

  async send(request: SendRequest): Promise<SendResult> {
    return {
      status: "ACCEPTED",
      ref: { sentAtUnix: Date.now(), baselineRowId: 0 },
      failureReason: null,
    };
  }

  async getStatus(request: StatusRequest): Promise<StatusResult> {
    const { ref } = request;
    const elapsed = Date.now() - ref.sentAtUnix;
    const sentAt = new Date(ref.sentAtUnix + SENT_AFTER_MS).toISOString();

    if (this.willFail(request)) {
      if (elapsed < FAIL_AFTER_MS) return this.pending();
      return {
        status: "FAILED",
        sentAt: null,
        deliveredAt: null,
        readAt: null,
        failedAt: new Date(ref.sentAtUnix + FAIL_AFTER_MS).toISOString(),
        failureReason: "Not delivered, recipient may not have iMessage",
      };
    }

    if (elapsed >= READ_AFTER_MS) {
      return {
        status: "RECEIVED",
        sentAt,
        deliveredAt: new Date(ref.sentAtUnix + DELIVERED_AFTER_MS).toISOString(),
        readAt: new Date(ref.sentAtUnix + READ_AFTER_MS).toISOString(),
        failedAt: null,
        failureReason: null,
      };
    }
    if (elapsed >= DELIVERED_AFTER_MS) {
      return {
        status: "DELIVERED",
        sentAt,
        deliveredAt: new Date(ref.sentAtUnix + DELIVERED_AFTER_MS).toISOString(),
        readAt: null,
        failedAt: null,
        failureReason: null,
      };
    }
    if (elapsed >= SENT_AFTER_MS) {
      return { status: "SENT", sentAt, deliveredAt: null, readAt: null, failedAt: null, failureReason: null };
    }
    return this.pending();
  }

  private pending(): StatusResult {
    return {
      status: "ACCEPTED",
      sentAt: null,
      deliveredAt: null,
      readAt: null,
      failedAt: null,
      failureReason: null,
    };
  }

  private willFail(request: StatusRequest): boolean {
    const seed = `${request.recipient}|${request.body}|${request.ref.sentAtUnix}`;
    return hashToUnitInterval(seed) < this.failureRate;
  }
}
