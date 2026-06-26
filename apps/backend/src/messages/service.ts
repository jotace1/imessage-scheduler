import {
  computeEtaForPosition,
  computeNextSendAt,
  formatPhoneNumber,
  type Message,
  type ScheduleState,
  type Stats,
} from "@scheduler/shared";
import type { Clock } from "../clock.js";
import type { EventBroker } from "../events/broker.js";
import type { MessageRepository, MessageRow } from "./repository.js";

function toIso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export class MessageService {
  constructor(
    private readonly repository: MessageRepository,
    private readonly broker: EventBroker,
    private readonly intervalMs: number,
    private readonly clock: Clock,
  ) {}

  async create(recipient: string, body: string): Promise<Message> {
    const row = await this.repository.insertQueued(recipient, body);
    const message = await this.serializeRow(row);
    this.broker.publish({ type: "message.upsert", message });
    await this.publishSchedule();
    return message;
  }

  async cancel(id: string): Promise<boolean> {
    const deleted = await this.repository.deleteQueued(id);
    if (deleted) {
      this.broker.publish({ type: "message.deleted", id });
      await this.publishSchedule();
    }
    return deleted;
  }

  async getSnapshot(): Promise<{ messages: Message[]; schedule: ScheduleState }> {
    const [rows, lastReleasedAt] = await Promise.all([
      this.repository.listAll(),
      this.repository.getLastReleasedAt(),
    ]);
    const nextSendAt = computeNextSendAt(lastReleasedAt, this.intervalMs, this.clock.now());
    const messages = this.serializeQueueOrdered(rows, nextSendAt);
    const queuedCount = rows.filter((row) => row.status === "QUEUED").length;
    return {
      messages,
      schedule: this.buildSchedule(lastReleasedAt, nextSendAt, queuedCount),
    };
  }

  async getStats(): Promise<Stats> {
    const byStatus = await this.repository.countByStatus();
    const total = Object.values(byStatus).reduce((sum, count) => sum + count, 0);
    return { byStatus, total };
  }

  async publishMessage(row: MessageRow): Promise<void> {
    const message = await this.serializeRow(row);
    this.broker.publish({ type: "message.upsert", message });
  }

  async publishSchedule(): Promise<void> {
    const lastReleasedAt = await this.repository.getLastReleasedAt();
    const queuedCount = await this.repository.countQueued();
    const nextSendAt = computeNextSendAt(lastReleasedAt, this.intervalMs, this.clock.now());
    this.broker.publish({
      type: "schedule",
      schedule: this.buildSchedule(lastReleasedAt, nextSendAt, queuedCount),
    });
  }

  private serializeQueueOrdered(rows: MessageRow[], nextSendAt: Date): Message[] {
    let position = 0;
    return rows.map((row) => {
      if (row.status === "QUEUED") {
        const eta = computeEtaForPosition(nextSendAt, this.intervalMs, position);
        const message = this.toDto(row, position, eta);
        position += 1;
        return message;
      }
      return this.toDto(row, null, row.accepted_at);
    });
  }

  private async serializeRow(row: MessageRow): Promise<Message> {
    if (row.status !== "QUEUED") {
      return this.toDto(row, null, row.accepted_at);
    }
    const lastReleasedAt = await this.repository.getLastReleasedAt();
    const nextSendAt = computeNextSendAt(lastReleasedAt, this.intervalMs, this.clock.now());
    const position = await this.repository.queuePositionOf(row.seq);
    const eta = computeEtaForPosition(nextSendAt, this.intervalMs, position);
    return this.toDto(row, position, eta);
  }

  private buildSchedule(
    lastReleasedAt: Date | null,
    nextSendAt: Date,
    queuedCount: number,
  ): ScheduleState {
    return {
      intervalMs: this.intervalMs,
      lastSentAt: toIso(lastReleasedAt),
      nextSendAt: queuedCount > 0 ? nextSendAt.toISOString() : null,
      queuedCount,
    };
  }

  private toDto(row: MessageRow, position: number | null, scheduledFor: Date | null): Message {
    return {
      id: row.id,
      recipient: row.recipient,
      recipientDisplay: formatPhoneNumber(row.recipient),
      body: row.body,
      status: row.status,
      queuePosition: position,
      scheduledFor: toIso(scheduledFor),
      createdAt: row.created_at.toISOString(),
      acceptedAt: toIso(row.accepted_at),
      sentAt: toIso(row.sent_at),
      deliveredAt: toIso(row.delivered_at),
      readAt: toIso(row.read_at),
      failedAt: toIso(row.failed_at),
      failureReason: row.failure_reason,
    };
  }
}
