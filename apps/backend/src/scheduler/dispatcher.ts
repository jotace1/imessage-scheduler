import type { Clock } from "../clock.js";
import type { GatewayClient } from "../gateway/client.js";
import type { Logger } from "../logger.js";
import type { MessageRepository, MessageRow } from "../messages/repository.js";
import type { MessageService } from "../messages/service.js";

export class Dispatcher {
  private timer: NodeJS.Timeout | null = null;
  private ticking = false;

  constructor(
    private readonly repository: MessageRepository,
    private readonly gateway: GatewayClient,
    private readonly service: MessageService,
    private readonly intervalMs: number,
    private readonly tickIntervalMs: number,
    private readonly clock: Clock,
    private readonly logger: Logger,
  ) {}

  start(): void {
    this.timer = setInterval(() => void this.tick(), this.tickIntervalMs);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      const row = await this.repository.claimDueMessage(this.intervalMs, this.clock.now());
      if (row) await this.dispatch(row);
    } catch (error) {
      this.logger.error(error, "Dispatcher tick failed");
    } finally {
      this.ticking = false;
    }
  }

  async sendNext(): Promise<boolean> {
    const row = await this.repository.claimNextMessage(this.clock.now());
    if (!row) return false;
    await this.dispatch(row);
    return true;
  }

  private async dispatch(row: MessageRow): Promise<void> {
    await this.service.publishMessage(row);
    await this.service.publishSchedule();
    try {
      const result = await this.gateway.send({ recipient: row.recipient, body: row.body });
      if (result.status === "FAILED" || !result.ref) {
        await this.fail(row.id, result.failureReason ?? "Gateway rejected the message");
        return;
      }
      await this.repository.setGatewayRef(row.id, result.ref, this.clock.now());
    } catch (error) {
      this.logger.error(error, "Gateway send failed");
      await this.fail(row.id, (error as Error).message);
    }
  }

  private async fail(id: string, reason: string): Promise<void> {
    const now = this.clock.now();
    const failed = await this.repository.recordStatus(
      id,
      "FAILED",
      { sentAt: null, deliveredAt: null, readAt: null, failedAt: now, failureReason: reason },
      now,
    );
    if (failed) await this.service.publishMessage(failed);
  }
}
