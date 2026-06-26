import { isProgressionForward, type StatusResult } from "@scheduler/shared";
import type { Clock } from "../clock.js";
import type { GatewayClient } from "../gateway/client.js";
import type { Logger } from "../logger.js";
import type { MessageRepository, MessageRow } from "../messages/repository.js";
import type { MessageService } from "../messages/service.js";

function toDate(value: string | null): Date | null {
  return value ? new Date(value) : null;
}

export class StatusPoller {
  private timer: NodeJS.Timeout | null = null;
  private ticking = false;

  constructor(
    private readonly repository: MessageRepository,
    private readonly gateway: GatewayClient,
    private readonly service: MessageService,
    private readonly pollIntervalMs: number,
    private readonly sendTimeoutMs: number,
    private readonly readReceiptGraceMs: number,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  start(): void {
    this.timer = setInterval(() => void this.tick(), this.pollIntervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const now = this.clock.now();
      const graceCutoff = new Date(now.getTime() - this.readReceiptGraceMs);
      const rows = await this.repository.getPollable(graceCutoff);
      for (const row of rows) {
        await this.poll(row, now);
      }
    } catch (error) {
      this.logger.error(error, "Status poll tick failed");
    } finally {
      this.ticking = false;
    }
  }

  private async poll(row: MessageRow, now: Date): Promise<void> {
    if (!row.gateway_ref) return;

    if (this.timedOut(row, now)) {
      await this.fail(row.id, "Timed out before delivery confirmation", now);
      return;
    }

    try {
      const result = await this.gateway.getStatus({
        recipient: row.recipient,
        body: row.body,
        ref: row.gateway_ref,
      });
      await this.apply(row, result, now);
    } catch (error) {
      this.logger.warn(error, "Status check failed");
    }
  }

  private timedOut(row: MessageRow, now: Date): boolean {
    return (
      row.status === "ACCEPTED" &&
      row.accepted_at !== null &&
      now.getTime() - row.accepted_at.getTime() > this.sendTimeoutMs
    );
  }

  private async apply(row: MessageRow, result: StatusResult, now: Date): Promise<void> {
    if (!isProgressionForward(row.status, result.status)) return;
    const updated = await this.repository.recordStatus(
      row.id,
      result.status,
      {
        sentAt: toDate(result.sentAt),
        deliveredAt: toDate(result.deliveredAt),
        readAt: toDate(result.readAt),
        failedAt: toDate(result.failedAt) ?? (result.status === "FAILED" ? now : null),
        failureReason: result.failureReason,
      },
      now,
    );
    if (updated) await this.service.publishMessage(updated);
  }

  private async fail(id: string, reason: string, now: Date): Promise<void> {
    const failed = await this.repository.recordStatus(
      id,
      "FAILED",
      { sentAt: null, deliveredAt: null, readAt: null, failedAt: now, failureReason: reason },
      now,
    );
    if (failed) await this.service.publishMessage(failed);
  }
}
