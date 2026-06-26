import type { Pool, PoolClient } from "pg";
import type { GatewayRef, MessageStatus } from "@scheduler/shared";

export interface MessageRow {
  id: string;
  seq: string;
  recipient: string;
  body: string;
  status: MessageStatus;
  gateway_ref: GatewayRef | null;
  created_at: Date;
  accepted_at: Date | null;
  sent_at: Date | null;
  delivered_at: Date | null;
  read_at: Date | null;
  failed_at: Date | null;
  failure_reason: string | null;
  updated_at: Date;
}

export interface StatusTimestamps {
  sentAt: Date | null;
  deliveredAt: Date | null;
  readAt: Date | null;
  failedAt: Date | null;
  failureReason: string | null;
}

const CLAIM_HEAD_OF_QUEUE = `
  WITH next AS (
    SELECT id FROM messages
    WHERE status = 'QUEUED'
    ORDER BY seq
    FOR UPDATE SKIP LOCKED
    LIMIT 1
  )
  UPDATE messages m
  SET status = 'ACCEPTED', accepted_at = $1, updated_at = $1
  FROM next
  WHERE m.id = next.id
  RETURNING m.*
`;

export class MessageRepository {
  constructor(private readonly pool: Pool) {}

  async insertQueued(recipient: string, body: string): Promise<MessageRow> {
    const result = await this.pool.query<MessageRow>(
      `INSERT INTO messages (recipient, body) VALUES ($1, $2) RETURNING *`,
      [recipient, body],
    );
    return result.rows[0]!;
  }

  async listAll(): Promise<MessageRow[]> {
    const result = await this.pool.query<MessageRow>(`SELECT * FROM messages ORDER BY seq ASC`);
    return result.rows;
  }

  async findById(id: string): Promise<MessageRow | null> {
    const result = await this.pool.query<MessageRow>(`SELECT * FROM messages WHERE id = $1`, [id]);
    return result.rows[0] ?? null;
  }

  async deleteQueued(id: string): Promise<boolean> {
    const result = await this.pool.query(
      `DELETE FROM messages WHERE id = $1 AND status = 'QUEUED'`,
      [id],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async getLastReleasedAt(): Promise<Date | null> {
    const result = await this.pool.query<{ last_released_at: Date | null }>(
      `SELECT last_released_at FROM scheduler_state WHERE id = 1`,
    );
    return result.rows[0]?.last_released_at ?? null;
  }

  async countQueued(): Promise<number> {
    const result = await this.pool.query<{ count: string }>(
      `SELECT count(*)::int AS count FROM messages WHERE status = 'QUEUED'`,
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  async queuePositionOf(seq: string): Promise<number> {
    const result = await this.pool.query<{ position: string }>(
      `SELECT count(*)::int AS position FROM messages WHERE status = 'QUEUED' AND seq < $1`,
      [seq],
    );
    return Number(result.rows[0]?.position ?? 0);
  }

  async countByStatus(): Promise<Record<string, number>> {
    const result = await this.pool.query<{ status: MessageStatus; count: string }>(
      `SELECT status, count(*)::int AS count FROM messages GROUP BY status`,
    );
    return Object.fromEntries(result.rows.map((row) => [row.status, Number(row.count)]));
  }

  async claimDueMessage(intervalMs: number, now: Date): Promise<MessageRow | null> {
    return this.withTransaction(async (client) => {
      const lastReleasedAt = await this.lockSchedulerState(client);
      if (lastReleasedAt && now.getTime() - lastReleasedAt.getTime() < intervalMs) {
        return null;
      }
      return this.claimHeadAndAdvanceClock(client, now);
    });
  }

  async claimNextMessage(now: Date): Promise<MessageRow | null> {
    return this.withTransaction(async (client) => {
      await this.lockSchedulerState(client);
      return this.claimHeadAndAdvanceClock(client, now);
    });
  }

  async setGatewayRef(id: string, ref: GatewayRef, now: Date): Promise<void> {
    await this.pool.query(
      `UPDATE messages SET gateway_ref = $2, updated_at = $3 WHERE id = $1`,
      [id, ref, now],
    );
  }

  async getPollable(graceCutoff: Date): Promise<MessageRow[]> {
    const result = await this.pool.query<MessageRow>(
      `SELECT * FROM messages
       WHERE gateway_ref IS NOT NULL
         AND (status = 'ACCEPTED'
              OR (status = 'SENT' AND updated_at > $1)
              OR (status = 'DELIVERED' AND delivered_at > $1))
       ORDER BY seq ASC`,
      [graceCutoff],
    );
    return result.rows;
  }

  async recordStatus(
    id: string,
    status: MessageStatus,
    timestamps: StatusTimestamps,
    now: Date,
  ): Promise<MessageRow | null> {
    const result = await this.pool.query<MessageRow>(
      `UPDATE messages
       SET status = $2,
           sent_at = COALESCE(sent_at, $3),
           delivered_at = COALESCE(delivered_at, $4),
           read_at = COALESCE(read_at, $5),
           failed_at = COALESCE(failed_at, $6),
           failure_reason = COALESCE($7, failure_reason),
           updated_at = $8
       WHERE id = $1
       RETURNING *`,
      [
        id,
        status,
        timestamps.sentAt,
        timestamps.deliveredAt,
        timestamps.readAt,
        timestamps.failedAt,
        timestamps.failureReason,
        now,
      ],
    );
    return result.rows[0] ?? null;
  }

  private async lockSchedulerState(client: PoolClient): Promise<Date | null> {
    const result = await client.query<{ last_released_at: Date | null }>(
      `SELECT last_released_at FROM scheduler_state WHERE id = 1 FOR UPDATE`,
    );
    return result.rows[0]?.last_released_at ?? null;
  }

  private async claimHeadAndAdvanceClock(client: PoolClient, now: Date): Promise<MessageRow | null> {
    const claimed = await client.query<MessageRow>(CLAIM_HEAD_OF_QUEUE, [now]);
    const row = claimed.rows[0];
    if (!row) return null;
    await client.query(`UPDATE scheduler_state SET last_released_at = $1 WHERE id = 1`, [now]);
    return row;
  }

  private async withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
