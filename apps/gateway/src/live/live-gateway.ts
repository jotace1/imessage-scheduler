import type { SendRequest, SendResult, StatusRequest, StatusResult } from "@scheduler/shared";
import type { Gateway } from "../gateway.js";
import { sendViaAppleScript } from "./applescript.js";
import { ChatDb, type OutgoingRow } from "./chat-db.js";

function iso(date: Date | null): string | null {
  return date ? date.toISOString() : null;
}

export class LiveGateway implements Gateway {
  constructor(private readonly chatDb: ChatDb) {}

  async send(request: SendRequest): Promise<SendResult> {
    const baselineRowId = this.chatDb.available() ? this.chatDb.maxRowId() : 0;
    try {
      await sendViaAppleScript(request.recipient, request.body);
      return {
        status: "ACCEPTED",
        ref: { sentAtUnix: Date.now(), baselineRowId },
        failureReason: null,
      };
    } catch (error) {
      return {
        status: "FAILED",
        ref: null,
        failureReason: (error as Error).message,
      };
    }
  }

  async getStatus(request: StatusRequest): Promise<StatusResult> {
    if (!this.chatDb.available()) return this.sentWithoutTracking(request);
    const row = this.chatDb.findOutgoing(request.recipient, request.ref.baselineRowId);
    if (!row) return this.pending();
    return this.translate(row);
  }

  private sentWithoutTracking(request: StatusRequest): StatusResult {
    return {
      status: "SENT",
      sentAt: new Date(request.ref.sentAtUnix).toISOString(),
      deliveredAt: null,
      readAt: null,
      failedAt: null,
      failureReason: null,
    };
  }

  private translate(row: OutgoingRow): StatusResult {
    if (row.errorCode !== 0) {
      return {
        status: "FAILED",
        sentAt: iso(row.sentAt),
        deliveredAt: null,
        readAt: null,
        failedAt: iso(row.sentAt) ? iso(row.sentAt) : new Date().toISOString(),
        failureReason: `iMessage reported error code ${row.errorCode}`,
      };
    }

    const base = {
      sentAt: iso(row.sentAt),
      deliveredAt: iso(row.deliveredAt),
      readAt: iso(row.readAt),
      failedAt: null,
      failureReason: null,
    };

    if (row.readAt) return { ...base, status: "RECEIVED" };
    if (row.deliveredAt) return { ...base, status: "DELIVERED" };
    if (row.isSent) return { ...base, status: "SENT" };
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
}
